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
 * Run after data generation in CI or locally.
 * Re-run after the data changes, otherwise these snapshots go stale.
 */
import fs from 'node:fs';
import os from 'node:os';
import {spawn} from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// puppeteer-core は常設依存にしていない。描画するときだけ読む。
// --check はブラウザ無しで走るので、ここで require してはいけない。
// 解決順: PUPPETEER_CORE → 通常の node_modules → リポジトリ内 .tmp/pptr。
let puppeteer = null;
function needPuppeteer() {
  if (puppeteer) return puppeteer;
  const candidates = [
    process.env.PUPPETEER_CORE,
    'puppeteer-core',
    path.join(ROOT, '.tmp', 'pptr', 'node_modules', 'puppeteer-core'),
    path.join(ROOT, 'node_modules', 'puppeteer-core'),
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      puppeteer = require(c);
      return puppeteer;
    } catch {
      /* 次の候補へ */
    }
  }
  throw new Error(
    'puppeteer-core が見つかりません。どちらかで入れてから再実行してください:\n' +
      '    npm i --no-save puppeteer-core\n' +
      '  もしくは既にどこかに入っている場合:\n' +
      '    set PUPPETEER_CORE=<.../node_modules/puppeteer-core>   (PowerShell: $env:PUPPETEER_CORE="...")\n' +
      '  試した場所: ' + candidates.join(' / '),
  );
}
const argVal = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
// --dir は別ディレクトリに書き出すため（A/B 用）、--cards N は先頭 N 枚だけ残す。
const SITE = path.resolve(ROOT, argVal('dir', 'site'));
const CARDS = Number(argVal('cards', 0)) || 0;
const ORIGIN = 'https://kzhrepo.vercel.app';
const ROUTES = ['annual', 'streams', 'songs', 'events', 'collabs', 'games'];
const CHECK = process.argv.includes('--check');

/* データが変わるとスナップショットは古くなる。生成時に「どのデータで作ったか」を
   焼き込み、--check で今の meta.js と突き合わせる（ブラウザ不要）。 */
function readMeta(file) {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/window\.KZ\.meta\s*=\s*(\{[\s\S]*\});\s*$/);
  if (!m) throw new Error('cannot parse ' + file);
  return JSON.parse(m[1]);
}

function expectedStamp() {
  const meta = readMeta(path.join(SITE, 'assets', 'data', 'meta.js'));
  return `${meta.generated}|${meta.counts.streams}`;
}

function checkSnapshots() {
  const want = expectedStamp();
  let bad = 0;
  for (const route of ROUTES) {
    const file = path.join(SITE, route, 'index.html');
    if (!fs.existsSync(file)) {
      console.log(`MISSING  ${route}/index.html`);
      bad++;
      continue;
    }
    const html = fs.readFileSync(file, 'utf8');
    const problems = [];
    if (!html.includes(`window.__KZ_PRERENDER__="${route}"`)) problems.push('no __KZ_PRERENDER__');
    if (!html.includes(`data-prerender="${route}"`)) problems.push('no data-prerender');
    const stamp = (html.match(/data-prerender-stamp="([^"]*)"/) || [])[1];
    if (!stamp) problems.push('no data-prerender-stamp');
    else if (stamp !== want) problems.push(`stale stamp ${stamp} != ${want}`);
    console.log(`${problems.length ? 'STALE  ' : 'ok     '}${route}/index.html${problems.length ? '  ' + problems.join(', ') : ''}`);
    if (problems.length) bad++;
  }
  return bad;
}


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

function pageFor(shell, route, fragment, title, extraAttrs) {
  const url = `${ORIGIN}/${route}/`;
  let page = shell;
  page = page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">');
  page = page.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  page = page.replace('<meta property="og:title" content="葛葉 データアーカイブ">', `<meta property="og:title" content="${title}">`);
  page = page.replace(`<link rel="canonical" href="${ORIGIN}/">`, `<link rel="canonical" href="${url}">`);
  page = page.replace(`<meta property="og:url" content="${ORIGIN}/">`, `<meta property="og:url" content="${url}">`);
  page = page.replace('<div class="container" id="view"></div>', fragment);
  // #view には class が増えることがある（is-enter など）ので、属性の順序に依存しない
  page = page.replace(/<div([^>]*\bid="view"[^>]*)>/, (m, inner) => `<div${inner}${extraAttrs || ''}>`);
  page = page.replace(/<div([^>]*\bid="view"[^>]*)>/, (m, inner) => `<div${inner.replace(/\s*is-enter\b/, '')}>`);
  // shell の資産パスは絶対（/assets/...）なので、相対・絶対どちらでも当たるようにする
  const before = page;
  page = page.replace(/(<script defer src="\/?assets\/js\/i18n\.js)/, `<script>window.__KZ_PRERENDER__="${route}";</script>\n$1`);
  if (page === before) {
    throw new Error('could not inject __KZ_PRERENDER__ (i18n.js script tag not found)');
  }
  return page;
}

function trimCards(fragment, n) {
  let seen = 0;
  let out = fragment.replace(/<article class="card[\s\S]*?<\/article>/g, (m) => (++seen <= n ? m : ''));
  if (seen <= n) return out;

  const totalMatch = out.match(/([\d,]+)\s*本中\s*[\d,]+\s*本を表示/);
  const total = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : 0;
  if (total) {
    out = out.replace(/(<span class="count-line"[^>]*>)([\s\S]*?)(<\/span>)/, (m, a, inner, c) =>
      a + inner.replace(/本中\s*[\d,]+\s*本を表示/, `本中 ${n.toLocaleString('en-US')} 本を表示`) + c);
    out = out.replace(/(<button[^>]*data-act="more"[^>]*>)([\s\S]*?)(<\/button>)/, (m, a, inner, c) =>
      a + inner.replace(/[\d,]+/, (total - n).toLocaleString('en-US')) + c);
  }
  // 初期 limit を HTML 側にも書いておく（app.js が読む）
  out = out.replace('id="view"', `id="view" data-prerender-limit="${n}"`);
  return out;
}

export async function startBrowser() {
  const executablePath = findBrowser();
  const puppeteer = needPuppeteer();
  if (process.platform !== 'win32') {
    return puppeteer.launch({executablePath, headless:true, args:['--no-sandbox','--disable-dev-shm-usage']});
  }
  // On Windows the Edge launcher may exit before the browser has started.
  // Connect only to the port written in our newly allocated, isolated profile.
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kzh-preview-'));
  const child = spawn(executablePath, ['--headless=new','--disable-gpu','--no-first-run',
    '--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],
    {windowsHide:true,stdio:'ignore'});
  const portFile = path.join(profile,'DevToolsActivePort');
  let lastError;
  child.on('error', error => { lastError=error; });
  for(let i=0;i<100;i++){
    await new Promise(resolve=>setTimeout(resolve,200));
    if(!fs.existsSync(portFile))continue;
    const [port,url]=fs.readFileSync(portFile,'utf8').trim().split(/\r?\n/);
    if(!/^\d+$/.test(port)||!url?.startsWith('/devtools/browser/'))continue;
    try {
      const browser=await puppeteer.connect({browserWSEndpoint:'ws://127.0.0.1:'+port+url});
      browser.once('disconnected',()=>{
        // Edge can hold file handles for a moment after closing.
        if(path.dirname(profile)===os.tmpdir() && path.basename(profile).startsWith('kzh-preview-')){
          fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:350},()=>{});
        }
      });
      return browser;
    } catch(error){ lastError=error; }
  }
  throw lastError || Error('Timed out waiting for isolated Edge browser');
}

async function main() {
  if (CHECK) {
    const bad = checkSnapshots();
    if (bad) {
      console.error(`\n${bad} snapshot(s) do not match the current data.`);
      console.error('Regenerate with:  node tools/prerender_pages.mjs --cards 12');
      process.exit(1);
    }
    console.log('\nall snapshots match the current data');
    return;
  }

  const shell = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  if (!shell.includes('<div class="container" id="view"></div>')) {
    throw new Error('site/index.html is not a shell (no empty #view)');
  }

  const port = 8800 + Math.floor(Math.random() * 90);
  fs.mkdirSync(path.join(ROOT,'.tmp'),{recursive:true});
  const server = await serve(SITE, port);
  const browser = await startBrowser();

  try {
    for (const route of ROUTES) {
      const dir = path.join(SITE, route);
      const page = await browser.newPage();
      await page.setRequestInterception(true);
      page.on("request", r => r.isNavigationRequest() ? r.respond({status:200,contentType:"text/html; charset=utf-8",body:shell}) : r.resourceType()==="image" ?
        r.respond({status:200,contentType:"image/gif",body:Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7","base64")}) :
        r.url().startsWith("http://127.0.0.1:"+port+"/assets/") ? r.continue() : r.abort());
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
          return view?.dataset.ready==="true" && !view.querySelector(":scope > .skeleton, [data-act=retry]");
        }, { timeout: 30000 });
      } catch (e) {
        const diag = await page.evaluate(() => ({
          url: location.href,
          view: (document.getElementById('view') || {}).innerHTML || '',
          bodyLen: document.body.innerHTML.length,
        }));
        throw new Error(`route ${route} did not render: ${JSON.stringify(diag).slice(0, 300)} | ${notes.slice(0, 5).join(' | ')}`);
      }

      if(notes.some(n=>n.startsWith("pageerror:"))) throw Error(notes.filter(n=>n.startsWith("pageerror:")).join("; "));
      if (route === 'streams') {
        const {total, shown} = await page.evaluate(() => ({
          total: window.KZ.streamsMeta.total,
          shown: document.querySelectorAll('#view .card-grid--streams > [data-stream-id]').length,
        }));
        // Check the untrimmed SPA page, not the smaller static snapshot.
        if (shown !== Math.min(total, 60)) throw Error('Incomplete first video page: ' + shown + ' of ' + total);
      }
      const fragment = await page.evaluate(() => {
        const view = document.getElementById('view').cloneNode(true);
        view.removeAttribute('data-ready');
        view.setAttribute('data-prerender', location.pathname.replace(/\//g, '') || 'summary');
        return view.outerHTML;
      });
      const title = await page.title();
      // 年別まとめは「どの年を焼いたか」を HTML に持たせる（URL の年が違えば描き直す）
      const capturedYear = new URL(page.url()).searchParams.get('y') || '';
      const stamp = await page.evaluate(() => {
        const m = (window.KZ && window.KZ.meta) || {};
        return `${m.generated || ''}|${(m.counts && m.counts.streams) || 0}`;
      });
      const extraAttrs =
        (route === 'annual' && capturedYear ? ` data-prerender-year="${capturedYear}"` : '') +
        ` data-prerender-stamp="${stamp}"`;

      const trimmed = CARDS && route==="streams" ? trimCards(fragment, CARDS) : fragment;
      fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, 'index.html');
      fs.writeFileSync(out, pageFor(shell, route, trimmed, title, extraAttrs));
      const cards = (trimmed.match(/<article class="card/g) || []).length;
      console.log(`wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${cards} cards)`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => {
  console.error('FAIL', e.message);
  process.exit(1);
});
