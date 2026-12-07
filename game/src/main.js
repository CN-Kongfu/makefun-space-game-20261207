'use strict';
(() => {
  const T = window.Tideglass;
  const canvas = document.getElementById('universe');
  const handled = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE', 'KeyR', 'KeyM', 'KeyJ', 'Escape']);
  window.addEventListener('keydown', event => {
    if (!handled.has(event.code) || !T.state.started) return;
    event.preventDefault();
    if (event.code === 'Escape' && !event.repeat) { T.modal ? T.closeModal() : T.openPause(); return; }
    if (T.state.paused || T.state.outcome) return;
    T.keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyQ') T.scan();
    if (event.code === 'KeyE') T.interact();
    if (event.code === 'KeyR') T.launch();
    if (event.code === 'KeyM') T.openChart();
    if (event.code === 'KeyJ') T.openJournal();
    T.refreshInterface();
  });
  window.addEventListener('keyup', event => T.keys.delete(event.code));
  window.addEventListener('blur', () => T.keys.clear());
  window.addEventListener('pagehide', T.save);
  canvas.addEventListener('pointermove', event => { T.pointer.x = event.offsetX; T.pointer.y = event.offsetY; });
  canvas.addEventListener('click', event => {
    const s = T.state;
    if (!s.started || s.paused || s.outcome) return;
    const target = T.screenToWorld(event.offsetX, event.offsetY);
    if (s.mode === 'surface') {
      const body = T.byId(s.planet);
      const site = body.sites.find(item => T.distance(target, item) < 105);
      if (site) { T.navigate(site.id); return; }
      s.autopilot = { x: T.clamp(target.x, 65, 1480), y: T.clamp(target.y, 190, 1260), kind: 'point' };
    } else {
      const body = T.bodies.find(item => T.distance(target, item) < item.radius + 40);
      if (body) { T.navigate(body.id); return; }
      s.autopilot = { x: T.clamp(target.x, 120, 5060), y: T.clamp(target.y, 80, 3260), kind: 'point' };
    }
    T.notify('自由航点已设定。');
  });
  let previous = performance.now(), lastInterface = 0, lastSave = 0;
  function frame(now) {
    const dt = Math.min((now - previous) / 1000, .05);
    previous = now;
    T.updateExpedition(dt);
    T.render(now / 1000);
    if (now - lastInterface > 180) { T.refreshInterface(); lastInterface = now; }
    if (now - lastSave > 5000) { T.save(); lastSave = now; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
