(function () {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { ROSTERS, teamOf } = commonJS ? require('./match-rules.js') : globalThis.FlashRules;
  const { contactQuality } = commonJS ? require('./tennis.js') : globalThis.FlashTennis;
  const other = id => id === 'player' ? 'cpu' : 'player';

  function orient(frame, seat) {
    const source = frame.state;
    const team = teamOf(seat);
    const rotate = Math.sign(source.actors[seat].y);
    const teamValue = value => value && (value === team ? 'player' : 'cpu');
    const score = value => ({ player: value[team], cpu: value[other(team)] });
    const coords = value => value && { ...value, x: value.x * rotate, y: value.y * rotate };
    const partners = ROSTERS[team];
    const rivals = ROSTERS[other(team)];
    const roles = { [seat]: 'player', [rivals[0]]: 'cpu' };
    if (source.doubles) {
      roles[partners.find(id => id !== seat)] = 'partner';
      roles[rivals[1]] = 'rival';
    }
    const actors = {};
    for (const [id, actor] of Object.entries(source.actors)) {
      actors[roles[id]] = { ...coords(actor), vx: actor.vx * rotate, vy: actor.vy * rotate, direction: actor.direction * rotate };
    }
    const ball = source.ball && { ...source.ball, from: coords(source.ball.from), to: coords(source.ball.to),
      rebound: coords(source.ball.rebound), hitter: teamValue(source.ball.hitter) };
    const point = source.point && { ...source.point, winner: teamValue(source.point.winner), loser: teamValue(source.point.loser) };
    const match = { ...source.match, points: score(source.match.points), games: score(source.match.games),
      sets: score(source.match.sets), completed: source.match.completed.map(score) };
    const state = { ...source, ...frame.controls[seat], actors, ball, point, match,
      score: score(source.score), winner: teamValue(source.winner), server: teamValue(source.server),
      servingActor: roles[source.servingActor], receiver: roles[source.receiver], paused: frame.paused,
      ready: frame.ready, players: frame.players };
    const events = frame.events.map(event => {
      const value = { ...event, winner: teamValue(event.winner), side: teamValue(event.side), local: event.by === seat };
      if (Number.isFinite(event.vx)) { value.vx *= rotate; value.vy *= rotate; }
      return Number.isFinite(event.x) ? coords(value) : value;
    });
    return { state, events, rotate };
  }

  function onlineGame(seat, send, leave) {
    const events = [];
    let stick = { x: 0, y: 0, dirty: false };
    let aim = { x: 0, y: 0 };
    let state;
    let desired;
    let rotation;
    let held = null;
    let elapsed = 0;
    let hold = 0;

    function input(action, extra = {}) { send({ type: 'input', action, ...extra }); }

    function transmitMove() {
      if (!stick.dirty) return;
      input('move', { x: stick.x, y: stick.y });
      stick.dirty = false;
    }

    function receive(frame) {
      const snap = orient(frame, seat);
      const previous = state;
      const canSmooth = previous && rotation === snap.rotate && !snap.state.paused && previous.phase === snap.state.phase;
      if (!canSmooth) { held = null; hold = 0; }
      if (previous && (rotation !== snap.rotate || (previous.paused && !snap.state.paused))) stick.dirty = true;
      rotation = snap.rotate;
      state = snap.state;
      state.hold = hold;
      state.holding = Boolean(held);
      state.stroke = held || 'flat';
      desired = {};
      for (const [role, actor] of Object.entries(state.actors)) {
        desired[role] = { x: actor.x, y: actor.y };
        if (canSmooth && Math.hypot(previous.actors[role].x - actor.x, previous.actors[role].y - actor.y) < 0.42) {
          actor.x = previous.actors[role].x;
          actor.y = previous.actors[role].y;
        }
      }
      events.push(...snap.events);
    }

    function step(dt) {
      if (!state || state.paused) return;
      elapsed += dt;
      if (elapsed >= 1 / 30) { elapsed = 0; transmitMove(); }
      if (held) state.hold = hold = Math.min(1, hold + dt);
      const ease = Math.min(1, dt * 38);
      for (const [id, actor] of Object.entries(state.actors)) {
        actor.x += (desired[id].x - actor.x) * ease;
        actor.y += (desired[id].y - actor.y) * ease;
      }
      if (state.ball) state.ball.age = Math.min(state.ball.duration, state.ball.age + dt);
    }

    function setMove(x, y) {
      if (Math.abs(stick.x - x) < 0.012 && Math.abs(stick.y - y) < 0.012 && (x || y)) return;
      if (x !== stick.x || y !== stick.y) stick = { x, y, dirty: true };
      if (!x && !y) transmitMove();
    }

    function beginSwing(stroke = 'flat') {
      if (!state || state.paused || held || (state.phase !== 'rally' && (state.phase !== 'serve' || state.servingActor !== 'player'))) return false;
      if (stroke === 'ultimate' && state.actors.player.energy < 100) return false;
      held = stroke;
      state.holding = true;
      state.stroke = stroke;
      input('press', { stroke });
      return true;
    }

    function finish(cancel) {
      if (!held) return;
      input(cancel ? 'cancel' : 'release', cancel ? {} : { stroke: held, x: aim.x, y: aim.y });
      held = null;
      hold = 0;
      state.holding = false;
      state.hold = 0;
      state.stroke = 'flat';
    }

    return {
      get state() { return state; },
      start: () => send({ type: 'ready' }), returnToTitle: leave, chooseCourt: () => false,
      step, setMove, beginSwing, receive,
      setAim(x, y) { aim = { x, y }; },
      setBackhand(kind) { input('backhand', { kind }); },
      selectStroke(stroke) { if (held) state.stroke = held = stroke; },
      releaseSwing: () => finish(false), cancelSwing: () => finish(true),
      slide() { transmitMove(); input('slide'); },
      takeEvents: () => events.splice(0),
      playerContact: () => state.ball?.hitter === 'cpu' && (!state.doubles || state.ball.stroke !== 'serve' || state.receiver === 'player')
        ? contactQuality(state.actors.player, state.ball, 'player', true) : null
    };
  }

  function createOnline(connect) {
    let connection;
    let token;
    let game;
    let pending;
    let reconnectUntil = 0;
    let retry;
    let opening;
    const status = { mode: 'idle', available: Boolean(connect) };

    function send(message) { if (connection?.ready) connection.socket.send(JSON.stringify(message)); }

    function clearConnection() {
      clearTimeout(retry);
      clearTimeout(opening);
      const current = connection;
      connection = null;
      current?.socket?.close();
    }

    function leave() {
      send({ type: 'leave' });
      clearConnection();
      game = null;
      token = null;
      pending = null;
      reconnectUntil = 0;
      Object.assign(status, { mode: 'idle', message: '', code: '', count: 0, need: 0, chat: null });
    }

    function dropped(current) {
      if (connection !== current) return;
      clearConnection();
      if (token) {
        if (!reconnectUntil) reconnectUntil = Date.now() + 10800;
        if (reconnectUntil > Date.now()) {
          status.mode = 'reconnecting';
          if (game) game.state.paused = true;
          retry = setTimeout(open, 650);
          return;
        }
      }
      leave();
      Object.assign(status, { mode: 'error', message: '连接不到比赛服务器' });
    }

    function open() {
      const current = { socket: null, ready: false };
      connection = current;
      opening = setTimeout(() => dropped(current), 5000);
      try {
        current.socket = connect({
          open() {
            if (connection !== current) return;
            clearTimeout(opening);
            current.ready = true;
            send(token ? { type: 'resume', token } : pending);
          },
          message(data) {
            if (connection !== current) return;
            let message;
            try { message = JSON.parse(data); } catch (_) { return; }
            if (message.type === 'queued') {
              Object.assign(status, { mode: 'queued', queue: message.mode, count: message.count, need: message.need });
            } else if (message.type === 'room') {
              Object.assign(status, { mode: 'room', queue: message.mode, code: message.code,
                court: message.court, count: message.count, need: message.need });
            } else if (message.type === 'matched') {
              token = message.token;
              reconnectUntil = 0;
              game = onlineGame(message.seat, send, leave);
              game.receive(message.frame);
              status.mode = 'active';
              status.chat = null;
            } else if (message.type === 'frame') game?.receive(message);
            else if (message.type === 'chat') status.chat = { name: message.name, text: message.text, mine: message.mine, at: Date.now() };
            else if (message.type === 'ended') {
              leave();
              Object.assign(status, { mode: 'error', message: message.reason });
            }
          },
          close: () => dropped(current), error: () => dropped(current)
        });
      } catch (_) { dropped(current); }
    }

    function request(message) {
      if (!status.available || connection || token) return;
      pending = message;
      Object.assign(status, { mode: 'joining', queue: message.mode, action: message.type, message: '' });
      open();
    }

    return { status, leave, queue: (mode, court, gear) => request({ type: 'queue', mode, court, gear }),
      createRoom: (mode, court, gear) => request({ type: 'createRoom', mode, court, gear }),
      joinRoom: (code, gear) => request({ type: 'joinRoom', code, gear }), chat: key => send({ type: 'chat', key }), get game() { return game; } };
  }

  if (commonJS) module.exports = { createOnline, orient };
  else globalThis.FlashOnline = { createOnline };
}());
