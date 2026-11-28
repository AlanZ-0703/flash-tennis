(function () {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { BACKHAND, ROSTER, appearance } = commonJS ? require('./club.js') : globalThis.FlashClub;
  const rules = commonJS ? require('./match-rules.js') : globalThis.FlashRules;
  const { ROSTERS, SERVICE_LINE, DOUBLES_WIDTH, teamOf } = rules;
  const WIN_SCORE = 5;
  const NET_HEIGHT = 0.125;
  const CHARGE_TIME = 0.42;
  const CONTACT = { x: 0.33, y: 0.25, maxHeight: 0.30 };
  const COURTS = {
    hard: { name: '潮汐球场', label: '硬地', feel: '均衡弹跳', pace: 1, height: 1, airtime: 1 },
    clay: { name: '赤沙球场', label: '红土', feel: '球速慢 · 弹得高', pace: 0.72, height: 1.26, airtime: 1.20 },
    grass: { name: '晴野球场', label: '草地', feel: '球速快 · 弹得低', pace: 1.30, height: 0.57, airtime: 0.77 }
  };
  const STROKES = {
    flat: { pace: 1, height: 1, airtime: 1, animation: 0.29 },
    slice: { pace: 0.82, height: 0.62, airtime: 0.82, animation: 0.36 },
    lob: { pace: 0.82, height: 1.07, airtime: 1.04, animation: 0.38 },
    volley: { pace: 0.87, height: 0.84, airtime: 0.91, animation: 0.25 },
    serve: { pace: 1, height: 1, airtime: 1, animation: 0.40 }
  };
  const SHOT_NAMES = { flat: '平击', slice: '切削', lob: '挑高', volley: '网前截击', ultimate: '终结一击' };
  const FINISHERS = {
    player: { name: '雷鸣直线', stroke: 'flat', color: '#e5ff74', speed: 3.36, arc: 0.21, depth: 0.88 },
    cpu: { name: '赤沙旋削', stroke: 'slice', color: '#ff976e', speed: 2.50, arc: 0.17, depth: 0.33 },
    partner: { name: '银月挑高', stroke: 'lob', color: '#a4dcff', speed: 1.67, arc: 0.94, depth: 0.97 },
    rival: { name: '紫电斜角', stroke: 'flat', color: '#d3a3ff', speed: 2.93, arc: 0.27, depth: 0.69 },
    linlan: { name: '风掠截击', stroke: 'volley', color: '#adef95', speed: 2.96, arc: 0.15, depth: 0.59 },
    tiechuan: { name: '重炮发球', stroke: 'flat', color: '#ffd074', speed: 3.38, arc: 0.22, depth: 0.92 }
  };
  const FIGHTERS = Object.fromEntries(Object.entries(ROSTER).map(([id, fighter]) => [id, fighter.name]));
  const other = side => side === 'player' ? 'cpu' : 'player';
  const sign = side => side === 'player' ? 1 : -1;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const recordValue = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

  function ballPosition(ball, age = ball.age) {
    const t = clamp(age / ball.duration, 0, 1);
    if (ball.bounced) {
      return {
        x: ball.to.x + ball.rebound.x * age,
        y: ball.to.y + ball.rebound.y * age,
        z: 4 * ball.arc * t * (1 - t)
      };
    }
    // The horizontal target is the first bounce. The arc has that same end time.
    return {
      x: ball.from.x + (ball.to.x - ball.from.x) * t,
      y: ball.from.y + (ball.to.y - ball.from.y) * t,
      z: (ball.from.z * (1 - t)) + 4 * ball.arc * t * (1 - t)
    };
  }

  function contactQuality(actor, ball, side, allowVolley = false) {
    if (!ball) return null;
    const spot = ballPosition(ball);
    const distance = Math.hypot((spot.x - actor.x) / CONTACT.x, (spot.y - actor.y) / CONTACT.y);
    if (!ball.bounced) {
      const inFront = Math.abs(actor.y) <= 0.56 && spot.y * Math.sign(actor.y) >= 0.025;
      return allowVolley && inFront && ball.stroke !== 'serve' && distance <= 0.97 && spot.z >= 0.10 && spot.z <= 0.41
        ? 'volley' : null;
    }
    if (distance > 1 || spot.z > CONTACT.maxHeight) return null;
    const timing = ball.age / ball.duration;
    if (timing >= 0.14 && timing <= 0.43 && distance <= 0.74) return 'perfect';
    return distance > 0.80 || timing > 0.66 ? 'stretch' : 'normal';
  }

  function swingForm(actor, contact) {
    return (contact.x - actor.x) * Math.sign(actor.y) < -0.035 ? (actor.backhand || 'double') : 'forehand';
  }

  function createGame({ best = 0, random = Math.random, saveBest = () => {}, human = false,
    doubles = false, standard = human, firstTeam = 'player', practice = false } = {}) {
    const seats = doubles ? ['player', 'cpu', 'partner', 'rival'] : ['player', 'cpu'];
    const actors = Object.fromEntries(seats.map(id => [id, { x: id === 'player' ? 0.16 : -0.11,
      y: sign(teamOf(id)) * 0.89, swing: 0, direction: 1, ...appearance(null, id), energy: 0, dash: 0 }]));
    const controls = Object.fromEntries(seats.map(id => [id, {
      aim: { x: 0, y: 0 }, move: { x: 0, y: 0 }, window: 0, shot: null, holding: false, hold: 0, stroke: 'flat',
      slide: { x: 0, y: 0 }, cooldown: 0, perfects: 0
    }]));
    const state = {
      phase: 'title', court: 'hard', time: 0, timer: 0, actors, ball: null, server: 'player',
      servingActor: 'player', receiver: 'cpu', serviceSide: 1, online: human, doubles,
      match: standard ? rules.createScore(doubles, firstTeam) : null,
      score: { player: 0, cpu: 0 }, winner: null, point: null, streak: 0,
      best: recordValue(best), newBest: false, difficulty: 0, rally: 0, longest: 0,
      perfects: 0, feedback: null, drill: practice ? { balls: 0, returns: 0 } : null
    };
    for (const key of ['holding', 'hold', 'stroke']) {
      Object.defineProperty(state, key, { enumerable: true, get: () => controls.player[key] });
    }
    const events = [];
    let cpuReaction = 0;
    let cpuMistimed = false;
    let cpuCanStretch = false;
    let cpuRecovery = 0;
    let previousCourt = state.court;
    const endOf = team => sign(team) * (human ? (state.match?.ends || 1) : 1);

    function emit(type, details = {}) {
      events.push({ type, ...details });
    }

    function show(text, tone, by) {
      state.feedback = { text, tone, by, color: tone === 'ultimate' ? FINISHERS[actors[by]?.look]?.color : undefined,
        until: state.time + 0.76 };
    }

    function equip(value, id = 'player') {
      if (state.phase === 'title' && actors[id]) Object.assign(actors[id], appearance(value, id));
    }

    function setBackhand(kind, id = 'player') {
      if (!actors[id] || !Object.prototype.hasOwnProperty.call(BACKHAND, kind)) return false;
      actors[id].backhand = kind;
      return true;
    }

    function cancelSwing(id = 'player') {
      const command = controls[id];
      command.holding = false;
      command.hold = 0;
      command.stroke = 'flat';
      command.window = 0;
      command.shot = null;
    }

    function prepareServe() {
      state.phase = 'serve';
      const info = state.match ? rules.pointInfo(state.match)
        : practice ? { server: 'cpu', receiver: 'player', side: 1 }
          : { server: state.server, receiver: other(state.server), side: 1 };
      state.servingActor = info.server;
      state.server = teamOf(info.server);
      state.receiver = info.receiver;
      state.serviceSide = info.side;
      state.timer = state.server === 'cpu' && !human ? 1.12 : 0;
      state.ball = null;
      state.point = null;
      state.rally = 0;
      state.feedback = null;
      cpuRecovery = 0;
      for (const id of seats) {
        const actor = actors[id];
        const team = teamOf(id);
        const end = endOf(team);
        const serving = id === info.server;
        const returning = id === info.receiver;
        cancelSwing(id);
        if (Math.sign(actor.y) !== end) setMove(0, 0, id);
        if (!practice || !state.drill.balls || id !== 'player') {
          actor.x = state.match ? end * info.side * (serving ? 0.54 : returning ? 0.60 : -0.61)
            : id === 'player' ? 0.16 : -0.11;
          actor.y = end * (serving ? (state.match ? 1.09 : 1.02) : returning || !doubles ? 0.87 : 0.35);
        }
        actor.swing = 0;
        actor.stroke = 'flat';
        actor.direction = 1;
        actor.moving = false;
        actor.vx = 0;
        actor.vy = 0;
        actor.stride = 0;
        actor.runBlend = 0;
        actor.dash = 0;
      }
    }

    function start() {
      if (state.phase !== 'title' && state.phase !== 'result') return;
      if (previousCourt !== state.court) state.streak = 0;
      previousCourt = state.court;
      state.difficulty = Math.min(state.streak, 5);
      state.score.player = 0;
      state.score.cpu = 0;
      state.server = 'player';
      if (standard) state.match = rules.createScore(doubles, firstTeam);
      state.winner = null;
      state.newBest = false;
      state.longest = 0;
      state.perfects = 0;
      if (practice) state.drill = { balls: 0, returns: 0 };
      for (const id of seats) {
        setMove(0, 0, id);
        setAim(0, 0, id);
        controls[id].perfects = 0;
        controls[id].cooldown = 0;
        actors[id].energy = 0;
      }
      prepareServe();
      emit('start');
    }

    function chooseCourt(id) {
      if (state.phase !== 'title' || !Object.prototype.hasOwnProperty.call(COURTS, id)) return false;
      state.court = id;
      return true;
    }

    function returnToTitle() {
      state.phase = 'title';
      state.ball = null;
      state.point = null;
      state.winner = null;
      state.feedback = null;
      events.length = 0;
      for (const id of seats) {
        cancelSwing(id);
        setMove(0, 0, id);
      }
    }

    function point(winner, reason) {
      const loser = other(winner);
      if (practice && winner === 'player') state.drill.returns += 1;
      const progress = state.match ? rules.award(state.match, winner) : null;
      if (state.match) state.score = rules.labels(state.match);
      else state.score[winner] += 1;
      state.ball = null;
      state.phase = 'point';
      state.timer = 1.04;
      state.feedback = null;
      state.point = progress ? { winner, loser, reason, progress } : { winner, loser, reason };
      for (const id of seats) cancelSwing(id);
      emit('point', state.point);
      if (practice) return;
      if (progress ? progress !== 'match' : state.score[winner] !== WIN_SCORE) return;
      state.winner = winner;
      if (human) return;
      state.streak = winner === 'player' ? state.streak + 1 : 0;
      if (state.streak > state.best) {
        state.best = state.streak;
        state.newBest = true;
        try { saveBest(state.best); } catch (_) { /* Keep the session record if storage fails. */ }
      }
    }

    function redoService(reason) {
      if (reason !== 'let' && state.match.attempt === 2) { point(other(state.server), 'doubleFault'); return; }
      if (reason !== 'let') state.match.attempt = 2;
      state.ball = null;
      state.phase = 'point';
      state.timer = 0.82;
      state.point = { winner: null, reason };
      for (const id of seats) cancelSwing(id);
      emit('service', { reason });
    }

    function animateSwing(actor, stroke, spot, contact = false) {
      actor.stroke = stroke;
      actor.swing = STROKES[stroke].animation * (contact ? 0.67 : 1);
      actor.direction = spot.x < actor.x ? -1 : 1;
      actor.swingForm = stroke === 'serve' ? 'serve' : swingForm(actor, spot);
    }

    function launch(id, target, duration, arc, quality, stroke, origin, finisher) {
      const actor = actors[id];
      const side = teamOf(id);
      animateSwing(actor, stroke, origin, true);
      state.ball = {
        from: origin, to: target, duration, arc, hitter: side, age: 0, bounced: false,
        quality, stroke, by: id, finisher
      };
      state.phase = 'rally';
      state.rally += 1;
      state.longest = Math.max(state.longest, state.rally);
      if (!human && side === 'player') {
        const focus = random();
        cpuReaction = 0.38 - state.difficulty * 0.045 + random() * 0.13;
        cpuMistimed = focus < Math.max(0.02, 0.08 - state.difficulty * 0.012);
        cpuCanStretch = focus > 0.81 - state.difficulty * 0.10;
      } else if (!human) {
        cpuRecovery = actor.x * (0.58 - state.difficulty * 0.059);
      }
      emit('hit', { side, by: id, quality, stroke, form: actor.swingForm, finisher, vx: target.x - origin.x,
        vy: target.y - origin.y, ...origin });
    }

    function serve(id, direction = controls[id].aim, boosted = false) {
      const actor = actors[id];
      const side = teamOf(id);
      const speed = 1 + (ROSTER[actor.look].stats[2] - 80) * 0.006;
      const quality = boosted ? 'ultimate' : 'serve';
      const finisher = boosted ? actor.look : undefined;
      function sendServe(x, y, seconds, arc, z) {
        if (boosted) { actor.energy = 0; show(FINISHERS.tiechuan.name + '！', 'ultimate', id); }
        launch(id, { x, y }, seconds / speed * (boosted ? 0.80 : 1), arc, quality, 'serve', { x: actor.x, y: actor.y, z }, finisher);
      }
      if (state.match) {
        const end = endOf(side);
        const lane = end * state.serviceSide;
        const automatic = !human && side === 'cpu';
        const width = doubles ? DOUBLES_WIDTH : 1;
        if (actor.y * end < 1 || actor.x * lane < 0 || Math.abs(actor.x) > width) { redoService('footFault'); return; }
        const x = -lane * 0.47 + (automatic ? (random() - 0.5) * 0.60 : direction.x * 0.51);
        const depth = 0.43 - (automatic ? 0 : direction.y * end * 0.17);
        sendServe(x, -end * depth, 0.88, 0.22, 0.31);
        return;
      }
      const x = side === 'player' || human
        ? clamp(direction.x * 0.67 + actor.x * 0.15, -0.73, 0.73)
        : (random() * 2 - 1) * (0.52 + state.difficulty * 0.045);
      sendServe(x, -endOf(side) * 0.53, 0.90, 0.24, 0.30);
    }

    function feedBall() {
      const number = state.drill.balls++;
      const target = [{ x: 0.07, y: 0.72 }, { x: -0.40, y: 0.65 },
        { x: 0.38, y: 0.73 }, { x: 0.08, y: 0.54 }][number % 4];
      launch('cpu', target, 1.02, 0.33, 'normal', 'flat', { x: -0.11, y: -0.85, z: 0.22 });
    }

    function hit(id, quality, choice) {
      const actor = actors[id];
      const side = teamOf(id);
      const end = endOf(side);
      const origin = ballPosition(state.ball);
      let x;
      let depth;
      let style = quality;
      const finisher = choice.stroke === 'ultimate' ? FINISHERS[actor.look] : null;
      const stroke = finisher ? finisher.stroke : quality === 'volley' ? 'volley' : choice.stroke;
      const form = swingForm(actor, origin);
      if (side === 'player' || human) {
        const { x: turn, y: drive } = choice.aim;
        x = actor.x * 0.75 * (1 - Math.abs(turn)) + turn * (doubles ? 1.22 : 0.92);
        depth = clamp(0.72 - drive * end * 0.22 + (quality === 'perfect' ? 0.08 : 0), 0.42, 0.97);
        if (stroke === 'flat' && choice.charged && quality !== 'stretch') style = 'power';
        if (stroke === 'flat' && choice.charged && quality === 'stretch' && Math.abs(turn) > 0.86) {
          x = Math.sign(turn) * (doubles ? 1.42 : 1.10);
        }
        if (quality === 'perfect') controls[id].perfects += 1;
        state.perfects = controls.player.perfects;
        if (style === 'power') show('雷声抽击！', 'power', id);
        else if (stroke !== 'flat') show(quality === 'perfect' ? `完美${SHOT_NAMES[stroke]}！` : SHOT_NAMES[stroke], stroke, id);
        else if (quality === 'perfect') show('完美击球！', 'perfect', id);
        else if (quality === 'stretch') show('极限救球', 'normal', id);
        else if (form !== 'forehand') show(BACKHAND[form], 'normal', id);
      } else {
        const openSide = actors.player.x >= 0 ? -1 : 1;
        const placement = 0.40 + state.difficulty * 0.082;
        x = openSide * placement * (0.50 + random() * 0.50) + (random() - 0.5) * 0.38;
        depth = 0.58 + random() * 0.31;
        if (stroke === 'flat' && ((state.difficulty >= 2 && state.rally % 5 === 0) || (quality === 'perfect' && random() < 0.16))) {
          style = 'power';
          show(`${FIGHTERS[actor.look]}打出重球`, 'cpu');
        }
      }

      if (stroke === 'slice') depth = clamp(depth - 0.20, 0.27, 0.78);
      if (stroke === 'lob') depth = clamp(depth + 0.22, 0.77, 0.99);
      if (stroke === 'volley') depth = clamp(depth - 0.22, 0.30, 0.77);
      if (finisher) {
        depth = finisher.depth;
        if (actor.look === 'rival') x = (x < 0 ? -1 : 1) * (doubles ? 1.27 : 0.93);
        actor.energy = 0;
        style = 'ultimate';
        show(finisher.name + '！', 'ultimate', id);
      } else {
        const gain = style === 'power' ? 32 : quality === 'perfect' ? 26 : quality === 'stretch' ? 7 : 14;
        actor.energy = Math.min(100, actor.energy + Math.round(gain * (1 + (ROSTER[actor.look].stats[3] - 80) * 0.007)));
      }
      const distance = Math.hypot((x - origin.x) * 0.49, depth + Math.abs(origin.y));
      let speed = style === 'power' ? 2.90 : style === 'perfect' ? 2.12 : 1.74;
      let minFlight = style === 'power' ? 0.37 : 0.57;
      let maxFlight = 1.16;
      let arc = choice.charged && quality === 'stretch' ? 0.14 : style === 'power' ? 0.19 : 0.23;
      if (stroke === 'slice') { speed = 1.50; minFlight = 0.48; arc = 0.18; }
      if (stroke === 'lob') { speed = 1.17; minFlight = 0.91; maxFlight = 1.65; arc = 0.72; }
      if (stroke === 'volley') { speed = 2.54; minFlight = 0.27; arc = 0.18; }
      if (finisher) { speed = finisher.speed; minFlight = 0.33; maxFlight = 1.48; arc = finisher.arc; }
      const power = finisher ? 1 : 1 + (ROSTER[actor.look].stats[0] - 80) * 0.005;
      const duration = clamp(distance / (speed * power), minFlight, maxFlight);
      launch(id, { x, y: -end * depth }, duration, arc, style, stroke, origin, finisher && actor.look);
    }

    function tickBall(dt) {
      const ball = state.ball;
      if (ball.bounced) {
        ball.age += dt;
        if (ball.age >= ball.duration) point(ball.hitter, 'double');
        return;
      }
      const next = ball.age + dt;
      const netTime = ball.duration * Math.abs(ball.from.y) / Math.abs(ball.from.y - ball.to.y);
      const service = state.match && ball.stroke === 'serve';
      if (ball.age < netTime && next >= netTime) {
        const spot = ballPosition(ball, netTime);
        const netWidth = (doubles ? DOUBLES_WIDTH : 1) + 0.17;
        if (Math.abs(spot.x) <= netWidth && spot.z <= NET_HEIGHT) {
          emit('net', spot);
          if (service && spot.z >= NET_HEIGHT - 0.026) ball.touchedNet = true;
          else {
            if (service) redoService('serveNet');
            else point(other(ball.hitter), 'net');
            return;
          }
        }
      }
      if (next < ball.duration) {
        ball.age = next;
        return;
      }
      emit('bounce', { ...ball.to, quality: ball.quality, stroke: ball.stroke, court: state.court });
      if (service) {
        const lane = endOf(ball.hitter) * state.serviceSide;
        const valid = ball.to.x * lane <= 0 && Math.abs(ball.to.x) <= 1 && Math.abs(ball.to.y) <= SERVICE_LINE;
        if (!valid || ball.touchedNet) { redoService(valid ? 'let' : 'serveOut'); return; }
      }
      if (Math.abs(ball.to.x) > (doubles ? DOUBLES_WIDTH : 1) || Math.abs(ball.to.y) > 1) {
        point(other(ball.hitter), 'out');
        return;
      }
      const court = COURTS[state.court];
      const stroke = STROKES[ball.stroke];
      const speed = court.pace * stroke.pace;
      ball.rebound = {
        x: clamp((ball.to.x - ball.from.x) / ball.duration * 0.56, -1.2, 1.2) * speed,
        y: clamp((ball.to.y - ball.from.y) / ball.duration * 0.31, -0.90, 0.90) * speed
      };
      ball.bounced = true;
      ball.age = next - ball.duration;
      const drive = ball.quality === 'power' || ball.quality === 'ultimate';
      ball.duration = (drive ? 0.59 : 0.69) * court.airtime * stroke.airtime;
      ball.arc = (drive ? 0.18 : 0.22) * court.height * stroke.height;
    }

    function moveActor(id, x, y, dt) {
      const actor = actors[id];
      const end = endOf(teamOf(id));
      const speed = (human || id === 'player' ? 2.22 : 1.55 + state.difficulty * 0.126)
        * (1 + (ROSTER[actor.look].stats[1] - 80) * 0.005);
      const dash = actor.dash > 0 ? controls[id].slide : null;
      const vx = dash ? dash.x * 2.02 : x;
      const vy = dash ? dash.y * 1.72 : y;
      const depth = clamp((actor.y + vy * speed * 0.55 * dt) * end, 0.14, 1.34);
      const bound = doubles ? 1.55 : 1.31;
      const nextX = clamp(actor.x + vx * speed * dt, -bound, bound);
      const nextY = depth * end;
      actor.moving = Math.hypot(nextX - actor.x, nextY - actor.y) > dt * 0.14;
      actor.vx = vx;
      actor.vy = vy;
      const effort = actor.moving ? Math.min(1, Math.hypot(vx, vy)) : 0;
      actor.runBlend += (effort - actor.runBlend) * Math.min(1, dt * 13);
      actor.stride = (actor.stride + dt * (8 + 17 * actor.runBlend)) % (Math.PI * 2);
      actor.x = nextX;
      actor.y = nextY;
      actor.dash = Math.max(0, actor.dash - dt);
    }

    function tickCpu(dt) {
      const ball = state.ball;
      const actor = actors.cpu;
      let target = { x: cpuRecovery, y: -0.86 };
      if (ball.hitter === 'player') {
        cpuReaction -= dt;
        if (cpuReaction <= 0) {
          const approach = ball.bounced ? ballPosition(ball, Math.max(ball.age, 0.19)) : ball.to;
          target = { x: approach.x, y: approach.y - 0.10 };
        }
      }
      const dx = (target.x - actor.x) * 5;
      const dy = (target.y - actor.y) * 8;
      const magnitude = Math.max(1, Math.hypot(dx, dy));
      moveActor('cpu', dx / magnitude, dy / magnitude, dt);
      if (ball.hitter !== 'player' || !ball.bounced || cpuMistimed || cpuReaction > 0) return;
      if (ball.age < 0.135 + state.difficulty * 0.008 && state.difficulty < 4) return;
      const quality = contactQuality(actor, ball, 'cpu');
      const stroke = actor.energy >= 100 && state.rally > 3 ? 'ultimate'
        : state.difficulty >= 2 && actors.player.y < 0.58 && state.rally % 3 === 0 ? 'lob'
        : state.difficulty > 0 && state.rally % 5 === 4 ? 'slice' : 'flat';
      if (quality && (quality !== 'stretch' || cpuCanStretch)) hit('cpu', quality, { stroke, charged: false });
    }

    function slide(id = 'player') {
      if (state.phase !== 'rally' || controls[id].cooldown > 0) return false;
      const input = controls[id].move;
      const magnitude = Math.hypot(input.x, input.y);
      if (magnitude < 0.23) return false;
      controls[id].slide = { x: input.x / magnitude, y: input.y / magnitude };
      controls[id].cooldown = 1.08;
      actors[id].dash = 0.17;
      if (state.ball.hitter !== teamOf(id)) actors[id].energy = Math.min(100, actors[id].energy + 8);
      emit('slide', { by: id, x: actors[id].x, y: actors[id].y });
      return true;
    }

    function tickSwing(id, dt) {
      const command = controls[id];
      if (command.window <= 0) return;
      const { shot } = command;
      const actor = actors[id];
      const ball = state.ball;
      const returning = ball.hitter !== teamOf(id);
      const allowVolley = ['flat', 'volley', 'ultimate'].includes(shot.stroke);
      if (returning && !(shot.stroke === 'volley' && ball.bounced)) {
        const quality = contactQuality(actor, ball, teamOf(id), allowVolley);
        if (quality) {
          command.window = 0;
          if (doubles && ball.stroke === 'serve' && id !== state.receiver) point(ball.hitter, 'wrongReceiver');
          else if (shot.stroke !== 'ultimate' || actor.energy === 100) hit(id, quality, shot);
          return;
        }
      }
      command.window -= dt;
      if (command.window <= 0 && returning) {
        const advice = allowVolley && Math.abs(actor.y) < 0.56 && ball.stroke !== 'serve'
          ? '等球过网，靠近再截击' : '等球弹地再挥拍';
        const volleyAdvice = ball.stroke === 'serve' ? '接发要等球弹地' : '截击要在网前迎球';
        show(shot.stroke === 'volley' ? volleyAdvice : ball.bounced ? '靠近来球再挥拍' : advice, 'normal', id);
      }
    }

    function step(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      dt = Math.min(dt, 0.05);
      state.time += dt;
      for (const id of seats) {
        actors[id].swing = Math.max(0, actors[id].swing - dt);
        controls[id].cooldown = Math.max(0, controls[id].cooldown - dt);
      }
      if (state.feedback && state.time >= state.feedback.until) state.feedback = null;
      if (state.phase === 'point') {
        state.timer -= dt;
        if (state.timer <= 0) {
          if (state.winner) {
            state.phase = 'result';
            emit('result', { winner: state.winner });
          } else {
            if (!state.match) state.server = other(state.server);
            prepareServe();
          }
        }
        return;
      }
      if (state.phase !== 'serve' && state.phase !== 'rally') return;
      for (const id of seats) {
        if (!human && id === 'cpu') continue;
        const control = controls[id];
        moveActor(id, control.move.x, control.move.y, dt);
        if (control.holding) control.hold = Math.min(control.hold + dt, 1);
      }
      if (state.phase === 'serve') {
        if (!human && state.server === 'cpu') {
          state.timer -= dt;
          if (state.timer <= 0) {
            if (practice) feedBall();
            else serve('cpu');
          }
        }
        return;
      }
      tickBall(dt);
      if (state.phase !== 'rally') return;
      const returning = other(state.ball.hitter);
      for (const id of seats) {
        if (teamOf(id) === returning && (human || id === 'player')) tickSwing(id, dt);
        if (state.phase !== 'rally' || state.ball.hitter === returning) break;
      }
      if (!human && !practice && state.phase === 'rally') tickCpu(dt);
    }

    function setMove(x, y, id = 'player') {
      const magnitude = Math.max(1, Math.hypot(x, y));
      controls[id].move = { x: x / magnitude, y: y / magnitude };
    }

    function setAim(x, y, id = 'player') {
      controls[id].aim = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
    }

    function selectStroke(stroke, id = 'player') {
      if (controls[id].holding && Object.prototype.hasOwnProperty.call(SHOT_NAMES, stroke)
        && (stroke !== 'ultimate' || actors[id].energy === 100)) controls[id].stroke = stroke;
    }

    function beginSwing(stroke = 'flat', id = 'player') {
      const command = controls[id];
      if (command.holding || (state.phase !== 'serve' && state.phase !== 'rally')) return false;
      const serveSkill = stroke === 'ultimate' && actors[id].look === 'tiechuan';
      if (state.phase === 'serve' && (state.servingActor !== id || stroke !== 'flat' && !serveSkill)) return false;
      if (stroke === 'ultimate' && actors[id].energy < 100) { show('能量未满', 'normal', id); return false; }
      command.holding = true;
      command.hold = 0;
      selectStroke(stroke, id);
      return true;
    }

    function releaseSwing(id = 'player') {
      const command = controls[id];
      if (!command.holding) return;
      const { stroke, aim } = command;
      command.holding = false;
      if (state.phase === 'serve' && state.servingActor === id) serve(id, aim, stroke === 'ultimate' && actors[id].look === 'tiechuan');
      else if (state.phase === 'rally' && state.ball.hitter !== teamOf(id) && command.window <= 0) {
        command.shot = { aim: { ...aim }, charged: command.hold >= CHARGE_TIME, stroke };
        command.window = 0.17;
        const pose = stroke === 'ultimate' ? FINISHERS[actors[id].look].stroke : stroke;
        animateSwing(actors[id], pose, ballPosition(state.ball, state.ball.age + 0.045));
        emit('swing', { by: id, stroke });
      }
      command.hold = 0;
      command.stroke = 'flat';
    }

    return {
      state, start, equip, setBackhand, chooseCourt, returnToTitle, step, setMove, setAim, selectStroke, beginSwing, releaseSwing, cancelSwing, slide,
      takeEvents: () => events.splice(0),
      playerContact: (id = 'player') => state.ball && state.ball.hitter !== teamOf(id)
        ? contactQuality(actors[id], state.ball, teamOf(id), true) : null,
      controlStatus(id) {
        const { holding, hold, stroke, perfects } = controls[id];
        return { holding, hold, stroke, perfects };
      }
    };
  }

  const tennis = { createGame, ballPosition, contactQuality, swingForm, CHARGE_TIME, NET_HEIGHT, WIN_SCORE, COURTS, STROKES, SHOT_NAMES, FINISHERS, FIGHTERS };
  if (commonJS) module.exports = tennis;
  else globalThis.FlashTennis = tennis;
}());
