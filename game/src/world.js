'use strict';
window.Tideglass = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const lerp = (a, b, t) => a + (b - a) * t;
  function random(seed) {
    let value = seed >>> 0;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }
  function hash(x, y, seed = 0) {
    let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, seed = 0) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(ix, iy, seed), hash(ix + 1, iy, seed), sx), lerp(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), sx), sy);
  }
  const bodies = [
    { id: 'harbor', name: '归潮锚地', subtitle: '补给站 / 最后的灯火', x: 550, y: 900, radius: 85, color: '#a5d9d3', kind: 'station', seed: 22, description: '所有远行，都需要一个可以回来的地方。' },
    { id: 'frost', name: '霜穹', subtitle: '冰海卫星 / 沉睡的和声', x: 1550, y: 1050, radius: 218, color: '#9de0ed', kind: 'ice', seed: 51, description: '冰壳之下，一整片海洋正在呼吸。', surface: '冰原裂谷', terrain: ['#142e42', '#2b5869', '#759caa'], reward: 'collector', tech: '冷凝帆：巡航耗油降低 25%',
      sites: [
        { id: 'frost-ice', name: '蓝冰脉', x: 470, y: 870, type: 'mineral', text: '冰晶中封存着古老星风。融化它们，为燃料舱补入 18 单位氢。', ore: 8, fuel: 18 },
        { id: 'frost-seed', name: '冰下合唱', x: 870, y: 540, type: 'seed', text: '不是求救，也不是警告。三束回声在冰下交织，像是在等待另外两种声音。', discovery: '共鸣种子：和声' },
        { id: 'frost-tech', name: '凝露风帆', x: 1230, y: 800, type: 'technology', text: '这片薄如蝉翼的膜能从星风中冷凝燃料。冷凝帆已接入飞船，后续航行耗油降低 25%。' },
      ] },
    { id: 'ember', name: '赭风', subtitle: '环带行星 / 会记忆的沙', x: 2950, y: 700, radius: 255, color: '#edb27e', kind: 'desert', seed: 77, description: '每一粒沙，都保存着一次日落。', surface: '鸣沙盆地', terrain: ['#382636', '#8c5550', '#d1996e'], reward: 'shield', tech: '层流护盾：环境伤害降低 65%',
      sites: [
        { id: 'ember-ore', name: '日落矿脊', x: 450, y: 770, type: 'mineral', text: '透明矿晶里浮着一道道落日。收获 14 矿晶，可在锚地升级储舱。', ore: 14, fuel: 8 },
        { id: 'ember-seed', name: '风蚀音柱', x: 950, y: 490, type: 'seed', text: '风穿过石柱时，沙丘也跟着振动。第二种声音是一段低沉而稳定的节拍。', discovery: '共鸣种子：节拍' },
        { id: 'ember-tech', name: '静风棱镜', x: 1240, y: 920, type: 'technology', text: '棱镜把暴烈星风折成一圈安静的光。护盾已就绪，所有环境伤害降低 65%。' },
      ] },
    { id: 'reef', name: '绯礁', subtitle: '潮汐花园 / 发光的生命', x: 3100, y: 2350, radius: 245, color: '#e9a5ba', kind: 'garden', seed: 105, description: '陆地是一座花园，海洋是一颗心脏。', surface: '荧潮湿地', terrain: ['#182c38', '#3e6160', '#9ab5a2'], reward: 'scanner', tech: '生物雷达：扫描范围扩大 60%',
      sites: [
        { id: 'reef-ore', name: '星盐浅滩', x: 440, y: 850, type: 'mineral', text: '发光的潮汐带来星盐。提炼获得 10 矿晶和 16 单位燃料。', ore: 10, fuel: 16 },
        { id: 'reef-seed', name: '潮汐心室', x: 900, y: 560, type: 'seed', text: '花园用光而不是声音交流。最后一枚种子回应了前两枚，遥远的信标坐标终于完整。', discovery: '共鸣种子：旋律' },
        { id: 'reef-tech', name: '萤光孢林', x: 1230, y: 860, type: 'technology', text: '孢子连成天然的天线。生物雷达接通，扫描范围扩大 60%。' },
      ] },
    { id: 'drift', name: '漂流织厂', subtitle: '遗弃船坞 / 可回收残骸', x: 1350, y: 2500, radius: 100, color: '#b4a8cd', kind: 'wreck', seed: 138, description: '曾经制造远航船的地方，如今也在远航。' },
    { id: 'beacon', name: '潮汐信标', subtitle: '远古装置 / 未知的回声', x: 4500, y: 1500, radius: 160, color: '#b4eacb', kind: 'beacon', seed: 182, description: '三种声音相遇的地方，沉默开始有了形状。' },
  ];
  const byId = id => bodies.find(body => body.id === id);
  function newExpedition() {
    return {
      version: 1, mode: 'space', planet: null, started: false, paused: false, outcome: null,
      ship: { x: 650, y: 1090, vx: 0, vy: 0, angle: -.6, fuel: 100, hull: 100, charge: 100 },
      rover: { x: 220, y: 1090, angle: -.6, battery: 100 },
      camera: { x: 700, y: 1020, zoom: 1 }, elapsed: 0, timeLimit: 1080,
      ore: 0, seeds: [], scanned: [], collected: [], tech: [], logs: [],
      target: 'frost', autopilot: null, trail: [], pulses: [], particles: [],
      scanCooldown: 0, scanRing: 0, interaction: null, interactionTime: 0,
      beacon: false, salvaged: false, upgrade: false, rescues: 0,
      surfaceScan: 0, discoveryFlash: 0, distanceFlown: 0, bestSignal: 0,
    };
  }
  return { clamp, distance, lerp, random, hash, noise, bodies, byId, newExpedition,
    state: newExpedition(), keys: new Set(), pointer: { x: 0, y: 0 },
    width: 1280, height: 800, viewportScale: 1, saveKey: 'tideglass-expedition-v1',
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
})();
