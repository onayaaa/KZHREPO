/**
 * 静态冒烟测试：不开浏览器，5 秒内验证「站点没有明显坏掉」。
 *
 *   node tools/smoke.mjs
 *
 * 覆盖：
 *   - 7 个路径都能拿到 200 的 HTML，且有 <h1> / 非空 <title> / 正确的 canonical
 *   - 6 个预渲染页里 __KZ_PRERENDER__ 与 data-prerender 对得上（这类标记失效过一次）
 *   - 预渲染卡片数与 data-prerender-limit 一致
 *   - sitemap 有 7 条 <loc>，robots.txt 指向它
 *   - HTML 引用的 css/js 文件真实存在（去掉 ?v= 后）
 *
 * 退出码 1 表示有失败项；CI 里直接跑即可。
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = path.join(ROOT, 'site');
const ORIGIN = 'https://kzhrepo.vercel.app';

const PAGES = [
  // / は SPA のシェル（#view が空で、JS が描く）。h1 は無くて正しい。
  { path: '/', file: 'index.html', canonical: ORIGIN + '/', shell: true },
  { path: '/annual/', file: 'annual/index.html', canonical: ORIGIN + '/annual/', prerender: 'annual' },
  { path: '/streams/', file: 'streams/index.html', canonical: ORIGIN + '/streams/', prerender: 'streams' },
  { path: '/songs/', file: 'songs/index.html', canonical: ORIGIN + '/songs/', prerender: 'songs' },
  { path: '/events/', file: 'events/index.html', canonical: ORIGIN + '/events/', prerender: 'events' },
  { path: '/collabs/', file: 'collabs/index.html', canonical: ORIGIN + '/collabs/', prerender: 'collabs' },
  { path: '/games/', file: 'games/index.html', canonical: ORIGIN + '/games/', prerender: 'games' },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

let failures = 0;
const fail = (msg) => {
  failures++;
  console.log('FAIL  ' + msg);
};
const ok = (msg) => console.log('ok    ' + msg);

function serve(port) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(SITE, url);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const idx = path.join(file, 'index.html');
      file = fs.existsSync(idx) ? idx : path.join(SITE, 'index.html');
    }
    const body = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve(server);
    });
  });
}

async function listen() {
  // 一部の環境では特定ポートの bind が拒否されるので、範囲内で順に試す
  for (let port = 8810; port < 8860; port++) {
    try {
      return { server: await serve(port), port };
    } catch {
      /* try next */
    }
  }
  throw new Error('could not bind a local port for the smoke test');
}

async function main() {
  const offline = process.argv.includes("--offline");
  const { server, port } = offline ? {} : await listen();
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const p of PAGES) {
      const res = offline ? null : await fetch(base + p.path);
      const html = offline ? fs.readFileSync(path.join(SITE,p.file),"utf8") : await res.text();
      const label = p.path;

      if (offline) ok(`${label} local html`);
      else if (res.status !== 200) fail(`${label} status ${res.status}`);
      else if (!/text\/html/.test(res.headers.get('content-type') || '')) fail(`${label} content-type`);
      else ok(`${label} 200 html`);

      if (p.shell) {
        if (!html.includes('<div class="container" id="view"></div>')) fail(`${label} shell lost its empty #view`);
        else ok(`${label} shell ok (SPA)`);
      } else if (!/<h1[\s>]/.test(html)) {
        fail(`${label} has no <h1>`);
      }
      const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
      if (!title.trim()) fail(`${label} empty <title>`);

      const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
      if (canonical !== p.canonical) fail(`${label} canonical=${canonical || '(none)'} want ${p.canonical}`);

      if (p.prerender) {
        if (!html.includes(`window.__KZ_PRERENDER__="${p.prerender}"`)) fail(`${label} missing __KZ_PRERENDER__`);
        if (!html.includes(`data-prerender="${p.prerender}"`)) fail(`${label} missing data-prerender`);
        const limit = (html.match(/data-prerender-limit="(\d+)"/) || [])[1];
        const cards = (html.match(/<article class="card/g) || []).length;
        if (limit && cards && cards !== Number(limit)) fail(`${label} cards ${cards} != limit ${limit}`);
        else if (limit) ok(`${label} prerendered ${cards} cards (limit ${limit})`);
        if (!html.includes('data-prerender-stamp=')) fail(`${label} missing data-prerender-stamp`);
      }

      // 参照している css/js が実在するか（?v= を落として確認）
      const refs = [...html.matchAll(/(?:href|src)="(\/?assets\/[^"?]+)/g)].map((m) => m[1]);
      const missing = [...new Set(refs)].filter((r) => !fs.existsSync(path.join(SITE, r.replace(/^\//, ''))));
      if (missing.length) fail(`${label} missing assets: ${missing.slice(0, 3).join(', ')}`);
      else ok(`${label} assets exist (${new Set(refs).size})`);
    }

    // sitemap / robots
    const sm = offline ? fs.readFileSync(path.join(SITE,'sitemap.xml'),'utf8') : await (await fetch(base + '/sitemap.xml')).text();
    const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (locs.length !== 7) fail(`sitemap has ${locs.length} urls, want 7`);
    else ok('sitemap has 7 urls');

    for (const loc of locs) {
      if (!loc.startsWith(ORIGIN + '/')) fail(`sitemap url outside origin: ${loc}`);
    }

    const robots = offline ? fs.readFileSync(path.join(SITE,'robots.txt'),'utf8') : await (await fetch(base + '/robots.txt')).text();
    if (!/Sitemap:\s*https:\/\/kzhrepo\.vercel\.app\/sitemap\.xml/.test(robots)) fail('robots.txt missing Sitemap line');
    else ok('robots.txt points at the sitemap');

    // 404 は 404.html を返す（本站的 server 只测文件存在）
    if (!fs.existsSync(path.join(SITE, '404.html'))) fail('404.html missing');
    else ok('404.html present');
  } finally {
    server?.close();
  }

  console.log('');
  if (failures) {
    console.error(`${failures} check(s) failed`);
    process.exit(1);
  }
  console.log('smoke: all checks passed');
}

main().catch((e) => {
  console.error('smoke crashed:', e.message);
  process.exit(1);
});
