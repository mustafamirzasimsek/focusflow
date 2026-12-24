// Temporary: what the web build weighs, and which packages it is made of.
import { gzipSync } from 'node:zlib';
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { extname, join } from 'node:path';
const [dir, atlas, name] = process.argv.slice(2);
const files = [];
const walk = async (d) => { for (const f of await readdir(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) await walk(p); else files.push(p); } };
await walk(dir);
const html = await readFile(join(dir, 'index.html'), 'utf8');
const kinds = {}; const js = [];
for (const f of files) {
  const { size } = await stat(f); const k = extname(f) || 'other'; (kinds[k] ??= { n: 0, raw: 0, gz: 0 }).n++;
  const gz = gzipSync(await readFile(f)).length; kinds[k].raw += size; kinds[k].gz += gz;
  if (k === '.js') js.push([f.split('/').pop().replace(/-[0-9a-f]{32}/, ''), size, gz, html.includes(f.split('/').pop()) ? 'initial' : 'lazy']);
}
console.log('SIZE', name, JSON.stringify(kinds));
console.log('JS', name, JSON.stringify(js.sort((a, b) => b[1] - a[1])));
try {
  const by = new Map(), own = new Map(); let total = 0;
  for await (const line of createInterface({ input: createReadStream(atlas), crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    const row = JSON.parse(line); if (!Array.isArray(row)) continue;
    for (const group of row) if (Array.isArray(group)) for (const m of group) if (m && typeof m === 'object' && (m.absolutePath || m.relativePath)) {
      const code = m.output?.find?.((o) => o.type?.startsWith('js/'))?.data?.code; const size = code ? code.length : m.size ?? 0; const path = m.relativePath ?? m.absolutePath;
      const pkg = path.includes('node_modules/') ? path.split('node_modules/').pop().split('/').slice(0, path.split('node_modules/').pop().startsWith('@') ? 2 : 1).join('/') : 'app';
      by.set(pkg, (by.get(pkg) ?? 0) + size); total += size; if (pkg === 'app') own.set(path, size);
    }
  }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k}:${Math.round(v / 1024)}`).join(' ');
  console.log('MODULES', name, 'total', Math.round(total / 1024), 'KB (before minify)'); console.log('PACKAGES', name, top(by, 45)); console.log('OWN', name, top(own, 45));
} catch (error) { console.log('atlas', name, String(error).slice(0, 300)); }
