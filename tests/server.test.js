'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { WebSocket } = require('ws');
const { createTennisServer } = require('../server.js');
const { orient } = require('../minigame/online.js');

async function fixture(t) {
  const server = await createTennisServer({ random: () => 0.32 });
  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;
  const sockets = [];
  t.after(() => {
    for (const socket of sockets) socket.terminate();
    return new Promise(resolve => server.close(resolve));
  });
  const http = `http://127.0.0.1:${server.address().port}`;
  async function client() {
    const ws = new WebSocket(http.replace('http:', 'ws:') + '/match-socket');
    sockets.push(ws);
    let frame;
    let matched;
    let queued;
    let ended;
    let room;
    let chat;
    ws.on('message', bytes => {
      const packet = JSON.parse(bytes);
      if (packet.type === 'frame') frame = packet;
      if (packet.type === 'matched') { matched = packet; frame = packet.frame; }
      if (packet.type === 'queued') queued = packet;
      if (packet.type === 'room') room = packet;
      if (packet.type === 'chat') chat = packet;
      if (packet.type === 'ended') ended = packet;
    });
    await once(ws, 'open');
    return { ws, send: data => ws.send(JSON.stringify(data)), get frame() { return frame; },
      get matched() { return matched; }, get queued() { return queued; }, get ended() { return ended; }, get room() { return room; },
      get chat() { return chat; } };
  }
  return { http, client };
}

async function until(check) {
  for (let i = 0; i < 260 && !check(); i += 1) await new Promise(resolve => setTimeout(resolve, 20));
  assert.ok(check());
}

test('two clients match and share one authoritative point and service order', { timeout: 12000 }, async t => {
  const { client, http } = await fixture(t);
  assert.match(await (await fetch(http)).text(), /闪拍网球/);
  assert.equal((await fetch(http + '/package.json')).status, 404);
  const [first, second] = await Promise.all([client(), client()]);
  first.send({ type: 'queue', mode: 'singles', court: 'clay' });
  await until(() => first.queued?.count === 1);
  second.send({ type: 'queue', mode: 'singles', court: 'grass' });
  await until(() => first.matched && second.matched);
  assert.equal(first.frame.state.court, 'clay');
  assert.equal(second.frame.state.actors.partner, undefined);
  assert.equal(second.matched.seat, 'cpu');
  second.send({ type: 'input', action: 'backhand', kind: 'single' });
  await until(() => first.frame.state.actors.cpu.backhand === 'single' && second.frame.state.actors.cpu.backhand === 'single');
  assert.equal(first.frame.state.actors.player.backhand, 'double');
  second.send({ type: 'input', action: 'move', x: 0.45, y: 0 });
  await until(() => second.frame.state.actors.cpu.x < -0.64);
  const view = orient(second.frame, 'cpu').state;
  assert.ok(view.actors.player.x > 0.64 && view.actors.player.y > 0);
  second.send({ type: 'input', action: 'press', stroke: 'flat' });
  second.send({ type: 'input', action: 'release', stroke: 'flat', x: 0, y: 0 });
  first.send({ type: 'input', action: 'press', stroke: 'flat' });
  first.send({ type: 'input', action: 'release', stroke: 'flat', x: 0, y: 0 });
  await until(() => first.frame.state.ball?.stroke === 'serve' && second.frame.state.ball?.stroke === 'serve');
  assert.equal(first.frame.state.ball.by, 'player');
  await until(() => first.frame.state.score.player === '15' && second.frame.state.score.player === '15');
  await until(() => first.frame.state.phase === 'serve');
  assert.equal(first.frame.state.servingActor, 'player');
  assert.equal(first.frame.state.serviceSide, -1);
});

test('four players are needed in the doubles queue and a dropped client can resume', { timeout: 12000 }, async t => {
  const { client } = await fixture(t);
  const clients = await Promise.all([client(), client(), client(), client(), client()]);
  const [first, second, third, fourth, waiting] = clients;
  waiting.send({ type: 'queue', mode: 'singles', court: 'hard' });
  await until(() => waiting.queued?.count === 1);
  for (const candidate of clients.slice(0, 3)) candidate.send({ type: 'queue', mode: 'doubles', court: 'grass' });
  await until(() => first.queued?.count === 3);
  assert.equal(first.matched, undefined);
  assert.equal(waiting.matched, undefined);
  fourth.send({ type: 'queue', mode: 'doubles', court: 'grass' });
  await until(() => first.matched && second.matched && third.matched && fourth.matched);
  const four = clients.slice(0, 4);
  assert.equal(new Set(four.map(player => player.matched.seat)).size, 4);
  for (const player of four) {
    const view = orient(player.frame, player.matched.seat).state;
    assert.equal(Object.keys(view.actors).length, 4);
    assert.ok(view.actors.player.y > 0 && view.actors.partner.y > 0);
    assert.ok(view.actors.cpu.y < 0 && view.actors.rival.y < 0);
  }
  const ticket = fourth.matched;
  fourth.ws.close();
  await until(() => first.frame.paused === true);
  const rejoined = await client();
  rejoined.send({ type: 'resume', token: ticket.token });
  await until(() => rejoined.matched && first.frame.paused === false);
  assert.equal(rejoined.matched.seat, ticket.seat);
  rejoined.send({ type: 'leave' });
  await until(() => first.ended);
});

test('invite rooms stay separate from matchmaking and launch at capacity', { timeout: 12000 }, async t => {
  const { client } = await fixture(t);
  const [host, second, third, fourth, waiting] = await Promise.all(Array.from({ length: 5 }, client));
  host.send({ type: 'createRoom', mode: 'doubles', court: 'clay' });
  await until(() => host.room?.count === 1);
  assert.match(host.room.code, /^\d{6}$/);
  waiting.send({ type: 'joinRoom', code: '000000' });
  await until(() => waiting.ended);
  waiting.send({ type: 'queue', mode: 'doubles', court: 'grass' });
  await until(() => waiting.queued?.count === 1);
  second.send({ type: 'joinRoom', code: host.room.code });
  third.send({ type: 'joinRoom', code: host.room.code });
  await until(() => host.room?.count === 3);
  third.send({ type: 'chat', key: 'ready' });
  await until(() => second.chat?.text === '准备好了' && third.chat?.mine === true);
  assert.equal(waiting.chat, undefined);
  assert.equal(host.matched, undefined);
  fourth.send({ type: 'joinRoom', code: host.room.code });
  const members = [host, second, third, fourth];
  await until(() => members.every(member => member.matched));
  assert.equal(new Set(members.map(member => member.matched.seat)).size, 4);
  for (const member of members) {
    assert.equal(member.frame.state.doubles, true);
    assert.equal(member.frame.state.court, 'clay');
  }
  assert.equal(waiting.matched, undefined);
});

test('ranked singles has its own queue and shares both players’ loadouts', { timeout: 12000 }, async t => {
  const { client } = await fixture(t);
  const [first, second, casual] = await Promise.all([client(), client(), client()]);
  first.send({ type: 'queue', mode: 'ranked', court: 'clay', gear: { look: 'linlan', racket: 'aqua', kit: 'night' } });
  casual.send({ type: 'queue', mode: 'singles' });
  await until(() => first.queued?.count === 1 && casual.queued?.count === 1);
  assert.equal(first.matched, undefined);
  second.send({ type: 'queue', mode: 'ranked', gear: { look: 'tiechuan', racket: 'not-a-racket' } });
  await until(() => first.matched && second.matched);
  const { state } = first.frame;
  assert.equal(state.ranked, true);
  assert.equal(state.court, 'clay');
  assert.equal(state.actors.player.look, 'linlan');
  assert.equal(state.actors.player.racket, 'aqua');
  assert.equal(state.actors.player.kit, 'night');
  assert.equal(state.actors.cpu.look, 'tiechuan');
  assert.equal(state.actors.cpu.racket, 'standard');
  assert.equal(casual.matched, undefined);
});

test('a waiting guest can leave and only the host closes a room', { timeout: 12000 }, async t => {
  const { client } = await fixture(t);
  const [host, guest, next] = await Promise.all([client(), client(), client()]);
  host.send({ type: 'createRoom', mode: 'doubles', court: 'hard' });
  await until(() => host.room);
  const { code } = host.room;
  guest.send({ type: 'joinRoom', code });
  await until(() => host.room?.count === 2);
  guest.send({ type: 'leave' });
  await until(() => host.room?.count === 1);
  guest.send({ type: 'joinRoom', code });
  await until(() => host.room?.count === 2);
  host.ws.close();
  await until(() => guest.ended);
  next.send({ type: 'joinRoom', code });
  await until(() => next.ended);
  next.send({ type: 'createRoom', mode: 'singles', court: 'grass' });
  await until(() => next.room?.need === 2);
  guest.send({ type: 'joinRoom', code: next.room.code });
  await until(() => next.matched && guest.matched);
  assert.equal(guest.frame.state.doubles, false);
  assert.equal(guest.frame.state.court, 'grass');
});
