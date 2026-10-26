// Crée site.zip avec uniquement les fichiers à publier (sans .git, _archive, node_modules…).
// Le contenu du zip est à extraire directement dans httpdocs sur Plesk.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'site.zip');
const INCLUDE = ['index.html', 'header.html', 'footer.html', 'gallery.json', 'pages', 'assets', 'media'];
const EXCLUDE = ['assets/css/input.css'];
const IGNORED_NAMES = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];
// Formats déjà compressés : stockés tels quels (plus rapide, même taille)
const STORE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.mp4', '.mov', '.zip'];

function listFiles(rel) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) throw new Error(`Introuvable : ${rel}`);
  if (fs.statSync(abs).isFile()) return [rel];
  return fs.readdirSync(abs).flatMap((name) =>
    IGNORED_NAMES.includes(name) ? [] : listFiles(path.posix.join(rel, name)));
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

const files = INCLUDE.flatMap(listFiles).filter((f) => !EXCLUDE.includes(f));
const chunks = [];
const central = [];
let offset = 0;

for (const rel of files) {
  const abs = path.join(ROOT, rel);
  const data = fs.readFileSync(abs);
  const store = STORE_EXT.includes(path.extname(rel).toLowerCase());
  const body = store ? data : zlib.deflateRawSync(data, { level: 9 });
  const method = store ? 0 : 8;
  const crc = zlib.crc32(data);
  const name = Buffer.from(rel, 'utf8');
  const { time, date } = dosDateTime(fs.statSync(abs).mtime);
  const FLAG_UTF8 = 0x0800; // noms de fichiers en UTF-8 (accents)

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(FLAG_UTF8, 6);
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(time, 10);
  local.writeUInt16LE(date, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  chunks.push(local, name, body);

  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(0x0314, 4); // créé sous "Unix" pour que les droits soient appliqués
  entry.writeUInt16LE(20, 6);
  entry.writeUInt16LE(FLAG_UTF8, 8);
  entry.writeUInt16LE(method, 10);
  entry.writeUInt16LE(time, 12);
  entry.writeUInt16LE(date, 14);
  entry.writeUInt32LE(crc, 16);
  entry.writeUInt32LE(body.length, 20);
  entry.writeUInt32LE(data.length, 24);
  entry.writeUInt16LE(name.length, 28);
  entry.writeUInt32LE((0o100644 << 16) >>> 0, 38); // rw-r--r--
  entry.writeUInt32LE(offset, 42);
  central.push(entry, name);

  offset += local.length + name.length + body.length;
}

const centralSize = central.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralSize, 12);
end.writeUInt32LE(offset, 16);

fs.writeFileSync(OUT, Buffer.concat([...chunks, ...central, end]));
const mo = (fs.statSync(OUT).size / 1024 / 1024).toFixed(1);
console.log(`site.zip créé : ${files.length} fichiers, ${mo} Mo`);
