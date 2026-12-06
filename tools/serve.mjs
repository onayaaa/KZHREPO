/**
 * Local preview server for site/ — the same shape as production, no dependencies.
 *
 *   node tools/serve.mjs            # http://127.0.0.1:8000/
 *   node tools/serve.mjs --port 9000 --no-open
 *
 * Why a server at all: asset URLs are absolute (/assets/...) and routing reads
 * location.pathname, so opening site/index.html over file:// cannot work.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  if (i < 0) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const SITE = path.resolve(ROOT, String(arg('dir', 'site')));
const PORT = Number(arg('port', 8000));
const OPEN = !process.argv.includes('--no-open');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

function send(res, status, body, headers) {
  res.writeHead(status, { 'cache-control': 'no-cache', ...headers });
  res.end(body);
}

function openBrowser(url) {
  const cmd =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]]
    : process.platform === 'darwin' ? ['open', [url]]
    : ['xdg-open', [url]];
  try {
    spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).unref();
  } catch {
    /* 開けなくても URL は表示する */
  }
}

const server = http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    return send(res, 400, 'Bad request');
  }

  let file = path.join(SITE, urlPath);
  if (!file.startsWith(SITE)) return send(res, 403, 'Forbidden');

  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    file = path.join(file, 'index.html');
  }

  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    const notFound = path.join(SITE, '404.html');
    const body = fs.existsSync(notFound) ? fs.readFileSync(notFound) : Buffer.from('404');
    return send(res, 404, body, { 'content-type': 'text/html; charset=utf-8' });
  }

  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'content-length': fs.statSync(file).size });
  fs.createReadStream(file).pipe(res);
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，换一个：node tools/serve.mjs --port ${PORT + 1}`);
  } else {
    console.error('启动失败:', e.message);
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  console.log('');
  console.log('  葛葉 データアーカイブ — 本地预览');
  console.log('  ' + url);
  console.log('');
  console.log('  概要 ' + url + '          年別 ' + url + 'annual/');
  console.log('  配信 ' + url + 'streams/   歌 ' + url + 'songs/');
  console.log('  大会 ' + url + 'events/    相手 ' + url + 'collabs/');
  console.log('  ゲーム ' + url + 'games/');
  console.log('');
  console.log('  按 Ctrl+C 停止。');
  console.log('');
  if (OPEN) openBrowser(url);
});
