'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createGame, ballPosition, swingForm, WIN_SCORE } = require('../minigame/tennis.js');

const STEP = 1 / 120;

function advance(game, until, seconds = 8) {
  for (let i = 0; !until() && i < seconds / STEP; i += 1) game.step(STEP);
  assert.ok(until(), `Timed out in phase ${game.state.phase}`);
}

function playerServe(game, x = 0) {
  game.setAim(x, 0);
  game.beginSwing();
  game.releaseSwing();
  assert.equal(game.state.ball.hitter, 'player');
}

function playMatch(game, returnShots) {
  const events = [];
  const { state } = game;
  for (let i = 0; i < 100 / STEP && state.phase !== 'result'; i += 1) {
    if (state.phase === 'serve' && state.server === 'player') playerServe(game, returnShots ? 0.8 : 0);
    const ball = state.ball;
    if (returnShots && ball?.hitter === 'cpu') {
      const target = ball.bounced ? ballPosition(ball, Math.max(0.2, ball.age)) : ball.to;
      const player = state.actors.player;
      game.setMove((target.x - player.x) * 9, (target.y + (ball.bounced ? 0.04 : 0.15) - player.y) * 10);
      if (!ball.bounced) game.beginSwing();
      if (ball.bounced && ball.age >= 0.17 && game.playerContact() && state.holding) {
        game.setAim(state.actors.cpu.x >= 0 ? -1 : 1, -0.5);
        game.releaseSwing();
      }
    } else game.setMove(0, 0);
    game.step(STEP);
    events.push(...game.takeEvents());
  }
  assert.equal(state.phase, 'result');
  return events;
}

test('serve reaches the aim point above the net and rebounds from the target', () => {
  const game = createGame({ random: () => 0.4 });
  const { state } = game;
  assert.equal(state.phase, 'title');
  game.start();
  game.setMove(1, -1);
  advance(game, () => state.actors.player.y < 0.8);
  assert.ok(state.actors.player.x > 0.3);
  game.setMove(0, 0);
  playerServe(game, -0.8);
  const flight = state.ball;
  assert.ok(flight.to.x < -0.4 && flight.to.y < 0);
  assert.deepEqual(ballPosition(flight, flight.duration), { ...flight.to, z: 0 });
  advance(game, () => flight.bounced);
  assert.ok(game.takeEvents().some(event => event.type === 'bounce' && event.x === flight.to.x));
  assert.ok(ballPosition(flight, 0.15).z > 0);
});

test('the far player returns through the same bounce and reach rules', () => {
  const game = createGame({ random: () => 0.43 });
  const { state } = game;
  game.start();
  playerServe(game, 0.6);
  advance(game, () => state.ball?.hitter === 'cpu');
  assert.ok(state.actors.cpu.x > 0.1);
  const events = game.takeEvents();
  assert.ok(events.findIndex(event => event.type === 'bounce') < events.findIndex(event => event.side === 'cpu'));
  assert.equal(state.rally, 2);
  advance(game, () => state.phase === 'point');
  assert.deepEqual(state.point, { winner: 'cpu', loser: 'player', reason: 'double' });
  advance(game, () => state.phase === 'serve');
  assert.equal(state.server, 'cpu');
  advance(game, () => state.ball?.hitter === 'cpu');
  assert.equal(state.rally, 1);
});

test('net and out resolve once and credit the receiver', () => {
  for (const reason of ['net', 'out']) {
    const game = createGame({ random: () => 0.4 });
    game.start();
    playerServe(game);
    if (reason === 'net') {
      game.state.ball.from.z = 0.03;
      game.state.ball.arc = 0.025;
    } else game.state.ball.to.x = 1.10;
    advance(game, () => game.state.phase === 'point');
    assert.deepEqual(game.state.score, { player: 0, cpu: 1 });
    assert.equal(game.state.point.reason, reason);
    game.step(STEP);
    assert.equal(game.takeEvents().filter(event => event.type === 'point').length, 1);
  }
});

test('all three surfaces change rebound speed, height and time with identical serves', () => {
  const bounces = {};
  for (const court of ['grass', 'hard', 'clay']) {
    const game = createGame({ random: () => 0.4 });
    assert.equal(game.chooseCourt(court), true);
    game.start();
    assert.equal(game.chooseCourt('hard'), false);
    playerServe(game, 0.35);
    const ball = game.state.ball;
    assert.equal(ball.duration, 0.9);
    advance(game, () => ball.bounced);
    bounces[court] = { speed: Math.hypot(ball.rebound.x, ball.rebound.y),
      height: ballPosition(ball, ball.duration / 2).z, duration: ball.duration };
  }
  assert.ok(bounces.grass.speed > bounces.hard.speed && bounces.hard.speed > bounces.clay.speed);
  for (const field of ['height', 'duration']) {
    assert.ok(bounces.grass[field] < bounces.hard[field] && bounces.hard[field] < bounces.clay[field]);
  }
});

function incomingBall() {
  const game = createGame({ random: () => 0.43 });
  game.start();
  playerServe(game);
  advance(game, () => game.state.ball?.hitter === 'cpu');
  return game;
}

test('the selected backhand reaches contact on the non-dominant side from either end', () => {
  for (const form of ['single', 'double']) {
    const game = incomingBall();
    assert.equal(game.setBackhand(form), true);
    assert.equal(game.setBackhand('invalid'), false);
    advance(game, () => game.state.ball.bounced && game.state.ball.age >= 0.15);
    const { x, y } = ballPosition(game.state.ball);
    const player = game.state.actors.player;
    Object.assign(player, { x: x + 0.13, y });
    assert.equal(swingForm({ ...player, x: -player.x, y: -y }, { x: -x }), form);
    assert.equal(swingForm(player, { x: x + 0.22 }), 'forehand');
    game.beginSwing();
    game.releaseSwing();
    game.step(STEP);
    const hit = game.takeEvents().findLast(event => event.type === 'hit');
    assert.equal(hit.by, 'player');
    assert.equal(hit.form, form);
    assert.equal(player.swingForm, form);
  }
});

test('flat, slice and lob have distinct trajectories and release gestures can select a shot', () => {
  const returns = {};
  for (const stroke of ['flat', 'slice', 'lob']) {
    const game = incomingBall();
    advance(game, () => game.state.ball.bounced && game.state.ball.age >= 0.15);
    const { x, y } = ballPosition(game.state.ball);
    Object.assign(game.state.actors.player, { x, y });
    game.beginSwing();
    game.selectStroke(stroke);
    game.releaseSwing();
    game.step(STEP);
    const shot = game.state.ball;
    assert.equal(shot.hitter, 'player');
    assert.equal(shot.stroke, stroke);
    returns[stroke] = { height: ballPosition(shot, shot.duration / 2).z, depth: Math.abs(shot.to.y), time: shot.duration };
  }
  assert.ok(returns.slice.depth < returns.flat.depth && returns.flat.depth < returns.lob.depth);
  assert.ok(returns.slice.height < returns.flat.height && returns.flat.height < returns.lob.height);
  assert.ok(returns.lob.time > returns.flat.time);
});

test('volleys intercept an airborne rally ball at net but never intercept a serve', () => {
  for (const serve of [false, true]) {
    const game = incomingBall();
    const incoming = game.state.ball;
    if (serve) incoming.stroke = 'serve';
    incoming.age = incoming.duration * (0.28 - incoming.from.y) / (incoming.to.y - incoming.from.y);
    const { x, y } = ballPosition(incoming);
    Object.assign(game.state.actors.player, { x, y });
    assert.equal(game.playerContact(), serve ? null : 'volley');
    game.beginSwing('volley');
    game.releaseSwing();
    game.step(STEP);
    if (serve) assert.equal(game.state.ball, incoming);
    else {
      assert.equal(incoming.bounced, false);
      assert.equal(game.state.ball.hitter, 'player');
      assert.equal(game.state.ball.stroke, 'volley');
    }
  }
});

test('precise returns and power win the challenge, then a loss resets the streak', () => {
  const saved = [];
  const game = createGame({ random: () => 0.43, saveBest: best => saved.push(best) });
  const { state } = game;
  game.start();
  const rallies = playMatch(game, true);
  const power = rallies.find(event => event.side === 'player' && event.quality === 'power');
  assert.ok(power);
  assert.ok(state.perfects > 0 && state.longest >= 3);
  assert.equal(state.score.player, WIN_SCORE);
  assert.equal(state.streak, 1);
  assert.equal(state.best, 1);
  assert.deepEqual(saved, [1]);

  game.start();
  assert.deepEqual(state.score, { player: 0, cpu: 0 });
  assert.equal(state.difficulty, 1);
  assert.equal(state.longest, 0);
  playMatch(game, false);
  assert.equal(state.score.cpu, WIN_SCORE);
  assert.equal(state.streak, 0);
  assert.equal(state.best, 1);
  assert.deepEqual(saved, [1]);

  const reopened = createGame({ best: saved.at(-1) });
  assert.equal(reopened.state.best, 1);
  assert.equal(reopened.state.streak, 0);
});
