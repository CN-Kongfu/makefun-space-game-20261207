'use strict';
(() => {
  const T = window.Tideglass;
  const canvas = document.getElementById('universe');
  const ctx = canvas.getContext('2d', { alpha: false });
  const textures = new Map();
  const groundTextures = new Map();
  const stars = [];
  const rng = T.random(39722);
  for (let i = 0; i < 1050; i++) stars.push({ x: rng() * 5200, y: rng() * 3400, size: .4 + rng() * 1.6, depth: .1 + rng() * .8, warm: rng() > .8, phase: rng() * 6.28 });
  let backdrop;
  function makeNebula() {
    const plate = document.createElement('canvas');
    plate.width = 1200; plate.height = 780;
    const g = plate.getContext('2d');
    g.fillStyle = '#071420'; g.fillRect(0, 0, 1200, 780);
    const random = T.random(8106);
    for (let i = 0; i < 75; i++) {
      const x = 250 + random() * 950, y = 50 + random() * 680, radius = 65 + random() * 210;
      const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
      const color = i % 3 === 0 ? '116,70,97' : i % 3 === 1 ? '33,100,112' : '29,62,91';
      gradient.addColorStop(0, 'rgba(' + color + ',.13)');
      gradient.addColorStop(.45, 'rgba(' + color + ',.05)');
      gradient.addColorStop(1, 'rgba(' + color + ',0)');
      g.fillStyle = gradient; g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    return plate;
  }
  function mixColor(a, b, amount) { return a.map((value, index) => value + (b[index] - value) * amount); }
  function createPlanetTexture(body) {
    const size = 620, radius = size / 2 - 4;
    const image = document.createElement('canvas'); image.width = image.height = size;
    const g = image.getContext('2d'), pixels = g.createImageData(size, size);
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const x = (px - size / 2) / radius, y = (py - size / 2) / radius, d = x * x + y * y;
      if (d > 1) continue;
      const z = Math.sqrt(1 - d), u = Math.atan2(x, z) * 2.5, v = Math.asin(y) * 2.6;
      const n = T.noise(u * 2.6 + 16, v * 3.6 + 16, body.seed) * .55 + T.noise(u * 8 + 30, v * 9 + 30, body.seed + 3) * .3 + T.noise(u * 24 + 40, v * 25 + 40, body.seed + 8) * .15;
      const fine = T.noise(u * 72 + 14, v * 65 + 13, body.seed + 12);
      let color;
      if (body.kind === 'ice') {
        const fissure = Math.abs(Math.sin((u * 3 + v * 1.6 + n * 5.5) * 10));
        color = mixColor([48, 94, 120], [201, 225, 222], T.clamp(n * 1.45 - .15, 0, 1));
        if (fissure < .045 && n < .63) color = [40, 158, 183];
        if (Math.abs(y) > .73) color = mixColor(color, [226, 237, 227], .65);
      } else if (body.kind === 'desert') {
        const bands = Math.sin(v * 10 + n * 7) * .15 + n;
        color = mixColor([100, 47, 46], [227, 176, 118], T.clamp(bands, 0, 1));
        if (n > .67) color = mixColor(color, [238, 207, 153], .6);
        const dune = Math.sin(v * 84 + u * 15 + n * 14);
        color = color.map(channel => channel * (1 + dune * .045));
      } else {
        const land = n > .5;
        color = land ? mixColor([59, 105, 106], [182, 160, 164], (n - .5) * 3) : mixColor([24, 49, 76], [60, 117, 126], n * 1.7);
        if (land && fine > .54) color = mixColor(color, [235, 152, 170], (fine - .5) * 1.5);
        if (n > .485 && n < .51) color = [125, 193, 173];
      }
      const lighting = T.clamp(-x * .64 - y * .47 + z * .65, .035, 1);
      const shade = .09 + lighting * .9;
      const rim = Math.pow(1 - z, 3) * .12;
      const index = (py * size + px) * 4;
      pixels.data[index] = color[0] * shade + rim * 90 + fine * 3;
      pixels.data[index + 1] = color[1] * shade + rim * 135 + fine * 3;
      pixels.data[index + 2] = color[2] * shade + rim * 185 + fine * 4;
      pixels.data[index + 3] = T.clamp((1 - Math.sqrt(d)) * radius, 0, 1) * 255;
    }
    g.putImageData(pixels, 0, 0);
    return image;
  }
  const point = (x, y) => ({ x: (x - T.state.camera.x) * T.state.camera.zoom + T.width / 2, y: (y - T.state.camera.y) * T.state.camera.zoom + T.height / 2 });
  T.screenToWorld = (x, y) => ({ x: (x - T.width / 2) / T.state.camera.zoom + T.state.camera.x, y: (y - T.height / 2) / T.state.camera.zoom + T.state.camera.y });
  function polygon(points, fill, stroke) {
    ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function line(x1, y1, x2, y2, color, width = 1) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function circle(x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, Math.max(.01, r), 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function glow(x, y, radius, color) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function drawStarfield(time) {
    if (!backdrop) backdrop = makeNebula();
    ctx.drawImage(backdrop, 0, 0, T.width, T.height);
    const camera = T.state.camera;
    for (const star of stars) {
      const x = ((star.x - camera.x * star.depth * .15) % (T.width + 30) + T.width + 30) % (T.width + 30) - 15;
      const y = ((star.y - camera.y * star.depth * .15) % (T.height + 30) + T.height + 30) % (T.height + 30) - 15;
      const brightness = .35 + .4 * (T.reducedMotion ? .7 : Math.sin(time * .45 + star.phase) * .5 + .5);
      ctx.globalAlpha = brightness;
      ctx.fillStyle = star.warm ? '#d4b08f' : '#bbd7e4';
      ctx.fillRect(x, y, star.size, star.size);
      if (star.size > 1.85) { line(x - 3, y + .5, x + 4, y + .5, '#a7c3d066'); line(x + .5, y - 3, x + .5, y + 4, '#a7c3d055'); }
    }
    ctx.globalAlpha = 1;
    const sun = point(4700, -200);
    glow(sun.x, sun.y, 900 * camera.zoom, '#9b665c18');
  }
  function ringSystem(radius, time, front) {
    ctx.save(); ctx.rotate(-.32); ctx.scale(1, .34);
    if (front) { ctx.beginPath(); ctx.rect(-radius * 2.1, 0, radius * 4.2, radius * 2.1); ctx.clip(); }
    for (let i = 0; i < 55; i++) {
      const r = radius * (1.31 + i * .012);
      ctx.strokeStyle = i > 38 ? '#bb9c7b36' : i % 7 < 2 ? '#ddc4a052' : '#8f8b8b40';
      ctx.lineWidth = radius * .009;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  function drawPlanet(body, time) {
    const p = point(body.x, body.y), radius = body.radius * T.state.camera.zoom;
    if (p.x < -radius * 2 || p.x > T.width + radius * 2 || p.y < -radius * 2 || p.y > T.height + radius * 2) return;
    ctx.save(); ctx.translate(p.x, p.y);
    if (body.kind === 'desert') ringSystem(radius, time, false);
    const atmosphere = ctx.createRadialGradient(0, 0, radius * .92, 0, 0, radius * 1.13);
    atmosphere.addColorStop(0, body.kind === 'desert' ? '#e3ad6d00' : '#8bd2df00');
    atmosphere.addColorStop(.45, body.kind === 'desert' ? '#edb17a45' : '#8bd2df52');
    atmosphere.addColorStop(1, '#8bd2df00');
    ctx.fillStyle = atmosphere; ctx.fillRect(-radius * 1.2, -radius * 1.2, radius * 2.4, radius * 2.4);
    if (!textures.has(body.id)) textures.set(body.id, createPlanetTexture(body));
    ctx.drawImage(textures.get(body.id), -radius, -radius, radius * 2, radius * 2);
    if (body.kind === 'desert') ringSystem(radius, time, true);
    if (body.kind === 'garden') {
      ctx.save(); ctx.rotate(-.6);
      ctx.strokeStyle = '#a2e3cf55'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(-radius * .18, -radius * .15, radius * .83, radius * .55, .4, .4, 2.2); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
    drawBodyLabel(body, p, radius);
  }
  function drawBodyLabel(body, p, radius) {
    const x = p.x + radius * .52, y = p.y - radius - 28;
    const scanned = T.state.scanned.includes(body.id);
    ctx.font = '13px "Microsoft YaHei UI", sans-serif';
    ctx.fillStyle = '#d7e7e4'; ctx.textAlign = 'left'; ctx.fillText(body.name, x + 16, y);
    ctx.font = '10px Consolas, "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#98b8c4';
    ctx.fillText(T.state.seeds.includes(body.id) ? '共鸣种子已收录' : scanned ? body.sites ? '可登陆 / 地表信号 3' : '已测绘' : '未知回波 · Q 扫描', x + 16, y + 18);
    line(x + 7, y + 4, x - 17, y + 36, '#88a9b077');
    line(x - 17, y + 36, x - 17, y + 55, '#88a9b077');
  }
  function drawStation(body, time) {
    const p = point(body.x, body.y), z = T.state.camera.zoom;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z);
    const ruined = body.kind === 'wreck';
    ctx.rotate(ruined ? -.43 : -.24);
    ctx.lineWidth = 4; ctx.strokeStyle = '#557180';
    ctx.beginPath(); ctx.ellipse(0, 0, 90, 47, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const x = Math.cos(a) * 77, y = Math.sin(a) * 37;
      line(0, 0, x, y, '#819ba5', 5);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      polygon([[-19, -10], [24, -10], [27, 10], [-18, 10]], ruined ? '#544e62' : '#a0b8b8', '#c0d1ca');
      if (!ruined || i % 2 === 0) { ctx.fillStyle = '#82cccf'; ctx.fillRect(-11, -6, 9, 12); }
      ctx.restore();
    }
    polygon([[-30, -25], [26, -30], [46, 0], [25, 31], [-32, 23], [-43, 0]], '#354c5b', '#adc8c5');
    polygon([[-18, -15], [18, -17], [29, 0], [17, 18], [-19, 14]], ruined ? '#433b53' : '#acd4c8', '#c6e3d5');
    circle(0, 0, 9, '#334d5b', '#c5dfd2');
    if (!ruined) { glow(0, 0, 65, '#8ce9d529'); circle(0, 0, 4, '#bbf4d6'); }
    else {
      for (let i = 0; i < 15; i++) {
        const x = T.hash(i, 7, 75) * 290 - 145, y = T.hash(i, 4, 50) * 190 - 95;
        ctx.fillStyle = i % 2 ? '#6b6275' : '#4d6575'; ctx.fillRect(x, y, 6 + i % 8, 3 + i % 4);
      }
    }
    ctx.restore(); drawBodyLabel(body, p, body.radius * z);
  }
  function drawBeacon(body, time) {
    const p = point(body.x, body.y), z = T.state.camera.zoom, active = T.state.beacon;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z);
    if (active) {
      glow(0, 0, 440, '#7eeac72b');
      for (let i = 0; i < 6; i++) {
        const r = 160 + ((time * 45 + i * 90) % 550);
        ctx.strokeStyle = 'rgba(145,235,207,' + (.22 * (1 - (r - 160) / 550)) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * .65, -.3, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.save(); ctx.rotate(-.24);
    ctx.lineWidth = 20; ctx.strokeStyle = '#263e4c'; ctx.beginPath(); ctx.ellipse(0, 0, 134, 98, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = active ? '#9ee8cf' : '#7b969c'; ctx.beginPath(); ctx.ellipse(0, 0, 138, 103, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      ctx.save(); ctx.translate(Math.cos(a) * 135, Math.sin(a) * 100); ctx.rotate(a);
      polygon([[-14, -10], [20, -7], [30, 5], [0, 14], [-16, 8]], '#b3c0b2', '#d8dcc2');
      line(-5, 0, 10, 0, active ? '#99f3ca' : '#526d70', 4);
      ctx.restore();
    }
    ctx.restore();
    polygon([[0, -88], [34, -29], [18, 8], [0, 56], [-20, 5], [-32, -30]], active ? '#b9e9d1' : '#6b898a', '#def0d6');
    circle(0, -20, 12, active ? '#efffe4' : '#324958');
    if (active) {
      const gradient = ctx.createLinearGradient(0, -600, 0, 400);
      gradient.addColorStop(0, '#b6f3d400'); gradient.addColorStop(.6, '#b6f3d46b'); gradient.addColorStop(1, '#b6f3d400');
      polygon([[-5, -20], [-65, -600], [65, -600], [5, -20], [35, 400], [-35, 400]], gradient);
    }
    ctx.restore(); drawBodyLabel(body, p, 160 * z);
  }
  function drawStorm(time) {
    const start = point(2060, 1120), end = point(2440, 2680), z = T.state.camera.zoom;
    if (end.x < 0 || start.x > T.width) return;
    ctx.save(); ctx.beginPath(); ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y); ctx.clip();
    for (let i = 0; i < 75; i++) {
      const x = start.x + T.hash(i, 4) * (end.x - start.x);
      const y = start.y + ((T.hash(i, 9) * 1560 + time * (8 + i % 9)) % 1560) * z;
      line(x - 30 * z, y + 10 * z, x + 90 * z, y - 40 * z, i % 3 === 0 ? '#cd8da12e' : '#a19cd019', 1 + i % 3);
    }
    ctx.restore();
    ctx.font = '12px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#c7a0b0'; ctx.fillText('星风带 / 护盾可减伤', start.x + 10, start.y - 15);
  }
  function drawShip(time) {
    const s = T.state, p = point(s.ship.x, s.ship.y), z = s.camera.zoom;
    if (s.trail.length > 2) {
      for (let i = 1; i < s.trail.length; i += 3) {
        const a = point(s.trail[i - 1].x, s.trail[i - 1].y), b = point(s.trail[i].x, s.trail[i].y);
        line(a.x, a.y, b.x, b.y, 'rgba(134,205,205,' + (i / s.trail.length * .33) + ')', 1.5);
      }
    }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(s.ship.angle); ctx.scale(z, z);
    if (T.thrusting && s.ship.fuel > 0) {
      const flicker = T.reducedMotion ? 1 : 1 + Math.sin(time * 39) * .14;
      const plume = ctx.createLinearGradient(-27, 0, -108 * flicker, 0);
      plume.addColorStop(0, '#d7fff0'); plume.addColorStop(.23, '#86e2ddcc'); plume.addColorStop(1, '#448fd300');
      polygon([[-25, -6], [-112 * flicker, 0], [-25, 6]], plume);
      polygon([[-23, -19], [-67 * flicker, -14], [-22, -11]], plume);
      polygon([[-23, 19], [-67 * flicker, 14], [-22, 11]], plume);
    }
    polygon([[-27, -12], [-8, -25], [12, -20], [29, 0], [12, 20], [-8, 25], [-27, 12]], '#688897', '#a0c2c6');
    polygon([[-11, -9], [6, -42], [20, -44], [9, -13], [35, 0], [9, 13], [20, 44], [6, 42], [-11, 9]], '#d4dbca', '#edf1d9');
    polygon([[-26, -6], [12, -10], [35, 0], [12, 10], [-26, 6]], '#a9b8af', '#dce6cc');
    polygon([[3, -7], [16, -5], [23, 0], [16, 5], [3, 7]], '#204557', '#90cac9');
    line(-17, -24, 5, -24, '#dfb47b', 3); line(-17, 24, 5, 24, '#dfb47b', 3);
    circle(7, -41, 2, '#bddeca'); circle(7, 41, 2, '#dfa18a');
    line(-12, 0, -2, 0, '#506773', 2);
    ctx.restore();
    ctx.font = '11px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#bdd5d8'; ctx.textAlign = 'center'; ctx.fillText('听潮', p.x, p.y + 50 * z); ctx.textAlign = 'left';
  }
  function drawNavigation(time) {
    const s = T.state, active = s.mode === 'surface' ? s.rover : s.ship;
    if (s.autopilot) {
      const target = point(s.autopilot.x, s.autopilot.y), origin = point(active.x, active.y);
      ctx.save(); ctx.setLineDash([4, 7]); ctx.lineDashOffset = -time * 12;
      line(origin.x, origin.y, target.x, target.y, '#8edbca77'); ctx.setLineDash([]);
      circle(target.x, target.y, 13, null, '#9bdccb');
      line(target.x - 21, target.y, target.x - 14, target.y, '#9bdccb'); line(target.x + 14, target.y, target.x + 21, target.y, '#9bdccb');
      ctx.restore();
    }
    if (s.scanRing > 0) {
      const p = point(active.x, active.y), radius = (1 - s.scanRing) * (s.mode === 'surface' ? 650 : 1000) * s.camera.zoom;
      ctx.strokeStyle = 'rgba(153,234,215,' + s.scanRing * .65 + ')'; ctx.lineWidth = 2;
      circle(p.x, p.y, radius, null, ctx.strokeStyle);
    }
    if (s.mode === 'space' && s.target) {
      const body = T.byId(s.target), p = point(body.x, body.y);
      const x = T.clamp(p.x, 330, T.width - 275), y = T.clamp(p.y, 180, T.height - 160);
      if (Math.abs(x - p.x) > 10 || Math.abs(y - p.y) > 10) {
        const a = Math.atan2(p.y - y, p.x - x);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); polygon([[9, 0], [-7, -5], [-4, 0], [-7, 5]], '#c6d9ca'); ctx.restore();
        ctx.font = '11px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#afc5cc'; ctx.fillText(body.name + ' ' + Math.round(T.distance(s.ship, body)) + ' km', x + 14, y + 4);
      }
    }
  }
  function drawSpace(time) {
    drawStarfield(time); drawStorm(time);
    for (const body of T.bodies) {
      if (body.sites) drawPlanet(body, time);
      else if (body.kind === 'beacon') drawBeacon(body, time);
      else drawStation(body, time);
    }
    // 碎石有真实位置；接近星体时，近景细节强调飞船尺度。
    const z = T.state.camera.zoom;
    for (let i = 0; i < 155; i++) {
      const a = i * 2.39996, r = 280 + T.hash(i, 4, 8) * 470;
      const x = 1350 + Math.cos(a) * r, y = 2500 + Math.sin(a) * r * .6, p = point(x, y);
      if (p.x < -20 || p.x > T.width + 20 || p.y < -20 || p.y > T.height + 20) continue;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
      const size = (3 + T.hash(i, 3, 2) * 10) * z;
      polygon([[-size, -size * .3], [-size * .4, -size], [size * .7, -size * .5], [size, size * .3], [0, size * .7]], '#4d586b', '#707b8b'); ctx.restore();
    }
    drawNavigation(time); drawShip(time);
    if (T.state.inStorm) {
      const grad = ctx.createRadialGradient(T.width / 2, T.height / 2, 200, T.width / 2, T.height / 2, T.width * .7);
      grad.addColorStop(0, '#9c667b00'); grad.addColorStop(1, '#aa597e25'); ctx.fillStyle = grad; ctx.fillRect(0, 0, T.width, T.height);
      ctx.font = '13px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#efb9b4'; ctx.fillText('星风冲击 · ' + (T.state.tech.includes('shield') ? '层流护盾正在吸收' : '请绕行或尽快穿越'), T.width / 2 - 110, 177);
    }
  }
  function createGroundTexture(body) {
    const image = document.createElement('canvas'); image.width = 1000; image.height = 875;
    const g = image.getContext('2d'), pixels = g.createImageData(image.width, image.height);
    const palettes = body.kind === 'desert' ? [[51, 36, 45], [123, 78, 66], [179, 127, 89]] : body.kind === 'garden' ? [[17, 41, 51], [45, 80, 78], [94, 127, 103]] : [[16, 39, 57], [42, 79, 96], [110, 144, 151]];
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
      const n = T.noise(x / 155 + 10, y / 155 + 10, body.seed);
      const fine = T.noise(x / 39 + 9, y / 39 + 9, body.seed + 8);
      const tiny = T.noise(x / 7, y / 7, body.seed + 4);
      let value = n * .7 + fine * .22 + tiny * .08;
      if (body.kind === 'desert') value += Math.sin(y * .11 + x * .022 + n * 14) * .04;
      else if (body.kind === 'ice') value += Math.sin(n * 28 + fine * 2) * .035;
      let color = value < .52 ? mixColor(palettes[0], palettes[1], value * 1.8) : mixColor(palettes[1], palettes[2], (value - .52) * 2.2);
      if (body.kind === 'garden' && value < .31) color = mixColor([12, 36, 54], [38, 78, 87], value * 2);
      const relief = .84 + (T.noise((x - 3) / 155 + 10, (y - 4) / 155 + 10, body.seed) - n) * 15;
      const index = (y * image.width + x) * 4;
      for (let k = 0; k < 3; k++) pixels.data[index + k] = color[k] * relief + tiny * 4;
      pixels.data[index + 3] = 255;
    }
    g.putImageData(pixels, 0, 0);
    return image;
  }
  function crystal(x, y, height, color) {
    polygon([[x, y], [x - height * .22, y - height * .65], [x, y - height], [x + height * .25, y - height * .62], [x + height * .17, y]], color, '#c0ebe055');
    polygon([[x, y], [x, y - height], [x + height * .25, y - height * .62], [x + height * .17, y]], '#061d2c66');
  }
  function surfaceScenery(body, time) {
    const z = T.state.camera.zoom;
    for (let i = 0; i < 170; i++) {
      const x = T.hash(i, 8, body.seed) * 1800 - 120, y = T.hash(i, 12, body.seed) * 1400;
      const p = point(x, y), size = (5 + T.hash(i, 4, body.seed) * 29) * z;
      if (p.x < -70 || p.x > T.width + 70 || p.y < -70 || p.y > T.height + 70) continue;
      if (body.kind === 'garden' && i % 3 !== 0) {
        line(p.x, p.y, p.x + size * .18, p.y - size * 2, '#719b9980', 2 * z);
        for (let b = 0; b < 4; b++) {
          const yy = p.y - size * (.8 + b * .32), side = b % 2 ? 1 : -1;
          polygon([[p.x, yy], [p.x + side * size * .8, yy - size * .5], [p.x + side * size * .5, yy + size * .1]], b % 2 ? '#a47a91' : '#638f83');
        }
        circle(p.x + size * .18, p.y - size * 2, 3 * z, '#e7a2c0');
      } else if (body.kind === 'ice' && i % 4 === 0) {
        crystal(p.x, p.y, size * 1.7, '#7baeb9');
        crystal(p.x + size * .45, p.y + size * .2, size, '#4b8f9e');
      } else {
        polygon([[p.x - size, p.y], [p.x - size * .65, p.y - size * .8], [p.x + size * .2, p.y - size], [p.x + size, p.y - size * .2], [p.x + size * .5, p.y + size * .45]], body.kind === 'desert' ? '#9e7460' : '#4d7380');
        polygon([[p.x - size * .65, p.y - size * .8], [p.x + size * .2, p.y - size], [p.x + size, p.y - size * .2], [p.x, p.y - size * .3]], body.kind === 'desert' ? '#c09a77' : '#7197a2');
      }
    }
    if (body.kind === 'garden') {
      for (let i = 0; i < 44; i++) {
        const p = point(T.hash(i, 4, 3) * 1500, T.hash(i, 9, 4) * 1200);
        circle(p.x + Math.sin(time * .6 + i) * 12, p.y + Math.cos(time * .8 + i) * 12, 1.6, '#cce9b5b0');
      }
    }
  }
  function drawSite(body, site, time) {
    const p = point(site.x, site.y), z = T.state.camera.zoom, collected = T.state.collected.includes(site.id);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z);
    const c = site.type === 'seed' ? body.color : site.type === 'technology' ? '#dfcea1' : '#9bd7d4';
    if (!collected) glow(0, -12, 140, site.type === 'seed' ? '#e1b5d222' : '#94d9d818');
    ctx.strokeStyle = collected ? '#a3bfb44d' : c + '88'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 5, 61, 26, -.2, 0, Math.PI * 2); ctx.stroke();
    if (site.type === 'seed') {
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        const x = Math.cos(a) * 48, y = Math.sin(a) * 20;
        polygon([[x - 10, y], [x - 6, y - 65 - i % 2 * 18], [x + 5, y - 72 - i % 2 * 18], [x + 12, y]], '#6f8d91', '#b2c5b6');
        line(x, y - 55, x + 1, y - 22, collected ? '#96bca24d' : c, 3);
      }
      const floatY = -40 + (T.reducedMotion ? 0 : Math.sin(time * 1.8) * 4);
      if (!collected) {
        crystal(0, floatY, 25, c);
        circle(0, floatY - 10, 34, null, c + '77');
      }
    } else if (site.type === 'technology') {
      polygon([[-32, 0], [-22, -22], [24, -30], [39, -3], [20, 15]], '#827f78', '#c4c2a1');
      line(-8, -10, 8, -76, '#b4c5b6', 5);
      ctx.strokeStyle = c; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(8, -69, 31, 12, -.55, 0, Math.PI * 2); ctx.stroke();
      circle(8, -69, 7, collected ? '#5d7975' : '#e7dca8');
    } else {
      crystal(-22, 5, 47, collected ? '#4e7479' : '#a4cdd0');
      crystal(0, 2, 74, collected ? '#4e7479' : c);
      crystal(24, 12, 43, collected ? '#4e7479' : '#73b9ba');
    }
    ctx.restore();
    const near = T.distance(site, T.state.rover) < 108;
    ctx.textAlign = 'center'; ctx.font = '14px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = collected ? '#93ada8' : '#ebf0df';
    ctx.fillText(site.name + (collected ? ' ✓' : ''), p.x, p.y + 43 * z);
    ctx.font = '11px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#a8c2c4';
    ctx.fillText(collected ? '已收录' : near ? 'E 研究 / 采集' : site.type === 'seed' ? '共鸣信号' : site.type === 'technology' ? '未知科技' : '补给资源', p.x, p.y + 62 * z);
    ctx.textAlign = 'left';
    if (near && !collected) { circle(p.x, p.y - 15, 86 * z, null, '#badfd044'); }
  }
  function drawLander() {
    const p = point(220, 1090), z = T.state.camera.zoom;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z);
    ctx.fillStyle = '#06142155'; ctx.beginPath(); ctx.ellipse(8, 18, 70, 30, -.3, 0, Math.PI * 2); ctx.fill();
    for (const side of [-1, 1]) {
      line(side * 22, -10, side * 55, 27, '#9ea69c', 4);
      line(side * 55 - 12, 29, side * 55 + 12, 29, '#c4c9ac', 4);
    }
    polygon([[-38, 0], [-26, -44], [0, -69], [32, -48], [42, -3], [0, 23]], '#9faaa2', '#d8d7bb');
    polygon([[-26, -44], [0, -69], [32, -48], [6, -27]], '#dbdac1');
    polygon([[-15, -26], [7, -38], [24, -25], [8, -12]], '#1b485d', '#9ed6d6');
    line(-20, -48, -40, -78, '#b2c7be', 2); circle(-40, -78, 3, '#a1e5cf');
    ctx.restore();
    ctx.font = '11px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#bdd5d2'; ctx.fillText('着陆舱 / R 召回升空', p.x - 60 * z, p.y + 55 * z);
  }
  function drawRover(time) {
    const rover = T.state.rover, p = point(rover.x, rover.y), z = T.state.camera.zoom;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z);
    ctx.fillStyle = '#03152255'; ctx.beginPath(); ctx.ellipse(5, 8, 36, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(rover.angle);
    for (const side of [-1, 1]) for (let axle = -1; axle < 2; axle++) {
      ctx.fillStyle = '#1c2d35'; ctx.fillRect(axle * 19 - 6, side * 18 - 6, 12, 11);
      line(axle * 19 - 4, side * 18, axle * 19 + 3, side * 18, '#83949a', 2);
    }
    polygon([[-26, -16], [19, -16], [31, -5], [31, 9], [16, 17], [-26, 17]], '#b0b8a8', '#e3dfbb');
    polygon([[-18, -11], [12, -11], [21, 0], [9, 11], [-18, 11]], '#829c9e', '#adc7c0');
    ctx.fillStyle = '#255064'; ctx.fillRect(-12, -8, 19, 16);
    line(-4, -8, -4, 8, '#8abcbf');
    circle(23, -6, 3, '#f1e6b8'); circle(23, 6, 3, '#f1e6b8');
    line(-12, 0, -29, -19, '#c7d3b7', 2); circle(-29, -19, 3, '#a1e8d5');
    ctx.restore();
    if (T.state.interaction) {
      const progress = T.clamp(T.state.interactionTime / 2.5, 0, 1);
      ctx.strokeStyle = '#bedcba'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 41, -Math.PI / 2, -Math.PI / 2 + progress * 6.283); ctx.stroke();
      ctx.font = '11px "Microsoft YaHei UI", sans-serif'; ctx.fillStyle = '#e3f0d8'; ctx.fillText('正在解读 ' + Math.round(progress * 100) + '%', p.x - 45, p.y - 53);
    }
  }
  function drawSurface(time) {
    const body = T.byId(T.state.planet), z = T.state.camera.zoom;
    ctx.fillStyle = body.kind === 'desert' ? '#322731' : body.kind === 'garden' ? '#142b35' : '#142d3d'; ctx.fillRect(0, 0, T.width, T.height);
    if (!groundTextures.has(body.id)) groundTextures.set(body.id, createGroundTexture(body));
    const groundOrigin = point(-100, -100);
    ctx.drawImage(groundTextures.get(body.id), groundOrigin.x, groundOrigin.y, 1800 * z, 1575 * z);
    // 等高线来自同一片地形噪声，让地表有连续的山脊而不是方格拼贴。
    for (let ridge = 0; ridge < 12; ridge++) {
      ctx.beginPath();
      for (let i = 0; i <= 70; i++) {
        const wx = i * 26 - 100;
        const wy = ridge * 135 + Math.sin(i * .13 + ridge * .5) * 40 + T.noise(i * .11, ridge, body.seed) * 65;
        const p = point(wx, wy);
        if (!i) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = body.kind === 'desert' ? '#d7ab8124' : '#a5c6be16'; ctx.lineWidth = 2 * z; ctx.stroke();
    }
    // 地表河道与裂缝是连续世界坐标图形，镜头移动时保持位置。
    for (let band = 0; band < 4; band++) {
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const x = 180 + i * 25, y = 170 + band * 345 + Math.sin(i * .18 + band) * 75 + T.noise(i * .2, band, body.seed) * 42;
        const p = point(x, y);
        if (!i) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = body.kind === 'desert' ? '#e5b58a20' : body.kind === 'garden' ? '#87d7b72e' : '#a6e0df3b'; ctx.lineWidth = (body.kind === 'desert' ? 18 : 5) * z; ctx.stroke();
      ctx.strokeStyle = body.kind === 'ice' ? '#152c3ca0' : '#293d461f'; ctx.lineWidth = 2 * z; ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const p = point(T.hash(i, 8, body.seed + 7) * 1700, T.hash(i, 4, body.seed + 7) * 1300), r = (38 + i * 9) * z;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-.2);
      ctx.fillStyle = body.kind === 'desert' ? '#2b233142' : '#0a20374d'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .5, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = body.kind === 'desert' ? '#d3a37a26' : '#a1c9c734'; ctx.lineWidth = 3 * z; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .5, 0, .3, 3.5); ctx.stroke(); ctx.restore();
    }
    surfaceScenery(body, time); drawLander();
    for (const site of body.sites) drawSite(body, site, time);
    drawNavigation(time); drawRover(time);
    if (!T.reducedMotion) {
      ctx.strokeStyle = body.kind === 'desert' ? '#f0d3ac19' : '#c7e8e817'; ctx.lineWidth = 1;
      for (let i = 0; i < 34; i++) {
        const x = (i * 179 + time * (body.kind === 'desert' ? 38 : 9)) % (T.width + 180) - 90;
        const y = (i * 107 + Math.sin(i) * 30 + time * 9) % T.height;
        line(x, y, x + (body.kind === 'desert' ? 24 : 3), y - 3, ctx.strokeStyle);
      }
    }
  }
  function drawMiniMap() {
    const x = T.width - 150, y = T.height - 175, w = 110, h = 73;
    ctx.fillStyle = '#081822d9'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#89a9b244'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
    if (T.state.mode === 'surface') {
      const body = T.byId(T.state.planet);
      for (const site of body.sites) circle(x + site.x / 1600 * w, y + site.y / 1400 * h, 2, T.state.collected.includes(site.id) ? '#738d83' : '#e3c39a');
      circle(x + T.state.rover.x / 1600 * w, y + T.state.rover.y / 1400 * h, 3, '#b0ecda');
    } else {
      for (const body of T.bodies) circle(x + body.x / 5200 * w, y + body.y / 3400 * h, body.sites ? 3 : 2, body.color);
      circle(x + T.state.ship.x / 5200 * w, y + T.state.ship.y / 3400 * h, 2.5, '#efffe2');
    }
  }
  T.drawChart = () => {
    const chart = document.getElementById('chart-canvas'); if (!chart) return;
    const g = chart.getContext('2d'), w = chart.width, h = chart.height;
    g.fillStyle = '#081a29'; g.fillRect(0, 0, w, h);
    const mx = 35, my = 32, sx = (w - 70) / 5200, sy = (h - 64) / 3400;
    g.strokeStyle = '#678c9d20'; g.lineWidth = 1;
    for (let x = mx; x < w; x += 55) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = my; y < h; y += 55) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#b391bc20'; g.fillRect(mx + 2050 * sx, my + 1100 * sy, 420 * sx, 1600 * sy);
    g.font = '11px "Microsoft YaHei UI", sans-serif'; g.fillStyle = '#b39bb2'; g.fillText('星风带', mx + 2050 * sx - 5, my + 1100 * sy - 8);
    for (const body of T.bodies) {
      const x = mx + body.x * sx, y = my + body.y * sy;
      g.beginPath(); g.arc(x, y, body.sites ? 11 : 6, 0, 6.283); g.fillStyle = body.color; g.fill();
      if (T.state.seeds.includes(body.id) || body.id === 'beacon' && T.state.beacon) { g.beginPath(); g.arc(x, y, 16, 0, 6.283); g.strokeStyle = '#aee5ca'; g.stroke(); }
      g.fillStyle = '#d5e6de'; g.fillText(body.name, x + 15, y + 4);
    }
    const ship = T.state.ship;
    const x = mx + ship.x * sx, y = my + ship.y * sy;
    g.save(); g.translate(x, y); g.rotate(ship.angle); g.fillStyle = '#eff4cf'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-5, -5); g.lineTo(-3, 0); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
    if (T.state.target) {
      const b = T.byId(T.state.target); g.setLineDash([3, 5]); g.strokeStyle = '#b3d9cc88'; g.beginPath(); g.moveTo(x, y); g.lineTo(mx + b.x * sx, my + b.y * sy); g.stroke(); g.setLineDash([]);
    }
  };
  T.render = time => {
    ctx.setTransform(T.viewportScale, 0, 0, T.viewportScale, 0, 0);
    ctx.lineWidth = 1; ctx.textAlign = 'left';
    if (!T.state.started) {
      const old = T.state.camera;
      T.state.camera = { x: 2690, y: 750, zoom: 1.06 };
      drawStarfield(time); drawPlanet(T.byId('ember'), time);
      T.state.camera = old;
    } else if (T.state.mode === 'surface') drawSurface(time);
    else drawSpace(time);
    if (T.state.started) drawMiniMap();
    if (T.state.discoveryFlash > 0) {
      ctx.fillStyle = 'rgba(192,232,201,' + T.state.discoveryFlash * .12 + ')'; ctx.fillRect(0, 0, T.width, T.height);
    }
  };
  T.resize = () => {
    T.width = canvas.clientWidth;
    T.height = canvas.clientHeight;
    T.viewportScale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(T.width * T.viewportScale);
    canvas.height = Math.round(T.height * T.viewportScale);
    T.drawChart();
  };
  T.resize();
  window.addEventListener('resize', T.resize);
})();
