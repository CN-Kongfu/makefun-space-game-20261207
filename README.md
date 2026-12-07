# 星潮拾音 · Tideglass

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/CN-Kongfu/makefun-space-game-20261207/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/CN-Kongfu/makefun-space-game-20261207/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

一段关于探索、倾听与归航的原创太空旅程。驾驶勘探艇「听潮」穿越折光星域，在三颗陌生星球部署探测车，带回共鸣种子，点亮潮汐信标，再返回最后的锚地。

为 make.fun 的 [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) 悬赏制作。游戏代码、名字、程序美术和合成音效均在本次 Codex 会话内原创编写，无外部游戏引擎或运行时依赖。

## 运行

直接用桌面 Chrome 打开 `game/index.html`，断网也能玩。不需要安装依赖或构建。也可以在 Node.js 22.18 或更新版本运行：

```sh
node serve.ts
```

终端会打印本地地址，使用系统分配的可用端口。资源全部位于 `game/`；游戏没有远程请求、CDN、账号登录或遥测。README 的官方徽章属于仓库页面，不属于游戏。

## 操作与目标

| 操作 | 按键或鼠标 |
| --- | --- |
| 驾驶飞船、探测车 | WASD 或方向键 |
| 制动 / 加力 | Space / Shift |
| 扫描 | Q |
| 登陆、研究、回收、停靠 | E 或底部操作按钮 |
| 地表召回升空 | R |
| 星图 / 发现日志 / 暂停 | M / J / Esc |
| 自动巡航 | 点击右侧目的地或星图上的星体 |
| 自由航点 | 点击地图空白区域 |

18 分钟内，在霜穹、赭风和绯礁各找到一枚共鸣种子，前往潮汐信标将其唤醒，再返回归潮锚地交付档案。船体耗尽或超时则结束，可重新开始。键盘驾驶保留惯性，鼠标巡航在接近目标时自动制动，WASD 随时接管。

每颗星球有三处可探索地点：共鸣装置、矿晶补给、科技遗迹。冷凝帆降低耗油，层流护盾降低星风伤害，生物雷达扩大扫描范围。漂流织厂提供一次补给；归潮锚地免费维修，12 矿晶可升级引擎。燃料低于 8 时可花费 75 秒呼叫应急补给。暂停和星图不会消耗时间。

推荐先去霜穹研究冷凝帆，再沿北侧航线前往赭风。研究护盾后南下绯礁，可以减少穿越星风带的风险。远航进度和发现日志只保存在本机，浏览器限制本地存储时仍能完整游玩。

## 文件

- `main.ts`：标准库交付入口，把静态游戏和截图复制到输出目录，并调用官方 `buildDossier`。
- `vendor/makefun-game.ts`：本悬赏 kit 的原样文件，不做修改。
- `game/src/world.js`：星域、地点、原创发现文本、确定性噪声和初始状态。
- `game/src/expedition.js`：驾驶、资源、扫描、探索、升级、补给、结局与存档。
- `game/src/render.js`：程序行星纹理、环带、地貌、飞船、探测车与星图。
- `game/src/audio.js`：原创振荡器音色、扫描响应和发现旋律。
- `game/src/interface.js`：任务、资源仪表、地点导航、发现日志与菜单。
- `game/src/main.js`：键鼠输入与动画循环。
- `screenshots/`：浏览器真实游戏画面，首张为封面。

## 悬赏输出

在 PowerShell 中：

```powershell
$env:MAKEFUN_OUTPUT_DIR = 'out'
node main.ts
```

在 POSIX shell 中：

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

评分容器使用默认 `/output`。输出不依赖时钟或随机数，两次运行必须字节一致。评分仅在 make.fun 服务器进行；本地 kit 预检查验证提交结构与会话证据，不等同于评分。

## 会话与授权

本作品由本次原始 Codex 记录证明写作过程；提交用 transcript bundle 保存在仓库外，避免公开完整会话及指令。不会把运行产物、工具下载或会话包计入游戏原创源码。

`.makefun/owner.json` 按所有者指示固定为指定 Solana 地址。该文件是仓库归属声明；实际参赛签名、账户钱包绑定与兑奖授权需遵守 make.fun 的签名流程，本次仅完成 push。

MIT License。官方 vendor 文件保留其原始内容。
