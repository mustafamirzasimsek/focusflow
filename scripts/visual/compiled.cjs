// Temporary: which components does the React Compiler leave alone, and why?
const babel = require('@babel/core'), fs = require('fs'), path = require('path');
const files = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p) : /\.tsx?$/.test(f.name) && files.push(p); } })('src');
let ok = 0; const bad = [];
for (const filename of files) {
  const logger = { logEvent(_, e) { if (e.kind === 'CompileSuccess') ok++; else if (e.kind === 'CompileError' || e.kind === 'CompileSkip' || e.kind === 'PipelineError') bad.push(filename + ':' + (e.fnLoc?.start?.line ?? '?') + ' ' + e.kind + ' ' + String(e.detail?.options?.reason ?? e.detail?.reason ?? e.reason ?? e.data ?? '').slice(0, 160) + ' ' + String(e.detail?.options?.description ?? e.detail?.description ?? '').slice(0, 260) + ' @' + (e.detail?.options?.details?.[0]?.loc?.start?.line ?? e.detail?.options?.loc?.start?.line ?? e.detail?.loc?.start?.line ?? '')); } };
  try { babel.transformSync(fs.readFileSync(filename, 'utf8'), { filename, babelrc: false, configFile: false, parserOpts: { plugins: ['typescript', 'jsx'] }, plugins: [['babel-plugin-react-compiler', { panicThreshold: 'none', logger }]] }); } catch (e) { bad.push(filename + ' FAIL ' + e.message.slice(0, 200)); }
}
console.log('RESULT compiled', ok, 'left', bad.length); for (const b of bad) console.log('RESULT left ' + b);
