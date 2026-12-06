/**
 * Snapshot real-path pages into site/<route>/index.html.
 *
 * Speed: every route is now its own URL (/streams/, /annual/, ...). This tool
 * renders each one in a real headless Edge, waits for the page to finish
 * drawing, and writes the shell with that first screen already in the HTML —
 * so a visitor (or crawler) sees content before any script or data file loads.
 *
 *   npm i --no-save puppeteer-core        # once, needs a local Chrome/Edge
 *   node tools/prerender_pages.mjs
 *
 * It is a manual step, not part of tools/build_site.py (CI has no browser).
 * Re-run after the data changes, otherwise these snapshots go stale.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
// puppeteer-core は常設依存にしていない。必要なら `npm i puppeteer-core` するか、
// PUPPETEER_CORE にそのディレクトリを渡す（CI では走らせない）。
const puppeteer = require(process.env.PUPPETEER_CORE || 'puppeteer-core');

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = path.join(ROOT, 'site');
const ORIGIN = 'https://kzhrepo.vercel.app';
const ROUTES = ['annual', 'streams', 'songs', 'events', 'collabs', 'games'];

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

function findBrowser() {
  for (const p of EDGE_CANDIDATES) if (fs.existsSync(p)) return p;
  const env = process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (env && fs.existsSync(env)) return env;
  throw new Error('Edge/Chrome not found; set CHROME_PATH');
}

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

function serve(dir, port) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(dir, url);
    // 未知のパスは index.html（SPA の shell）を返す=まだ生成していないルートを撮るため
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const idx = path.join(file, 'index.html');
      file = fs.existsSync(idx) ? idx : path.join(dir, 'index.html');
    }
    let body = fs.readFileSync(file);
    // shell を下位パスで配ると相対 URL が /annual/assets/... になるので base を挿す
    if (file.endsWith('index.html') && url !== '/' && body.includes('<meta charset="utf-8">')) {
      body = Buffer.from(
        body.toString('utf8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">'),
        'utf8',
      );
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

function pageFor(shell, route, fragment, title) {
  const url = `${ORIGIN}/${route}/`;
  let page = shell;
  page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">');
  page = page.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  page = page.replace('<meta property="og:title" content="葛葉 データアーカイブ">', `<meta property="og:title" content="${title}">`);
  page = page.replace(`<link rel="canonical" href="${ORIGIN}/">`, `<link rel="canonical" href="${url}">`);
  page = page.replace(`<meta property="og:url" content="${ORIGIN}/">`, `<meta property="og:url" content="${url}">`);
  page = page.replace('<div class="container" id="view"></div>', fragment);
  page = page.replace('<script defer src="assets/js/i18n.js', `<script>window.__KZ_PRERENDER__="${route}";</script>\n<script defer src="assets/js/i18n.js`);
  return page;
}

async function main() {
  const browserPath = findBrowser();
  const shell = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  if (!shell.includes('<div class="container" id="view"></div>')) {
    throw new Error('site/index.html is not a shell (no empty #view)');
  }

  const port = 8800 + Math.floor(Math.random() * 90);
  const server = await serve(SITE, port);
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    userDataDir: path.join(ROOT, '.tmp', 'edge-prerender'),
  });

  try {
    for (const route of ROUTES) {
      const dir = path.join(SITE, route);
      // 前回のスナップショットが残っていると、それを撮り直して入れ子になる
      fs.rmSync(path.join(dir, 'index.html'), { force: true });

      const page = await browser.newPage();
      const notes = [];
      page.on('console', (m) => { if (m.type() === 'error') notes.push('console: ' + m.text()); });
      page.on('pageerror', (e) => notes.push('pageerror: ' + e.message));
      page.on('requestfailed', (r) => notes.push('reqfail: ' + r.url()));
      await page.setViewport({ width: 412, height: 900, deviceScaleFactor: 2 });
      await page.goto(`http://127.0.0.1:${port}/${route}/`, { waitUntil: 'networkidle2', timeout: 60000 });

      // 実際に中身が描かれるまで待つ（空の HTML を保存しない）
      try {
        await page.waitForFunction(() => {
          const view = document.getElementById('view');
          return view && view.children.length > 0;
        }, { timeout: 30000 });
      } catch (e) {
        const diag = await page.evaluate(() => ({
          url: location.href,
          view: (document.getElementById('view') || {}).innerHTML || '',
          bodyLen: document.body.innerHTML.length,
        }));
        throw new Error(`route ${route} did not render: ${JSON.stringify(diag).slice(0, 300)} | ${notes.slice(0, 5).join(' | ')}`);
      }

      const fragment = await page.evaluate(() => {
        const view = document.getElementById('view');
        view.setAttribute('data-prerender', location.pathname.replace(/\//g, '') || 'summary');
        return view.outerHTML;
      });
      const title = await page.title();

      fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, 'index.html');
      fs.writeFileSync(out, pageFor(shell, route, fragment, title));
      const cards = (fragment.match(/<article class="card/g) || []).length;
      console.log(`wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${cards} cards)`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error('FAIL', e.message);
  process.exit(1);
});
