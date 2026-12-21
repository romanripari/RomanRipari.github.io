// Arma Prototipos/prototipos.json: el listado que lee Prototipos/index.html.
// De cada HTML toma <title>, <meta name="author">, <meta name="description"> y <meta name="mostrar">,
// y la fecha del último commit que tocó el archivo.
// Lo corre GitHub solo (.github/workflows/prototipos.yml). A mano, desde la raíz del repo: node .github/scripts/generar-prototipos.js
const fs = require('fs'), path = require('path'), cp = require('child_process');
const DIR = 'Prototipos', OUT = path.join(DIR, 'prototipos.json');

const decode = s => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
  const k = e.toLowerCase();
  if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[k];
});
function info(file) {
  const t = fs.readFileSync(file, 'utf8');
  const title = decode(((t.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim());
  const meta = {};
  for (const tag of t.match(/<meta\b[^>]*>/gi) || []) {
    const n = (tag.match(/\bname\s*=\s*("([^"]*)"|'([^']*)')/i) || [])[2] ?? (tag.match(/\bname\s*=\s*'([^']*)'/i) || [])[1];
    const c = (tag.match(/\bcontent\s*=\s*"([^"]*)"/i) || [])[1] ?? (tag.match(/\bcontent\s*=\s*'([^']*)'/i) || [])[1];
    if (n && c !== undefined && !(n.toLowerCase() in meta)) meta[n.toLowerCase()] = decode(c).trim(); // vale la primera
  }
  const mostrar = !/^\s*(no|n|false|0|oculto|ocultar)\s*$/i.test(meta.mostrar || '');
  return { title, author: meta.author || '', desc: meta.description || '', mostrar };
}
function fecha(rel) {
  try {
    const d = cp.execFileSync('git', ['log', '-1', '--format=%cI', '--', rel], { encoding: 'utf8' }).trim();
    if (d) return d;
  } catch (e) {}
  return fs.statSync(rel).mtime.toISOString();
}
const items = [];
for (const e of fs.readdirSync(DIR, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
  let rel, href;
  if (e.isFile() && /\.html?$/i.test(e.name) && e.name.toLowerCase() !== 'index.html') { rel = path.posix.join(DIR, e.name); href = encodeURI(e.name); }
  else if (e.isDirectory() && fs.existsSync(path.join(DIR, e.name, 'index.html'))) { rel = path.posix.join(DIR, e.name, 'index.html'); href = encodeURI(e.name) + '/'; }
  else continue;
  items.push({ file: e.name, href, ...info(rel), date: fecha(rel) });
}
const prev = fs.existsSync(OUT) ? (JSON.parse(fs.readFileSync(OUT, 'utf8')).items || []) : null;
if (prev && JSON.stringify(prev) === JSON.stringify(items)) { console.log('Sin cambios (' + items.length + ' prototipos).'); process.exit(0); }
fs.writeFileSync(OUT, JSON.stringify({ generado: new Date().toISOString(), items }, null, 1) + '\n');
console.log('Listado actualizado: ' + items.length + ' prototipos (' + items.filter(i => !i.mostrar).length + ' ocultos).');
