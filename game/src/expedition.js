'use strict';
(() => {
  const T = window.Tideglass;
  const { clamp, distance, byId } = T;
  T.notify = text => {
    T.notice = { text, until: performance.now() + 4400 };
  };
  T.log = (title, text, category = 'survey') => {
    T.state.logs.unshift({ title, text, category, at: Math.floor(T.state.elapsed) });
    T.state.logs = T.state.logs.slice(0, 40);
    T.save();
  };
  T.save = () => {
    if (!T.state.started) return;
    try {
      const { camera, trail, particles, pulses, ...saved } = T.state;
      localStorage.setItem(T.saveKey, JSON.stringify(saved));
    } catch { /* 禁用本地存储时，当前航程仍可完整游玩。 */ }
  };
  T.restore = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(T.saveKey));
      if (!saved || saved.version !== 1 || !saved.ship || !Array.isArray(saved.logs) || !Array.isArray(saved.seeds)) return false;
      if (!Number.isFinite(saved.ship.x) || !Number.isFinite(saved.ship.fuel)) return false;
      if (saved.outcome) return false;
      T.state = Object.assign(T.newExpedition(), saved, { paused: false, autopilot: null, interaction: null });
      T.state.camera.x = T.state.mode === 'surface' ? T.state.rover.x : T.state.ship.x;
      T.state.camera.y = T.state.mode === 'surface' ? T.state.rover.y : T.state.ship.y;
      return true;
    } catch { return false; }
  };
  T.nearestBody = () => T.bodies.reduce((a, b) => distance(T.state.ship, a) - a.radius < distance(T.state.ship, b) - b.radius ? a : b);
  T.nearestSite = () => {
    const planet = byId(T.state.planet);
    return planet ? [...planet.sites].sort((a, b) => distance(a, T.state.rover) - distance(b, T.state.rover))[0] : null;
  };
  // 在扩张后的星体轮廓外建立可见图，避免返航直线被行星挡住。
  T.planRoute = (origin, destination) => {
    const nodes = [{ x: origin.x, y: origin.y }, destination];
    for (const body of T.bodies) for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      nodes.push({ x: body.x + Math.cos(a) * (body.radius + 120), y: body.y + Math.sin(a) * (body.radius + 120) });
    }
    const visible = (a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
      return T.bodies.every(body => {
        const t = clamp(((body.x - a.x) * dx + (body.y - a.y) * dy) / (length || 1), 0, 1);
        if (distance(a, body) <= body.radius + 60 && (a.x - body.x) * dx + (a.y - body.y) * dy >= 0 && distance(b, body) > body.radius + 60) return true;
        return Math.hypot(a.x + dx * t - body.x, a.y + dy * t - body.y) > body.radius + 60;
      });
    };
    if (visible(nodes[0], nodes[1])) return [destination];
    const cost = nodes.map(() => Infinity), previous = nodes.map(() => -1), visited = new Set();
    cost[0] = 0;
    for (let iteration = 0; iteration < nodes.length; iteration++) {
      let current = -1;
      for (let i = 0; i < nodes.length; i++) if (!visited.has(i) && (current < 0 || cost[i] < cost[current])) current = i;
      if (current < 0 || !Number.isFinite(cost[current]) || current === 1) break;
      visited.add(current);
      for (let next = 1; next < nodes.length; next++) {
        if (visited.has(next)) continue;
        const candidate = cost[current] + distance(nodes[current], nodes[next]);
        if (candidate < cost[next] && visible(nodes[current], nodes[next])) { cost[next] = candidate; previous[next] = current; }
      }
    }
    if (!Number.isFinite(cost[1])) return [destination];
    const route = [];
    for (let i = 1; i > 0; i = previous[i]) route.unshift(nodes[i]);
    return route;
  };
  T.navigate = id => {
    const s = T.state;
    if (s.mode === 'surface') {
      const site = byId(s.planet).sites.find(item => item.id === id);
      if (!site) return;
      s.autopilot = { x: site.x, y: site.y + 36, id, kind: 'site' };
      T.notify('探测车已规划路线：' + site.name);
    } else {
      const body = byId(id);
      if (!body) return;
      s.target = id;
      const angle = Math.atan2(s.ship.y - body.y, s.ship.x - body.x);
      const destination = { x: body.x + Math.cos(angle) * (body.radius + 95), y: body.y + Math.sin(angle) * (body.radius + 95) };
      const route = T.planRoute(s.ship, destination);
      s.autopilot = { ...route[0], route: route.slice(1), id, kind: 'body' };
      T.notify('自动巡航：' + body.name + '。WASD 可随时接管。');
    }
    T.audio.play('click');
  };
  T.scan = () => {
    const s = T.state;
    if (s.paused || s.outcome || !s.started) return;
    if (s.ship.charge < 24 || s.scanCooldown > 0) {
      T.notify('扫描器正在充能，请稍候。');
      return;
    }
    s.ship.charge -= 24;
    s.scanCooldown = 2;
    s.scanRing = 1;
    T.audio.play('scan');
    if (s.mode === 'surface') {
      s.surfaceScan = 15;
      T.notify('地表回波已标出：点击右侧地点规划路线。');
    } else {
      const range = s.tech.includes('scanner') ? 1280 : 800;
      const found = T.bodies.filter(body => distance(s.ship, body) - body.radius < range && !s.scanned.includes(body.id));
      for (const body of found) {
        s.scanned.push(body.id);
        T.log('轨道测绘：' + body.name, body.description);
      }
      T.notify(found.length ? '测绘完成：' + found.map(body => body.name).join('、') + '。现在可以接近登陆。' : '扫描完成，周围没有新的未知信号。');
    }
    T.save();
  };
  T.land = () => {
    const s = T.state, body = T.nearestBody();
    if (!body.sites || distance(s.ship, body) - body.radius > 165) return;
    if (!s.scanned.includes(body.id)) { T.scan(); return; }
    s.mode = 'surface';
    s.planet = body.id;
    s.rover = { x: 220, y: 1090, angle: -.7, battery: 100 };
    s.ship.vx = s.ship.vy = 0;
    s.autopilot = null;
    s.camera = { x: 530, y: 850, zoom: .84 };
    s.surfaceScan = 12;
    T.audio.play('land');
    T.log('着陆：' + body.surface, '探测车已部署。扫描地表，带回共鸣种子；单击地点可自动行驶。');
    T.notify('已着陆 ' + body.name + '。探测车可用 WASD 或点击地点驾驶。');
    T.save();
  };
  T.launch = () => {
    const s = T.state;
    if (s.mode !== 'surface') return;
    s.mode = 'space';
    s.planet = null;
    s.autopilot = null;
    s.interaction = null;
    s.camera = { x: s.ship.x, y: s.ship.y, zoom: .88 };
    T.audio.play('land');
    T.notify('探测车已回收。轨道航行恢复。');
    T.save();
  };
  T.collect = () => {
    const s = T.state, site = T.nearestSite();
    if (!site || distance(site, s.rover) > 108 || s.collected.includes(site.id) || s.interaction) return;
    s.interaction = site.id;
    s.interactionTime = 0;
    s.autopilot = null;
    T.audio.play('scan');
  };
  function completeCollection() {
    const s = T.state, body = byId(s.planet);
    const site = body.sites.find(item => item.id === s.interaction);
    if (!site) { s.interaction = null; return; }
    s.collected.push(site.id);
    if (site.type === 'seed') {
      s.seeds.push(body.id);
      s.discoveryFlash = 1;
      s.ship.fuel = clamp(s.ship.fuel + 12, 0, 100);
      T.audio.play('discovery');
    } else if (site.type === 'technology') {
      s.tech.push(body.reward);
      T.audio.play('discovery');
    } else {
      s.ore += site.ore;
      s.ship.fuel = clamp(s.ship.fuel + site.fuel, 0, 100);
      T.audio.play('click');
    }
    T.log(site.discovery || '发现：' + site.name, site.text, site.type);
    T.notify(site.type === 'seed' ? '共鸣种子已收录 · ' + s.seeds.length + ' / 3' : site.type === 'technology' ? body.tech : '采集完成：+' + site.ore + ' 矿晶，燃料已补充。');
    if (site.type === 'seed' && s.seeds.length === 3) {
      T.log('三重回声', '三枚种子指向潮汐信标。前往折光星域东侧，唤醒装置，然后返回归潮锚地。', 'mission');
    }
    s.interaction = null;
    T.save();
  }
  T.dock = () => {
    const s = T.state;
    if (s.mode !== 'space' || distance(s.ship, byId('harbor')) > 290) return;
    s.ship.fuel = s.ship.hull = s.ship.charge = 100;
    s.ship.vx = s.ship.vy = 0;
    s.autopilot = null;
    if (s.beacon) {
      s.outcome = 'success';
      T.log('我们回来了', '信标的回声抵达了锚地。被认为已经死去的星域，今夜第一次有了潮声。', 'ending');
      T.audio.play('beacon');
      T.showResult();
    } else {
      T.notify('补给完成：燃料、船体和扫描能量全部恢复。');
      T.audio.play('click');
    }
    T.save();
  };
  T.upgrade = () => {
    const s = T.state;
    if (s.upgrade || s.ore < 12 || distance(s.ship, byId('harbor')) > 290) return;
    s.ore -= 12;
    s.upgrade = true;
    T.log('改装：远航引擎', '巡航速度提高 28%，加力不再额外消耗燃料。');
    T.notify('远航引擎安装完成。');
  };
  T.salvage = () => {
    const s = T.state;
    if (s.salvaged || distance(s.ship, byId('drift')) > 300) return;
    s.salvaged = true;
    s.ship.fuel = clamp(s.ship.fuel + 45, 0, 100);
    s.ship.hull = clamp(s.ship.hull + 25, 0, 100);
    s.ore += 12;
    T.log('织厂最后的礼物', '货仓里还留着为下一艘船准备的补给。获得 45 燃料、12 矿晶，修复 25 船体。', 'mineral');
    T.audio.play('discovery');
    T.notify('回收成功。星域里有人曾经和你怀着同样的愿望。');
  };
  T.activateBeacon = () => {
    const s = T.state;
    if (s.beacon || s.seeds.length < 3 || distance(s.ship, byId('beacon')) > 370) return;
    s.beacon = true;
    s.discoveryFlash = 1;
    s.ship.fuel = 100;
    s.ship.hull = 100;
    s.autopilot = null;
    T.log('潮汐信标已点亮', '和声、节拍与旋律汇成一束潮汐。每一颗星球都作出回答。信标为返航补满了燃料。', 'mission');
    T.notify('信标已唤醒。带着三颗星球的声音，回家。');
    T.audio.play('beacon');
  };
  T.rescue = () => {
    const s = T.state;
    if (s.mode !== 'space' || s.ship.fuel > 8) return;
    s.elapsed += 75;
    s.rescues++;
    s.ship.fuel = 35;
    T.log('锚地应急补给', '远程补给抵达，恢复 35 燃料；等待消耗 75 秒。');
    T.notify('应急燃料已收到。航程时间减少 75 秒。');
  };
  T.interact = () => {
    const s = T.state;
    if (!s.started || s.paused || s.outcome) return;
    if (s.mode === 'surface') { T.collect(); return; }
    const body = T.nearestBody(), gap = distance(s.ship, body) - body.radius;
    if (gap > 200) { T.notify('距离过远，请先靠近目标。'); return; }
    if (body.sites) T.land();
    else if (body.id === 'harbor') T.dock();
    else if (body.id === 'drift') T.salvage();
    else if (body.id === 'beacon') {
      if (s.seeds.length < 3) T.notify('信标需要三枚共鸣种子。还缺 ' + (3 - s.seeds.length) + ' 枚。');
      else T.activateBeacon();
    }
  };
  function steerVehicle(dt) {
    const s = T.state, surface = s.mode === 'surface', vehicle = surface ? s.rover : s.ship;
    let dx = (T.keys.has('KeyD') || T.keys.has('ArrowRight') ? 1 : 0) - (T.keys.has('KeyA') || T.keys.has('ArrowLeft') ? 1 : 0);
    let dy = (T.keys.has('KeyS') || T.keys.has('ArrowDown') ? 1 : 0) - (T.keys.has('KeyW') || T.keys.has('ArrowUp') ? 1 : 0);
    if (dx || dy) { s.autopilot = null; s.interaction = null; }
    if (s.autopilot) {
      const d = distance(vehicle, s.autopilot);
      if (d < (surface ? 15 : 30)) {
        if (s.autopilot.route?.length) {
          const next = s.autopilot.route.shift();
          s.autopilot.x = next.x; s.autopilot.y = next.y;
        } else {
          T.notify(surface ? '已抵达，按 E 采集或研究。' : '已抵达轨道，按 Q 测绘、E 交互。');
          s.autopilot = null;
          if (!surface) { vehicle.vx = 0; vehicle.vy = 0; }
        }
      } else {
        dx = (s.autopilot.x - vehicle.x) / d;
        dy = (s.autopilot.y - vehicle.y) / d;
      }
    }
    const thrust = Math.hypot(dx, dy);
    if (thrust > 0) { dx /= thrust; dy /= thrust; vehicle.angle += Math.atan2(Math.sin(Math.atan2(dy, dx) - vehicle.angle), Math.cos(Math.atan2(dy, dx) - vehicle.angle)) * Math.min(1, dt * 7); }
    T.thrusting = thrust > 0;
    if (surface) {
      if (s.interaction) return;
      vehicle.x = clamp(vehicle.x + dx * 148 * dt, 65, 1480);
      vehicle.y = clamp(vehicle.y + dy * 148 * dt, 190, 1260);
      vehicle.battery = Math.max(0, vehicle.battery - (thrust ? .04 : 0) * dt);
      return;
    }
    const boosting = T.keys.has('ShiftLeft') || T.keys.has('ShiftRight');
    const maxSpeed = (s.upgrade ? 540 : 420) * (boosting ? 1.5 : 1);
    if (thrust && vehicle.fuel > 0) {
      const acceleration = s.autopilot ? 550 : 340;
      vehicle.vx += dx * acceleration * dt;
      vehicle.vy += dy * acceleration * dt;
      vehicle.fuel = Math.max(0, vehicle.fuel - dt * .9 * (s.tech.includes('collector') ? .75 : 1) * (boosting && !s.upgrade ? 2 : 1));
    }
    const speed = Math.hypot(vehicle.vx, vehicle.vy);
    if (speed > maxSpeed) { vehicle.vx *= maxSpeed / speed; vehicle.vy *= maxSpeed / speed; }
    const brake = T.keys.has('Space') || s.autopilot && distance(vehicle, s.autopilot) < 220;
    const friction = Math.exp(-(brake ? 5.5 : s.autopilot ? .6 : .22) * dt);
    vehicle.vx *= friction;
    vehicle.vy *= friction;
    const oldX = vehicle.x, oldY = vehicle.y;
    vehicle.x = clamp(vehicle.x + vehicle.vx * dt, 120, 5060);
    vehicle.y = clamp(vehicle.y + vehicle.vy * dt, 80, 3260);
    s.distanceFlown += Math.hypot(vehicle.x - oldX, vehicle.y - oldY);
    for (const body of T.bodies) {
      const d = distance(vehicle, body), minimum = body.radius + 45;
      if (d < minimum) {
        const nx = (vehicle.x - body.x) / (d || 1), ny = (vehicle.y - body.y) / (d || 1);
        vehicle.x = body.x + nx * minimum;
        vehicle.y = body.y + ny * minimum;
        if (speed > 150) vehicle.hull = Math.max(0, vehicle.hull - dt * 7 * (s.tech.includes('shield') ? .35 : 1));
        vehicle.vx *= .8;
        vehicle.vy *= .8;
      }
    }
    // 星风带可绕行，也可用护盾穿越；穿越会在界面给出明确读数。
    s.inStorm = vehicle.x > 2050 && vehicle.x < 2470 && vehicle.y > 1100 && vehicle.y < 2700;
    if (s.inStorm) vehicle.hull = Math.max(0, vehicle.hull - dt * 1.4 * (s.tech.includes('shield') ? .35 : 1));
  }
  T.updateExpedition = dt => {
    const s = T.state;
    if (!s.started || s.paused || s.outcome) return;
    s.elapsed += dt;
    s.ship.charge = clamp(s.ship.charge + dt * 4, 0, 100);
    s.scanCooldown = Math.max(0, s.scanCooldown - dt);
    s.scanRing = Math.max(0, s.scanRing - dt * .32);
    s.discoveryFlash = Math.max(0, s.discoveryFlash - dt * .24);
    s.surfaceScan = Math.max(0, s.surfaceScan - dt);
    steerVehicle(dt);
    if (s.interaction) {
      s.interactionTime += dt;
      if (s.interactionTime >= 2.5) completeCollection();
    }
    if (s.elapsed >= s.timeLimit || s.ship.hull <= 0) {
      s.outcome = s.ship.hull <= 0 ? 'hull' : 'time';
      s.autopilot = null;
      T.audio.play('warning');
      T.save();
      T.showResult();
    }
    const active = s.mode === 'surface' ? s.rover : s.ship;
    const offset = T.width > 900 ? (s.mode === 'surface' ? 65 : 180) : 35;
    s.camera.x = T.lerp(s.camera.x, active.x + offset, 1 - Math.exp(-dt * 3));
    s.camera.y = T.lerp(s.camera.y, active.y - 35, 1 - Math.exp(-dt * 3));
    const desiredZoom = s.mode === 'surface' ? .82 : .76;
    s.camera.zoom = T.lerp(s.camera.zoom, desiredZoom, dt * 1.5);
    if (s.mode === 'space') {
      s.trail.push({ x: s.ship.x, y: s.ship.y });
      if (s.trail.length > 90) s.trail.shift();
    }
    T.audio.tick(s.elapsed, T.thrusting);
  };
})();
