'use strict';
(() => {
  const T = window.Tideglass;
  const $ = id => document.getElementById(id);
  const escape = text => String(text).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const clock = value => { const t = Math.max(0, Math.ceil(value)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  function html(id, value) { const element = $(id); if (element.innerHTML !== value) element.innerHTML = value; }
  function text(id, value) { const element = $(id); if (element.textContent !== String(value)) element.textContent = value; }
  const action = (name, label, primary = false, disabled = false) => '<button data-action="' + name + '"' + (primary ? ' class="primary"' : '') + (disabled ? ' disabled' : '') + '>' + label + '</button>';
  const siteStatus = (s, site) => s.collected.includes(site.id) ? '已收录' : site.type === 'seed' ? '共鸣种子' : site.type === 'technology' ? '研究升级' : '燃料与矿晶';
  T.closeModal = () => {
    $('modal-layer').hidden = true;
    $('modal-layer').innerHTML = '';
    T.modal = null;
    if (!T.state.outcome) T.state.paused = false;
    T.keys.clear();
  };
  function modal(title, content, kind) {
    T.state.paused = true;
    T.keys.clear();
    T.modal = kind;
    $('modal-layer').hidden = false;
    $('modal-layer').innerHTML = '<section class="modal" role="dialog" aria-modal="true" aria-label="' + escape(title) + '"><header><h2>' + title + '</h2>' + action('close', '返回驾驶舱') + '</header>' + content + '</section>';
    $('modal-layer').querySelector('button')?.focus();
  }
  T.openChart = () => {
    if (!T.state.started || T.state.outcome) return;
    const s = T.state;
    const list = T.bodies.map(body => {
      const distance = Math.round(Math.max(0, T.distance(body, s.ship) - body.radius));
      const fuel = Math.ceil(distance / (s.upgrade ? 480 : 370) * .9 * (s.tech.includes('collector') ? .75 : 1));
      return '<button data-fly="' + body.id + '"><strong>' + body.name + '</strong><small>' + distance + ' km / 约 ' + fuel + ' 燃料</small></button>';
    }).join('');
    modal('折光星图', '<p>选择目的地自动巡航。阴影为星风带，直接穿越会损伤船体；冷凝帆省油，层流护盾减伤。</p><div class="chart-layout"><canvas id="chart-canvas" width="570" height="380" aria-label="可点击的星域地图"></canvas><div class="chart-list">' + list + '</div></div><p>推荐航线：霜穹 → 赭风 → 绯礁 → 潮汐信标 → 归潮锚地。漂流织厂可回收补给。</p>', 'chart');
    T.drawChart();
    $('chart-canvas').addEventListener('click', event => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width * 570, y = (event.clientY - bounds.top) / bounds.height * 380;
      const body = [...T.bodies].sort((a, b) => Math.hypot(35 + a.x / 5200 * 500 - x, 32 + a.y / 3400 * 316 - y) - Math.hypot(35 + b.x / 5200 * 500 - x, 32 + b.y / 3400 * 316 - y))[0];
      if (s.mode === 'surface') { T.notify('请先按 R 升空，再规划星际航线。'); return; }
      T.closeModal(); T.navigate(body.id);
    });
  };
  T.openJournal = () => {
    if (!T.state.started) return;
    const s = T.state;
    const entries = s.logs.map(log => '<article><time>' + clock(log.at) + ' / ' + escape(log.category) + '</time><h3>' + escape(log.title) + '</h3><p>' + escape(log.text) + '</p></article>').join('');
    modal('航程里的每一次回应', '<p>共鸣种子 ' + s.seeds.length + ' / 3　·　未知科技 ' + s.tech.length + ' / 3　·　地表发现 ' + s.collected.length + ' / 9</p><div class="journal-list">' + entries + '</div>', 'journal');
  };
  T.openPause = () => {
    if (!T.state.started || T.state.outcome) return;
    modal('把航程暂停在这里', '<p>进度已保存在本机。你的下一次远航，会从这里继续。</p><div class="pause-help"><span><kbd>WASD</kbd> / 方向键驾驶</span><span><kbd>Space</kbd> 快速制动</span><span><kbd>Shift</kbd> 加力推进</span><span><kbd>Q</kbd> 扫描星体或地表</span><span><kbd>E</kbd> 登陆、采集或交互</span><span><kbd>R</kbd> 地表召回并升空</span><span><kbd>M</kbd> 星图与巡航</span><span><kbd>J</kbd> 完整发现日志</span></div><p>点击右侧目的地可自动巡航；点击空白区域可设置自由航点。燃料低于 8 时可以呼叫补给，代价为 75 秒航程时间。</p><div class="modal-actions">' + action('close', '继续航程', true) + action('restart-confirm', '重新开始') + '</div>', 'pause');
    T.save();
  };
  T.showResult = () => {
    const s = T.state, success = s.outcome === 'success';
    const heading = success ? '每一颗星，都有了回声。' : s.outcome === 'hull' ? '听潮，暂时搁浅。' : '这一次，星潮先退去了。';
    const story = success ? '你带回的不是一串坐标，而是三颗星球彼此回应的声音。锚地的灯亮了。下一位远航者，将不必独自穿过这片星空。' : '旅程里发现的每一道回声，都曾真实存在。重新出发，试着先研究冷凝帆、沿星风带边缘航行，或在漂流织厂补给。';
    modal(success ? '远航完成' : '远航结束', '<p class="result-title">' + heading + '</p><p>' + story + '</p><div class="result-stats"><div><strong>' + s.seeds.length + '/3</strong><span>共鸣种子</span></div><div><strong>' + s.collected.length + '/9</strong><span>地表发现</span></div><div><strong>' + clock(s.elapsed) + '</strong><span>航程用时</span></div><div><strong>' + Math.round(s.distanceFlown / 100) / 10 + '</strong><span>千公里航迹</span></div></div><p>' + (success ? '潮汐信标已点亮 · 归潮锚地已收到完整星域档案' : '燃料 ' + Math.round(s.ship.fuel) + ' / 船体 ' + Math.round(s.ship.hull)) + '</p><div class="modal-actions">' + action('restart', '再一次远航', true) + action('journal', '回看发现日志') + action('close', '看看此刻的星空') + '</div>', 'result');
  };
  T.refreshInterface = () => {
    const s = T.state;
    if (!s.started) return;
    text('fuel-value', Math.round(s.ship.fuel)); $('fuel-meter').value = s.ship.fuel;
    text('hull-value', Math.round(s.ship.hull)); $('hull-meter').value = s.ship.hull;
    text('charge-value', Math.round(s.ship.charge)); $('charge-meter').value = s.ship.charge;
    text('ore-value', s.ore); text('seed-value', s.seeds.length + ' / 3');
    text('clock', clock(s.timeLimit - s.elapsed));
    $('fuel-value').style.color = s.ship.fuel < 20 ? '#f19180' : '';
    $('hull-value').style.color = s.ship.hull < 30 ? '#f19180' : '';
    text('objective', s.beacon ? '返回归潮锚地，带回星域档案' : s.seeds.length === 3 ? '唤醒潮汐信标' : '寻找三枚共鸣种子 · ' + s.seeds.length + ' / 3');
    text('mission-detail', s.beacon ? '信标已点亮，归航补给已满。' : s.seeds.length === 3 ? '三重回声指向星域东侧。' : '霜穹的和声 · 赭风的节拍 · 绯礁的旋律');
    let title, description, buttons;
    if (s.mode === 'surface') {
      const body = T.byId(s.planet), site = T.nearestSite();
      text('nav-title', '地表信号'); text('sector-label', body.surface);
      html('destination-list', body.sites.map(item => '<button class="destination' + (s.autopilot?.id === item.id ? ' selected' : '') + '" data-site="' + item.id + '"><span><strong>' + item.name + '</strong><small>' + siteStatus(s, item) + '</small></span><span class="distance">' + Math.round(T.distance(item, s.rover)) + ' m</span></button>').join(''));
      text('nav-note', '点击地点自动驾驶，抵达后按 E 研究。R 随时回收探测车并升空。');
      text('location-kind', body.name + ' / 地表探索'); text('location-name', body.surface); text('location-description', body.description);
      const near = site && T.distance(site, s.rover) <= 108;
      title = s.interaction ? '正在解读地表信号…' : near ? site.name : '探测车「拾音」';
      description = near ? s.collected.includes(site.id) ? '这段回声已经保存在发现日志。' : site.type === 'seed' ? '古老装置正在共鸣，研究后获取种子。' : '研究地点，获取补给或飞船科技。' : '点击右侧信号前往探索；也可以用 WASD 自由驾驶。';
      buttons = action('scan', '扫描 Q') + action('collect', s.interaction ? '解读中' : '研究 / 采集 E', true, !near || s.collected.includes(site.id) || !!s.interaction) + action('launch', '升空 R');
    } else {
      text('nav-title', '巡航目的地'); text('sector-label', s.autopilot ? '导航已接通' : '折光星域');
      html('destination-list', T.bodies.map(body => '<button class="destination' + (s.target === body.id ? ' selected' : '') + '" data-fly="' + body.id + '"><span><strong>' + body.name + (s.seeds.includes(body.id) ? ' ✓' : '') + '</strong><small>' + (body.sites ? s.scanned.includes(body.id) ? '已测绘 / 可登陆' : '未测绘 / Q 扫描' : body.id === 'beacon' ? s.beacon ? '已点亮 / 返航' : '需要三枚种子' : body.id === 'harbor' ? '补给 · 维修 · 改装' : s.salvaged ? '已回收' : '回收燃料与矿晶') + '</small></span><span class="distance">' + Math.round(Math.max(0, T.distance(body, s.ship) - body.radius)) + ' km</span></button>').join(''));
      text('nav-note', s.autopilot ? '自动巡航中。按 WASD 可立即接管；靠近后 Q 扫描、E 交互。' : '点击目的地巡航；M 打开星图比较路线与耗油。');
      const nearest = T.nearestBody(), near = T.distance(nearest, s.ship) - nearest.radius < 200;
      text('location-kind', s.autopilot ? '自动巡航 / ' + T.byId(s.target).name : s.inStorm ? '星风带 / 环境危险' : '折光星域 / 自由航行');
      text('location-name', near ? nearest.name : '星潮之间'); text('location-description', near ? nearest.description : '越过熟悉的光，才能听见新的声音。');
      if (near && nearest.sites) {
        const scanned = s.scanned.includes(nearest.id);
        title = nearest.name + ' / 轨道接近';
        description = scanned ? '地表有三处信号。着陆后驾驶探测车探索。' : '先用扫描器测绘地表，确认安全着陆区。';
        buttons = action('scan', '轨道扫描 Q', !scanned) + action('land', '部署探测车 E', scanned, !scanned);
      } else if (near && nearest.id === 'harbor') {
        title = s.beacon ? '归潮锚地 / 欢迎回家' : '归潮锚地 / 补给就绪';
        description = s.beacon ? '带回三枚种子与完整档案，完成这次远航。' : '免费恢复燃料与船体；12 矿晶可改装远航引擎。';
        buttons = action('dock', s.beacon ? '交付档案 · 完成航程 E' : '停靠补给 E', true) + action('upgrade', s.upgrade ? '引擎已改装' : '引擎改装 · 12 矿晶', false, s.upgrade || s.ore < 12);
      } else if (near && nearest.id === 'drift') {
        title = '漂流织厂 / ' + (s.salvaged ? '货仓已清空' : '补给货仓');
        description = '可回收 45 燃料、12 矿晶，并修复 25 船体。';
        buttons = action('salvage', s.salvaged ? '已回收' : '回收货仓 E', true, s.salvaged);
      } else if (near && nearest.id === 'beacon') {
        title = s.beacon ? '潮汐信标 / 整片星域正在回应' : '潮汐信标 / 等待三重回声';
        description = s.beacon ? '返航燃料已补满。回到归潮锚地完成远航。' : '集齐三枚共鸣种子，可点亮信标并获得返航补给。';
        buttons = action('activate', s.beacon ? '信标已点亮' : '唤醒潮汐信标 E', true, s.beacon || s.seeds.length < 3);
      } else {
        title = s.autopilot ? '正在巡航至 ' + T.byId(s.target).name : '航向由你决定';
        description = s.inStorm ? '船体正在受到星风伤害，护盾科技可大幅降低损耗。' : '先探索三颗星球，再点亮信标，最后返航。';
        buttons = action('scan', '扫描 Q') + action('chart', '规划航线 M', true);
      }
      if (s.ship.fuel < 8) buttons += action('rescue', '呼叫补给 · 75 秒');
    }
    text('context-title', title); text('context-description', description); html('action-buttons', buttons);
    const entries = s.logs.slice(0, 3).map(log => '<div class="log-row"><strong><time>' + clock(log.at) + '</time>' + escape(log.title) + '</strong><p>' + escape(log.text.length > 49 ? log.text.slice(0, 49) + '…' : log.text) + '</p></div>').join('');
    html('log-entries', entries);
    if (T.notice && performance.now() < T.notice.until) { text('notification', T.notice.text); $('notification').classList.add('visible'); }
    else $('notification').classList.remove('visible');
  };
  T.begin = resume => {
    if (!resume || !T.restore()) T.state = T.newExpedition();
    T.state.started = true;
    T.state.paused = false;
    T.keys.clear();
    T.closeModal();
    $('start-screen').hidden = true;
    T.audio.start();
    if (!resume || !T.state.logs.length) {
      T.log('远航许可', '从归潮锚地出发，带回三枚共鸣种子。推荐先去霜穹，研究省油风帆。', 'mission');
      T.notify('欢迎登艇。点击右侧「霜穹」开始巡航；WASD 可自由驾驶。');
    }
    T.refreshInterface();
    T.save();
  };
  const handlers = {
    close: T.closeModal, chart: T.openChart, journal: T.openJournal, scan: T.scan,
    land: T.land, launch: T.launch, collect: T.collect, dock: T.dock, salvage: T.salvage,
    upgrade: T.upgrade, activate: T.activateBeacon, rescue: T.rescue,
    restart: () => T.begin(false),
    'restart-confirm': () => modal('重新出发？', '<p>当前本机存档会被新航程替代。发现日志和科技需要重新探索。</p><div class="modal-actions">' + action('restart', '重新开始', true) + action('close', '保留当前航程') + '</div>', 'confirm'),
  };
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { fly, site, action: name } = button.dataset;
    if (T.state.outcome && (fly || site || name && !['close', 'journal', 'restart'].includes(name))) return;
    if (fly) {
      if (T.state.mode === 'surface') { T.notify('请先按 R 升空。'); return; }
      if (T.modal) T.closeModal();
      T.navigate(fly);
    } else if (site) T.navigate(site);
    else if (name && handlers[name]) handlers[name]();
    T.refreshInterface();
  });
  $('start-button').addEventListener('click', () => T.begin(false));
  $('continue-button').addEventListener('click', () => T.begin(true));
  $('chart-button').addEventListener('click', T.openChart);
  $('journal-button').addEventListener('click', T.openJournal);
  $('all-log-button').addEventListener('click', T.openJournal);
  $('pause-button').addEventListener('click', T.openPause);
  $('sound-button').addEventListener('click', () => {
    T.audio.start(); T.audio.setMute(!T.audio.muted);
    text('sound-button', '声音：' + (T.audio.muted ? '关' : '开'));
    $('sound-button').setAttribute('aria-pressed', String(T.audio.muted));
  });
  try { const saved = JSON.parse(localStorage.getItem(T.saveKey)); $('continue-button').hidden = !saved?.started || !!saved?.outcome; } catch { $('continue-button').hidden = true; }
})();
