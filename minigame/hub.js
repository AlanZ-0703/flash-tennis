(function () {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { ROSTER, IDS, RACKETS, KITS, TOUR, TASKS, ACHIEVEMENTS, BACKHAND } = commonJS ? require('./club.js') : globalThis.FlashClub;
  const { COURTS, STROKES } = commonJS ? require('./tennis.js') : globalThis.FlashTennis;
  const { tennisPlayer } = commonJS ? require('./players.js') : globalThis.FlashPlayers;
  const WIDE = { width: 1120, height: 630 };
  const PAPER = '#f2f9fb';
  const INK = '#14314a';
  const PALE = '#bcd4e3';
  const LIME = '#d3ee79';
  const FONT = '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const pages = { roster: '球员目录', network: '快速匹配', ranked: '排位单打', career: '海滨巡回赛',
    rackets: '球拍库', locker: '更衣室', shop: '装备兑换', sign: '每日签到', rewards: '奖励中心',
    missions: '训练任务', club: '好友俱乐部', achievements: '成就', settings: '设置', notice: '游戏公告', privacy: '体验说明' };

  function text(c, value, x, y, size, color = INK, align = 'left', weight = 700) {
    c.font = `${weight} ${size}px ${FONT}`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(String(value), x, y);
  }

  function box(c, x, y, w, h, radius, fill, border) {
    c.beginPath();
    c.moveTo(x + radius, y);
    c.arcTo(x + w, y, x + w, y + h, radius);
    c.arcTo(x + w, y + h, x, y + h, radius);
    c.arcTo(x, y + h, x, y, radius);
    c.arcTo(x, y, x + w, y, radius);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (border) { c.strokeStyle = border; c.lineWidth = 1; c.stroke(); }
  }

  function tint(c, x, y, toX, toY, colors) {
    const g = c.createLinearGradient(x, y, toX, toY);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function image(c, art, x, y, w, h, radius = 0, face = null) {
    if (!art) return;
    const width = art.naturalWidth || art.width;
    const height = art.naturalHeight || art.height;
    const sw = face ? width * 0.34 : Math.min(width, height * w / h);
    const sh = sw * h / w;
    const sx = face ? Math.max(0, Math.min(width - sw, width * face[0] - sw / 2)) : (width - sw) / 2;
    const sy = face ? Math.max(0, Math.min(height - sh, height * face[1] - sh / 2)) : (height - sh) / 2;
    c.save();
    if (radius) { box(c, x, y, w, h, radius); c.clip(); }
    c.drawImage(art, sx, sy, sw, sh, x, y, w, h);
    c.restore();
  }

  function scenery(c, cover, w, h) {
    if (!cover) return;
    const width = cover.naturalWidth || cover.width;
    const height = cover.naturalHeight || cover.height;
    const span = width * 0.63;
    const rows = Math.min(height * 0.93, span * h / w);
    const y = Math.max(0, Math.min(height - rows, height * 0.63 - rows / 2));
    c.drawImage(cover, width - span, y, span, rows, 0, 0, w, h);
  }

  function racket(c, x, y, color, scale = 1) {
    c.save(); c.translate(x, y); c.rotate(0.55); c.scale(scale, scale);
    c.strokeStyle = color; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, -6, 7.6, 9.8, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(0, 3); c.lineTo(0, 16); c.stroke();
    c.lineWidth = 0.8;
    for (const dx of [-3, 0, 3]) { c.beginPath(); c.moveTo(dx, -13); c.lineTo(dx, 1); c.stroke(); }
    c.beginPath(); c.moveTo(-5, -7); c.lineTo(5, -7); c.stroke();
    c.restore();
  }

  function drawHub(c, game, frame, wide) {
    const w = wide ? WIDE.width : 420;
    const h = wide ? WIDE.height : 800;
    const { hub, cover, time } = frame;
    const { page, profile: p, art, preview, date, available } = hub;
    const hits = [];
    const pad = wide ? 32 : 17;
    const register = (x, y, width, height, id, value) => hits.push({ x, y, w: width, h: height, id, value });
    function button(x, y, width, height, title, id, value, kind = '', disabled = false) {
      const bg = disabled ? '#c7d7df' : kind === 'primary' ? LIME : kind === 'dark' ? '#245376' : PAPER;
      box(c, x, y + 3, width, height, 11, kind === 'dark' ? '#0c2a40' : '#183b5336');
      box(c, x, y, width, height, 11, bg, kind === 'dark' ? '#6495b0' : '#d4e6eb');
      text(c, title, x + width / 2, y + height / 2, wide ? 17 : 14,
        disabled ? '#567081' : kind === 'dark' ? '#f5fbff' : INK, 'center', 850);
      if (id && !disabled) register(x, y, width, height, id, value);
    }
    c.fillStyle = tint(c, 0, 0, w, h, ['#e5f4fa', '#deedf1', '#bacfde']);
    c.fillRect(0, 0, w, h);
    const portrait = id => art[id];

    if (page === 'entry') {
      if (wide) {
        c.fillStyle = '#26678d';
        c.fillRect(0, 0, w, h);
        if (cover) {
          const width = cover.naturalWidth || cover.width;
          const height = cover.naturalHeight || cover.height;
          c.drawImage(cover, width - 1, 0, 1, height, 840, 0, w - 840, h);
        }
        image(c, cover, 0, 0, 840, h);
      } else image(c, portrait(p.look) || cover, 0, 0, w, h);
      c.fillStyle = wide ? tint(c, 0, 0, w, 0, ['#12304910', '#1230495f', '#11263cee'])
        : tint(c, 0, 0, 0, h, ['#122c4633', '#142e4a56', '#12243af5']);
      c.fillRect(0, 0, w, h);
      const x = wide ? 646 : 26;
      const y = wide ? 161 : 439;
      const reveal = Math.min(1, (time - hub.pageAt) / 0.75);
      const move = (1 - reveal) ** 3 * 52;
      c.save();
      c.translate(move, 0);
      box(c, x, y, wide ? 426 : 368, 253, 23, '#132b44e8', '#c7e3ec80');
      text(c, '闪拍网球', x + 25, y + 55, wide ? 59 : 47, '#f3fbff', 'left', 950);
      text(c, '海滨公开赛', x + 29, y + 108, 20, LIME);
      button(x + 25, y + 146, wide ? 375 : 318, 56, '游客进入', 'enter', '', 'primary');
      text(c, '本机保存进度', x + 26, y + 226, 13, PALE);
      c.restore();
      if (move) hits[0].x += move;
      if (reveal < 1) {
        c.fillStyle = tint(c, 0, 0, w, 0, ['#c6ff6b00', '#eaff9188', '#eaff9100']);
        c.fillRect(0, y + 6 + reveal * 96, w, 2);
      }
      button(w - pad - 84, 24, 84, 39, '公告', 'page', 'notice');
      button(w - pad - 173, 24, 81, 39, '体验说明', 'page', 'privacy');
      button(pad, 24, 70, 39, frame.muted ? '开声音' : '静音', 'mute');
      return hits;
    }

    if (page === 'loading') {
      const age = Math.max(0, time - hub.pageAt);
      const tile = w / IDS.length;
      c.fillStyle = tint(c, 0, 0, w, h, ['#102943', '#24425a', '#101e34']);
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(w * 0.10, 0);
      c.transform(1, 0, -0.14, 1, 0, 0);
      IDS.forEach((id, index) => {
        const offset = Math.max(0, 1 - (age - index * 0.046) / 0.55) ** 3;
        const top = (index % 2 ? -1 : 1) * h * offset;
        const left = index * tile - w * 0.025;
        c.fillStyle = ROSTER[id].color;
        c.fillRect(left, top, tile - 3, h);
        c.globalAlpha = 0.84;
        image(c, portrait(id) || cover, left + 1, top, tile - 5, h, 0, ROSTER[id].face);
        c.globalAlpha = 1;
      });
      c.restore();
      c.fillStyle = tint(c, 0, 0, 0, h, ['#0f213343', '#0d20376e', '#0d2037f5']);
      c.fillRect(0, 0, w, h);
      const bar = Math.min(w - 86, 520);
      text(c, '闪拍网球', w / 2, h * 0.64, wide ? 70 : 49, '#f7fbff', 'center', 950);
      text(c, '等球弹地后挥拍，上网可抢截击', w / 2, h * 0.73, 15, '#effbff', 'center');
      const y = h * 0.80;
      box(c, (w - bar) / 2, y, bar, 6, 3, '#507586');
      const span = bar * Math.min(hub.loaded / IDS.length, age / 1.35);
      if (span > 0) box(c, (w - bar) / 2, y, span, 6, Math.min(3, span / 2), LIME);
      if (hub.loaded === IDS.length) button(w / 2 - 51, y + 24, 102, 37, '跳过', 'finishLoading', '', 'dark');
      return hits;
    }

    if (page === 'home') {
      const fighter = ROSTER[p.look];
      scenery(c, cover, w, wide ? 539 : 411);
      c.fillStyle = tint(c, 0, 0, 0, wide ? 536 : 416, ['#123550f5', '#22466248', '#d9eaf2ee']);
      c.fillRect(0, 0, w, wide ? 541 : 425);
      box(c, pad, 21, wide ? 251 : 148, 54, 12, '#143651e8', '#91b6c9');
      image(c, portrait(p.look), pad + 5, 26, 44, 44, 8, fighter.face);
      text(c, fighter.name, pad + 59, 41, 19, '#f6fbff', 'left', 900);
      text(c, '游客球员', pad + 59, 60, 12, PALE);
      register(pad, 21, wide ? 251 : 148, 54, 'page', 'roster');
      const counts = wide ? `${Math.min(p.matches, 3)} / 3  训练进度      ${p.coins} 金币      ${p.tickets} 外观券`
        : `${p.coins} 金币 · ${p.tickets} 券`;
      text(c, counts, wide ? w - 205 : w - 19, 40, wide ? 16 : 13, '#f1fbff', 'right', 800);
      register(wide ? w - 460 : 225, 23, wide ? 264 : 177, 31, 'page', 'shop');
      button(w - pad - (wide ? 70 : 62), wide ? 26 : 55, wide ? 70 : 62, 32, '设置', 'page', 'settings', 'dark');
      if (wide) button(w - pad - 149, 26, 70, 32, '奖励', 'page', 'rewards', 'dark');

      const artX = wide ? 149 : 17;
      const artY = wide ? 96 : 99;
      const artW = wide ? 284 : 164;
      const artH = wide ? 426 : 246;
      box(c, artX - 4, artY - 4, artW + 8, artH + 8, 19, '#eff8fc74');
      image(c, portrait(p.look) || cover, artX, artY, artW, artH, 16);
      box(c, artX + 10, artY + artH - 53, artW - 20, 41, 9, '#15334ee6');
      text(c, fighter.role, artX + artW / 2, artY + artH - 33, 17, fighter.color, 'center', 850);
      register(artX, artY, artW, artH, 'page', 'roster');
      const tools = [['球员', 'roster'], ['球拍', 'rackets'], ['更衣室', 'locker'], ['兑换', 'shop']];
      tools.forEach(([label, id], i) => {
        if (wide) button(pad, 113 + i * 69, 99, 54, label, 'page', id, 'dark');
        else button(17 + i * 98, 366, 91, 46, label, 'page', id);
      });

      const x = wide ? 488 : 194;
      const width = w - x - pad;
      const primaryY = wide ? 104 : 111;
      const primaryH = wide ? 145 : 92;
      box(c, x, primaryY + 5, width, primaryH, 17, '#193e60a3');
      box(c, x, primaryY, width, primaryH, 17, tint(c, x, primaryY, x + width, primaryY + primaryH, ['#145377', '#137d82']), '#98c6d9');
      text(c, '快速匹配', x + 22, primaryY + (wide ? 49 : 28), wide ? 40 : 25, '#faffff', 'left', 950);
      text(c, '真人单打 / 双打', x + 23, primaryY + (wide ? 103 : 65), wide ? 19 : 13, '#d3f1ec');
      racket(c, x + width - (wide ? 60 : 24), primaryY + primaryH * 0.50, LIME, wide ? 2.6 : 1);
      register(x, primaryY, width, primaryH, 'page', 'network');

      for (const [i, label, sub, id, color] of [[0, '排位单打', '挑战本地段位', 'ranked', '#24446d'], [1, '生涯巡回', '三种球场，逐站挑战', 'career', '#355661']]) {
        const gap = 12;
        const bw = wide ? (width - gap) / 2 : width;
        const bx = wide ? x + (bw + gap) * i : x;
        const by = wide ? 267 : 212 + i * 68;
        const bh = wide ? 111 : 59;
        box(c, bx, by + 4, bw, bh, 13, '#142f4f66');
        box(c, bx, by, bw, bh, 13, color, '#94bdce');
        text(c, label, bx + 15, by + (wide ? 36 : 18), wide ? 26 : 19, '#f5fbff', 'left', 900);
        text(c, sub, bx + 16, by + (wide ? 76 : 42), wide ? 15 : 11, '#d9e9ef');
        register(bx, by, bw, bh, 'page', id);
      }
      const tiles = [['电脑对战', 'cpu'], ['单人练习', 'practice'], ['每日挑战', 'daily'], ['好友房', 'club']];
      const gridX = wide ? x : 17;
      const gridY = wide ? 397 : 434;
      const bw = (w - gridX - pad - 3 * 9) / 4;
      tiles.forEach(([label, id], i) => button(gridX + i * (bw + 9), gridY, bw, 48,
        id === 'daily' && frame.dailyComplete ? '今日通关' : label, id === 'club' ? 'page' : 'mode', id));

      const courts = Object.entries(COURTS);
      const courtY = wide ? 472 : 515;
      const cw = (w - gridX - pad - 20) / 3;
      courts.forEach(([id, court], i) => button(gridX + i * (cw + 10), courtY, cw, 44, court.label,
        'court', id, game.state.court === id ? 'primary' : ''));
      if (!wide) text(c, `训练进度 ${Math.min(p.matches, 3)} / 3  ·  当前球场 ${COURTS[game.state.court].name}`, pad, 588, 13, '#41667d');
      const footer = [['签到', 'sign'], ['奖励', 'rewards'], ['任务', 'missions'], ['俱乐部', 'club'], ['成就', 'achievements']];
      const itemWidth = (w - 2 * pad - 4 * 9) / 5;
      box(c, pad - 6, wide ? 546 : 622, w - 2 * pad + 12, 69, 15, '#163650');
      footer.forEach(([label, id], i) => button(pad + i * (itemWidth + 9), wide ? 557 : 633,
        itemWidth, 43, label, 'page', id, 'dark'));
      return hits;
    }

    button(pad, 24, wide ? 132 : 89, 41, hub.fromEntry ? '返回封面' : '返回大厅', 'back', '', 'dark');
    text(c, pages[page], w / 2, 44, wide ? 29 : 21, INK, 'center', 950);
    if (wide) text(c, `${p.coins} 金币    ${p.tickets} 外观券`, w - pad, 45, 15, '#375b74', 'right');

    if (page === 'career') {
      TOUR.forEach((item, i) => {
        const x = wide ? pad + i * 352 : pad;
        const y = wide ? 104 : 99 + i * 209;
        const width = wide ? 333 : w - pad * 2;
        const height = wide ? 444 : 181;
        const fighter = ROSTER[item.rival];
        box(c, x, y + 4, width, height, 17, '#abc4d1');
        box(c, x, y, width, height, 17, '#f0f8fb', '#acced9');
        if (wide) image(c, portrait(item.rival) || cover, x + 10, y + 10, width - 20, 295, 12);
        else image(c, portrait(item.rival) || cover, x + 9, y + 9, 100, height - 18, 10);
        const tx = wide ? x + 16 : x + 129;
        const ty = wide ? y + 325 : y + 37;
        text(c, item.name, tx, ty, wide ? 25 : 21, INK, 'left', 900);
        text(c, `${COURTS[item.court].label} · ${fighter.name} · 五分制`, tx, ty + 29, 15, '#41677d');
        button(tx, ty + 52, wide ? width - 32 : width - 144, 47, p.tour > i ? '再战' : p.tour === i ? '挑战' : '未解锁',
          'tour', i, 'primary', p.tour < i);
      });
      return hits;
    }

    if (page === 'roster') {
      const fighter = ROSTER[preview];
      const startX = wide ? 33 : 17;
      const startY = 91;
      const fullX = wide ? 251 : 18;
      const fullY = wide ? 94 : 210;
      const fullW = wide ? 331 : 190;
      const fullH = fullW * 1.5;
      const sx = wide ? 622 : 219;
      const sw = w - sx - pad;
      const sy = wide ? 102 : 219;
      box(c, fullX - 4, fullY - 4, fullW + 8, fullH + 8, 21, '#f5fbfe');
      c.save();
      if (hub.showModel) {
        box(c, fullX, fullY, fullW, fullH, 18, tint(c, fullX, fullY, fullX + fullW, fullY + fullH,
          ['#152838', '#274b62', '#172d47']));
        const spot = { x: fullX + fullW * 0.50, y: fullY + fullH * 0.77 };
        c.beginPath();
        c.ellipse(spot.x, spot.y + 3, fullW * 0.34, fullW * 0.085, 0, 0, Math.PI * 2);
        c.fillStyle = '#0b1b2c';
        c.fill();
        c.strokeStyle = fighter.color;
        c.lineWidth = 2;
        c.stroke();
        const demo = hub.demoAt === null ? 0 : Math.max(0, STROKES.flat.animation - (time - hub.demoAt) * 0.57);
        tennisPlayer(c, spot, fullW / 85, { look: preview, kit: p.kit, racket: hub.previewRacket,
          swing: demo, direction: -1, swingForm: p.backhand, stroke: 'flat' }, 'player', {
          time, showcase: true, facing: demo ? 0.30 + 0.38 * Math.sin((1 - demo / STROKES.flat.animation) * Math.PI)
            : Math.sin((time - hub.switched) * 1.08) * 0.72
        });
      } else image(c, portrait(preview) || cover, fullX, fullY, fullW, fullH, 18);
      const pulse = Math.max(0, 1 - (time - hub.switched) / 0.42);
      if (pulse && pulse <= 1) {
        c.globalAlpha = pulse * 0.54;
        box(c, fullX, fullY, fullW, fullH, 18, tint(c, fullX, fullY, fullX + fullW, fullY + fullH,
          ['#ffffff00', fighter.color, '#ffffff00']));
      }
      c.restore();
      button(fullX + 8, fullY + 8, wide ? 86 : 69, 34, hub.showModel ? '看插画' : '看模型', 'previewStyle', '', 'dark');
      if (hub.showModel) button(fullX + fullW / 2 - 35, fullY + fullH - 55, 70, 40,
        '试挥拍', 'previewSwing', '', 'dark');
      IDS.forEach((id, i) => {
        const x = wide ? startX : startX + (i % 3) * 131;
        const y = wide ? startY + i * 80 : startY + Math.floor(i / 3) * 53;
        const width = wide ? 189 : 123;
        const rowH = wide ? 64 : 46;
        box(c, x, y, width, rowH, 11, id === preview ? '#1d4c68' : '#edf7fa', '#8fb8cc');
        image(c, portrait(id), x + 5, y + 5, rowH - 10, rowH - 10, 7, ROSTER[id].face);
        text(c, ROSTER[id].name, x + rowH + 1, y + rowH / 2, wide ? 20 : 15, id === preview ? '#f8ffff' : INK, 'left', 900);
        register(x, y, width, rowH, 'preview', id);
      });
      const active = IDS.indexOf(preview);
      button(fullX + 8, fullY + fullH - 55, wide ? 45 : 36, 40, '‹', 'preview', IDS[(active + IDS.length - 1) % IDS.length], 'dark');
      button(fullX + fullW - (wide ? 53 : 44), fullY + fullH - 55, wide ? 45 : 36, 40, '›', 'preview', IDS[(active + 1) % IDS.length], 'dark');
      box(c, sx - 10, sy - 12, sw + 19, wide ? 307 : 277, 15, '#f7fcffb8', '#b3cfdb');
      text(c, fighter.name, sx, sy + 19, wide ? 40 : 28, INK, 'left', 950);
      text(c, fighter.role, sx, sy + 52, wide ? 18 : 15, '#335e70');
      const bars = ['力量', '速度', '发球', '耐力'];
      for (let i = 0; i < bars.length; i += 1) {
        const barY = sy + 79 + i * (wide ? 43 : 40);
        text(c, bars[i], sx, barY, wide ? 15 : 13);
        text(c, fighter.stats[i], sx + sw, barY, 14, '#31546b', 'right', 850);
        box(c, sx, barY + 12, sw, 7, 3, '#b7cbd8');
        const filled = sw * fighter.stats[i] / 100;
        box(c, sx, barY + 12, filled, 7, 3, tint(c, sx, barY, sx + filled, barY, ['#336d86', '#70a99f']));
      }
      text(c, fighter.shot, sx, sy + (wide ? 269 : 249), wide ? 22 : 17, '#214c6b', 'left', 900);
      text(c, '球拍', wide ? sx : pad, wide ? 420 : 535, 15, '#2e536a');
      const rx = wide ? sx : pad;
      const ry = wide ? 442 : 556;
      const rw = ((wide ? sw : w - pad * 2) - 24) / 4;
      Object.entries(RACKETS).forEach(([id, item], i) => {
        const x = rx + i * (rw + 8);
        box(c, x, ry, rw, 60, 11, id === hub.previewRacket ? '#1c526d' : '#f3fafb', '#8db9c7');
        racket(c, x + rw / 2, ry + 19, item.color ?? '#95ba57', 0.80);
        text(c, p.rackets[id] ? item.name : '待兑换', x + rw / 2, ry + 47, 11,
          id === hub.previewRacket ? '#f7ffff' : '#345c73', 'center');
        register(x, ry, rw, 60, p.rackets[id] ? 'previewRacket' : 'page', p.rackets[id] ? id : 'shop');
      });
      button(rx, wide ? 532 : 650, wide ? sw : w - pad * 2, 53, '确认使用', 'confirm', '', 'primary');
      return hits;
    }

    function option(title, detail, buttonLabel, id, value, disabled = false) {
      return { title, detail, buttonLabel, id, value, disabled };
    }
    let rows;
    if (page === 'ranked') rows = [option(`本地段位积分 ${p.rank}`, '真人匹配 · 胜场 +25 / 负场 −15', '开始排位', 'queue', 'ranked', !available)];
    else if (page === 'network') rows = [option('真人单打', '两名玩家 · 快速排队', '开始匹配', 'queue', 'singles', !available),
      option('真人双打', '四名玩家 · 快速排队', '开始匹配', 'queue', 'doubles', !available), option('电脑单打', '正式规则 · 离线可玩', '开始比赛', 'mode', 'cpu')];
    else if (page === 'club') rows = [option('好友单打', '创建两人房间', '创建房间', 'create', 'singles', !available),
      option('好友双打', '创建四人房间', '创建房间', 'create', 'doubles', !available), option('加入房间', '输入好友的六位房间号', '输入号码', 'mode', 'join', !available)];
    else if (page === 'rackets' || page === 'locker' || page === 'shop') {
      const items = page === 'locker' ? KITS : RACKETS;
      const kind = page === 'locker' ? 'kit' : 'racket';
      const owned = kind === 'kit' ? p.kits : p.rackets;
      const currency = kind === 'kit' ? '外观券' : '金币';
      const money = kind === 'kit' ? p.tickets : p.coins;
      rows = Object.entries(items).map(([id, item]) => option(item.name, p[kind] === id ? '当前装备' : owned[id] ? '已拥有' : `${item.cost} ${currency}`,
        p[kind] === id ? '已装备' : owned[id] ? '装备' : '兑换', 'equip', { kind, id }, p[kind] === id || !owned[id] && money < item.cost));
      if (page === 'shop') rows.push(option('球衣兑换', `余额 ${p.tickets} 外观券`, '查看球衣', 'page', 'locker'));
    } else if (page === 'sign') rows = [option('每日签到', '今日奖励 · 40 金币 + 1 外观券', p.signed >= date ? '已签到' : '签到', 'sign', null, p.signed >= date)];
    else if (page === 'missions' || page === 'rewards') rows = TASKS.map(task => option(task.name,
      `${Math.min(p[task.key], task.target)} / ${task.target} · ${task.coins} 金币${task.tickets ? ` + ${task.tickets} 券` : ''}`,
      p.claims[task.id] ? '已领取' : '领取', 'claim', task.id, p.claims[task.id] || p[task.key] < task.target));
    else if (page === 'achievements') rows = ACHIEVEMENTS.map(item => option(item.name,
      `${Math.min(p[item.key], item.target)} / ${item.target}`, p[item.key] >= item.target ? '已达成' : '进行中'));
    else if (page === 'settings') rows = [option('游戏声音', frame.muted ? '已静音' : '击球、弹地和提示音', frame.muted ? '开启' : '静音', 'mute'),
      option('反拍方式', BACKHAND[p.backhand], '切换握拍', 'backhand'),
      option('操作说明', '摇杆跑位，按键或滑动选球路', '查看说明', 'page', 'notice'),
      option('插画加载', '重新读取六位球员的展示插画', '刷新素材', 'refresh'), option('结束本次游客会话', '本地进度保留在本设备', '返回封面', 'exit')];
    else if (page === 'privacy') rows = [option('游客体验', '进度和选装保存在当前设备'), option('联机数据', '连服务器时仅交换匹配和比赛所需数据'), option('兑换方式', '金币和外观券通过游玩获得')];
    else rows = [option('赛场操作', '摇杆跑位 · 向上滑挑高 · 向下滑切削'), option('联机玩法', '匹配真人或与好友输入房间号开赛'), option('外观与进度', '完成任务或签到，领取本地奖励')];

    const rowX = wide ? 110 : 17;
    const rw = w - rowX * 2;
    rows.forEach((item, i) => {
      const y = 103 + i * (wide ? 88 : 97);
      const rh = wide ? 73 : 83;
      box(c, rowX, y + 3, rw, rh, 14, '#bacfda');
      box(c, rowX, y, rw, rh, 14, PAPER, '#a7c8d9');
      text(c, item.title, rowX + 15, y + 22, wide ? 22 : 17, INK, 'left', 900);
      text(c, item.detail, rowX + 15, y + (wide ? 50 : 59), wide ? 15 : 12, '#42677a');
      if (item.buttonLabel) {
        const width = wide ? 141 : 104;
        if (item.id) button(rowX + rw - width - 14, y + (wide ? 16 : 13), width, 39, item.buttonLabel,
          item.id, item.value, 'primary', item.disabled);
        else text(c, item.buttonLabel, rowX + rw - 16, y + rh / 2, 13, '#3a6674', 'right');
      }
    });
    if (!available && ['ranked', 'network', 'club'].includes(page)) text(c, '当前入口需要接入联机服务器', w / 2,
      wide ? 551 : 532, 15, '#7c4052', 'center');
    if (hub.toast && time < hub.toast.until) {
      box(c, w / 2 - 123, h - 63, 246, 42, 13, '#15344be9');
      text(c, hub.toast.label, w / 2, h - 42, 16, '#f7fbff', 'center');
    }
    return hits;
  }

  const hub = { WIDE, drawHub };
  if (commonJS) module.exports = hub;
  else globalThis.FlashHub = hub;
}());
