(function () {
  'use strict';

  const TEAMS = ['player', 'cpu'];
  const ROSTERS = { player: ['player', 'partner'], cpu: ['cpu', 'rival'] };
  const SERVICE_LINE = 6.4 / 11.885;
  const DOUBLES_WIDTH = 10.97 / 8.23;
  const POINT_LABELS = ['0', '15', '30', '40'];
  const zero = () => ({ player: 0, cpu: 0 });
  const opponent = team => team === 'player' ? 'cpu' : 'player';
  const total = score => score.player + score.cpu;
  const teamOf = id => ROSTERS.player.includes(id) ? 'player' : 'cpu';

  function createScore(doubles, firstTeam = 'player', setsToWin = 2) {
    const second = opponent(firstTeam);
    const order = [ROSTERS[firstTeam][0], ROSTERS[second][0]];
    if (doubles) order.push(ROSTERS[firstTeam][1], ROSTERS[second][1]);
    return { points: zero(), games: zero(), sets: zero(), completed: [], order, doubles,
      ends: 1, serverIndex: 0, tie: false, attempt: 1, setsToWin };
  }

  function pointInfo(score) {
    const played = total(score.points);
    const extra = score.tie ? Math.floor((played + 1) / 2) : 0;
    const server = score.order[(score.serverIndex + extra) % score.order.length];
    const side = played % 2 === 0 ? 1 : -1;
    const receiveTeam = opponent(teamOf(server));
    const receiver = ROSTERS[receiveTeam][score.doubles && side < 0 ? 1 : 0];
    return { server, receiver, side };
  }

  function award(score, team) {
    const loser = opponent(team);
    score.attempt = 1;
    score.points[team] += 1;
    const tookGame = score.points[team] >= (score.tie ? 7 : 4) && score.points[team] - score.points[loser] >= 2;
    if (!tookGame) {
      if (score.tie && total(score.points) % 6 === 0) score.ends *= -1;
      return 'point';
    }
    const tookTie = score.tie;
    score.games[team] += 1;
    score.points = zero();
    score.serverIndex = (score.serverIndex + 1) % score.order.length;
    if (total(score.games) % 2 === 1) score.ends *= -1;
    if (tookTie || (score.games[team] >= 6 && score.games[team] - score.games[loser] >= 2)) {
      score.completed.push({ ...score.games });
      score.sets[team] += 1;
      score.games = zero();
      score.tie = false;
      return score.sets[team] >= score.setsToWin ? 'match' : 'set';
    }
    score.tie = score.games.player === 6 && score.games.cpu === 6;
    return 'game';
  }

  function labels(score) {
    const a = score.points.player;
    const b = score.points.cpu;
    if (score.tie) return { player: String(a), cpu: String(b) };
    if (a >= 3 && b >= 3) {
      if (a === b) return { player: '40', cpu: '40' };
      return { player: a > b ? 'AD' : '40', cpu: b > a ? 'AD' : '40' };
    }
    return { player: POINT_LABELS[Math.min(a, 3)], cpu: POINT_LABELS[Math.min(b, 3)] };
  }

  const rules = { TEAMS, ROSTERS, SERVICE_LINE, DOUBLES_WIDTH, teamOf, createScore, pointInfo, award, labels };
  if (typeof module === 'object' && module.exports) module.exports = rules;
  else globalThis.FlashRules = rules;
}());
