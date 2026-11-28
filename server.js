'use strict';

const { createServer } = require('node:http');
const { readFile, readdir } = require('node:fs/promises');
const { join } = require('node:path');
const { randomInt, randomUUID } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const { createGame, COURTS, SHOT_NAMES } = require('./minigame/tennis.js');
const { CHAT, ROSTER, appearance } = require('./minigame/club.js');

const STEP = 1 / 120;
const SNAPSHOT_EVERY = 4;
const RECONNECT_MS = 12000;
const SEATS = ['player', 'cpu', 'partner', 'rival'];
const MODES = { singles: 2, doubles: 4, ranked: 2 };
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const finiteAxes = (x, y) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 1 && Math.abs(y) <= 1;

async function createTennisServer({ random = Math.random } = {}) {
  const assets = new Map();
  const add = async (url, file, type) => assets.set(url, { bytes: await readFile(join(__dirname, file)), type });
  await add('/', 'preview.html', 'text/html; charset=utf-8');
  assets.set('/index.html', assets.get('/'));
  assets.set('/preview.html', assets.get('/'));
  for (const file of ['preview.js', ...['club', 'match-rules', 'online', 'tennis', 'players', 'view', 'hub', 'app'].map(name => `minigame/${name}.js`)]) {
    await add(`/${file}`, file, 'text/javascript; charset=utf-8');
  }
  await add('/minigame/art/lobby.jpg', 'minigame/art/lobby.jpg', 'image/jpeg');
  await add('/minigame/art/arena.jpg', 'minigame/art/arena.jpg', 'image/jpeg');
  for (const { art } of Object.values(ROSTER)) await add(`/minigame/art/${art}.jpg`, `minigame/art/${art}.jpg`, 'image/jpeg');
  for (const name of await readdir(join(__dirname, 'minigame/audio'))) {
    if (name.endsWith('.wav')) await add(`/minigame/audio/${name}`, `minigame/audio/${name}`, 'audio/wav');
  }
  const http = createServer((request, response) => {
    const path = (request.url || '/').split('?')[0];
    const validMethod = request.method === 'GET' || request.method === 'HEAD';
    const asset = validMethod && assets.get(path);
    if (!asset) { response.writeHead(validMethod ? 404 : 405); response.end(); return; }
    response.writeHead(200, { 'Content-Type': asset.type, 'Content-Length': asset.bytes.length,
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : asset.bytes);
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const queues = { singles: [], doubles: [], ranked: [] };
  const sessions = new Map();
  const rooms = new Set();
  const waitingRooms = new Map();

  http.on('upgrade', (request, socket, head) => {
    const origin = request.headers.origin;
    const host = request.headers.host;
    const allowed = !origin || origin === 'https://servicewechat.com' || origin === `https://${host}` || origin === `http://${host}`;
    if (request.url !== '/match-socket' || !allowed || sockets.clients.size >= 160) { socket.destroy(); return; }
    sockets.handleUpgrade(request, socket, head, connection => sockets.emit('connection', connection));
  });

  function send(peer, message) {
    if (peer.socket?.readyState !== WebSocket.OPEN) return;
    if (peer.socket.bufferedAmount > 64000) { peer.socket.terminate(); return; }
    peer.socket.send(JSON.stringify(message));
  }

  function notifyQueue(mode) {
    for (const peer of queues[mode]) send(peer, { type: 'queued', mode, count: queues[mode].length, need: MODES[mode] });
  }

  function removeQueue(peer) {
    if (!peer.mode) return;
    const mode = peer.mode;
    peer.mode = null;
    const position = queues[mode].indexOf(peer);
    if (position >= 0) queues[mode].splice(position, 1);
    notifyQueue(mode);
  }

  function snapshot(room, events = []) {
    const game = room.game;
    const connected = room.members.every(peer => peer.socket?.readyState === WebSocket.OPEN);
    const states = Object.fromEntries(room.members.map(peer => [peer.seat, game.controlStatus(peer.seat)]));
    return { type: 'frame', state: game.state, controls: states, events, paused: !connected,
      ready: room.members.filter(peer => peer.ready).length, players: room.members.length };
  }

  function newMatch(room) {
    room.game = createGame({ human: true, doubles: room.mode === 'doubles', firstTeam: room.firstTeam, random });
    room.game.state.ranked = room.mode === 'ranked';
    room.game.state.matchId = randomUUID();
    for (const peer of room.members) room.game.equip(peer.gear, peer.seat);
    room.game.chooseCourt(room.court);
    room.game.start();
    room.game.takeEvents();
    for (const peer of room.members) peer.ready = false;
  }

  function startRoom(members, mode, court) {
    const room = { members, mode, court, firstTeam: random() < 0.5 ? 'player' : 'cpu', ticks: 0 };
    for (let index = 0; index < members.length; index += 1) {
      const matched = members[index];
      matched.mode = null;
      matched.waiting = null;
      matched.room = room;
      matched.seat = SEATS[index];
      matched.token = randomUUID();
      sessions.set(matched.token, matched);
    }
    newMatch(room);
    rooms.add(room);
    const frame = snapshot(room);
    for (const matched of members) send(matched, { type: 'matched', token: matched.token, seat: matched.seat, frame });
  }

  function enqueue(peer, mode, court, gear) {
    if (peer.room || peer.waiting || !own(MODES, mode)) return;
    removeQueue(peer);
    peer.mode = mode;
    peer.gear = gear ? appearance(gear) : null;
    peer.court = own(COURTS, court) ? court : 'hard';
    queues[mode].push(peer);
    if (queues[mode].length === MODES[mode]) {
      const members = queues[mode].splice(0, MODES[mode]);
      startRoom(members, mode, members[0].court);
    }
    notifyQueue(mode);
  }

  function notifyWaiting(room) {
    for (const peer of room.members) send(peer, { type: 'room', mode: room.mode, code: room.code,
      court: room.court, count: room.members.length, need: MODES[room.mode] });
  }

  function createWaiting(peer, mode, court, gear) {
    if (peer.room || peer.waiting || !own(MODES, mode) || mode === 'ranked') return;
    removeQueue(peer);
    let code;
    do { code = String(randomInt(100000, 1000000)); } while (waitingRooms.has(code));
    const room = { code, mode, court: own(COURTS, court) ? court : 'hard', host: peer, members: [peer] };
    waitingRooms.set(code, room);
    peer.gear = gear ? appearance(gear) : null;
    peer.waiting = room;
    notifyWaiting(room);
  }

  function joinWaiting(peer, code, gear) {
    if (peer.room || peer.waiting) return;
    removeQueue(peer);
    const room = typeof code === 'string' && /^\d{6}$/.test(code) && waitingRooms.get(code);
    if (!room) { send(peer, { type: 'ended', reason: '房间不存在或比赛已开始' }); return; }
    peer.waiting = room;
    peer.gear = gear ? appearance(gear) : null;
    room.members.push(peer);
    if (room.members.length === MODES[room.mode]) {
      waitingRooms.delete(code);
      startRoom(room.members, room.mode, room.court);
    } else notifyWaiting(room);
  }

  function quickChat(peer, key) {
    const room = peer.waiting || peer.room;
    const now = Date.now();
    if (!room || !own(CHAT, key) || now - (peer.chatAt || 0) < 1200) return;
    peer.chatAt = now;
    const look = peer.gear?.look || peer.seat || 'player';
    for (const member of room.members) send(member, { type: 'chat', text: CHAT[key], name: ROSTER[look].name, mine: member === peer });
  }

  function leaveWaiting(peer) {
    const room = peer.waiting;
    if (!room) return;
    peer.waiting = null;
    room.members = room.members.filter(member => member !== peer);
    if (room.host !== peer) { notifyWaiting(room); return; }
    waitingRooms.delete(room.code);
    for (const member of room.members) {
      member.waiting = null;
      send(member, { type: 'ended', reason: '房主已关闭房间' });
    }
  }

  function endRoom(room, reason) {
    rooms.delete(room);
    for (const peer of room.members) {
      sessions.delete(peer.token);
      peer.room = null;
      peer.token = null;
      peer.deadline = 0;
      send(peer, { type: 'ended', reason });
    }
  }

  function input(peer, message) {
    const room = peer.room;
    if (!room || room.members.some(member => !member.socket || member.deadline)) return;
    const id = peer.seat;
    const game = room.game;
    const side = Math.sign(game.state.actors[id].y);
    switch (message.action) {
      case 'move':
        if (finiteAxes(message.x, message.y)) game.setMove(message.x * side, message.y * side, id);
        break;
      case 'press':
        if (own(SHOT_NAMES, message.stroke)) game.beginSwing(message.stroke, id);
        break;
      case 'release':
        if (!finiteAxes(message.x, message.y) || !own(SHOT_NAMES, message.stroke)) return;
        game.setAim(message.x * side, message.y * side, id);
        game.selectStroke(message.stroke, id);
        game.releaseSwing(id);
        break;
      case 'cancel': game.cancelSwing(id); break;
      case 'slide': game.slide(id); break;
      case 'backhand':
        if (game.setBackhand(message.kind, id)) peer.gear = { ...appearance(peer.gear, id), backhand: message.kind };
        break;
    }
  }

  sockets.on('connection', socket => {
    let peer = { socket, deadline: 0, mode: null, room: null };
    let budget = 0;
    let updated = Date.now();
    socket.on('error', () => {});
    socket.on('message', (data, binary) => {
      if (binary) return;
      if (Date.now() - updated > 1000) { updated = Date.now(); budget = 0; }
      if (++budget > 100) { socket.close(1008); return; }
      let message;
      try { message = JSON.parse(data); } catch (_) { return; }
      if (!message || typeof message !== 'object') return;
      switch (message.type) {
        case 'queue': enqueue(peer, message.mode, message.court, message.gear); break;
        case 'createRoom': createWaiting(peer, message.mode, message.court, message.gear); break;
        case 'joinRoom': joinWaiting(peer, message.code, message.gear); break;
        case 'chat': quickChat(peer, message.key); break;
        case 'leave':
          removeQueue(peer);
          leaveWaiting(peer);
          if (peer.room) endRoom(peer.room, '有玩家离开了比赛');
          break;
        case 'resume': {
          const saved = sessions.get(message.token);
          if (!peer.room && !peer.waiting && saved?.deadline > Date.now() && !saved.socket) {
            removeQueue(peer);
            peer = saved;
            peer.socket = socket;
            peer.deadline = 0;
            send(peer, { type: 'matched', token: peer.token, seat: peer.seat, frame: snapshot(peer.room) });
          } else send(peer, { type: 'ended', reason: '这场比赛已结束' });
          break;
        }
        case 'input': input(peer, message); break;
        case 'ready':
          if (peer.room?.game.state.phase !== 'result') break;
          peer.ready = true;
          if (peer.room.members.every(member => member.ready)) {
            peer.room.firstTeam = peer.room.firstTeam === 'player' ? 'cpu' : 'player';
            newMatch(peer.room);
          }
          break;
      }
    });
    socket.on('close', () => {
      if (peer.socket !== socket) return;
      peer.socket = null;
      removeQueue(peer);
      leaveWaiting(peer);
      if (!peer.room) return;
      peer.deadline = Date.now() + RECONNECT_MS;
      for (const member of peer.room.members) {
        peer.room.game.setMove(0, 0, member.seat);
        peer.room.game.cancelSwing(member.seat);
      }
    });
  });

  let last = performance.now();
  let remaining = 0;
  const simulation = setInterval(() => {
    const now = performance.now();
    remaining += Math.min((now - last) / 1000, 0.08);
    last = now;
    while (remaining >= STEP) {
      remaining -= STEP;
      for (const room of rooms) {
        const expired = room.members.some(peer => peer.deadline && peer.deadline < Date.now());
        if (expired) { endRoom(room, '有玩家断线，比赛已结束'); continue; }
        if (room.members.every(peer => !peer.deadline)) room.game.step(STEP);
        if (++room.ticks % SNAPSHOT_EVERY !== 0) continue;
        const frame = snapshot(room, room.game.takeEvents());
        for (const peer of room.members) send(peer, frame);
      }
    }
  }, 8);
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (socket.awaitingPong) socket.terminate();
      else { socket.awaitingPong = true; socket.ping(); }
    }
  }, 25000);
  sockets.on('connection', socket => socket.on('pong', () => { socket.awaitingPong = false; }));
  http.on('close', () => {
    clearInterval(simulation);
    clearInterval(heartbeat);
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
  });
  return http;
}

if (require.main === module) {
  const host = process.argv[2] || process.env.HOST || '127.0.0.1';
  const port = Number(process.argv[3] || process.env.PORT || 8765);
  createTennisServer().then(server => {
    server.listen(port, host, () => console.log(`Flash Tennis on http://${host}:${port}/`));
  }).catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { createTennisServer };
