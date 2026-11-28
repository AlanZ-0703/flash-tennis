'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { createProfile } = require('../minigame/club.js');
const { ARENA, HOME_BUTTON, SHOT_BUTTONS } = require('../minigame/view.js');

test('native entry boots, draws, handles touch and lifecycle with wx API stubs', () => {
  const config = require('../project.config.json');
  assert.equal(config.compileType, 'game');
  const mini = path.resolve(__dirname, '..', config.miniprogramRoot);
  assert.equal(require(path.join(mini, 'game.json')).deviceOrientation, 'landscape');
  const callbacks = {};
  const storage = new Map();
  const frames = [];
  const labels = [];
  const sounds = [];
  const images = [];
  let viewport = { windowWidth: 1120, windowHeight: 630, pixelRatio: 2 };
  const context = new Proxy({
    fillText: text => labels.push(String(text)),
    createLinearGradient: () => ({ addColorStop() {} })
  }, { get: (target, key) => target[key] || (() => {}) });
  const canvas = { getContext: () => context };
  global.requestAnimationFrame = callback => frames.push(callback);
  global.wx = {
    createCanvas: () => canvas,
    getWindowInfo: () => viewport,
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    createInnerAudioContext: () => ({ stop() {}, play() { sounds.push(this.src); } }),
    createImage: () => ({ width: 1200, height: 1200, set src(value) { images.push(value); this.onload(); } })
  };
  for (const name of ['TouchStart', 'TouchMove', 'TouchEnd', 'TouchCancel', 'Hide', 'Show', 'WindowResize']) {
    global.wx[`on${name}`] = callback => { callbacks[name] = callback; };
  }

  try {
    require(path.join(mini, 'game.js'));
    assert.equal(canvas.width, 2240);
    let ms = 0;
    function frame() { frames.shift()(ms += 16.7); }
    function touch(event, ...points) {
      callbacks[event]({ changedTouches: points.map(([identifier, clientX, clientY]) => ({ identifier, clientX, clientY })) });
    }

    function nextLabels() { const first = labels.length; frame(); return labels.slice(first); }
    assert.ok(nextLabels().includes('游客进入'));
    assert.deepEqual(images, ['lobby', 'arena', 'aji', 'xiaoxu', 'acheng', 'lanmei', 'linlan', 'tiechuan'].map(id => `art/${id}.jpg`));
    assert.ok(images.every(image => fs.existsSync(path.join(mini, image))));
    touch('TouchStart', [1, 61, 42]);
    assert.equal(storage.get('flash-tennis.mute.v1'), true);
    touch('TouchStart', [1, 61, 42]);
    touch('TouchStart', [1, 844, 336]);
    assert.ok(nextLabels().includes('跳过'));
    touch('TouchStart', [1, 560, 550]);
    const homeLabels = nextLabels();
    assert.ok(['单人练习', '电脑对战', '快速匹配', '排位单打', '生涯巡回', '好友房', '每日挑战', '硬地', '红土', '草地']
      .every(mode => homeLabels.includes(mode)));
    touch('TouchStart', [1, 85, 141]);
    assert.ok(nextLabels().includes('球员目录'));
    assert.ok(labels.includes('试挥拍'));
    touch('TouchStart', [1, 112, 445]);
    assert.ok(nextLabels().includes('风掠截击'));
    touch('TouchStart', [1, 824, 560]);
    assert.ok(nextLabels().includes('林岚'));
    assert.equal(storage.get('flash-tennis.profile.v1').look, 'linlan');
    touch('TouchStart', [8, 796, 493]);
    touch('TouchStart', [2, 552, 422]);
    frame();
    assert.ok(labels.includes('轮到你发球'));
    assert.ok(labels.includes('你 · 林岚'));
    assert.ok(labels.some(label => label.startsWith('红土  ·')));
    touch('TouchStart', [2, ARENA.grip.x + 20, ARENA.grip.y + 15]);
    assert.ok(nextLabels().includes('单手反拍'));
    assert.equal(storage.get('flash-tennis.profile.v1').backhand, 'single');
    const { x: shootX, y: shootY } = ARENA.shots.flat;
    const { x: stickX, y: stickY } = ARENA.pad;
    const home = [ARENA.home.x + ARENA.home.w / 2, ARENA.home.y + ARENA.home.h / 2];
    touch('TouchStart', [3, shootX, shootY], [4, stickX, stickY]);
    touch('TouchMove', [4, stickX + 30, stickY - 17]);
    frame();
    touch('TouchCancel', [3, shootX, shootY]);
    const previous = labels.length;
    frame();
    assert.ok(labels.slice(previous).includes('轮到你发球'));
    touch('TouchStart', [5, shootX, shootY]);
    touch('TouchEnd', [5, shootX + 27, shootY], [4, stickX + 30, stickY - 17]);
    frame();
    assert.ok(sounds.includes('audio/hit.wav'));
    assert.ok(['平击', '切削', '挑高', '截击'].every(shot => labels.includes(shot)));
    for (const sound of sounds) assert.ok(fs.existsSync(path.join(mini, sound)));
    callbacks.Hide();
    const before = labels.length;
    frame();
    assert.equal(labels.length, before);
    callbacks.Show();
    frame();
    assert.ok(labels.length > before);

    touch('TouchStart', [6, ...home]);
    assert.ok(nextLabels().includes('单人练习'));
    touch('TouchStart', [7, 710, 422]);
    assert.ok(nextLabels().includes('发球机准备'));
    for (let i = 0; i < 75; i += 1) frame();
    assert.ok(nextLabels().includes('成功回球 0  /  喂球 1'));
    touch('TouchStart', [9, ...home]);
    assert.ok(nextLabels().includes('每日挑战'));
    touch('TouchStart', [10, 866, 422]);
    assert.ok(nextLabels().includes('轮到你发球'));
    touch('TouchStart', [11, ...home]);
    assert.ok(nextLabels().includes('好友房'));
    touch('TouchStart', [12, 121, 576]);
    assert.ok(nextLabels().includes('每日签到'));
    touch('TouchStart', [13, 906, 138]);
    assert.ok(nextLabels().includes('签到成功'));
    assert.equal(storage.get('flash-tennis.profile.v1').coins, 140);
    touch('TouchStart', [14, 77, 43]);
    assert.ok(nextLabels().includes('快速匹配'));
    viewport = { windowWidth: 420, windowHeight: 800, pixelRatio: 2 };
    callbacks.WindowResize();
    assert.equal(canvas.width, 840);
    assert.ok(nextLabels().includes('快速匹配'));
    touch('TouchStart', [15, 62, 458]);
    assert.ok(nextLabels().includes('轮到你发球'));
    touch('TouchStart', [16, SHOT_BUTTONS.flat.x, SHOT_BUTTONS.flat.y]);
    touch('TouchEnd', [16, SHOT_BUTTONS.flat.x, SHOT_BUTTONS.flat.y]);
    assert.ok(nextLabels().includes('截击'));
    touch('TouchStart', [17, HOME_BUTTON.x + 40, HOME_BUTTON.y + 20]);
    assert.ok(nextLabels().includes('快速匹配'));
  } finally {
    delete global.wx;
    delete global.requestAnimationFrame;
  }
});

test('career unlocks in order and local rewards cannot be collected twice', () => {
  let saved;
  const profile = createProfile(null, value => { saved = structuredClone(value); });
  assert.equal(profile.sign(20261120), true);
  assert.equal(profile.sign(20261120), false);
  assert.equal(profile.unlock('racket', 'aqua'), true);
  assert.equal(profile.unlock('racket', 'aqua'), true);
  assert.equal(saved.coins, 80);
  profile.finish(true, 2);
  assert.equal(saved.tour, 0);
  profile.finish(false, 0);
  assert.equal(saved.tour, 0);
  profile.finish(true, 0);
  profile.finish(true, 0);
  assert.equal(saved.tour, 1);
  assert.equal(profile.claim('career'), true);
  assert.equal(profile.claim('career'), false);
  profile.finish(true, -1, true);
  profile.finish(false, -1, true);
  assert.equal(saved.rank, 10);
  profile.finish(false, -1, true);
  assert.equal(saved.rank, 0);
  const restored = createProfile(saved, () => {});
  assert.equal(restored.p.racket, 'aqua');
  assert.equal(restored.p.claims.career, true);
});
