'use strict';

const { boot } = require('./app.js');
const endpoint = require('./online-endpoint.js');
const canvas = wx.createCanvas();
const sounds = new Map();
const frameRequest = typeof requestAnimationFrame === 'function'
  ? callback => requestAnimationFrame(callback)
  : callback => setTimeout(() => callback(Date.now()), 1000 / 60);

function loadImage(path, ready) {
  if (typeof wx.createImage !== 'function') { ready(null); return; }
  const image = wx.createImage();
  image.onload = () => ready(image);
  image.onerror = () => ready(null);
  image.src = `art/${path}`;
}

const game = boot({
  canvas,
  frameRequest,
  connect: endpoint && typeof wx.connectSocket === 'function' ? events => {
    const task = wx.connectSocket({ url: endpoint });
    task.onOpen(events.open);
    task.onMessage(message => events.message(message.data));
    task.onClose(events.close);
    task.onError(events.error);
    return { send: data => task.send({ data }), close: () => task.close({}) };
  } : null,
  createLayer(width, height) {
    if (typeof wx.createOffscreenCanvas !== 'function') return null;
    try {
      const layer = wx.createOffscreenCanvas({ type: '2d', width, height });
      return layer.getContext('2d') ? layer : null;
    }
    catch (_) { return null; }
  },
  loadCover: ready => loadImage('lobby.jpg', ready),
  loadArtwork: loadImage,
  read(key) {
    try { return wx.getStorageSync(key); } catch (_) { return undefined; }
  },
  write(key, value) {
    try { wx.setStorageSync(key, value); } catch (_) { /* The match is still playable. */ }
  },
  impact(quality) {
    wx.vibrateShort?.({ type: quality === 'power' || quality === 'ultimate' ? 'medium' : 'light', fail() {} });
  },
  play(name) {
    if (typeof wx.createInnerAudioContext !== 'function') return;
    try {
      if (!sounds.has(name)) {
        const audio = wx.createInnerAudioContext();
        audio.src = `audio/${name}.wav`;
        audio.volume = 0.62;
        sounds.set(name, audio);
      }
      const audio = sounds.get(name);
      audio.stop();
      audio.play();
    } catch (_) { /* Audio is optional on devices without playback. */ }
  }
});

function resize() {
  const window = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync();
  let top = window.safeArea?.top || 0;
  if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
    const menu = wx.getMenuButtonBoundingClientRect();
    top = Math.max(top, menu && Number.isFinite(menu.bottom) ? menu.bottom : 0);
  }
  game.resize({ width: window.windowWidth, height: window.windowHeight, pixelRatio: window.pixelRatio,
    top, bottom: Math.max(0, window.windowHeight - (window.safeArea?.bottom ?? window.windowHeight)),
    left: window.safeArea?.left || 0, right: Math.max(0, window.windowWidth - (window.safeArea?.right ?? window.windowWidth)) });
}

function touches(event, callback) {
  for (const touch of event.changedTouches || []) {
    callback(touch.identifier, touch.clientX ?? touch.pageX, touch.clientY ?? touch.pageY);
  }
}

wx.onTouchStart(event => touches(event, game.pointerDown));
wx.onTouchMove(event => touches(event, game.pointerMove));
wx.onTouchEnd(event => touches(event, game.pointerUp));
wx.onTouchCancel(event => touches(event, (id, x, y) => game.pointerUp(id, x, y, true)));
wx.onHide(() => game.suspend(true));
wx.onShow(() => { game.suspend(false); resize(); });
if (typeof wx.onWindowResize === 'function') wx.onWindowResize(resize);
resize();
