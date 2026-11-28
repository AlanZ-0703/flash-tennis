(function () {
  'use strict';

  const ROSTER = {
    player: { name: '阿霁', role: '底线强攻', shot: '雷鸣直线', color: '#dfec79', stats: [80, 80, 80, 80], art: 'aji', face: [0.36, 0.15] },
    cpu: { name: '小栩', role: '低位旋削', shot: '赤沙旋削', color: '#ffc1a4', stats: [72, 91, 74, 82], art: 'xiaoxu', face: [0.43, 0.16] },
    partner: { name: '阿澄', role: '防守反击', shot: '银月挑高', color: '#a4def8', stats: [73, 81, 76, 93], art: 'acheng', face: [0.58, 0.37] },
    rival: { name: '蓝莓', role: '斜线调动', shot: '紫电斜角', color: '#d4b5ff', stats: [86, 85, 75, 75], art: 'lanmei', face: [0.40, 0.16] },
    linlan: { name: '林岚', role: '网前抢攻', shot: '风掠截击', color: '#b0ec9c', stats: [74, 94, 70, 82], art: 'linlan', face: [0.53, 0.14] },
    tiechuan: { name: '铁川', role: '发球主导', shot: '重炮发球', color: '#ffcd7a', stats: [91, 71, 93, 70], art: 'tiechuan', face: [0.44, 0.21] }
  };
  const IDS = Object.keys(ROSTER);
  const RACKETS = {
    standard: { name: '原色球拍', color: null, cost: 0 },
    aqua: { name: '海盐球拍', color: '#87e8ff', cost: 60 },
    flame: { name: '落日球拍', color: '#ffaf69', cost: 95 },
    frost: { name: '银雪球拍', color: '#f2edff', cost: 125 }
  };
  const KITS = {
    standard: { name: '选手球衣', color: null, cost: 0 },
    night: { name: '午夜球衣', color: '#455990', trim: '#a9e7f9', cost: 2 },
    mint: { name: '青柠球衣', color: '#72dbaf', trim: '#f4f697', cost: 3 }
  };
  const TOUR = [
    { name: '海滨揭幕战', court: 'hard', rival: 'cpu' },
    { name: '红土拉锯战', court: 'clay', rival: 'partner' },
    { name: '草地决胜战', court: 'grass', rival: 'tiechuan' }
  ];
  const CHAT = { good: '好球！', ready: '准备好了' };
  const BACKHAND = { single: '单手反拍', double: '双手反拍' };
  const TASKS = [
    { id: 'first', name: '完成一场比赛', key: 'matches', target: 1, coins: 40, tickets: 0 },
    { id: 'practice', name: '练习中成功回球三次', key: 'returns', target: 3, coins: 60, tickets: 1 },
    { id: 'career', name: '拿下首场巡回赛', key: 'tour', target: 1, coins: 90, tickets: 2 }
  ];
  const ACHIEVEMENTS = [
    { name: '初次登场', key: 'matches', target: 1 },
    { name: '磨拍十球', key: 'returns', target: 10 },
    { name: '三地巡回冠军', key: 'tour', target: 3 },
    { name: '赛场连胜', key: 'wins', target: 3 }
  ];
  const defaults = { look: 'player', racket: 'standard', kit: 'standard' };
  const own = (list, key) => Object.prototype.hasOwnProperty.call(list, key);
  const bounded = (value, fallback = 0) => Number.isSafeInteger(value) && value >= 0 ? value : fallback;

  function appearance(value, fallback = 'player') {
    return {
      look: own(ROSTER, value?.look) ? value.look : fallback,
      racket: own(RACKETS, value?.racket) ? value.racket : 'standard',
      kit: own(KITS, value?.kit) ? value.kit : 'standard',
      backhand: own(BACKHAND, value?.backhand) ? value.backhand : 'double'
    };
  }

  function createProfile(saved, save) {
    const p = { ...appearance(saved), coins: bounded(saved?.coins, 100), tickets: bounded(saved?.tickets, 2),
      matches: bounded(saved?.matches), wins: bounded(saved?.wins), returns: bounded(saved?.returns),
      tour: Math.min(TOUR.length, bounded(saved?.tour)), rank: bounded(saved?.rank),
      signed: bounded(saved?.signed), claims: {}, rackets: { standard: true }, kits: { standard: true } };
    for (const id of Object.keys(RACKETS)) if (saved?.rackets?.[id] === true) p.rackets[id] = true;
    for (const id of Object.keys(KITS)) if (saved?.kits?.[id] === true) p.kits[id] = true;
    for (const task of TASKS) if (saved?.claims?.[task.id] === true) p.claims[task.id] = true;
    if (!p.rackets[p.racket]) p.racket = defaults.racket;
    if (!p.kits[p.kit]) p.kit = defaults.kit;
    const commit = () => save(p);

    function unlock(kind, id) {
      if (kind !== 'kit' && kind !== 'racket') return false;
      const items = kind === 'racket' ? RACKETS : KITS;
      const collection = kind === 'racket' ? p.rackets : p.kits;
      const money = kind === 'racket' ? 'coins' : 'tickets';
      if (!own(items, id)) return false;
      if (collection[id]) { p[kind] = id; commit(); return true; }
      if (p[money] < items[id].cost) return false;
      p[money] -= items[id].cost;
      collection[id] = true;
      p[kind] = id;
      commit();
      return true;
    }

    function claim(id) {
      const task = TASKS.find(item => item.id === id);
      if (!task || p.claims[id] || p[task.key] < task.target) return false;
      p.claims[id] = true;
      p.coins += task.coins;
      p.tickets += task.tickets;
      commit();
      return true;
    }

    return {
      p, claim, unlock,
      setBackhand(kind) {
        if (!own(BACKHAND, kind)) return;
        p.backhand = kind;
        commit();
      },
      select(look, racket) {
        if (own(ROSTER, look)) p.look = look;
        if (p.rackets[racket] === true) p.racket = racket;
        commit();
      },
      sign(date) {
        if (!date || date <= p.signed) return false;
        p.signed = date;
        p.coins += 40;
        p.tickets += 1;
        commit();
        return true;
      },
      returnBall() { p.returns += 1; commit(); },
      finish(won, stage = -1, ranked = false) {
        p.matches += 1;
        p.wins += Number(won);
        p.coins += won ? 35 : 15;
        if (won && stage === p.tour && stage < TOUR.length) p.tour += 1;
        if (ranked) p.rank = Math.max(0, p.rank + (won ? 25 : -15));
        commit();
      }
    };
  }

  const club = { ROSTER, IDS, RACKETS, KITS, TOUR, CHAT, BACKHAND, TASKS, ACHIEVEMENTS, appearance, createProfile };
  if (typeof module === 'object' && module.exports) module.exports = club;
  else globalThis.FlashClub = club;
}());
