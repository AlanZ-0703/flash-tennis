(function () {
  'use strict';

  const canvas = document.getElementById('court');
  const audio = new Map();
  const endpoint = ['http:', 'https:'].includes(location.protocol)
    ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/match-socket` : null;
  function loadImage(path, ready) {
    const image = new Image();
    image.onload = () => ready(image);
    image.onerror = () => ready(null);
    image.src = `minigame/art/${path}`;
  }

  const game = globalThis.FlashApp.boot({
    canvas,
    connect: endpoint && (events => {
      const socket = new WebSocket(endpoint);
      socket.addEventListener('open', events.open);
      socket.addEventListener('message', event => events.message(event.data));
      socket.addEventListener('close', events.close);
      socket.addEventListener('error', events.error);
      return socket;
    }),
    frameRequest: callback => requestAnimationFrame(callback),
    createLayer(width, height) {
      const layer = document.createElement('canvas');
      layer.width = width;
      layer.height = height;
      return layer;
    },
    loadCover: ready => loadImage('lobby.jpg', ready),
    loadArtwork: loadImage,
    read(key) {
      try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return undefined; }
    },
    write(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* Match works without storage. */ }
    },
    impact(quality) {
      if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(quality === 'power' || quality === 'ultimate' ? 28 : 12);
    },
    play(name) {
      if (!audio.has(name)) {
        const clip = new Audio(`minigame/audio/${name}.wav`);
        clip.volume = 0.55;
        audio.set(name, clip);
      }
      const clip = audio.get(name);
      clip.currentTime = 0;
      clip.play().catch(() => {});
    }
  });

  function resize() {
    game.resize({ width: canvas.clientWidth, height: canvas.clientHeight, pixelRatio: devicePixelRatio });
  }

  function input(event, callback, canceled = false) {
    const box = canvas.getBoundingClientRect();
    callback(event.pointerId, event.clientX - box.left, event.clientY - box.top, canceled);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    input(event, game.pointerDown);
  });
  canvas.addEventListener('pointermove', event => input(event, game.pointerMove));
  canvas.addEventListener('pointerup', event => input(event, game.pointerUp));
  canvas.addEventListener('pointercancel', event => input(event, game.pointerUp, true));
  window.addEventListener('keydown', event => {
    if (!event.ctrlKey && !event.metaKey && game.keyDown(event.code, event.repeat)) event.preventDefault();
  });
  window.addEventListener('keyup', event => {
    if (game.keyUp(event.code)) event.preventDefault();
  });
  window.addEventListener('blur', () => game.suspend(document.hidden));
  document.addEventListener('visibilitychange', () => game.suspend(document.hidden));
  window.addEventListener('resize', resize);
  resize();
}());
