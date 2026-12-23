// Slow recordings -> clips at real speed, 60 fps, plus finger positions on the clip's own clock.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [src, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true }); copyFileSync(`${src}/report.json`, `${out}/report.json`);
for (const f of readdirSync(src).filter((n) => n.endsWith('.png'))) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${src}/${f}`, '-vf', 'scale=iw*.75:-2', '-q:v', '3', `${out}/${f.replace('.png', '.jpg')}`]);
for (const d of readdirSync(src).filter((n) => n.startsWith('clip-'))) {
  const t = JSON.parse(readFileSync(`${src}/${d}/times.json`)), { pace, touches, cues = [] } = JSON.parse(readFileSync(`${src}/${d}/touches.json`));
  if (!t.length) continue;
  const file = (i) => `file ${String(i).padStart(4, '0')}.jpg\n`;
  writeFileSync(`${src}/${d}/list.txt`, 'ffconcat version 1.0\n' + t.map((x, i) => file(i) + `duration ${Math.max(.001, ((t[i + 1] ?? x + .1) - x) * pace).toFixed(5)}\n`).join('') + file(t.length - 1));
  writeFileSync(`${out}/${d}.json`, JSON.stringify({ frames: t.length, length: (t.at(-1) - t[0]) * pace, touches: touches.map(([at, type, x, y]) => [(at - t[0]) * pace, type, x, y]), cues: cues.map(([at, ...r]) => [(at - t[0]) * pace, ...r]) }));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `${src}/${d}/list.txt`, '-vf', 'fps=60,scale=780:-2,format=yuv420p', '-c:v', 'libx264', '-crf', process.env.CRF ?? '15', '-preset', 'medium', `${out}/${d}.mp4`], { stdio: 'inherit' });
  console.log(d, t.length, 'frames', ((t.at(-1) - t[0]) * pace).toFixed(2), 's');
}
