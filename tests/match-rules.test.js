'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createScore, pointInfo, labels, award, DOUBLES_WIDTH } = require('../minigame/match-rules.js');
const { createGame, ballPosition, NET_HEIGHT } = require('../minigame/tennis.js');

const STEP = 1 / 120;
const through = (game, condition) => {
  for (let i = 0; i < 600 && !condition(); i += 1) game.step(STEP);
  assert.ok(condition());
};
function strike(game, seat, stroke = 'flat') {
  assert.equal(game.beginSwing(stroke, seat), true);
  game.releaseSwing(seat);
}
function winGame(score, team) {
  for (let i = 0; i < 4; i += 1) award(score, team);
}

test('advantage scoring requires two clear points and never changes server within a regular game', () => {
  const score = createScore(false);
  for (const side of ['player', 'cpu', 'cpu', 'player', 'cpu', 'player']) award(score, side);
  assert.deepEqual(labels(score), { player: '40', cpu: '40' });
  assert.equal(award(score, 'player'), 'point');
  assert.deepEqual(labels(score), { player: 'AD', cpu: '40' });
  assert.equal(pointInfo(score).server, 'player');
  award(score, 'cpu');
  assert.deepEqual(labels(score), { player: '40', cpu: '40' });
  award(score, 'cpu');
  assert.equal(award(score, 'cpu'), 'game');
  assert.equal(score.games.cpu, 1);
  assert.equal(pointInfo(score).server, 'cpu');
  assert.equal(score.ends, -1);
});

test('at 6–6, tie-break service rotates 1–2–2 and the initial server receives the next set', () => {
  const score = createScore(true);
  for (let i = 0; i < 6; i += 1) { winGame(score, 'player'); winGame(score, 'cpu'); }
  assert.equal(score.tie, true);
  const first = pointInfo(score).server;
  const serving = [];
  for (const side of ['player', 'cpu', 'player', 'cpu', 'player', 'cpu', 'player', 'cpu', 'player', 'cpu', 'player', 'cpu']) {
    serving.push(pointInfo(score).server);
    award(score, side);
  }
  assert.deepEqual(serving.slice(0, 9), ['player', 'cpu', 'cpu', 'partner', 'partner', 'rival', 'rival', 'player', 'player']);
  assert.equal(award(score, 'player'), 'point');
  assert.equal(award(score, 'player'), 'set');
  assert.deepEqual(score.completed, [{ player: 7, cpu: 6 }]);
  assert.notEqual(pointInfo(score).server, first);
  for (let i = 0; i < 5; i += 1) winGame(score, 'player');
  for (let i = 0; i < 3; i += 1) award(score, 'player');
  assert.equal(award(score, 'player'), 'match');
  assert.deepEqual(score.sets, { player: 2, cpu: 0 });
});

test('a first-service fault, second-service let and double fault preserve the correct turns', () => {
  const game = createGame({ human: true });
  const { state } = game;
  game.start();
  game.setAim(1, 0);
  strike(game, 'player');
  through(game, () => state.phase === 'point');
  assert.equal(state.point.reason, 'serveOut');
  assert.equal(state.match.attempt, 2);
  assert.deepEqual(state.match.points, { player: 0, cpu: 0 });
  through(game, () => state.phase === 'serve');
  game.setAim(0, 0);
  strike(game, 'player');
  const ball = state.ball;
  const t = Math.abs(ball.from.y) / (Math.abs(ball.from.y) + Math.abs(ball.to.y));
  ball.from.z = 0.10;
  ball.arc = (NET_HEIGHT - 0.012 - ball.from.z * (1 - t)) / (4 * t * (1 - t));
  through(game, () => state.phase === 'point');
  assert.equal(state.point.reason, 'let');
  assert.equal(state.match.attempt, 2);
  through(game, () => state.phase === 'serve');
  assert.equal(state.servingActor, 'player');
  Object.assign(state.actors.player, { y: 0.92 });
  strike(game, 'player');
  assert.equal(state.point.reason, 'doubleFault');
  assert.equal(state.score.cpu, '15');
  through(game, () => state.phase === 'serve');
  assert.equal(state.servingActor, 'player');
  assert.equal(state.receiver, 'cpu');
  assert.equal(state.serviceSide, -1);
  assert.ok(state.actors.player.x < 0);
});

test('doubles uses the outer sidelines in rallies and requires the correct teammate to receive', () => {
  const game = createGame({ human: true, doubles: true });
  const { state } = game;
  game.start();
  assert.equal(game.beginSwing('flat', 'partner'), false);
  strike(game, 'player');
  through(game, () => state.ball.bounced);
  const { x, y } = ballPosition(state.ball);
  Object.assign(state.actors.rival, { x, y });
  strike(game, 'rival');
  game.step(STEP);
  assert.equal(state.point.reason, 'wrongReceiver');
  through(game, () => state.phase === 'serve');
  assert.equal(state.receiver, 'rival');
  strike(game, 'player');
  through(game, () => state.ball.bounced);
  const spot = ballPosition(state.ball);
  Object.assign(state.actors.rival, { x: spot.x, y: spot.y });
  game.setAim(1, 0, 'rival');
  strike(game, 'rival');
  game.step(STEP);
  assert.ok(state.ball.to.x > 1 && state.ball.to.x < DOUBLES_WIDTH);
  through(game, () => state.ball.bounced);
  assert.equal(state.phase, 'rally');
});

test('sliding earns energy and a full meter triggers the correct return technique on contact', () => {
  for (const [seat, stroke] of [['cpu', 'slice'], ['rival', 'flat']]) {
    const game = createGame({ human: true, doubles: true });
    const { state } = game;
    game.start();
    strike(game, 'player');
    if (seat === 'rival') {
      through(game, () => state.phase === 'point');
      through(game, () => state.phase === 'serve');
      strike(game, 'player');
    }
    assert.equal(game.beginSwing('ultimate', seat), false);
    game.setMove(-1, 0, seat);
    assert.equal(game.slide(seat), true);
    assert.equal(game.slide(seat), false);
    assert.equal(state.actors[seat].energy, 8);
    through(game, () => state.ball.bounced);
    const pos = ballPosition(state.ball);
    Object.assign(state.actors[seat], { x: pos.x, y: pos.y, energy: 100 });
    game.setMove(0, 0, seat);
    strike(game, seat, 'ultimate');
    game.step(STEP);
    assert.equal(state.actors[seat].energy, 0);
    assert.equal(state.ball.stroke, stroke);
    assert.equal(state.ball.finisher, seat);
  }
});
