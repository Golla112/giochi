/**
 * Avvia server API + Vite insieme, con un solo comando (`npm run dev`).
 * Niente dipendenze extra: due processi figli e un Ctrl+C che li chiude entrambi.
 */

import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const children = [];

function run(name, args, color) {
  const child = spawn(process.execPath, args, {
    cwd: root,
    env: { ...process.env, PORT: process.env.PORT || '3001', ALLOW_DEMO: process.env.ALLOW_DEMO ?? 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefix = `\x1b[${color}m[${name}]\x1b[0m`;
  const pipe = (stream, isErr) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.trim()) (isErr ? process.stderr : process.stdout).write(`${prefix} ${line}\n`);
      }
    });
  };
  pipe(child.stdout, false);
  pipe(child.stderr, true);
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`${prefix} terminato con codice ${code}`);
    }
  });
  children.push(child);
  return child;
}

run('api', [path.join('server', 'index.js')], '33');
run('web', [path.join('node_modules', 'vite', 'bin', 'vite.js')], '36');

const shutdown = () => {
  for (const child of children) child.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
