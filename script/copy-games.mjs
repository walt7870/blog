import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('games');
const target = resolve('.vitepress/dist/games');

if (!existsSync(source)) throw new Error('games/ 目录不存在');
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });
console.log('游戏页面：已复制到 .vitepress/dist/games');
