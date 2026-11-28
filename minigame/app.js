(function () {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { createGame, ballPosition, FINISHERS, SHOT_NAMES } = commonJS ? require('./tennis.js') : globalThis.FlashTennis;
  const { createOnline } = commonJS ? require('./online.js') : globalThis.FlashOnline;
  const { IDS, ROSTER, TOUR, appearance, createProfile } = commonJS ? require('./club.js') : globalThis.FlashClub;
  const { WIDE, drawHub } = commonJS ? require('./hub.js') : globalThis.FlashHub;
  const view = commonJS ? require('./view.js') : globalThis.FlashView;
  const { WIDTH, HEIGHT, ACTION, AUDIO, PAD, SHOT_BUTTONS, COURT_CARDS, RESULT_HOME, SLIDE, ARENA,
    HOME_BUTTON, LOBBY_PRIMARY, LOBBY_SECONDARY, LOBBY_CANCEL, ROOM_JOIN, ROOM_KEYS, ROOM_CHAT, MATCH_CHAT, GRIP,
    draw, scenery, arenaScenery, arenaSkyShade } = view;
  const TICK = 1 / 120;
  const RECORD = 'flash-tennis.best.v1';
  const MUTE = 'flash-tennis.mute.v1';
  const DAILY_RECORD = 'flash-tennis.daily.v1';
  const PROFILE = 'flash-tennis.profile.v1';
  const directions = {
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1]
  };
  const shotKeys = { Space: 'flat', KeyJ: 'flat', KeyK: 'slice', KeyL: 'lob', KeyI: 'volley', KeyF: 'flat', KeyU: 'ultimate' };
  const courtKeys = { Digit1: 'hard', Digit2: 'clay', Digit3: 'grass' };
  const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const limit = (value, range = 1) => Math.max(-range, Math.min(range, value));
  const unit = (x, y) => {
    const max = Math.max(1, Math.hypot(x, y));
    return { x: x / max, y: y / max };
  };

  function boot(environment) {
    const { canvas, frameRequest, read, write, play } = environment;
    const ctx = canvas.getContext('2d');
    const scene = environment.createLayer?.(WIDTH * 2, HEIGHT * 2);
    const layerCtx = scene?.getContext('2d');
    if (layerCtx) layerCtx.scale(2, 2);
    const offline = createGame({ standard: true, best: read(RECORD), saveBest: best => write(RECORD, best) });
    const online = createOnline(environment.connect);
    const profile = createProfile(read(PROFILE), value => write(PROFILE, value));
    const hub = { page: 'entry', pageAt: 0, fromEntry: false, profile: profile.p, art: {}, loaded: 0,
      preview: profile.p.look, previewRacket: profile.p.racket, available: online.status.available, date: dateKey() };
    let hubHits = [];
    let dailyGame = null;
    let practiceGame = null;
    let careerGame = null;
    let careerStage = -1;
    let lastAwardedMatch = null;
    let game = offline;
    let lobby = null;
    const visual = { time: 0, particles: [], trail: [], input: { x: 0, y: 0 }, muted: read(MUTE) === true,
      scene, arena: null, arenaArt: null, cover: null, lobby: null, daily: null, dailyComplete: false, hub, wideMatch: false, chat: null,
      introAt: null, resultAt: null };
    environment.loadCover?.(cover => { visual.cover = cover; });
    let arenaLayerCtx;
    let paintedArena;
    let lastOnlineMatch;
    environment.loadArtwork?.('arena.jpg', image => { visual.arenaArt = image; paintedArena = null; });
    let artVersion = 0;
    loadRoster();
    const keys = new Set();
    let stick = null;
    let swing = null;
    let shotKey = null;
    let paintedCourt = null;
    let offset = { x: 0, y: 0, scale: 1, dpr: 1, w: WIDTH, h: HEIGHT, width: WIDTH, height: HEIGHT, wide: false };
    let last = null;
    let remainder = 0;
    let paused = false;
    let nextTrailAt = 0;
    let checkedDaily = 0;

    function dateKey() {
      const date = new Date();
      return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    }

    function loadRoster() {
      const version = ++artVersion;
      hub.loaded = 0;
      for (const id of IDS) {
        if (environment.loadArtwork) environment.loadArtwork(`${ROSTER[id].art}.jpg`, image => {
          if (version !== artVersion) return;
          hub.art[id] = image || hub.art[id];
          hub.loaded += 1;
        });
        else hub.loaded += 1;
      }
    }

    function startDaily() {
      const date = dateKey();
      const strokes = ['slice', 'lob', 'flat'];
      const stroke = strokes[date % strokes.length];
      dailyGame = createGame();
      dailyGame.equip(appearance(profile.p));
      dailyGame.chooseCourt(COURT_CARDS[date % COURT_CARDS.length].id);
      visual.daily = { date, stroke, label: SHOT_NAMES[stroke], hits: 0, cleared: false };
      dailyGame.start();
    }

    function syncMode() {
      const active = online.game || dailyGame || practiceGame || careerGame || offline;
      if (active !== game) {
        game = active;
        visual.trail.length = 0;
        visual.particles.length = 0;
        visual.introAt = visual.resultAt = null;
        resetInput();
      }
      visual.lobby = online.game ? null : lobby;
      if (game.state.phase === 'title') {
        const date = dateKey();
        if (date !== checkedDaily) { checkedDaily = date; hub.date = date; visual.dailyComplete = read(DAILY_RECORD) === date; }
      }
    }

    function sound(name) {
      if (!visual.muted) play(name);
    }

    function resize({ width, height, pixelRatio = 1, top = 0, bottom = 0, left = 0, right = 0 }) {
      const dpr = Math.max(1, Math.min(pixelRatio, 2.5));
      const safeHeight = Math.max(1, height - top - bottom);
      const safeWidth = Math.max(1, width - left - right);
      const wide = width >= height * 1.34;
      const layout = wide ? WIDE : { width: WIDTH, height: HEIGHT };
      const scale = Math.min(safeWidth / layout.width, safeHeight / layout.height);
      if (wide !== offset.wide) { resetInput(); hubHits = []; }
      offset = { ...layout, wide, scale, dpr, x: left + (safeWidth - layout.width * scale) / 2,
        y: top + (safeHeight - layout.height * scale) / 2, w: width, h: height };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    function position(x, y) {
      return { x: (x - offset.x) / offset.scale, y: (y - offset.y) / offset.scale };
    }

    function matchBoard() {
      if (offset.wide && visual.lobby) return { x: (WIDE.width - WIDTH * 0.76) / 2, y: 10, scale: 0.76, wide: false };
      return { x: 0, y: 0, scale: 1, wide: offset.wide };
    }

    function boardPoint(point, board) {
      return { x: (point.x - board.x) / board.scale, y: (point.y - board.y) / board.scale };
    }

    function applyInput() {
      let x = stick?.dx || 0;
      let y = stick?.dy || 0;
      for (const key of keys) {
        x += directions[key][0];
        y += directions[key][1];
      }
      visual.input = unit(x, y);
      if (Math.hypot(x, y) > 0.12) visual.introAt = null;
      game.setMove(visual.input.x, visual.input.y);
      const swiped = swing && Math.hypot(swing.dx, swing.dy) >= 0.24;
      const flicked = swiped && swing.stroke === 'flat' && game.state.phase === 'rally'
        && Math.abs(swing.dy) >= 0.55 && Math.abs(swing.dy) > Math.abs(swing.dx) * 1.08;
      if (swing) game.selectStroke(flicked ? (swing.dy < 0 ? 'lob' : 'slice') : swing.stroke);
      game.setAim(swiped ? swing.dx : limit(x), swiped ? (flicked ? 0 : swing.dy) : limit(y));
    }

    function selectMode(id) {
      const gear = appearance(profile.p);
      if (id === 'practice') {
        practiceGame = createGame({ practice: true });
        practiceGame.chooseCourt(offline.state.court);
        practiceGame.equip(gear);
        practiceGame.start();
      } else if (id === 'daily') startDaily();
      else if (id === 'cpu') { offline.equip(gear); offline.start(); }
      else lobby = { page: id, code: '', status: online.status };
      syncMode();
      sound('click');
    }

    function startTour(index) {
      if (!TOUR[index] || index > profile.p.tour) return;
      const stage = TOUR[index];
      careerStage = index;
      careerGame = createGame();
      careerGame.chooseCourt(stage.court);
      careerGame.equip(appearance(profile.p));
      careerGame.equip({ look: stage.rival }, 'cpu');
      careerGame.start();
      syncMode();
    }

    function page(id) {
      hub.fromEntry = hub.page === 'entry' || hub.fromEntry;
      hub.page = id;
      hub.pageAt = visual.time;
      hubHits = [];
      hub.toast = null;
      if (id === 'roster') {
        hub.preview = profile.p.look;
        hub.previewRacket = profile.p.racket;
        hub.switched = visual.time;
        hub.showModel = true;
        hub.demoAt = null;
      }
    }

    function mute() {
      visual.muted = !visual.muted;
      write(MUTE, visual.muted);
    }

    function menuAction({ id, value }) {
      switch (id) {
        case 'enter': page('loading'); hub.fromEntry = false; break;
        case 'finishLoading': if (hub.loaded === IDS.length) page('home'); break;
        case 'back': page(hub.fromEntry ? 'entry' : 'home'); hub.fromEntry = false; break;
        case 'exit': page('entry'); hub.fromEntry = false; break;
        case 'page': page(value); break;
        case 'preview': hub.preview = value; hub.switched = visual.time; hub.demoAt = null; break;
        case 'previewRacket': hub.previewRacket = value; break;
        case 'previewStyle': hub.showModel = !hub.showModel; hub.demoAt = null; break;
        case 'previewSwing': hub.demoAt = visual.time; break;
        case 'confirm': profile.select(hub.preview, hub.previewRacket); page('home'); break;
        case 'mute': mute(); break;
        case 'backhand': toggleBackhand(); return;
        case 'refresh': loadRoster(); page('loading'); break;
        case 'court': offline.chooseCourt(value); break;
        case 'mode': selectMode(value); return;
        case 'tour': startTour(value); break;
        case 'queue':
        case 'create': {
          selectMode(value);
          const send = id === 'queue' ? online.queue : online.createRoom;
          send(value, offline.state.court, appearance(profile.p));
          return;
        }
        case 'claim': if (profile.claim(value)) hub.toast = { label: '奖励已领取', until: visual.time + 2.1 }; break;
        case 'sign': if (profile.sign(hub.date)) hub.toast = { label: '签到成功', until: visual.time + 2.1 }; break;
        case 'equip': if (profile.unlock(value.kind, value.id)) hub.toast = { label: '已装备', until: visual.time + 2.1 }; break;
      }
      sound('click');
    }

    function toggleBackhand() {
      if (game.state.paused) return;
      const kind = profile.p.backhand === 'single' ? 'double' : 'single';
      profile.setBackhand(kind);
      if (game.state.phase !== 'title') game.setBackhand(kind);
      sound('click');
    }

    function enterRoomKey(key) {
      if (lobby.status.mode === 'error') online.leave();
      if (key === '删除') lobby.code = lobby.code.slice(0, -1);
      else if (key === '清空') lobby.code = '';
      else if (lobby.code.length < 6) lobby.code += key;
      sound('click');
    }

    function lobbyInput(p) {
      const { page, code, status } = lobby;
      if (!status.available) return;
      if (status.mode !== 'idle' && status.mode !== 'error') {
        if (inside(p, LOBBY_CANCEL)) { online.leave(); sound('click'); }
        if (status.mode === 'room' && inside(p, ROOM_CHAT)) { online.chat('ready'); sound('click'); }
      } else if (page === 'join') {
        const key = ROOM_KEYS.find(item => inside(p, item));
        if (key) enterRoomKey(key.key);
        else if (code.length === 6 && inside(p, ROOM_JOIN)) { online.joinRoom(code, appearance(profile.p)); sound('click'); }
      } else if (inside(p, LOBBY_PRIMARY) || page !== 'ranked' && inside(p, LOBBY_SECONDARY)) {
        const request = inside(p, LOBBY_PRIMARY) ? online.queue : online.createRoom;
        request(page, offline.state.court, appearance(profile.p));
        sound('click');
      }
    }

    function pointerDown(id, x, y) {
      syncMode();
      const stage = position(x, y);
      const phase = game.state.phase;
      if (phase === 'title' && !visual.lobby) {
        const item = hubHits.find(rect => inside(stage, rect));
        if (item) menuAction(item);
        return;
      }
      const board = matchBoard();
      const p = boardPoint(stage, board);
      if (inside(p, board.wide ? ARENA.audio : AUDIO)) {
        mute();
        if (!visual.muted) sound('click');
        return;
      }
      const resultHome = board.wide ? ARENA.resultHome : RESULT_HOME;
      if (inside(p, board.wide ? ARENA.home : HOME_BUTTON) || phase === 'result' && inside(p, resultHome)) {
        backToCover();
        sound('click');
        return;
      }
      if (visual.lobby) { lobbyInput(p); return; }
      if (phase === 'result') {
        if (inside(p, board.wide ? ARENA.action : ACTION)) {
          if (dailyGame) startDaily();
          else game.start();
          sound('click');
        }
        return;
      }
      if (inside(p, board.wide ? ARENA.grip : GRIP)) { toggleBackhand(); return; }
      if (game.state.online && inside(p, board.wide ? ARENA.chat : MATCH_CHAT)) { online.chat('good'); sound('click'); return; }
      const { pad, shots, slide } = board.wide ? ARENA : { pad: PAD, shots: SHOT_BUTTONS, slide: SLIDE };
      if (phase === 'rally' && inside(stage, slide)) {
        game.slide();
      } else if (!stick && Math.hypot(stage.x - pad.x, stage.y - pad.y) <= pad.radius + 18) {
        stick = { id, ...stage, dx: 0, dy: 0 };
      } else if (!swing && !shotKey) {
        const button = Object.entries(shots).find(([, item]) => Math.hypot(stage.x - item.x, stage.y - item.y) <= item.radius + 6);
        const activeStroke = button && allowedStroke(button[0]) ? button[0] : null;
        const inGestureArea = phase === 'rally' && (board.wide ? stage.x > 857 && stage.y >= 393 && stage.y < 603
          : p.x > 214 && p.x <= WIDTH && p.y >= 560 && p.y < 788);
        const stroke = activeStroke || (inGestureArea ? 'flat' : null);
        if (stroke && game.beginSwing(stroke)) swing = { id, ...stage, dx: 0, dy: 0, stroke };
      }
      applyInput();
    }

    function allowedStroke(stroke) {
      const { phase, actors } = game.state;
      return phase !== 'serve' || stroke === 'flat' || stroke === 'ultimate' && actors.player.look === 'tiechuan';
    }

    function pointerMove(id, x, y) {
      const p = position(x, y);
      if (stick?.id === id) {
        const move = unit((p.x - stick.x) / 38, (p.y - stick.y) / 38);
        stick.dx = move.x;
        stick.dy = move.y;
      }
      if (swing?.id === id) {
        swing.dx = limit((p.x - swing.x) / 36);
        swing.dy = limit((p.y - swing.y) / 36);
      }
      applyInput();
    }

    function pointerUp(id, x, y, canceled = false) {
      if (!canceled) pointerMove(id, x, y);
      if (swing?.id === id) {
        if (canceled) game.cancelSwing();
        else game.releaseSwing();
        swing = null;
      }
      if (stick?.id === id) stick = null;
      applyInput();
    }

    function keyDown(code, repeat = false) {
      syncMode();
      if (visual.lobby) {
        if (code === 'Escape') { backToCover(); sound('click'); return true; }
        const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
        if (!repeat && online.status.available && ['idle', 'error'].includes(online.status.mode)) {
          if (lobby.page === 'join') {
            if (digit) enterRoomKey(digit);
            if (code === 'Backspace') enterRoomKey('删除');
            if (code === 'Enter' && lobby.code.length === 6) online.joinRoom(lobby.code, appearance(profile.p));
          } else {
            if (lobby.page !== 'ranked' && (digit === '1' || digit === '2')) selectMode(digit === '1' ? 'singles' : 'doubles');
            if (code === 'Enter') online.queue(lobby.page, offline.state.court, appearance(profile.p));
          }
        }
        return Boolean(digit || code === 'Enter' || code === 'Backspace');
      }
      if (game.state.phase === 'title') {
        if (repeat) return false;
        if (hub.page === 'entry' && (code === 'Enter' || code === 'Space')) menuAction({ id: 'enter' });
        else if (hub.page === 'loading' && (code === 'Enter' || code === 'Space')) menuAction({ id: 'finishLoading' });
        else if (hub.page === 'roster' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
          const index = IDS.indexOf(hub.preview) + (code === 'ArrowLeft' ? -1 : 1);
          menuAction({ id: 'preview', value: IDS[(index + IDS.length) % IDS.length] });
        } else if (hub.page === 'roster' && code === 'Enter') menuAction({ id: 'confirm' });
        else if (code === 'Escape' && !['entry', 'loading', 'home'].includes(hub.page)) menuAction({ id: 'back' });
        else if (hub.page !== 'home') return false;
        else if (code === 'Enter' || code === 'Space') selectMode('cpu');
        else if (code === 'KeyP' || code === 'KeyG') selectMode(code === 'KeyP' ? 'practice' : 'daily');
        else if (code === 'KeyM' || code === 'KeyR') page(code === 'KeyM' ? 'network' : 'roster');
        else if (courtKeys[code]) menuAction({ id: 'court', value: courtKeys[code] });
        else return false;
        return true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        if (!repeat) game.slide();
        return true;
      }
      if (code === 'KeyB' && game.state.phase !== 'result') {
        if (!repeat) toggleBackhand();
        return true;
      }
      if (directions[code]) {
        keys.add(code);
        applyInput();
        return true;
      }
      const { phase } = game.state;
      if (code === 'Enter' || shotKeys[code] || code === 'Escape' || courtKeys[code]) {
        if (repeat) return true;
        if (phase === 'result' && (code === 'Enter' || code === 'Space')) {
          if (dailyGame) startDaily();
          else game.start();
          sound('click');
        } else if (code === 'Escape') {
          backToCover();
          sound('click');
        } else if (shotKeys[code] && !shotKey && !swing
          && (code !== 'KeyF' || phase === 'serve') && allowedStroke(shotKeys[code])) {
          if (game.beginSwing(shotKeys[code])) shotKey = code;
        }
        return true;
      }
      return false;
    }

    function keyUp(code) {
      if (shotKeys[code]) {
        if (shotKey === code) {
          game.releaseSwing();
          shotKey = null;
        }
        return true;
      }
      if (!directions[code]) return false;
      keys.delete(code);
      applyInput();
      return true;
    }

    function suspend(isHidden) {
      paused = isHidden;
      last = null;
      remainder = 0;
      resetInput();
    }

    function resetInput() {
      stick = null;
      swing = null;
      shotKey = null;
      keys.clear();
      game.cancelSwing();
      applyInput();
    }

    function backToCover() {
      resetInput();
      visual.trail.length = 0;
      visual.particles.length = 0;
      visual.introAt = visual.resultAt = null;
      if (lobby) { online.leave(); lobby = null; }
      else if (dailyGame) { dailyGame = null; visual.daily = null; }
      else if (practiceGame) practiceGame = null;
      else if (careerGame) { careerGame = null; careerStage = -1; }
      else game.returnToTitle();
      page('home');
      syncMode();
    }

    function feedBack(event) {
      if (event.type === 'start') {
        visual.introAt = visual.time;
        visual.resultAt = null;
      }
      if (event.type === 'hit') {
        visual.introAt = null;
        visual.trail.length = 0;
        sound(event.quality === 'power' || event.quality === 'ultimate' ? 'power' : event.quality === 'perfect' ? 'perfect' : 'hit');
        if (game.state.online ? event.local : event.by === 'player') environment.impact?.(event.quality);
        if (visual.daily && event.side === 'player' && event.stroke === visual.daily.stroke) visual.daily.hits += 1;
      } else if (event.type === 'net') sound('hit');
      else if (event.type === 'bounce') sound('bounce');
      else if (event.type === 'point') sound(event.winner === 'player' ? 'score' : 'miss');
      else if (event.type === 'result' && event.winner === 'player') sound('perfect');
      if (event.type === 'result' && visual.daily) {
        visual.daily.cleared = event.winner === 'player' && visual.daily.hits >= 2;
        if (visual.daily.cleared) {
          write(DAILY_RECORD, visual.daily.date);
          visual.dailyComplete = true;
        }
      }
      if (event.type === 'point' && practiceGame && event.winner === 'player') profile.returnBall();
      if (event.type === 'result' && !game.state.online) profile.finish(event.winner === 'player', careerStage);

      if (event.type === 'bounce' || event.type === 'net' || event.type === 'hit' || event.type === 'slide') {
        const large = event.quality === 'power' || event.quality === 'perfect' || event.quality === 'ultimate';
        const dye = event.court === 'clay' ? '#ffbf94' : event.court === 'grass' ? '#c9f68d'
          : SHOT_BUTTONS[event.stroke]?.color || '#ecfff4';
        visual.particles.push({ ...event, time: visual.time,
          life: event.type === 'bounce' || event.type === 'slide' || large ? 0.42 : 0.24,
          color: FINISHERS[event.finisher]?.color || (large ? '#eaff8c' : event.form === 'single' ? '#fff0be'
            : event.form === 'double' ? '#bbf4ff' : dye) });
      }
      environment.onEvent?.(event, game.state);
    }

    function drawStage() {
      if (game.state.phase === 'title' && !visual.lobby) {
        if (hub.page === 'loading' && hub.loaded === IDS.length && visual.time - hub.pageAt >= 1.35) page('home');
        hubHits = drawHub(ctx, game, visual, offset.wide);
        return;
      }
      const board = matchBoard();
      visual.wideMatch = board.wide;
      const chat = online.status.chat;
      visual.chat = chat && Date.now() - chat.at < 6400 ? chat : null;
      if (!offset.wide || board.wide) { draw(ctx, game, visual); return; }
      const floor = ctx.createLinearGradient(0, 0, WIDE.width, WIDE.height);
      floor.addColorStop(0, '#18445a');
      floor.addColorStop(0.54, '#15304b');
      floor.addColorStop(1, '#112339');
      ctx.fillStyle = floor;
      ctx.fillRect(0, 0, WIDE.width, WIDE.height);
      ctx.save();
      ctx.translate(board.x, board.y);
      ctx.scale(board.scale, board.scale);
      ctx.beginPath(); ctx.rect(0, 0, WIDTH, HEIGHT); ctx.clip();
      draw(ctx, game, visual);
      ctx.restore();
    }

    function paintArenaMargins(x, y, scale, width) {
      const picture = visual.arena;
      if (!picture) return;
      const innerWidth = ARENA.width * scale;
      const innerHeight = ARENA.height * scale;
      const right = Math.max(0, width - x - innerWidth);
      for (const side of [-1, 1]) {
        const gap = side < 0 ? x : right;
        if (gap <= 1) continue;
        const seam = side < 0 ? x : x + innerWidth;
        const edge = seam + side * gap;
        const span = Math.min(picture.width, picture.width * gap / innerWidth);
        ctx.save();
        ctx.translate(seam, y);
        ctx.scale(-1, 1);
        ctx.drawImage(picture, side < 0 ? 0 : picture.width - span, 0, span, picture.height,
          side < 0 ? 0 : -gap, 0, gap, innerHeight);
        ctx.restore();
        const left = Math.min(seam, edge);
        arenaSkyShade(ctx, left, y, gap, scale);
        const shade = ctx.createLinearGradient(seam, 0, edge, 0);
        shade.addColorStop(0, '#10213200');
        shade.addColorStop(0.34, '#102132c0');
        shade.addColorStop(1, '#102132e8');
        ctx.fillStyle = shade;
        ctx.fillRect(left, y, gap, innerHeight);
      }
    }

    function frame(stamp) {
      frameRequest(frame);
      if (paused) return;
      syncMode();
      if (!Number.isFinite(stamp)) stamp = Date.now();
      const elapsed = last === null ? 0 : Math.max(0, Math.min((stamp - last) / 1000, 0.10));
      last = stamp;
      visual.time += elapsed;
      const { matchId, phase } = game.state;
      if (game.state.online && phase === 'serve' && matchId !== lastOnlineMatch) {
        lastOnlineMatch = matchId;
        visual.introAt = visual.time;
      }
      remainder += elapsed;
      while (remainder >= TICK) {
        game.step(TICK);
        remainder -= TICK;
      }
      for (const event of game.takeEvents()) feedBack(event);
      if (game.state.phase === 'result') visual.resultAt ??= visual.time;
      else visual.resultAt = null;
      if (game.state.online && game.state.phase === 'result' && game.state.matchId && game.state.matchId !== lastAwardedMatch) {
        lastAwardedMatch = game.state.matchId;
        profile.finish(game.state.winner === 'player', -1, Boolean(game.state.ranked));
      }
      const active = game.state.ball;
      if (active && visual.time >= nextTrailAt) {
        const point = ballPosition(active);
        visual.trail.push(point);
        if (visual.trail.length > 9) visual.trail.shift();
        nextTrailAt = visual.time + 1 / 90;
      }
      if (!active) visual.trail.length = 0;
      visual.particles = visual.particles.filter(item => visual.time - item.time < item.life);

      const sceneKey = `${game.state.court}:${game.state.doubles}`;
      if (offset.wide && !visual.lobby && game.state.phase !== 'title') {
        if (arenaLayerCtx === undefined) {
          visual.arena = environment.createLayer?.(ARENA.width * 1.5, ARENA.height * 1.5) || null;
          arenaLayerCtx = visual.arena?.getContext('2d') || null;
          if (!arenaLayerCtx) visual.arena = null;
          arenaLayerCtx?.scale(1.5, 1.5);
        }
        if (arenaLayerCtx && paintedArena !== sceneKey) {
          arenaScenery(arenaLayerCtx, game.state.court, game.state.doubles, visual.arenaArt);
          paintedArena = sceneKey;
        }
      } else if (layerCtx && paintedCourt !== sceneKey) {
        scenery(layerCtx, game.state.court, game.state.doubles);
        paintedCourt = sceneKey;
      }

      const { scale, dpr, x, y, w, h } = offset;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#101a2c';
      ctx.fillRect(0, 0, w, h);
      if (offset.wide && !visual.lobby && game.state.phase !== 'title') paintArenaMargins(x, y, scale, w);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * x, dpr * y);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, offset.width, offset.height);
      ctx.clip();
      drawStage();
      ctx.restore();
    }

    frameRequest(frame);
    return { resize, pointerDown, pointerMove, pointerUp, keyDown, keyUp, suspend };
  }

  if (commonJS) module.exports = { boot };
  else globalThis.FlashApp = { boot };
}());
