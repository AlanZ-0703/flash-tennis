(function () {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { STROKES } = commonJS ? require('./tennis.js') : globalThis.FlashTennis;
  const { KITS, RACKETS } = commonJS ? require('./club.js') : globalThis.FlashClub;
  const TAU = Math.PI * 2;
  const COLOR = {
    player: { top: '#f4f6e7', trim: '#aff04f', shorts: '#203851', skin: '#e5a677', hair: '#283858',
      cap: '#d8ff6b', shoe: '#ecf6e6', sole: '#315766', racket: '#dcff77' },
    cpu: { top: '#ff9b72', trim: '#e86563', shorts: '#714767', skin: '#be7d64', hair: '#57364f',
      cap: '#ffc390', shoe: '#fae2bb', sole: '#734666', racket: '#ffcf99' },
    partner: { top: '#8adfff', trim: '#3d84c0', shorts: '#2c3f73', skin: '#ce9876', hair: '#343449',
      cap: '#dcf6ff', shoe: '#d9ebff', sole: '#445385', racket: '#b1e7ff' },
    rival: { top: '#ad7be4', trim: '#8958c7', shorts: '#483d73', skin: '#a76d52', hair: '#302742',
      cap: '#d9a0e9', shoe: '#f1e4ff', sole: '#59457a', racket: '#edc7ff' },
    linlan: { top: '#c9eed3', trim: '#69b990', shorts: '#274c41', skin: '#d49a76', hair: '#26363c',
      cap: '#8ecd9a', shoe: '#edf4d7', sole: '#3a6d52', racket: '#aff5a7' },
    tiechuan: { top: '#505b73', trim: '#f5be61', shorts: '#323846', skin: '#b47a54', hair: '#292835',
      cap: '#ffd37a', shoe: '#eedaaf', sole: '#6e5360', racket: '#ffcb78' }
  };
  const vec = (x, y, z) => ({ x, y, z });
  const add = (a, b) => vec(a.x + b.x, a.y + b.y, a.z + b.z);
  const sub = (a, b) => vec(a.x - b.x, a.y - b.y, a.z - b.z);
  const scale = (v, n) => vec(v.x * n, v.y * n, v.z * n);
  const cross = (a, b) => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const norm = v => scale(v, 1 / (Math.hypot(v.x, v.y, v.z) || 1));
  const shades = new Map();
  // Build, leg length, head scale, reach, carry height and follow-through speed.
  const ATHLETE = {
    player: [1.03, 1.02, 0.83, 1.13, 0, 1.1],
    cpu: [0.88, 0.94, 0.84, 0.94, -4, 1.06],
    partner: [0.96, 1.12, 0.79, 1.08, 1, 0.90],
    rival: [0.94, 1.06, 0.79, 1.14, 2, 0.93],
    linlan: [0.87, 1.07, 0.79, 0.88, 4, 1.20],
    tiechuan: [1.18, 1.16, 0.77, 1.10, 4, 0.83]
  };
  // The four poses are preparation, contact, follow-through and recovery.
  // Each pose defines wrist position, racket angles, knee bend and weight shift.
  const READY = [18, 7, 6, 0.61, 0.18, 0, 0];
  const POSES = {
    flat: [[23, 9, -13, 1.07, -1.04, -3, -2], [25, 13, 15, 1.30, 0.25, -1, 4],
      [-3, 20, 23, -1.04, 0.54, 1, 3], READY],
    slice: [[21, 26, -8, 0.43, -0.43, 0, -2], [23, 11, 14, 1.19, 0.55, -4, 3],
      [4, 2, 22, -0.82, 0.93, -4, 2], READY],
    lob: [[24, 1, -7, 2.22, -0.56, -5, -2], [23, 9, 15, 0.82, 0.43, -2, 4],
      [8, 33, 17, -0.37, 0.20, 4, 3], READY],
    volley: [[15, 14, 12, 0.35, 0.39, -5, 1], [20, 15, 22, 0.94, 0.33, -4, 5],
      [16, 13, 22, 0.55, 0.27, -2, 4], READY],
    serve: [[15, 27, -10, 1.52, -0.72, -2, -2], [15, 42, 8, 0.22, 0.24, 5, 3],
      [-8, 16, 21, -2.02, 0.84, 1, 2], READY]
  };

  const REVERSE = {
    single: [[-16, 10, -15, -1.01, -0.70, -7, 2], [-25, 12, 15, -1.13, 0.34, -1, -5],
      [-23, 32, 23, -0.18, 0.67, 4, -4], READY],
    double: [[-15, 9, -13, -0.90, -0.50, -8, 0], [-20, 13, 16, -1.04, 0.43, -4, -4],
      [7, 29, 21, 0.15, 0.50, 2, -3], READY]
  };

  function swingPose(stroke, form, progress, athlete) {
    const poses = REVERSE[form] || POSES[stroke];
    const follow = progress <= 1 / 3 ? progress
      : 1 / 3 + 2 / 3 * (1 - (1 - (progress - 1 / 3) * 1.5) ** athlete[5]);
    const sample = Math.max(0, Math.min(2.9999, follow * 3));
    const index = Math.floor(sample);
    const t = sample - index;
    const eased = t * t * (3 - 2 * t);
    const pose = poses[index].map((value, channel) => value + (poses[index + 1][channel] - value) * eased);
    if (REVERSE[form]) {
      const active = Math.min(1, (1 - progress) * 4);
      if (stroke === 'slice') { pose[1] += (14 - progress * 39) * active; pose[3] -= 0.32 * active; }
      if (stroke === 'lob') { pose[1] += (-7 + progress * 25) * active; pose[3] += 0.27 * active; }
      if (stroke === 'volley') { pose[2] += 8 * active; pose[3] *= 0.63; }
    }
    pose[0] *= athlete[3];
    pose[1] += athlete[4] * Math.min(1, (1 - progress) * 5);
    return pose;
  }

  function palette(color) {
    if (shades.has(color)) return shades.get(color);
    const hex = parseInt(color.slice(1), 16);
    const base = [hex >> 16, (hex >> 8) & 255, hex & 255];
    const colors = [0.60, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96, 1.02, 1.08, 1.13].map((light, index) => {
      const cast = index < 5 ? [0, 0, (5 - index) * 3] : [(index - 5) * 4, (index - 5) * 2, 0];
      const channels = base.map((channel, axis) => Math.min(255, Math.round(channel * light + cast[axis])));
      return `rgb(${channels.join(',')})`;
    });
    shades.set(color, colors);
    return colors;
  }

  function sphereTemplate(segments, rows) {
    return Array.from({ length: rows + 1 }, (_, row) => {
      const latitude = -Math.PI / 2 + row * Math.PI / rows;
      const radius = Math.cos(latitude);
      return Array.from({ length: segments }, (_, column) => {
        const angle = column * TAU / segments;
        return vec(radius * Math.cos(angle), Math.sin(latitude), radius * Math.sin(angle));
      });
    });
  }

  const MAIN = sphereTemplate(16, 8);
  const CLOSE = sphereTemplate(25, 13);
  const DISTANT = sphereTemplate(12, 7);
  const SMALL = sphereTemplate(8, 4);
  const CLOSE_SMALL = sphereTemplate(12, 6);

  function ellipsoid(face, center, sizes, color, template = SMALL) {
    const rows = template.map(row => row.map(v => add(center, vec(v.x * sizes.x, v.y * sizes.y, v.z * sizes.z))));
    for (let i = 0; i < rows.length - 1; i += 1) {
      for (let j = 0; j < rows[i].length; j += 1) {
        const k = (j + 1) % rows[i].length;
        if (i === 0) face([rows[i][j], rows[i + 1][j], rows[i + 1][k]], color);
        else if (i === rows.length - 2) face([rows[i][j], rows[i + 1][j], rows[i][k]], color);
        else face([rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k]], color);
      }
    }
  }

  function tube(face, a, b, radiusA, radiusB, color, segments = 7) {
    const axis = norm(sub(b, a));
    const u = norm(cross(axis, Math.abs(axis.y) > 0.87 ? vec(1, 0, 0) : vec(0, 1, 0)));
    const v = cross(axis, u);
    const rim = Array.from({ length: segments }, (_, index) => {
      const t = index * TAU / segments;
      return add(scale(u, Math.cos(t)), scale(v, Math.sin(t)));
    });
    const low = rim.map(p => add(a, scale(p, radiusA)));
    const high = rim.map(p => add(b, scale(p, radiusB)));
    for (let i = 0; i < rim.length; i += 1) {
      const j = (i + 1) % rim.length;
      face([low[i], low[j], high[j], high[i]], color);
    }
    face(low.slice().reverse(), color);
    face(high, color);
  }

  function jersey(face, waist, colors) {
    const segments = 12;
    const rows = [[-2, 8.9, 6.8], [3, 8.5, 7], [11, 10.7, 7.5], [16, 10.5, 7], [19, 4.9, 4.4]]
      .map(([height, width, depth]) => Array.from({ length: segments }, (_, index) => {
        const angle = index * TAU / segments;
        return vec(width * Math.cos(angle), waist + height, -depth * Math.sin(angle));
      }));
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let i = 0; i < segments; i += 1) {
        const next = (i + 1) % segments;
        const side = Math.abs(Math.cos((i + 0.5) * TAU / segments)) > 0.84;
        const tint = row === 0 || row === 3 && side ? colors.trim : side && row < 3 ? colors.sole : colors.top;
        face([rows[row][i], rows[row][next], rows[row + 1][next], rows[row + 1][i]], tint);
      }
    }
    face(rows[rows.length - 1], colors.trim);
  }

  function racket(face, line, hand, angle, twist, colors) {
    const up = vec(Math.sin(angle) * Math.cos(twist), Math.cos(angle), Math.sin(angle) * Math.sin(twist));
    const width = vec(Math.cos(angle) * Math.cos(twist), -Math.sin(angle), Math.cos(angle) * Math.sin(twist));
    const at = (x, y) => add(hand, add(scale(width, x), scale(up, y)));
    tube(face, at(0, -3), at(0, 7), 1.9, 1.7, colors.shorts, 8);
    tube(face, at(0, 7), at(0, 15), 1.24, 1.1, colors.sole, 8);
    tube(face, at(0, 11), at(-4.5, 16), 1.3, 1.3, colors.racket, 5);
    tube(face, at(0, 11), at(4.5, 16), 1.3, 1.3, colors.racket, 5);
    for (let i = 0; i < 20; i += 1) {
      const a = i * TAU / 20;
      const b = (i + 1) * TAU / 20;
      tube(face, at(8.2 * Math.cos(a), 25 + 10.8 * Math.sin(a)),
        at(8.2 * Math.cos(b), 25 + 10.8 * Math.sin(b)), 1.12, 1.12, colors.racket, 5);
    }
    for (const x of [-5.4, -2.7, 0, 2.7, 5.4]) {
      const half = Math.sqrt(1 - (x / 8.2) ** 2) * 10.25;
      line(at(x, 25 - half), at(x, 25 + half), '#e8fff0c9');
    }
    for (const y of [17.5, 20.5, 23.5, 26.5, 29.5, 32.5]) {
      const x = Math.sqrt(1 - ((y - 25) / 10.8) ** 2) * 7.8;
      line(at(-x, y), at(x, y), '#e8fff0c9');
    }
  }

  function skirt(face, waist, colors, stride) {
    const panels = 18;
    const rim = (index, low) => {
      const angle = index * TAU / panels;
      const radius = low ? 12.7 + (index % 2) * 1.4 : 8.4;
      return vec(radius * Math.cos(angle), waist + (low ? -8 + stride * Math.sin(angle) * 3 : 0),
        radius * Math.sin(angle) * 0.82);
    };
    for (let i = 0; i < panels; i += 1) {
      face([rim(i, false), rim(i + 1, false), rim(i + 1, true), rim(i, true)],
        i % 3 ? colors.trim : colors.shorts);
    }
  }

  function tennisPlayer(ctx, spot, size, fighter, side, motion) {
    const { time, moving, readyStroke, readyForm, readyDirection = 1, victory, facing, showcase } = motion;
    const player = side === 'player' || side === 'partner';
    const look = fighter.look || (player ? 'player' : 'cpu');
    const base = COLOR[look];
    const athlete = ATHLETE[look];
    const kit = KITS[fighter.kit];
    const racketStyle = RACKETS[fighter.racket];
    const colors = { ...base, top: kit?.color || base.top, trim: kit?.trim || base.trim,
      racket: racketStyle?.color || base.racket };
    const striking = fighter.swing > 0;
    const stroke = fighter.stroke || 'flat';
    const prepared = readyStroke === 'power' ? 'flat' : readyStroke;
    const progress = striking ? Math.max(0, 1 - fighter.swing / STROKES[stroke].animation) : 0;
    const form = striking ? fighter.swingForm : readyForm;
    const reverse = Boolean(REVERSE[form]);
    const direction = (striking ? fighter.direction : prepared ? readyDirection : 1) * (reverse ? -1 : 1);
    const run = fighter.runBlend || 0;
    const stride = Math.sin(fighter.stride || 0) * run * (striking ? 0.28 : 1);
    const bob = Math.abs(stride) * 3.3 + Math.sin(time * 5) * 0.65 * (1 - run);
    const celebrating = Number.isFinite(victory);
    const cheer = celebrating ? Math.min(1, victory * 4) : 0;
    const jump = celebrating && victory < 1.18 ? Math.abs(Math.sin(victory * Math.PI * (look === 'cpu' ? 3.3 : 2.55)))
      * (1 - victory / 1.18) * (look === 'tiechuan' ? 0.38 : 1) : 0;
    const pose = celebrating ? [16, 22 + cheer * 14, 3, 0.57, 0.18, -2 + 5 * jump, 0]
      : striking ? swingPose(stroke, form, progress, athlete) : prepared ? swingPose(prepared, form, 0, athlete)
      : showcase ? [17, 6 + athlete[4], 3, 0.59, 0.14, 0, athlete[4] * 0.52] : READY;
    const [handX, handY, handZ, racketAngle, racketTwist, bend, shift] = pose;
    const sideVelocity = (fighter.vx || 0) * run;
    const depthVelocity = (fighter.vy || 0) * run;
    const skid = fighter.dash > 0 ? Math.max(0, 1 - fighter.dash / 0.17) : 0;
    const turn = facing ?? ((player ? 0.47 : -0.33) + sideVelocity * 0.56
      + direction * (striking ? -0.59 + Math.sin(progress * Math.PI) * 1.20 : prepared ? -0.54 : 0));
    const faces = [];
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const yaw = p => {
      const upperBody = Math.max(0, p.y - 14) / 55;
      const x = p.x * athlete[0] + upperBody * (sideVelocity * 9 + direction * shift);
      const z = p.z + upperBody * (depthVelocity * 9 + (stroke === 'volley' && striking ? 4 : 0));
      return vec(x * cos + z * sin, p.y, -x * sin + z * cos);
    };
    const depth = p => p.z * 0.925 + p.y * 0.38;

    function face(vertices, color) {
      const points = vertices.map(yaw);
      const normal = norm(cross(sub(points[1], points[0]), sub(points[2], points[0])));
      if (depth(normal) <= 0.001) return;
      const sun = -0.36 * normal.x + 0.76 * normal.y + 0.50 * normal.z;
      const shade = Math.round(Math.max(0, Math.min(9, 3.95 + sun * 5.10)));
      faces.push({ points, color: palette(color)[shade], z: points.reduce((sum, p) => sum + depth(p), 0) / points.length });
    }

    function line(a, b, color) {
      const points = [yaw(a), yaw(b)];
      faces.push({ points, color, z: (depth(points[0]) + depth(points[1])) / 2 });
    }

    function ball(x, y, z, sx, sy, sz, color, template) {
      const close = size >= 1.53;
      const mesh = template === MAIN ? (close ? CLOSE : size < 0.96 ? DISTANT : MAIN)
        : close && sx > 3 ? CLOSE_SMALL : SMALL;
      ellipsoid(face, vec(x, y, z), vec(sx, sy, sz), color, mesh);
    }

    const waist = 27 * athlete[1] + bob + bend - skid * 4.5;
    for (const leg of [-1, 1]) {
      const pace = leg * stride;
      const plant = direction * leg * shift;
      const foot = vec(leg * (8 + Math.abs(shift) * 0.48 + skid * 5) + pace * sideVelocity * 6,
        3.7 + Math.max(0, pace) * 8 + Math.max(0, bend) * 0.50, pace * 12 + plant);
      const knee = vec(leg * 7.4 + pace * sideVelocity * 3, 14.4 * athlete[1] + bob * 0.45 + bend * 0.43, pace * 5 + 2 + plant * 0.55);
      const hip = vec(leg * 5.9, waist + 1, 0);
      const hem = add(knee, scale(sub(hip, knee), 0.25));
      tube(face, hip, hem, 5.45, 4.55, colors.shorts, 9);
      tube(face, hem, knee, 3.95, 3.7, colors.skin, 9);
      tube(face, knee, foot, 3.8, 2.75, colors.skin, 9);
      ball(knee.x, knee.y, knee.z, 3.76, 3.65, 3.75, colors.skin);
      const ankle = add(foot, scale(sub(knee, foot), 0.33));
      tube(face, foot, ankle, 3.3, 3.3, colors.shoe, 9);
      tube(face, add(ankle, scale(sub(foot, ankle), 0.2)), ankle, 3.42, 3.35, colors.trim, 9);
      ball(foot.x, foot.y - 1.7, foot.z + 2.6, 5.7, 3.1, 7.5, colors.sole);
      ball(foot.x, foot.y - 0.6, foot.z + 2.6, 5.5, 3.2, 7.2, colors.shoe);
      for (const lace of [2.5, 4.6, 6.2]) {
        line(vec(foot.x - 2.5, foot.y + 2.65, foot.z + lace), vec(foot.x + 2.5, foot.y + 2.65, foot.z + lace), colors.sole);
      }
    }
    if (look === 'cpu') skirt(face, waist, colors, stride);
    jersey(face, waist, colors);
    line(vec(0, waist + 16, 6.85), vec(0, waist + 11, 7.6), colors.shorts);
    line(vec(4.4, waist + 13.4, 7.2), vec(2.4, waist + 10.6, 7.6), colors.sole);
    line(vec(2.4, waist + 10.6, 7.6), vec(4.0, waist + 10.6, 7.6), colors.sole);
    line(vec(4.0, waist + 10.6, 7.6), vec(2.8, waist + 8.8, 7.55), colors.sole);
    tube(face, vec(0, waist + 15, 0), vec(0, waist + 22, 0), 4, 4, colors.skin, 7);

    const rightShoulder = vec(direction * 10, waist + 14, 0);
    const rightElbow = vec(direction * (6.7 + handX * 0.52), waist + 3.8 + handY * 0.59, handZ * 0.48);
    const hand = vec(direction * handX, waist + handY, handZ - stride * 4);
    const rightSleeve = add(rightShoulder, scale(sub(rightElbow, rightShoulder), look === 'partner' ? 0.92 : 0.46));
    tube(face, rightShoulder, rightSleeve, 4.25, 3.65, colors.top, 9);
    tube(face, rightSleeve, rightElbow, 3.42, 3.13, colors.skin, 9);
    tube(face, rightElbow, hand, 3.16, 2.38, colors.skin, 9);
    ball(rightElbow.x, rightElbow.y, rightElbow.z, 3.14, 3.23, 3.12, colors.skin);
    tube(face, add(hand, scale(sub(rightElbow, hand), 0.13)), add(hand, scale(sub(rightElbow, hand), 0.35)),
      2.75, 2.95, colors.trim);
    ball(hand.x, hand.y, hand.z, 3.4, 3.4, 3.4, colors.skin);
    racket(face, line, hand, racketAngle * direction, racketTwist * direction, colors);

    const toss = (prepared === 'serve' || (stroke === 'serve' && striking)) ? 1 - progress : 0;
    const leftShoulder = vec(-direction * 10, waist + 14, 0);
    let leftElbow = vec(-direction * 15, waist + 8 + 18 * toss, stride * 7 + handZ * 0.17);
    let leftHand = vec(-direction * (17 + Math.abs(shift)), waist + 3 + Math.abs(stride) * 4 + 31 * toss, 4 + stride * 8);
    if (celebrating) {
      const pump = Math.sin(victory * (look === 'linlan' ? 14 : 11)) * Math.max(0, 1 - victory / 1.55);
      leftElbow = vec(-15, waist + 10 + jump * 9, 3);
      leftHand = vec(-19, waist + 15 + cheer * 14 + pump * 6, 7);
    } else if (reverse) {
      const angle = racketAngle * direction;
      const twist = racketTwist * direction;
      const grip = add(hand, scale(vec(Math.sin(angle) * Math.cos(twist), Math.cos(angle),
        Math.sin(angle) * Math.sin(twist)), 5.3));
      const support = form === 'double' ? Math.min(1, (1 - progress) * 6) : Math.max(0, 1 - progress * 4.4);
      leftHand = add(leftHand, scale(sub(grip, leftHand), support));
      leftElbow = add(leftElbow, scale(sub(leftHand, leftElbow), 0.36 * support));
    } else if (showcase && !striking && !prepared) {
      leftElbow = vec(-15.5, waist + 6, -0.8);
      leftHand = vec(-9.4, waist + 2.5, 5.9);
    }
    const leftSleeve = add(leftShoulder, scale(sub(leftElbow, leftShoulder), look === 'partner' ? 0.92 : 0.46));
    tube(face, leftShoulder, leftSleeve, 4.25, 3.65, colors.top, 9);
    tube(face, leftSleeve, leftElbow, 3.42, 3.13, colors.skin, 9);
    tube(face, leftElbow, leftHand, 3.16, 2.38, colors.skin, 9);
    ball(leftElbow.x, leftElbow.y, leftElbow.z, 3.14, 3.23, 3.12, colors.skin);
    ball(leftHand.x, leftHand.y, leftHand.z, 3.1, 3.4, 3.1, colors.skin);

    const head = waist + 28 + (moving ? 0.7 * Math.sin(time * 11) : 0);
    const headScale = athlete[2];
    const headBall = (x, y, z, sx, sy, sz, color, template) =>
      ball(x * headScale, head + (y - head) * headScale, z * headScale,
        sx * headScale, sy * headScale, sz * headScale, color, template);
    const headPoint = p => vec(p.x * headScale, head + (p.y - head) * headScale, p.z * headScale);
    const headLine = (a, b, color) => line(headPoint(a), headPoint(b), color);
    const strand = (root, bend, end, radius, color) => {
      tube(face, headPoint(vec(...root)), headPoint(vec(...bend)), radius * headScale, radius * headScale * 0.74, color);
      tube(face, headPoint(vec(...bend)), headPoint(vec(...end)), radius * headScale * 0.74, 0.45, color);
    };
    headBall(0, head + 1.5, -2, 15.1, 15.4, 13.5, colors.hair, MAIN);
    headBall(0, head, 2.25, 13.7, 13.5, 13, colors.skin, MAIN);
    headBall(-12.8, head - 0.3, 2, 3, 4, 3, colors.skin);
    headBall(12.8, head - 0.3, 2, 3, 4, 3, colors.skin);
    if (look === 'player') {
      headBall(0, head + 8.8, -0.8, 14.4, 8.7, 14, colors.hair, MAIN);
      headBall(0, head + 6.1, 1.25, 14.1, 1.8, 13.5, colors.cap, MAIN);
      headBall(-7.6, head + 11.9, 3.85, 8, 5.15, 9.3, '#344768');
      headBall(1.7, head + 13.0, 2.3, 7.1, 5.4, 11, colors.hair);
      headBall(-11.8, head + 5.1, 4.9, 3.1, 6.4, 5.8, colors.hair);
      strand([-7, head + 13, 2], [-12, head + 18, 5], [-19, head + 16, 8], 4.1, '#364e76');
      strand([-3, head + 14, -3], [-2, head + 20, -2], [5, head + 23, -1], 4.7, colors.hair);
      strand([6, head + 13, 3], [12, head + 16, 6], [15, head + 11, 9], 4.5, '#344768');
      strand([-9, head + 5, -7], [-17, head + 4 + stride * 2, -8], [-23, head + 8, -12], 1.3, colors.cap);
    } else if (look === 'partner') {
      headBall(0, head + 8.9, -0.8, 14.5, 7.4, 14.4, colors.hair, MAIN);
      headBall(0, head + 6.5, 1, 14.5, 1.8, 13.4, colors.cap, MAIN);
      headBall(0, head + 6.6, 11, 14.5, 1.8, 8.4, colors.trim);
      headBall(0, head + 9.7, 12, 3.3, 2.6, 0.9, '#f4ffd1');
      headBall(-12.6, head + 2, -0.75, 2.5, 5.6, 4.2, colors.hair);
      headBall(0, head + 12, -9, 8.0, 7.4, 7.4, '#48546c');
    } else if (look === 'linlan') {
      headBall(0, head + 7.7, -1, 15, 8.4, 14, colors.hair, MAIN);
      headBall(-10.9, head + 1.8, 1, 4.2, 8, 6.2, colors.hair);
      headBall(9.9, head + 0.2, -2, 5, 9.4, 6.3, colors.hair);
      strand([-7, head + 9, -3], [-13, head + 5, 2], [-13, head - 6, 4], 4.7, '#35464a');
      strand([8, head + 10, -5], [13, head + 2, -4], [12, head - 10, 1], 5.1, colors.hair);
      headLine(vec(-9, head + 7, 13), vec(-4, head + 9, 14), colors.cap);
    } else if (look === 'tiechuan') {
      headBall(0, head + 9.0, -2.8, 13.7, 5.2, 12.4, colors.hair, MAIN);
      headBall(0, head - 4.5, 5.8, 11.3, 8.1, 9.3, colors.skin, MAIN);
    } else {
      headBall(0, head + 8.5, 1.7, 14.6, 6.4, 12.8, colors.hair, MAIN);
      if (look === 'rival') {
        headBall(-5, head + 15, -8, 8, 7, 6.8, '#9a72b0');
        for (let i = 0; i < 5; i += 1) {
          strand([-6 + i * 1.8, head + 18, -10], [-11 - i * 1.9, head + 20 - i * 2, -13],
            [-15 - i * 2, head + 14 - i * 2.7 + stride * 4, -9 + i], 3.7, i % 2 ? '#4c3950' : colors.hair);
        }
        headBall(-11, head + 3, -4, 5.8, 9.2, 5.6, '#463653');
      } else {
        headBall(-8.5, head + 14, -4.1, 7.7, 7.2, 7.6, colors.hair);
        headBall(6.2, head + 15, -3, 7, 7.9, 7.1, '#694257');
        headBall(-10.5, head + 16, -0.7, 5.6, 5.8, 4.2, '#724650');
        headBall(8.1, head + 17.2, -0.7, 4.9, 5.7, 4, '#7e4b50');
        strand([6, head + 10, 8], [11, head + 5, 10], [11.5, head - 1, 10], 3.2, colors.hair);
      }
      headBall(0, head + 5.5, 1.9, 14.15, 2.45, 13.15, colors.cap, MAIN);
    }
    for (const eye of [-1, 1]) {
      const blink = ((time + (player ? 0.6 : 1.96)) % 3.8) < 0.10;
      const eyeHeight = blink ? 0.45 : 2.5;
      headBall(eye * 4.8, head + 0.4, 14.25, 2.15, eyeHeight, 1.25, '#fff4d8');
      headBall(eye * 4.8 + 0.3, head + 0.43, 15.25, 1.26, eyeHeight * 0.80, 0.68, '#241f31');
      if (!blink) headBall(eye * 4.8 + 0.65, head + 1.25, 15.82, 0.44, 0.50, 0.21, '#ffffff');
      headLine(vec(eye * 4.8 - 1.55, head + 3.75, 14), vec(eye * 4.8 + 1.55, head + 3.75 + eye * 0.75, 14), colors.hair);
      headBall(eye * 7.3, head - 3, 13.0, 2.7, 1.3, 0.85, player ? '#ef936c' : '#d38b6b');
    }
    headBall(0, head - 2.15, 14.8, 2, 1.75, 1.9, colors.skin);
    headLine(vec(-2.1, head - 5.5, 14), vec(0, head - 6.7, 14), '#794957');
    headLine(vec(0, head - 6.7, 14), vec(2, head - 5.5, 14), '#794957');

    ctx.save();
    ctx.translate(spot.x, spot.y - jump * 20 * size);
    ctx.scale(size, size);
    ctx.lineJoin = 'round';
    for (const item of faces.sort((a, b) => a.z - b.z)) {
      ctx.beginPath();
      item.points.forEach((v, index) => {
        const x = v.x;
        const y = -0.925 * v.y + 0.38 * v.z;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (item.points.length > 2) {
        ctx.closePath();
        ctx.fillStyle = item.color;
        ctx.fill();
      }
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.points.length > 2 ? 0.48 : 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  if (commonJS) module.exports = { tennisPlayer };
  else globalThis.FlashPlayers = { tennisPlayer };
}());
