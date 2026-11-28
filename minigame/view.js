(function () {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { ballPosition, swingForm, CHARGE_TIME, NET_HEIGHT, WIN_SCORE, COURTS, STROKES, FINISHERS, FIGHTERS } = commonJS
    ? require('./tennis.js') : globalThis.FlashTennis;
  const { SERVICE_LINE, DOUBLES_WIDTH } = commonJS ? require('./match-rules.js') : globalThis.FlashRules;
  const { tennisPlayer } = commonJS ? require('./players.js') : globalThis.FlashPlayers;
  const { BACKHAND, ROSTER } = commonJS ? require('./club.js') : globalThis.FlashClub;
  const WIDTH = 420;
  const HEIGHT = 800;
  const PAD = { x: 95, y: 700, radius: 49 };
  const SHOT_BUTTONS = {
    flat: { x: 311, y: 704, radius: 40, text: '平击', color: '#e4ff79', shade: '#9bcd47' },
    slice: { x: 233, y: 679, radius: 31, text: '切削', color: '#a3efff', shade: '#58acd9' },
    lob: { x: 371, y: 648, radius: 30, text: '挑高', color: '#ffe89a', shade: '#e8ab4d' },
    volley: { x: 375, y: 754, radius: 29, text: '截击', color: '#ffd0b6', shade: '#ef917e' },
    ultimate: { x: 218, y: 751, radius: 29, text: '终结', color: '#e5ff74', shade: '#9a73cc' }
  };
  const ACTION = { x: 35, y: 651, w: 350, h: 60 };
  const HOME_BUTTON = { x: 263, y: 22, w: 87, h: 44 };
  const SLIDE = { x: 48, y: 755, w: 94, h: 39 };
  const LOBBY_PRIMARY = { x: 42, y: 322, w: 336, h: 66 };
  const LOBBY_SECONDARY = { x: 42, y: 402, w: 336, h: 66 };
  const LOBBY_CANCEL = { x: 42, y: 627, w: 336, h: 54 };
  const ROOM_JOIN = { x: 42, y: 635, w: 336, h: 55 };
  const ROOM_CHAT = { x: 113, y: 704, w: 194, h: 44 };
  const MATCH_CHAT = { x: 18, y: 172, w: 76, h: 36 };
  const GRIP = { x: 308, y: 168, w: 98, h: 36 };
  const ROOM_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '删除']
    .map((key, i) => ({ key, x: 42 + (i % 3) * 114, y: 351 + Math.floor(i / 3) * 67, w: 108, h: 58 }));
  const RESULT_HOME = { x: 118, y: 728, w: 184, h: 44 };
  const AUDIO = { x: 357, y: 21, w: 48, h: 48 };
  const ARENA = {
    width: 1120, height: 630,
    home: { x: 974, y: 20, w: 92, h: 43 }, audio: { x: 1071, y: 20, w: 43, h: 43 },
    chat: { x: 24, y: 78, w: 79, h: 40 },
    grip: { x: 24, y: 128, w: 110, h: 37 },
    action: { x: 570, y: 421, w: 191, h: 53 }, resultHome: { x: 359, y: 421, w: 191, h: 53 },
    pad: { x: 109, y: 509, radius: 53 }, slide: { x: 57, y: 578, w: 104, h: 40 },
    shots: {
      flat: { ...SHOT_BUTTONS.flat, x: 985, y: 522, radius: 42 },
      slice: { ...SHOT_BUTTONS.slice, x: 907, y: 492, radius: 29 },
      lob: { ...SHOT_BUTTONS.lob, x: 985, y: 429, radius: 29 },
      volley: { ...SHOT_BUTTONS.volley, x: 1061, y: 479, radius: 29 },
      ultimate: { ...SHOT_BUTTONS.ultimate, x: 1062, y: 559, radius: 29 }
    }
  };
  const INK = '#101a2c';
  const LIGHT = '#f4fbff';
  const DIM = '#a4b6cd';
  const LIME = '#ddff71';
  const CORAL = '#ffad7d';
  const TAU = Math.PI * 2;
  const font = '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  const COURT_CARDS = Object.keys(COURTS).map((id, index) => ({ id, x: 18 + index * 131, y: 686, w: 122, h: 70 }));
  const PALETTES = {
    hard: { sky: ['#329ce4', '#73c6ef', '#c9f2ff'], hills: ['#82bfd8', '#4ca4bd'], stands: ['#277298', '#15405d'],
      apron: ['#429eaa', '#218083'], court: ['#2457ad', '#286bc4', '#348fdb'], stripe: '#e9f7ff12', accent: '#88edf2' },
    clay: { sky: ['#e88e78', '#f9be8d', '#ffefd5'], hills: ['#ecad83', '#b97470'], stands: ['#9e6249', '#623d45'],
      apron: ['#eca374', '#b96554'], court: ['#b34a32', '#d16830', '#e79146'], stripe: '#ffe7ac18', accent: '#ffd38e' },
    grass: { sky: ['#40add8', '#8dd5eb', '#ddfae9'], hills: ['#8abf9c', '#55a683'], stands: ['#448565', '#255644'],
      apron: ['#63a291', '#36836d'], court: ['#256e55', '#359b54', '#5dbc5e'], stripe: '#e6ffaa34', accent: '#b8ff8c' }
  };
  const ARENA_COLORS = {
    clay: { floor: ['#756157', '#332d33'], deck: ['#996b54', '#724a43'], court: ['#984e3d', '#af5e43', '#bd6c4b'],
      stripe: '#ffcfaa0b', light: '#f5cc9d', shadow: '#4e2d32', haze: '#b866452f' },
    hard: { floor: ['#415e6b', '#1c2d44'], deck: ['#3f8790', '#2b6070'], court: ['#2a5192', '#3563a6', '#3f72b7'],
      stripe: '#a4deff0e', light: '#9ee7ed', shadow: '#1c3158', haze: '#27527425' },
    grass: { floor: ['#566957', '#263c3b'], deck: ['#497a64', '#32624f'], court: ['#42705b', '#518253', '#669963'],
      stripe: '#e3ffc32b', light: '#d8efa7', shadow: '#243f35', haze: '#476a4b35' }
  };

  function rounded(ctx, x, y, w, h, radius, fill, stroke) {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function shape(ctx, coords, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function oval(ctx, x, y, w, h, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.001, w), Math.max(0.001, h), 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function label(ctx, text, x, y, size, color = LIGHT, align = 'center', weight = 650) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function gradient(ctx, y0, y1, stops) {
    const shade = ctx.createLinearGradient(0, y0, 0, y1);
    for (const [position, color] of stops) shade.addColorStop(position, color);
    return shade;
  }

  function lightning(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    shape(ctx, [3, -12, -8, 1, -1, 1, -4, 12, 9, -3, 2, -3], color);
    ctx.restore();
  }

  function ground(x, y, z = 0) {
    const scale = 121 + y * 31;
    return { x: 210 + x * scale, y: 360 + y * 139 + y * y * 21 - z * (115 + y * 24) };
  }

  function arenaGround(x, y, z = 0) {
    const depth = (y + 1) / 2;
    const perspective = 1 / (1 - 0.37 * depth);
    return { x: ARENA.width / 2 + x * 190 * perspective,
      y: 192 + (194 * depth - z * 90) * perspective };
  }

  function courtPath(ctx, points, project, fill, stroke, width) {
    const coords = [];
    for (const [x, y, z] of points) {
      const spot = project(x, y, z);
      coords.push(spot.x, spot.y);
    }
    shape(ctx, coords, fill, stroke, width);
  }

  const courtLine = (ctx, points, color, width, project = ground) => courtPath(ctx, points, project, null, color, width ?? 1.6);
  const courtShape = (ctx, points, fill, project = ground) => courtPath(ctx, points, project, fill);

  function courtMarks(ctx, doubles, project = ground) {
    if (doubles) courtLine(ctx, [[-DOUBLES_WIDTH, -1], [DOUBLES_WIDTH, -1], [DOUBLES_WIDTH, 1], [-DOUBLES_WIDTH, 1], [-DOUBLES_WIDTH, -1]], '#eaf6eb', 2.4, project);
    courtLine(ctx, [[-1, -1], [-1, 1]], '#f0f8ed', 2.3, project);
    courtLine(ctx, [[1, -1], [1, 1]], '#f0f8ed', 2.3, project);
    const end = doubles ? DOUBLES_WIDTH : 1;
    for (const y of [-1, 1]) {
      courtLine(ctx, [[-end, y], [end, y]], '#f0f8ed', 2.4, project);
      courtLine(ctx, [[0, y], [0, y - y * 0.035]], '#f0f8ed', 2.1, project);
    }
    for (const y of [-SERVICE_LINE, SERVICE_LINE]) courtLine(ctx, [[-1, y], [1, y]], '#eef8f0e8', 1.85, project);
    courtLine(ctx, [[0, -SERVICE_LINE], [0, SERVICE_LINE]], '#eef8f0e8', 1.85, project);
  }

  function cloud(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    oval(ctx, 0, 12, 63, 10, '#f9feff92');
    oval(ctx, -11, 7, 29, 15, '#fafdffd6');
    oval(ctx, 10, -1, 26, 22, '#fafdffda');
    oval(ctx, 37, 8, 30, 12, '#f9feffb2');
    ctx.restore();
  }

  function sidelineDeck(ctx, palette) {
    ctx.fillStyle = gradient(ctx, 258, 570, [[0, palette.apron[0]], [1, palette.stands[1]]]);
    ctx.fillRect(0, 260, WIDTH, 340);
    for (const mirror of [false, true]) {
      ctx.save();
      if (mirror) { ctx.translate(WIDTH, 0); ctx.scale(-1, 1); }
      shape(ctx, [0, 262, 93, 244, 40, 379, 0, 469], '#122b4276');
      shape(ctx, [0, 272, 69, 259, 35, 349, 0, 365], '#e3f8fa23');
      shape(ctx, [0, 277, 66, 264], null, '#f1fdff7b', 1.7);
      shape(ctx, [0, 304, 54, 282, 43, 309, 0, 334], palette.stands[1], '#effffc60');
      shape(ctx, [0, 309, 44, 288], null, palette.accent, 2.2);
      shape(ctx, [0, 365, 26, 352, 11, 392, 0, 401], '#bedee85e');
      ctx.restore();
    }
  }

  function scenery(ctx, court = 'hard', doubles = false) {
    const palette = PALETTES[court];
    const width = doubles ? DOUBLES_WIDTH : 1.13;
    ctx.fillStyle = gradient(ctx, 22, 236, [[0, palette.sky[0]], [0.62, palette.sky[1]], [1, palette.sky[2]]]);
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    cloud(ctx, 35, 106, 0.76);
    cloud(ctx, 365, 110, 0.9);
    cloud(ctx, 198, 163, 0.48);
    shape(ctx, [0, 174, 58, 151, 84, 167, 118, 161, 165, 177, 214, 188, 0, 212], palette.hills[0]);
    shape(ctx, [420, 157, 391, 161, 366, 153, 323, 169, 294, 177, 248, 180, 223, 197, 420, 216], palette.hills[1]);
    shape(ctx, [0, 156, 63, 157, 119, 184, 301, 184, 357, 157, 420, 156, 420, 245, 0, 245], palette.stands[0]);
    const crowd = ['#fff0cb', '#deeef8', '#86d8e5', '#ffac91', '#516dc1', '#a2c861'];
    for (let row = 0; row < 4; row += 1) {
      const level = 187 + row * 8;
      shape(ctx, [0, level - 16, 126, level, 294, level, 420, level - 16], null, '#142f4b73', 5);
      for (let i = 0; i < 38; i += 1) {
        const x = i * 11 + (row % 2) * 4 + 5;
        const y = level - Math.max(0, (Math.abs(x - 210) - 80) * 0.117);
        if ((i + 3 * row) % 13 === 0) continue;
        const shift = ((i * 23 + row * 17) % 7) - 3;
        const dye = crowd[(i * 7 + row * 3) % crowd.length];
        oval(ctx, x + shift, y - 1.5, 2.9, 2.4, dye);
        oval(ctx, x + shift, y - 3.7, 1.45, 1.65, '#f0d0bb');
      }
    }
    shape(ctx, [0, 153, 67, 154, 120, 180, 116, 186, 64, 164, 0, 164], '#effbff');
    shape(ctx, [420, 153, 353, 154, 300, 180, 304, 186, 356, 164, 420, 164], '#effbff');
    shape(ctx, [0, 214, 125, 227, 294, 227, 420, 214, 420, 260, 0, 260], palette.stands[1]);
    shape(ctx, [0, 215, 125, 228, 294, 228, 420, 215], null, palette.accent, 2.6);
    for (const x of [35, 328]) {
      rounded(ctx, x, 226, 57, 10, 3, palette.stands[0]);
      shape(ctx, [x + 6, 231, x + 18, 231, x + 24, 229, x + 44, 229], null, '#e0f9fc98', 1.3);
    }
    rounded(ctx, 155, 218, 110, 21, 5, '#15324e', palette.accent);
    label(ctx, COURTS[court].name, 210, 229, 11, '#f7fcff', 'center', 800);

    sidelineDeck(ctx, palette);
    courtShape(ctx, [[-1.71, -1.33], [1.71, -1.33], [1.56, 1.53], [-1.56, 1.53]],
      gradient(ctx, 225, 610, [[0, palette.apron[0]], [1, palette.apron[1]]]));
    for (const side of [-1, 1]) {
      courtShape(ctx, [[1.28 * side, -1.32], [1.37 * side, -1.32], [1.39 * side, 1.53], [1.30 * side, 1.53]], '#789cc069');
      courtShape(ctx, [[1.42 * side, -1.32], [1.46 * side, -1.32], [1.55 * side, 1.53], [1.51 * side, 1.53]], '#94b5d64f');
    }
    courtShape(ctx, [[-width, -1.02], [width, -1.02], [width, 1.02], [-width, 1.02]],
      gradient(ctx, 240, 530, [[0, palette.court[0]], [0.52, palette.court[1]], [1, palette.court[2]]]));
    for (let row = 0; row < 8; row += 1) {
      const y = -1 + row * 0.25;
      if (row % 2 === 0 && court !== 'hard') courtShape(ctx, [[-width, y], [width, y], [width, y + 0.25], [-width, y + 0.25]], palette.stripe);
    }
    courtShape(ctx, [[-width, -1.01], [-width * 0.73, -1.01], [-width * 0.57, 1.01], [-width, 1.01]], '#d4ffff11');
    if (court !== 'hard') {
      for (let i = 0; i < 155; i += 1) {
        const p = ground(((i * 113) % 215) / 100 - 1.07, ((i * 137) % 198) / 100 - 0.99);
        ctx.fillStyle = i % 3 === 0 ? '#fff3c82d' : '#172a2a29';
        ctx.fillRect(p.x, p.y, court === 'clay' ? 2.2 : 1.1, court === 'clay' ? 0.8 : 3);
      }
    }
    if (!doubles) courtLine(ctx, [[-width, -1], [width, -1], [width, 1], [-width, 1], [-width, -1]], '#d8fcf8bd');
    courtMarks(ctx, doubles);
    ctx.fillStyle = gradient(ctx, 543, 638, [[0, '#0d172300'], [0.71, '#101a2cf0'], [1, INK]]);
    ctx.fillRect(0, 543, WIDTH, 257);
  }

  function arenaScenery(ctx, court, doubles, picture) {
    const { width, height } = ARENA;
    const palette = ARENA_COLORS[court];
    const fill = (points, color) => courtShape(ctx, points, color, arenaGround);
    const edge = (points, color, stroke) => courtLine(ctx, points, color, stroke, arenaGround);
    ctx.fillStyle = gradient(ctx, 0, 190, [[0, PALETTES[court].sky[0]], [1, PALETTES[court].stands[1]]]);
    ctx.fillRect(0, 0, width, height);
    if (picture) {
      const sw = picture.naturalWidth || picture.width;
      const sh = picture.naturalHeight || picture.height;
      ctx.drawImage(picture, 0, sh * 0.24, sw, sh * 0.53, 0, 0, width, 202);
      ctx.fillStyle = palette.haze;
      ctx.fillRect(0, 0, width, 198);
    } else {
      cloud(ctx, 193, 49, 1.55);
      cloud(ctx, 917, 44, 1.55);
      shape(ctx, [0, 118, 164, 73, 305, 124, 483, 101, 620, 129, 850, 84, 1120, 119, 1120, 180, 0, 180], PALETTES[court].hills[1]);
    }
    ctx.fillStyle = gradient(ctx, 147, height, [[0, '#24364000'], [0.12, palette.floor[0]], [1, palette.floor[1]]]);
    ctx.fillRect(0, 147, width, height - 147);
    for (const side of [-1, 1]) {
      fill([[1.65 * side, -1.31], [2.5 * side, -1.31], [2.5 * side, 1.43], [1.57 * side, 1.43]], `${palette.shadow}6b`);
      edge([[1.72 * side, -1.31], [1.6 * side, 1.45]], '#e4eeef38', 1.9);
      edge([[2.09 * side, -1.31], [2.01 * side, 1.45]], '#15233262', 2);
      for (const row of [-1.29, -0.79, -0.20, 0.4, 0.95, 1.37]) {
        edge([[1.66 * side, row], [2.66 * side, row]], '#15233248', 1.4);
      }
    }
    const apron = [[-1.59, -1.29], [1.59, -1.29], [1.58, 1.45], [-1.58, 1.45]];
    fill(apron, gradient(ctx, 164, 626, [[0, palette.deck[0]], [1, palette.deck[1]]]));
    edge([...apron, apron[0]], '#deeaed58', 1.9);
    const boundary = doubles ? DOUBLES_WIDTH : 1;
    const paint = boundary + 0.065;
    fill([[-paint, -1.03], [paint, -1.03], [paint, 1.038], [-paint, 1.038]],
      gradient(ctx, 190, 512, [[0, palette.court[0]], [0.56, palette.court[1]], [1, palette.court[2]]]));
    for (let row = 0; row < 8; row += 2) {
      const y = -1 + row / 4;
      fill([[-paint, y], [paint, y], [paint, y + 0.25], [-paint, y + 0.25]], palette.stripe);
    }
    fill([[-paint, -1.03], [-0.43, -1.03], [-0.70, 1.038], [-paint, 1.038]], '#19284411');
    fill([[0.43, -1.03], [paint, -1.03], [paint, 1.038], [0.05, 1.038]], '#ffefba10');
    for (let i = 0; i < 470; i += 1) {
      const row = ((i * 421) % 997) / 997;
      const p = arenaGround((((i * 571) % 991) / 991 * 2 - 1) * paint, row * 2 - 1);
      ctx.fillStyle = i % 3 === 0 ? '#0f263643' : '#fff4cb32';
      ctx.fillRect(p.x, p.y, 0.55 + row * 1.25, court === 'grass' ? 1 + row * 2.1 : 0.8);
    }
    courtMarks(ctx, doubles, arenaGround);
    const fenceY = arenaGround(0, -1.38).y;
    for (const side of [-1, 1]) {
      const x = side < 0 ? 43 : width - 209;
      rounded(ctx, x, fenceY + 8, 166, 31, 3, '#19303ddc', '#cce1db50');
      if (side < 0) {
        lightning(ctx, x + 47, fenceY + 23, 17, palette.light);
        label(ctx, '闪拍网球', x + 63, fenceY + 24, 12, '#f1f8eb', 'left', 850);
      } else {
        for (let i = 0; i < 3; i += 1) {
          const left = x + 65 + i * 15;
          shape(ctx, [left, fenceY + 30, left + 8, fenceY + 17, left + 12, fenceY + 17, left + 4, fenceY + 30], palette.light);
        }
      }
    }
    ctx.fillStyle = gradient(ctx, 535, 630, [[0, '#101d3300'], [1, '#10192cba']]);
    ctx.fillRect(0, 535, width, 95);
  }

  function net(ctx, doubles, project = ground) {
    const width = (doubles ? DOUBLES_WIDTH : 1) + 0.17;
    courtShape(ctx, [[-width, 0.017], [width, 0.017], [width, 0.085], [-width, 0.085]], '#0614264a', project);
    const top = NET_HEIGHT;
    courtShape(ctx, [[-width, 0], [width, 0], [width, 0, top], [-width, 0, top]], '#102b43bc', project);
    for (let x = -width + 0.05; x < width; x += 0.04) courtLine(ctx, [[x, 0], [x, 0, top]], '#d3eff049', 0.7, project);
    for (const row of [0.035, 0.068, 0.10]) courtLine(ctx, [[-width, 0, row], [width, 0, row]], '#cee9ef57', 0.7, project);
    courtLine(ctx, [[-width, 0, top], [width, 0, top]], '#eef7ec', 2.8, project);
    for (const x of [-width, width]) {
      courtLine(ctx, [[x, 0], [x, 0, top + 0.025]], '#142c47', 5.0, project);
      courtLine(ctx, [[x, 0, top + 0.021], [x, 0, top + 0.033]], '#eefff8', 4.4, project);
    }
  }

  function actor(ctx, fighter, side, time, moving, readyStroke, project, contact = null) {
    const spot = project(fighter.x, fighter.y);
    const size = (project === arenaGround ? 1.15 : 1.10) + fighter.y * 0.26;
    oval(ctx, spot.x + 5, spot.y + 3, 21 * size, 6.5 * size, '#102b516e');
    oval(ctx, spot.x + 3, spot.y + 2, 14 * size, 3.6 * size, '#0d29478c');
    if (side === 'player' || readyStroke === 'power') {
      oval(ctx, spot.x, spot.y, (24 + Math.sin(time * 12) * 2) * size, 8 * size, '#dcff722b', '#d9ff729e', 1.4);
    }
    if (fighter.swing > 0) {
      const stroke = SHOT_BUTTONS[fighter.stroke] || SHOT_BUTTONS.flat;
      const age = 1 - fighter.swing / (STROKES[fighter.stroke]?.animation || 0.29);
      ctx.save();
      ctx.translate(spot.x, spot.y);
      ctx.scale(size * fighter.direction, size);
      ctx.beginPath();
      const reverse = BACKHAND[fighter.swingForm];
      const rise = fighter.stroke === 'lob' || fighter.stroke === 'serve' || fighter.swingForm === 'single';
      const short = fighter.stroke === 'volley';
      ctx.ellipse(short ? 19 : 8, rise ? -41 : -27, short ? 27 : 40, rise ? 30 : 15,
        rise ? -0.74 : fighter.stroke === 'slice' ? 0.30 : -0.35, -1.5 + age, 0.72 + age * 1.25);
      ctx.globalAlpha = Math.max(0, 1 - age * 0.94);
      ctx.strokeStyle = reverse ? (fighter.swingForm === 'single' ? '#fff0be' : '#bbf4ff')
        : side === 'player' ? stroke.color : '#ffc29d';
      ctx.lineWidth = fighter.swingForm === 'double' ? 4.3 : 2.8;
      ctx.stroke();
      ctx.restore();
    }
    const incoming = readyStroke && readyStroke !== 'serve' && contact;
    tennisPlayer(ctx, spot, size, fighter, side, { time, moving, readyStroke,
      readyForm: incoming ? swingForm(fighter, contact) : null,
      readyDirection: incoming ? Math.sign(contact.x - fighter.x) || 1 : 1 });
  }

  function ballMachine(ctx, project) {
    const { x, y } = project(-0.11, -0.85);
    oval(ctx, x, y + 2, 20, 5, '#142638a9');
    rounded(ctx, x - 16, y - 17, 32, 16, 5, '#1b3548', '#90bfbc');
    rounded(ctx, x - 12, y - 28, 24, 13, 5, '#549f94', '#b2f5de');
    oval(ctx, x, y - 20, 6, 4, '#102b37', '#ddff71');
    oval(ctx, x - 11, y - 1, 4, 4, '#19242e');
    oval(ctx, x + 11, y - 1, 4, 4, '#19242e');
  }

  function landing(ctx, position, time, incoming, doubles, project) {
    const spot = project(position.x, position.y);
    const radius = 14 + Math.sin(time * 10) * 2;
    const dye = Math.abs(position.x) > (doubles ? DOUBLES_WIDTH : 1) || Math.abs(position.y) > 1
      ? CORAL : incoming ? LIME : '#a7fff2';
    oval(ctx, spot.x, spot.y, radius + 5, (radius + 5) * 0.43, null, '#ffffff6c', 1.3);
    oval(ctx, spot.x, spot.y, radius, radius * 0.43, '#122f5072', dye, 2);
    shape(ctx, [spot.x - 4, spot.y, spot.x + 4, spot.y], null, dye, 1.2);
    shape(ctx, [spot.x, spot.y - 2, spot.x, spot.y + 2], null, dye, 1.2);
  }

  function ball(ctx, pos, quality, trail, ready, time, stroke, finisher, project) {
    const spot = project(pos.x, pos.y, pos.z);
    const floor = project(pos.x, pos.y);
    const size = 4.5 + (pos.y + 1.05) * 1.15;
    const electric = quality === 'power' || quality === 'ultimate';
    const fast = electric || quality === 'perfect';
    const tint = FINISHERS[finisher]?.color || SHOT_BUTTONS[stroke]?.color || '#e1fff6';
    oval(ctx, floor.x + 1, floor.y, size * 1.25, size * 0.45, '#123e53aa');
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i += 1) {
        const first = trail[i - 1];
        const next = trail[i];
        const a = project(first.x, first.y, first.z);
        const b = project(next.x, next.y, next.z);
        ctx.globalAlpha = i / (trail.length + 1) * (fast ? 0.85 : 0.36);
        shape(ctx, [a.x, a.y, b.x, b.y], null, electric ? FINISHERS[finisher]?.color || '#edff7e' : tint, (fast ? 5 : 2.5) * i / trail.length);
        if (electric && i % 4 === 0) shape(ctx, [a.x - 9, a.y - 5, b.x + 4, b.y + 5], null, tint, 1.5);
      }
      ctx.globalAlpha = 1;
    }
    if (ready) oval(ctx, spot.x, spot.y, size + 5 + Math.sin(time * 18) * 1.5, size + 5, null,
      ready === 'perfect' ? '#eeff93' : '#d3ead0', ready === 'perfect' ? 2.8 : 1.5);
    if (fast) oval(ctx, spot.x, spot.y, size * 2, size * 2, '#e2ff7138');
    oval(ctx, spot.x, spot.y, size, size,
      gradient(ctx, spot.y - size, spot.y + size, [[0, '#ffffb5'], [0.5, '#e0ff64'], [1, '#a4c639']]), '#34452f', 1.25);
    ctx.beginPath();
    ctx.arc(spot.x - size * 0.31, spot.y - size * 0.19, size * 0.67, -1.02, 1.03);
    ctx.strokeStyle = '#fcffe1';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  function effects(ctx, items, time, near, project) {
    for (const item of items) {
      if ((item.y >= 0) !== near) continue;
      const progress = (time - item.time) / item.life;
      if (progress >= 1) continue;
      const spot = project(item.x, item.y, item.z || 0);
      ctx.globalAlpha = 1 - progress;
      if (item.type === 'bounce' || item.type === 'slide') {
        const r = 6 + progress * 25;
        const flatness = item.type === 'slide' ? 0.24 : 0.42;
        oval(ctx, spot.x, spot.y, r, r * flatness, null, item.color, 2.4);
        oval(ctx, spot.x, spot.y, r * 0.67, r * 0.67 * flatness, null, '#ffffd59e', 1.1);
        if (item.type === 'slide') {
          for (let i = -1; i <= 1; i += 1) {
            const offset = i * (8 + progress * 13);
            oval(ctx, spot.x + offset, spot.y + 4, 3 + 5 * progress, 2.6 + 3 * progress, item.color);
          }
        }
      } else {
        const strong = ['perfect', 'power', 'ultimate'].includes(item.quality);
        if (item.type === 'hit') {
          const next = project(item.x + item.vx * 0.08, item.y + item.vy * 0.08, item.z || 0);
          const angle = Math.atan2(next.y - spot.y, next.x - spot.x);
          ctx.save();
          ctx.translate(spot.x, spot.y);
          ctx.rotate(angle);
          const radius = strong ? 28 + progress * 32 : 14 + progress * 15;
          oval(ctx, 0, 0, radius, radius * 0.58, null, item.color, strong ? 2.5 : 1.6);
          ctx.globalAlpha *= 0.64;
          for (const offset of [-1, 0, 1]) {
            const length = (strong ? 52 : 23) + progress * (strong ? 40 : 18);
            shape(ctx, [radius * 0.23, offset * 7, length, offset * 11, radius * 0.52, offset * 7 + 3], item.color);
          }
          ctx.restore();
        }
        if (item.type === 'hit' && progress < (strong ? 0.6 : 0.32)) {
          const rays = [];
          for (let i = 0; i < 12; i += 1) {
            const angle = (i / 12) * TAU + item.time;
            const radius = (i % 2 ? 5 : strong ? 20 : 11) * (0.9 + progress * 1.2);
            rays.push(spot.x + Math.cos(angle) * radius, spot.y + Math.sin(angle) * radius);
          }
          shape(ctx, rays, '#ffffed', item.color, strong ? 2.4 : 1.4);
        }
        for (let i = 0; i < 8; i += 1) {
          const angle = i * TAU / 8 + item.time * 9;
          const x = Math.cos(angle);
          const y = Math.sin(angle);
          const r = 8 + (strong ? 52 : 33) * progress;
          shape(ctx, [spot.x + x * r, spot.y + y * r, spot.x + x * (r + 13), spot.y + y * (r + 13)], null, item.color, strong ? 3 : 2.2);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  function serveTarget(ctx, state, time) {
    if (!state.match || state.servingActor !== 'player') return;
    const lane = -state.serviceSide * Math.sign(state.actors.player.y);
    courtShape(ctx, [[0, 0], [lane, 0], [lane, -SERVICE_LINE], [0, -SERVICE_LINE]], '#dbf6a522', arenaGround);
    courtLine(ctx, [[0, -SERVICE_LINE], [lane, -SERVICE_LINE], [lane, 0]], '#e8fadb99', 2.5, arenaGround);
    const p = arenaGround(lane * 0.48, -0.43);
    oval(ctx, p.x, p.y, 19 + Math.sin(time * 4.7) * 1.8, 7, '#313a3875', '#f1fcad', 1.65);
    shape(ctx, [p.x - 5, p.y, p.x + 5, p.y], null, '#f4ffd0', 1.5);
    shape(ctx, [p.x, p.y - 3, p.x, p.y + 3], null, '#f4ffd0', 1.5);
  }

  function soundButton(ctx, muted) {
    rounded(ctx, 363, 27, 36, 36, 12, '#142338ce', '#526983');
    shape(ctx, [372, 42, 376, 42, 381, 38, 381, 52, 376, 48, 372, 48], '#dbe8f3');
    if (muted) {
      shape(ctx, [385, 42, 391, 48], null, '#dbe8f3', 1.6);
      shape(ctx, [391, 42, 385, 48], null, '#dbe8f3', 1.6);
    } else {
      for (const r of [5, 8]) {
        ctx.beginPath();
        ctx.arc(381.5, 45, r, -0.74, 0.74);
        ctx.strokeStyle = '#dbe8f3';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }

  function arenaSkyShade(ctx, x, y, width, scale = 1) {
    const height = 156 * scale;
    ctx.fillStyle = gradient(ctx, y, y + height, [[0, '#091b2cda'], [0.58, '#0e21394d'], [1, '#0b1b2d00']]);
    ctx.fillRect(x, y, width, height);
  }

  function arenaScore(ctx, state, frame) {
    arenaSkyShade(ctx, 0, 0, ARENA.width);
    const mode = state.online ? state.ranked ? '排位单打' : state.doubles ? '真人双打' : '真人单打'
      : state.drill ? '单人练习' : frame.daily ? '每日挑战' : '电脑对战';
    rounded(ctx, 24, 20, 186, 49, 10, '#0f2738d7', '#b6c9ce58');
    rounded(ctx, 24, 20, 4, 49, 2, ARENA_COLORS[state.court].light);
    label(ctx, COURTS[state.court].name, 39, 36, 16, '#f7fbf8', 'left', 900);
    label(ctx, mode, 39, 55, 11, '#b9d0d8', 'left', 750);
    button(ctx, ARENA.home, '返回首页', '#173044da', '#d1e2e064', '#f6fcff');
    ctx.save();
    ctx.translate(ARENA.audio.x + ARENA.audio.w / 2 - 381, ARENA.audio.y + ARENA.audio.h / 2 - 45);
    soundButton(ctx, frame.muted);
    ctx.restore();

    const center = ARENA.width / 2;
    if (state.drill) {
      rounded(ctx, center - 141, 20, 282, 62, 12, '#102939eb', '#b6c9ce69');
      label(ctx, '发球机练习', center, 36, 13, '#d1e6e4');
      label(ctx, `成功回球 ${state.drill.returns}  /  喂球 ${state.drill.balls}`, center, 61, 20, '#e4ff9d', 'center', 850);
      return;
    }
    rounded(ctx, center - 194, 22, 388, 65, 12, '#0a192895');
    rounded(ctx, center - 194, 17, 388, 65, 12, '#102535f4', '#bbd7db84');
    rounded(ctx, center - 187, 24, 178, 51, 7, '#264854');
    rounded(ctx, center + 9, 24, 178, 51, 7, '#4b3846');
    const player = FIGHTERS[state.actors.player.look];
    const rival = state.doubles ? '对方' : FIGHTERS[state.actors.cpu.look];
    for (const [team, sign, name, color] of [['player', -1, `你 · ${player}`, '#eaffac'], ['cpu', 1, rival, '#ffd7ba']]) {
      const side = center + sign * 170;
      const align = sign < 0 ? 'left' : 'right';
      label(ctx, name, side, state.match ? 41 : 48, 15, color, align, 850);
      label(ctx, state.score[team], center + 37 * sign, 49, 30, '#fffefa', 'center', 950);
      if (state.match) label(ctx, `${state.match.games[team]} 局  ·  ${state.match.sets[team]} 盘`, side, 62, 11, '#d6e7e9', align, 700);
      if (state.server === team) oval(ctx, center + 106 * sign, 41, 3.4, 3.4, color);
    }
    shape(ctx, [center, 33, center, 66], null, '#88a4ae65', 1);
    const deuce = state.match && state.match.points.player >= 3 && state.match.points.player === state.match.points.cpu;
    const status = state.match ? state.match.tie ? '抢七' : deuce ? '平分' : '三盘两胜' : frame.daily
      ? `挑战 ${frame.daily.label}  ${Math.min(2, frame.daily.hits)} / 2` : `先到 ${WIN_SCORE} 分`;
    rounded(ctx, center - 78, 87, 156, 24, 8, '#132737e9', '#c8e0e243');
    label(ctx, `${COURTS[state.court].label}  ·  ${status}`, center, 99, 12, '#eef5ee', 'center', 800);
  }

  function actionButton(ctx, text) {
    const { x, y, w, h } = ACTION;
    rounded(ctx, x, y + 5, w, h, 16, '#7c9c3b');
    rounded(ctx, x, y, w, h, 16, LIME, '#f4ffc1');
    label(ctx, text, 210, y + h / 2, 23, '#18251a', 'center', 850);
    shape(ctx, [350, 675, 356, 681, 350, 687], null, '#263e22', 2.2);
  }

  function button(ctx, rect, text, background = '#20344e', edge = '#526e86', ink = LIGHT) {
    rounded(ctx, rect.x, rect.y, rect.w, rect.h, 12, background, edge);
    label(ctx, text, rect.x + rect.w / 2, rect.y + rect.h / 2, 16, ink, 'center', 800);
  }

  function lobbyScreen(ctx, lobby, state, muted) {
    const { page, status, code } = lobby;
    const { mode, available, queue, count, need, message, action } = status;
    const modeName = page === 'ranked' ? '排位单打' : (mode === 'room' ? queue : page) === 'doubles' ? '真人 2v2' : '真人 1v1';
    const joining = mode === 'joining';
    const waiting = mode === 'queued' || mode === 'room' || joining;
    ctx.fillStyle = gradient(ctx, 0, 800, [[0, '#effbff'], [0.55, '#e0f2f6'], [1, '#dce8f1']]);
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    shape(ctx, [0, 303, 420, 196, 420, 327, 0, 435], '#7fcde224');
    rounded(ctx, 24, 26, 34, 36, 10, '#173d69');
    lightning(ctx, 41, 44, 24, LIME);
    label(ctx, '联机大厅', 67, 46, 19, '#173556', 'left', 850);
    button(ctx, HOME_BUTTON, '返回首页', '#e9f5fc', '#9ab8ca', '#203e59');
    soundButton(ctx, muted);
    const room = mode === 'room';
    const title = room ? '好友房' : page === 'join' ? '加入好友房' : modeName;
    label(ctx, title, 210, 157, 42, '#173556', 'center', 950);
    if (!available) {
      label(ctx, '当前入口尚未配置联机服务器', 210, 400, 17, '#173556');
      return;
    }
    if (waiting) {
      const queueing = mode === 'queued' || action === 'queue';
      label(ctx, room ? `${modeName}  ·  ${COURTS[status.court].label}  ·  凑齐自动开赛`
        : queueing ? '寻找真人玩家' : '正在连接好友房', 210, 219, 17, '#395e77');
      rounded(ctx, 42, 284, 336, 260, 21, '#afc8d5');
      rounded(ctx, 42, 278, 336, 260, 21, gradient(ctx, 278, 538, [[0, '#194771'], [1, '#193854']]), '#6d9eaf');
      label(ctx, room ? '把房间号发给好友' : joining ? '正在连接' : '正在匹配', 210, 321, 19, LIME, 'center', 850);
      label(ctx, room ? status.code : count ? `${count} / ${need} 人` : '···', 210, 401, 51, LIGHT, 'center', 900);
      if (room) label(ctx, `已加入 ${count} / ${need} 人`, 210, 481, 20, '#c8dcf2', 'center', 800);
      if (room && status.chat) label(ctx, `${status.chat.mine ? '你' : status.chat.name} · ${status.chat.text}`, 210, 573, 16, '#244e64');
      button(ctx, LOBBY_CANCEL, room ? '离开房间' : queueing ? '取消匹配' : '取消连接');
      if (room) button(ctx, ROOM_CHAT, '发送：准备好了', '#e8f7fa', '#9dbacb', '#214865');
      return;
    }
    if (page === 'join') {
      label(ctx, message || '输入好友发来的六位房间号', 210, 217, 16, message ? '#a53b36' : '#395e77');
      for (let i = 0; i < 6; i += 1) {
        const x = 42 + i * 57;
        rounded(ctx, x, 255, 51, 65, 11, '#f6fcff', i === code.length ? '#497c8a' : '#adc8d8');
        label(ctx, code[i] || '·', x + 25.5, 288, 27, code[i] ? '#173556' : '#7697aa', 'center', 850);
      }
      for (const key of ROOM_KEYS) button(ctx, key, key.key, '#f6fcff', '#adc8d8', '#173556');
      button(ctx, ROOM_JOIN, '加入房间', code.length === 6 ? '#d7f481' : '#d6e3eb', '#a4b9bd', '#334f62');
      return;
    }
    label(ctx, `${page === 'doubles' ? '四人双打' : '两人单打'}  ·  已选 ${COURTS[state.court].label}`, 210, 220, 17, '#395e77');
    button(ctx, LOBBY_PRIMARY, '开始匹配', '#d7f481', '#93b263', '#18251a');
    if (page !== 'ranked') {
      button(ctx, LOBBY_SECONDARY, '创建好友房', '#223d57', '#7199b2');
      label(ctx, '好友凭房间号加入，凑齐自动开赛', 210, 504, 14, '#395e77');
    }
    if (message) label(ctx, message, 210, 558, 15, '#a53b36');
  }

  function score(ctx, state, muted, daily) {
    ctx.fillStyle = gradient(ctx, 0, 112, [[0, '#102b52'], [0.57, '#123254ed'], [1, '#12325400']]);
    ctx.fillRect(0, 0, 420, 112);
    lightning(ctx, 34, 44, 24, LIME);
    label(ctx, '闪拍网球', 53, 44, 19, LIGHT, 'left', 800);
    const mode = state.online ? state.ranked ? '排位单打' : state.doubles ? '真人 2v2' : '真人 1v1'
      : state.drill ? '单人练习' : daily ? '每日挑战' : '电脑对战';
    label(ctx, mode, 245, 45, 13, DIM, 'right');
    button(ctx, HOME_BUTTON, '返回首页', '#1d4166', '#7fbbd5');
    soundButton(ctx, muted);
    if (state.drill) {
      rounded(ctx, 22, 84, 376, 68, 15, '#17375480');
      rounded(ctx, 22, 80, 376, 68, 15, '#183959', '#82b9d4');
      rounded(ctx, 30, 91, 4, 46, 2, '#c7f576');
      label(ctx, `${COURTS[state.court].label}  ·  发球机练习`, 40, 103, 17, LIME, 'left', 800);
      label(ctx, `成功回球 ${state.drill.returns}  /  喂球 ${state.drill.balls}`, 40, 130, 14, LIGHT, 'left');
      return;
    }
    for (const team of [
      { x: 18, tint: '#d9ff84', panel: '#155266', deep: '#18395a' },
      { x: 214, tint: '#ffd2ab', panel: '#694762', deep: '#2c365b' }
    ]) {
      rounded(ctx, team.x, 82, 188, 66, 14, '#112a4980');
      rounded(ctx, team.x, 77, 188, 66, 14,
        gradient(ctx, 77, 143, [[0, team.panel], [1, team.deep]]), '#b1def680');
      rounded(ctx, team.x + 11, 85, 24, 3, 1.5, team.tint);
    }
    label(ctx, '你 · ' + FIGHTERS[state.actors.player.look], 31, 104, 15, '#e6ffae', 'left', 800);
    label(ctx, state.doubles ? '对方' : FIGHTERS[state.actors.cpu.look], 387, 104, 15, '#ffe0c7', 'right', 800);
    const row = state.match ? 101 : 110;
    label(ctx, state.score.player, 160, row, 32, '#ffffff', 'center', 950);
    label(ctx, state.score.cpu, 260, row, 32, '#ffffff', 'center', 950);
    if (state.match) {
      label(ctx, `${state.match.games.player} 局  ·  ${state.match.sets.player} 盘`, 113, 128, 12, '#d0e5f4');
      label(ctx, `${state.match.games.cpu} 局  ·  ${state.match.sets.cpu} 盘`, 307, 128, 12, '#e2d9ed');
      const point = state.match.tie ? '抢七' : state.match.points.player >= 3 && state.match.points.player === state.match.points.cpu ? '平分' : '三盘两胜';
      rounded(ctx, 145, 151, 130, 24, 12, '#143751e9', '#adcedbbb');
      label(ctx, `${COURTS[state.court].label}  ·  ${point}`, 210, 163, 12, '#eff8ff');
    } else if (daily) {
      rounded(ctx, 99, 151, 222, 24, 12, '#143751e9', '#adcedbbb');
      label(ctx, `赢一局并完成 ${daily.label}  ${Math.min(2, daily.hits)} / 2`, 210, 163, 13, '#dfff88');
    } else {
      rounded(ctx, 145, 151, 130, 24, 12, '#143751e9', '#adcedbbb');
      label(ctx, `${COURTS[state.court].label}  ·  先到 ${WIN_SCORE} 分`, 210, 163, 12, '#eff8ff');
    }
  }

  function strokeIcon(ctx, x, y, stroke, color) {
    switch (stroke) {
      case 'slice': shape(ctx, [x - 10, y - 7, x - 2, y + 3, x + 10, y + 4, x + 6, y + 8], null, color, 2); break;
      case 'lob': shape(ctx, [x - 11, y + 6, x - 5, y - 4, x + 1, y - 7, x + 8, y + 1, x + 11, y + 6], null, color, 2); break;
      case 'volley': shape(ctx, [x - 8, y + 5, x + 8, y - 5, x + 3, y - 6, x + 8, y - 5, x + 7, y], null, color, 2); break;
      default: lightning(ctx, x, y, 19, color);
    }
  }

  function controls(ctx, game, input, wide = false) {
    const { state } = game;
    const { pad, shots, slide } = wide ? ARENA : { pad: PAD, shots: SHOT_BUTTONS, slide: SLIDE };
    const charge = Math.min(1, state.hold / CHARGE_TIME);
    const contact = game.playerContact();
    oval(ctx, pad.x, pad.y + 5, pad.radius + 7, pad.radius + 7, wide ? '#09172361' : '#081324');
    oval(ctx, pad.x, pad.y, pad.radius + 7, pad.radius + 7, wide ? '#12263890' : '#25445d', wide ? '#c9e0e08c' : '#81aec4', 1.5);
    oval(ctx, pad.x, pad.y, pad.radius, pad.radius,
      gradient(ctx, pad.y - pad.radius, pad.y + pad.radius,
        wide ? [[0, '#3758618d'], [1, '#1b283bbb']] : [[0, '#294b6b'], [1, '#182e47']]), '#7995a5a5');
    for (let index = 0; index < 4; index += 1) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(index * Math.PI / 2);
      shape(ctx, [-5, -pad.radius + 16, 0, -pad.radius + 10, 5, -pad.radius + 16], null, '#a7cde1', 1.65);
      ctx.restore();
    }
    const dx = pad.x + input.x * 25;
    const dy = pad.y + input.y * 25;
    oval(ctx, dx, dy + 3, 21, 21, '#0f233e');
    oval(ctx, dx, dy, 20, 20, gradient(ctx, dy - 20, dy + 20, [[0, '#92c3de'], [1, '#456c98']]), '#c8e7f3');
    oval(ctx, dx, dy - 2, 12, 12, '#c7edff20', '#d9eff950');
    const serve = state.phase === 'serve' && state.servingActor === 'player';
    const energy = state.actors.player.energy || 0;
    const finisher = FINISHERS[state.actors.player.look];
    const gauge = wide ? { x: 904, y: 372, w: 192 } : { x: 22, y: 596, w: 376 };
    rounded(ctx, gauge.x, gauge.y, gauge.w, 13, 7, '#13263e', '#6792ad');
    if (energy > 0) rounded(ctx, gauge.x + 3, gauge.y + 3, (gauge.w - 6) * energy / 100, 7, 4,
      gradient(ctx, gauge.y + 3, gauge.y + 10, [[0, '#f1ffae'], [1, finisher.color]]));
    lightning(ctx, gauge.x + 10, gauge.y - 14, 16, energy === 100 ? finisher.color : '#c5e5ed');
    label(ctx, energy === 100 ? `${finisher.name}就绪` : `能量 ${energy}%`, gauge.x + 25, gauge.y - 14, 13,
      energy === 100 ? finisher.color : '#e8f8ff', 'left', 800);
    for (const [stroke, button] of Object.entries(shots)) {
      const { x, y, radius, text, shade } = button;
      const color = stroke === 'ultimate' ? energy === 100 ? finisher.color : '#8296b0' : button.color;
      const major = stroke === 'flat';
      if (serve && !major && !(stroke === 'ultimate' && state.actors.player.look === 'tiechuan' && energy === 100)) continue;
      const held = state.holding && state.stroke === stroke;
      const canVolley = stroke === 'volley' && contact === 'volley';
      const enabled = stroke !== 'ultimate' || energy === 100;
      const edge = (major && contact) || canVolley ? '#f4ffc7' : color;
      oval(ctx, x, y + 4, radius + 3, radius + 3, wide ? '#07141cb8' : '#081320');
      oval(ctx, x, y, radius + 3, radius + 3, wide ? '#152736e0' : '#2a4863', edge, major && contact || canVolley ? 2.5 : 1.4);
      const top = enabled ? color : '#546978';
      const bottom = enabled ? shade : '#334454';
      oval(ctx, x, y, radius - 1, radius - 1, gradient(ctx, y - radius, y + radius, [[0, top], [1, bottom]]));
      oval(ctx, x, y - (held ? 0 : 3), radius - 7, radius - 7, held ? '#ffffff38' : '#ffffff13', '#ffffff38');
      const ink = enabled ? '#142c3d' : '#c9daea';
      strokeIcon(ctx, x, y - (major ? 11 : 9), serve && major ? 'serve' : stroke, ink);
      label(ctx, serve && major ? '发球' : major && held && charge === 1 ? '释放' : text, x, y + 10, major ? 18 : 14, ink, 'center', 850);
      if (major && held && !serve && charge > 0) {
        ctx.beginPath();
        ctx.arc(x, y, radius + 5, -Math.PI / 2, charge * TAU - Math.PI / 2);
        ctx.strokeStyle = charge === 1 ? '#fffadc' : '#f1ff8e';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
    if (state.phase === 'rally') label(ctx, '上滑挑高 · 下滑切削', wide ? 988 : 181, wide ? 610 : 625, 12, '#d0e4e6');
    if (state.phase === 'rally') button(ctx, slide, '滑步', wide ? '#1c3447ba' : '#284d6d', '#9ebbbda6');
    else label(ctx, '跑位', pad.x, wide ? 587 : 769, 14, '#d5e2e5');
    if (serve) label(ctx, '拖动瞄准', wide ? 985 : 315, wide ? 588 : 774, 12, '#d5e2e5');
  }

  function prompt(ctx, state, ready, wide = false) {
    let headline;
    let note;
    let color = LIME;
    let y = 532;
    if (state.drill && state.phase === 'serve') {
      headline = '发球机准备';
      note = '跑向落点，选好球路再挥拍';
      y = 520;
    } else if (state.drill && state.phase === 'point') {
      const returned = state.point.winner === 'player';
      headline = returned ? '成功回球' : '准备接下一球';
      note = state.point.reason === 'out' ? '出界' : state.point.reason === 'net' ? '触网' : '发球机连续喂球';
      color = returned ? LIME : CORAL;
      y = 405;
    } else if (state.phase === 'serve') {
      const player = state.servingActor === 'player';
      const who = player ? '轮到你发球' : state.servingActor === 'partner' ? '搭档发球' : '对手发球';
      headline = state.match?.attempt === 2 ? who + ' · 二发' : who;
      note = player ? (state.match ? '底线后发向对角发球区' : '拖动发球键瞄准')
        : state.doubles && state.receiver === 'partner' ? '这分由搭档接发' : '等球弹地后接发';
      y = 520;
    } else if (state.phase === 'point') {
      const { winner, reason, progress } = state.point;
      const unit = { game: '拿下一局', set: '拿下一盘', match: '赢下比赛' }[progress] || '得分';
      headline = winner ? `${winner === 'player' ? (state.doubles ? '你方' : '你') : '对方'}${unit}`
        : reason === 'let' ? '擦网重发' : '一发失误';
      note = { double: '来球弹地两次', out: '球出界', net: '球触网', footFault: '脚误',
        serveNet: '发球触网未过', serveOut: '发球落点出界', let: '保留原发球次数',
        doubleFault: '双误', wrongReceiver: '接发顺序错误' }[reason];
      color = winner === 'player' ? LIME : CORAL;
      y = 405;
    } else if (state.feedback) {
      headline = state.feedback.text;
      color = state.feedback.tone === 'ultimate' ? state.feedback.color || LIME
        : state.feedback.tone === 'cpu' ? CORAL : SHOT_BUTTONS[state.feedback.tone]?.color || LIME;
      y = ['power', 'ultimate'].includes(state.feedback.tone) ? 306 : 532;
    } else if (ready) {
      headline = ready === 'volley' ? '现在截击' : '现在挥拍';
    } else if (state.ball && state.ball.hitter === 'cpu') {
      headline = state.ball.bounced ? '追球挥拍' : '看准落点';
      color = '#d7e6f4';
    }
    if (!headline) return;
    if (wide) {
      if (state.phase === 'rally' && !ready && !state.feedback) return;
      const width = note ? 243 : Math.max(124, 36 + headline.length * 18);
      const top = 79;
      const left = ARENA.width - width - 24;
      const center = left + width / 2;
      const height = note ? 45 : 34;
      rounded(ctx, left, top, width, height, 8, '#102436ed', '#bcceda68');
      label(ctx, headline, center, top + (note ? 13 : 17), 16, color, 'center', 900);
      if (note) label(ctx, note, center, top + 32, 11, '#e0eef0');
      return;
    }
    const width = note ? 222 : Math.max(108, 22 + headline.length * 21);
    const height = note ? 58 : 38;
    const x = (420 - width) / 2;
    rounded(ctx, x, y + 4, width, height, 14, '#0a274482');
    rounded(ctx, x, y, width, height, 14, '#153351f2', '#8bc1d4bd');
    rounded(ctx, x + 7, y + 10, 3, height - 20, 2, color);
    label(ctx, headline, 210, y + 19, 20, color, 'center', 900);
    if (note) label(ctx, note, 210, y + 44, 13, '#d5e8f5');
  }

  function matchIntro(ctx, state, age, wide) {
    const width = wide ? ARENA.width : WIDTH;
    const height = wide ? ARENA.height : HEIGHT;
    const center = width / 2;
    const y = wide ? 305 : 390;
    const offset = wide ? (state.doubles ? 178 : 147) : 94;
    const enter = Math.max(0, 1 - age / 0.39) ** 3;
    const leave = Math.max(0, (age - 0.93) / 0.50);
    ctx.save();
    ctx.globalAlpha = Math.min(1, age * 14) * (1 - leave);
    ctx.fillStyle = '#09192596';
    ctx.fillRect(0, 0, width, height);
    for (const sign of [-1, 1]) {
      const yours = sign < 0;
      const fighter = state.actors[yours ? 'player' : 'cpu'];
      const profile = ROSTER[fighter.look];
      const x = center + sign * (offset + enter * (wide ? 100 : 65));
      const span = wide ? (state.doubles ? 159 : 138) : 82;
      const light = gradient(ctx, y - 104, y + 99, [[0, '#142e4795'], [1, `${profile.color}38`]]);
      shape(ctx, [x - span + 37, y - 105, x + span, y - 105, x + span - 37, y + 100, x - span, y + 100],
        light, `${profile.color}ac`);
      shape(ctx, [x - span + 31, y + 96, x + span - 37, y + 96], null, profile.color, 4);
      const landingY = y + 59;
      oval(ctx, x, landingY, wide ? 57 : 40, 9, '#0b1d31a6');
      if (!yours && state.drill) {
        rounded(ctx, x - 26, y - 12, 52, 64, 8, '#203750', '#aad9e8');
        oval(ctx, x, y + 5, 13, 8, '#071626', '#c1e2ea');
        oval(ctx, x, y + 4, 5, 5, LIME);
        label(ctx, '发球机', x, y + 82, wide ? 23 : 19, LIGHT, 'center', 900);
      } else {
        const side = yours ? 'player' : 'cpu';
        const teammates = state.doubles ? [fighter, state.actors[yours ? 'partner' : 'rival']] : [fighter];
        teammates.forEach((athlete, index) => {
          const slot = state.doubles ? (index ? 1 : -1) * (wide ? 54 : 31) : 0;
          const size = wide ? (state.doubles ? 1.65 : 2.15) : state.doubles ? 1.04 : 1.57;
          const arc = Math.sin(Math.min(1, Math.max(0, (age - index * 0.10) / 0.53)) * Math.PI);
          tennisPlayer(ctx, { x: x + slot, y: landingY - enter * 32 - arc * 16 }, size,
            { ...athlete, swing: 0, dash: 0, runBlend: 0 }, side,
            { time: age, showcase: true, facing: sign * (-0.38 + 1.15 * enter) });
          label(ctx, ROSTER[athlete.look].name, x + slot, y + 82, wide ? 22 : 16, LIGHT, 'center', 900);
        });
      }
      if (wide && !state.doubles) label(ctx, !yours && state.drill ? '定点回球练习' : profile.role, x, y + 126, 15, profile.color);
    }
    label(ctx, state.doubles ? '2 对 2' : 'VS', center, y - 1, wide ? 38 : 29, '#eaffad', 'center', 950);
    label(ctx, COURTS[state.court].name, center, y - 133, wide ? 18 : 15, LIGHT, 'center', 850);
    ctx.restore();
  }

  function celebration(ctx, fighter, x, y, size, age) {
    const accent = ROSTER[fighter.look].color;
    oval(ctx, x, y + 1, 25 * size, 5.5 * size, '#0b172aac', `${accent}79`, 1.4);
    ctx.save();
    const drift = Math.max(0, 1 - age / 2.2);
    ctx.globalAlpha = drift;
    for (let i = 0; i < 15; i += 1) {
      const phase = i * TAU / 15;
      const px = x + Math.cos(phase) * (22 + age * 51);
      const py = y - 55 * size + Math.sin(phase) * (27 + age * 37) + age ** 2 * 16;
      shape(ctx, [px, py - 5, px + 3, py, px, py + 4, px - 3, py + 1],
        i % 3 ? accent : '#fff7cb');
    }
    ctx.restore();
    tennisPlayer(ctx, { x, y }, size, { ...fighter, swing: 0, runBlend: 0, dash: 0 }, 'player',
      { time: age, victory: age, facing: 0.19 - 0.37 * Math.max(0, 1 - age) });
  }

  function arenaResult(ctx, state, daily, age) {
    const won = state.winner === 'player';
    const tint = won ? LIME : CORAL;
    const heading = daily ? (daily.cleared ? '今日挑战通关' : '每日挑战结束') : won ? '拿下比赛！' : '挑战结束';
    const summary = state.match ? state.match.sets : state.score;
    const detail = state.match ? state.match.completed.map(set => `${set.player}–${set.cpu}`).join('   /   ')
      : daily ? `${daily.label}  ${Math.min(2, daily.hits)} / 2` : '';
    ctx.fillStyle = '#091827aa'; ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    rounded(ctx, 328, 135, 464, 363, 18, '#112b3eed', '#b8cfce98');
    lightning(ctx, 560, 171, 30, tint);
    label(ctx, heading, 560, 215, 32, '#fbfff9', 'center', 950);
    const x = won ? 644 : 560;
    if (won) celebration(ctx, state.actors.player, 448, 378, 1.77, age);
    label(ctx, `${summary.player}  :  ${summary.cpu}`, x, 286, 63, tint, 'center', 950);
    if (detail) label(ctx, detail, x, 345, 16, '#e4eef0', 'center');
    label(ctx, `最长 ${state.longest} 拍   ·   完美击球 ${state.perfects} 次`, x, detail ? 387 : 355, 14, '#bfd4da');
    button(ctx, ARENA.resultHome, '返回首页', '#263e52', '#a5c0c9');
    const again = state.online && state.ready ? `再赛准备 ${state.ready}/${state.players}` : '再来一场';
    button(ctx, ARENA.action, again, '#d6ef81', '#eeffb7', '#1b3128');
  }

  function result(ctx, state, daily, age) {
    ctx.fillStyle = '#0c1529bc';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    rounded(ctx, 24, 176, 372, 409, 22, '#172943', '#6e8aa3');
    const won = state.winner === 'player';
    lightning(ctx, 210, 231, 36, won ? LIME : CORAL);
    label(ctx, daily ? (daily.cleared ? '今日挑战通关' : '每日挑战结束') : won ? '拿下比赛！' : '挑战结束', 210, 288, 36, LIGHT, 'center', 900);
    const summary = state.match ? state.match.sets : state.score;
    const x = won ? 271 : 210;
    if (won) celebration(ctx, state.actors.player, 115, 438, 1.55, age);
    label(ctx, `${summary.player}  :  ${summary.cpu}`, x, 354, 61, won ? LIME : CORAL, 'center', 900);
    let details = won ? `已连胜 ${state.streak} 场` : `最高连胜 ${state.best} 场`;
    if (daily) details = `${daily.label}  ${Math.min(daily.hits, 2)} / 2`;
    if (state.match) details = state.match.completed.map(set => `${set.player}–${set.cpu}`).join('  /  ');
    label(ctx, details, x, 409, 17, LIGHT);
    if (state.newBest) label(ctx, '刷新本地纪录', x, 442, 15, LIME, 'center', 850);
    shape(ctx, [49, 480, 371, 480], null, '#47617d');
    label(ctx, '最长对打', 129, 511, 14, DIM);
    label(ctx, '完美击球', 289, 511, 14, DIM);
    label(ctx, `${state.longest} 拍`, 129, 546, 23, LIGHT, 'center', 800);
    label(ctx, `${state.perfects} 次`, 289, 546, 23, LIGHT, 'center', 800);
    const again = state.online && state.ready ? `再赛准备 ${state.ready}/${state.players}` : '再来一场';
    actionButton(ctx, again);
    button(ctx, RESULT_HOME, '返回首页');
  }

  function draw(ctx, game, frame) {
    const { state } = game;
    const { time, input, trail, particles, muted } = frame;
    if (frame.lobby) { lobbyScreen(ctx, frame.lobby, state, muted); return; }
    if (state.phase === 'title') return;
    const wide = frame.wideMatch;
    const project = wide ? arenaGround : ground;
    const ended = state.phase === 'result';
    const moving = state.actors.player.moving && (state.phase === 'serve' || state.phase === 'rally');
    const near = state.actors.player;
    const active = state.ball;
    const intro = frame.introAt === null ? Infinity : time - frame.introAt;
    const introducing = !ended && intro >= 0 && intro < 1.43;
    const actorsVisible = !introducing || intro >= 0.96;
    const position = active ? ballPosition(active) : state.phase === 'serve' && !state.drill && actorsVisible
        ? { ...state.actors[state.servingActor], x: state.actors[state.servingActor].x - 0.17, z: 0.29 + Math.sin(time * 6) * 0.015 }
        : null;
    const impact = particles.find(item => item.type === 'hit' && ['perfect', 'power', 'ultimate'].includes(item.quality)
      && time - item.time < 0.16);
    ctx.save();
    if (impact) {
      const age = time - impact.time;
      const strength = (1 - age / 0.16) ** 2 * (impact.quality === 'perfect' ? 0.65 : 1);
      ctx.translate(Math.sin(age * 103) * strength * 5.2, Math.sin(age * 125) * strength * 3.4);
    }
    if (wide) {
      if (frame.arena) ctx.drawImage(frame.arena, 0, 0, ARENA.width, ARENA.height);
      else arenaScenery(ctx, state.court, state.doubles, frame.arenaArt);
      if (state.phase === 'serve') serveTarget(ctx, state, time);
    } else if (frame.scene) ctx.drawImage(frame.scene, 0, 0, WIDTH, HEIGHT);
    else scenery(ctx, state.court, state.doubles);
    if (active && !active.bounced) landing(ctx, active.to, time, active.hitter === 'cpu', state.doubles && active.stroke !== 'serve', project);
    if (state.drill && actorsVisible) ballMachine(ctx, project);
    else if (actorsVisible) {
      const opposite = [['cpu', state.actors.cpu], ...(state.actors.rival ? [['rival', state.actors.rival]] : [])];
      for (const [id, fighter] of opposite.sort((a, b) => a[1].y - b[1].y)) {
        actor(ctx, fighter, id, time, Boolean(active && fighter.moving), false, project);
      }
    }
    effects(ctx, particles, time, false, project);
    if (position && position.y < 0) ball(ctx, position, active && active.quality, trail, null, time, active?.stroke, active?.finisher, project);
    net(ctx, state.doubles, project);
    // Draw the near actor and ball from back to front to preserve their depth cues.
    const nearBall = position && position.y >= 0;
    const paintNearBall = () => ball(ctx, position, active && active.quality,
      trail, game.playerContact(), time, active?.stroke, active?.finisher, project);
    let readyStroke = null;
    if (state.holding) {
      readyStroke = state.phase === 'serve' ? 'serve' : state.stroke === 'ultimate' ? FINISHERS[near.look].stroke
        : state.stroke === 'flat' && state.hold >= CHARGE_TIME ? 'power' : state.stroke;
    }
    const nearActors = [['player', near], ...(state.actors.partner ? [['partner', state.actors.partner]] : [])];
    let paintPending = nearBall;
    for (const [id, fighter] of nearActors.sort((a, b) => a[1].y - b[1].y)) {
      if (paintPending && position.y < fighter.y) { paintNearBall(); paintPending = false; }
      if (actorsVisible) actor(ctx, fighter, id, time, id === 'player' ? moving : fighter.moving, id === 'player' ? readyStroke : null,
        project, active?.hitter === 'cpu' ? position : null);
      if (state.doubles && actorsVisible) {
        const spot = project(fighter.x, fighter.y);
        rounded(ctx, spot.x - (id === 'player' ? 14 : 21), spot.y + 4, id === 'player' ? 28 : 42, 18, 6, '#132439', '#7996ab');
        label(ctx, id === 'player' ? '你' : '搭档', spot.x, spot.y + 13, 11, id === 'player' ? LIME : '#c9e8ff');
      }
    }
    if (paintPending) paintNearBall();
    effects(ctx, particles, time, true, project);
    ctx.restore();
    if (introducing) matchIntro(ctx, state, intro, wide);
    if (wide) arenaScore(ctx, state, frame);
    else score(ctx, state, muted, frame.daily);
    if (ended) {
      const age = Math.max(0, time - frame.resultAt);
      if (wide) arenaResult(ctx, state, frame.daily, age);
      else result(ctx, state, frame.daily, age);
    }
    else {
      controls(ctx, game, input, wide);
      button(ctx, wide ? ARENA.grip : GRIP, BACKHAND[frame.hub.profile.backhand], '#14283eea', '#87b6c1');
      if (state.online) {
        button(ctx, wide ? ARENA.chat : MATCH_CHAT, '好球！', '#18384be0', '#98bac8');
        if (frame.chat) {
          if (wide) rounded(ctx, 110, 83, 162, 30, 8, '#112939e9');
          label(ctx, `${frame.chat.mine ? '你' : frame.chat.name} · ${frame.chat.text}`, wide ? 120 : 111, wide ? 98 : 189, 13, '#f7ffff', 'left', 850);
        }
      }
      prompt(ctx, state, game.playerContact(), wide);
      if (state.paused) {
        const center = (wide ? ARENA.width : WIDTH) / 2;
        rounded(ctx, center - 156, 276, 312, 112, 18, '#172943f5', '#7292a5');
        label(ctx, '等待玩家重新连接', center, 316, 23, LIGHT, 'center', 850);
        label(ctx, '比赛暂时暂停', center, 357, 14, DIM);
      }
    }
  }

  const view = { WIDTH, HEIGHT, ACTION, AUDIO, PAD, SHOT_BUTTONS, COURT_CARDS, RESULT_HOME, SLIDE, ARENA,
    HOME_BUTTON, LOBBY_PRIMARY, LOBBY_SECONDARY, LOBBY_CANCEL, ROOM_JOIN, ROOM_KEYS, ROOM_CHAT, MATCH_CHAT, GRIP,
    draw, scenery, arenaScenery, arenaSkyShade };
  if (commonJS) module.exports = view;
  else globalThis.FlashView = view;
}());
