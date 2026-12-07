const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function expedition() {
  const memory = new Map();
  const sandbox = { window: {}, matchMedia: () => ({ matches: true }), performance: { now: () => 0 },
    localStorage: { setItem: (key, value) => memory.set(key, value), getItem: key => memory.get(key) || null } };
  vm.createContext(sandbox);
  for (const file of ['world.js', 'expedition.js']) vm.runInContext(readFileSync(path.join(__dirname, '../game/src', file), 'utf8'), sandbox, { filename: file });
  const T = sandbox.window.Tideglass;
  T.testStorage = memory;
  T.audio = { play() {}, tick() {} }; T.showResult = () => {};
  T.state.started = true;
  return T;
}
function advance(T, seconds) { for (let i = 0; i < seconds * 60; i++) T.updateExpedition(1 / 60); }

test('未测绘的星球先扫描，扫描后才能安全登陆', () => {
  const T = expedition(), b = T.byId('frost');
  Object.assign(T.state.ship, { x: b.x - b.radius - 90, y: b.y });
  T.land();
  assert.equal(T.state.mode, 'space');
  assert.ok(T.state.scanned.includes('frost'));
  assert.equal(T.state.ship.charge, 76);
  T.land();
  assert.equal(T.state.mode, 'surface');
  assert.equal(T.state.planet, 'frost');
});

test('采集需要距离和研究时间；同一地点只能领取一次', () => {
  const T = expedition(), body = T.byId('frost'), site = body.sites[1];
  T.state.mode = 'surface'; T.state.planet = 'frost';
  T.collect(); assert.equal(T.state.interaction, null);
  Object.assign(T.state.rover, { x: site.x, y: site.y + 30 });
  T.collect(); advance(T, 2);
  assert.equal(T.state.seeds.length, 0);
  advance(T, 1);
  assert.equal(T.state.seeds.length, 1);
  T.collect(); advance(T, 3);
  assert.equal(T.state.seeds.length, 1);
});

test('三个种子、信标、返航组成完整胜利闭环', () => {
  const T = expedition();
  for (const id of ['frost', 'ember', 'reef']) {
    T.state.mode = 'surface'; T.state.planet = id;
    const site = T.byId(id).sites[1];
    Object.assign(T.state.rover, { x: site.x, y: site.y });
    T.collect(); advance(T, 3); T.launch();
  }
  assert.equal(T.state.seeds.length, 3);
  const beacon = T.byId('beacon');
  Object.assign(T.state.ship, { x: beacon.x - 250, y: beacon.y });
  T.activateBeacon(); assert.equal(T.state.beacon, true);
  const harbor = T.byId('harbor');
  Object.assign(T.state.ship, { x: harbor.x + 190, y: harbor.y });
  T.dock(); assert.equal(T.state.outcome, 'success');
});

test('规划的返航路线绕开行星，巡航能够实际抵达', () => {
  const T = expedition(), beacon = T.byId('beacon');
  Object.assign(T.state.ship, { x: beacon.x - 260, y: beacon.y });
  T.navigate('harbor');
  assert.ok(T.state.autopilot.route.length > 0);
  advance(T, 100);
  assert.equal(T.state.autopilot, null);
  assert.ok(T.distance(T.state.ship, T.byId('harbor')) < 290);
  assert.ok(T.state.ship.hull > 75);
});

test('紧贴星球边缘出发也能先离开近轨再巡航', () => {
  const T = expedition(), frost = T.byId('frost');
  Object.assign(T.state.ship, { x: frost.x - frost.radius - 45, y: frost.y });
  T.navigate('ember'); advance(T, 80);
  assert.equal(T.state.autopilot, null);
  assert.ok(T.distance(T.state.ship, T.byId('ember')) - T.byId('ember').radius < 170);
  assert.ok(T.state.ship.hull > 95);
});

test('暂停不消耗时间；耗尽船体与超时都可以结束航程', () => {
  const T = expedition(); T.state.paused = true; advance(T, 10);
  assert.equal(T.state.elapsed, 0);
  T.state.paused = false; T.state.elapsed = T.state.timeLimit - 1; advance(T, 2);
  assert.equal(T.state.outcome, 'time');
  const damaged = expedition(); damaged.state.ship.hull = 0; advance(damaged, 1);
  assert.equal(damaged.state.outcome, 'hull');
});

test('科技与补给有真实收益；改装扣除矿晶且不能重复', () => {
  const T = expedition();
  const body = T.byId('frost'), site = body.sites[2];
  T.state.mode = 'surface'; T.state.planet = body.id;
  Object.assign(T.state.rover, { x: site.x, y: site.y }); T.collect(); advance(T, 3);
  assert.ok(T.state.tech.includes('collector'));
  T.launch(); T.state.ship.fuel = 4; const before = T.state.elapsed; T.rescue();
  assert.equal(T.state.ship.fuel, 35); assert.equal(T.state.elapsed, before + 75);
  const harbor = T.byId('harbor'); Object.assign(T.state.ship, { x: harbor.x + 190, y: harbor.y });
  T.state.ore = 12; T.upgrade(); assert.equal(T.state.ore, 0); assert.ok(T.state.upgrade);
  T.upgrade(); assert.equal(T.state.ore, 0);
});

test('有效存档恢复地点和发现，损坏存档不会中断游戏', () => {
  const T = expedition(); T.state.ore = 19; T.save(); T.state.ore = 0;
  assert.equal(T.restore(), true); assert.equal(T.state.ore, 19);
  T.testStorage.set(T.saveKey, '{'); assert.equal(T.restore(), false);
  T.state.outcome = 'success'; T.save(); assert.equal(T.restore(), false);
});

test('第三枚种子的任务提示只出现一次，不随其他采集重复', () => {
  const T = expedition();
  T.state.seeds = ['frost', 'ember']; T.state.mode = 'surface'; T.state.planet = 'reef';
  const sites = T.byId('reef').sites;
  for (const site of [sites[1], sites[2]]) {
    Object.assign(T.state.rover, { x: site.x, y: site.y }); T.collect(); advance(T, 3);
  }
  assert.equal(T.state.logs.filter(item => item.title === '三重回声').length, 1);
});
