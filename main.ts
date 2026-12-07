import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// 仅整理仓库内的静态作品；不联网、不安装依赖、不生成游戏源代码。
const repositoryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outputRoot, { recursive: true });
for (const directory of ['game', 'screenshots']) {
  if (!existsSync(join(repositoryRoot, directory))) throw new Error(`交付目录缺失：${directory}`);
  cpSync(join(repositoryRoot, directory), join(outputRoot, directory), { recursive: true });
}
const dossier = buildDossier(outputRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputRoot, 'dossier.json'), dossier);
