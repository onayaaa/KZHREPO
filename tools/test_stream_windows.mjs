// Offline regression tests for the streams page. Run with node tools/test_stream_windows.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const document = {readyState:'loading', addEventListener() {}, getElementById:()=>null};
const window = {document, KZ:{}, KZCharts:{esc:String}, __KZ_SEARCH_TEST__:true};
const context = vm.createContext({window,document,console,setTimeout,clearTimeout});
function load(file) {
  const url = new URL('../site/assets/' + file, import.meta.url);
  vm.runInContext(fs.readFileSync(url,'utf8'), context, {filename:file});
}
load('data/meta.js');
load('data/streams.js');
const meta = window.KZ.streamsMeta;
for (const year of meta.years) load('data/streams-' + year + '.js');
load('js/app.js');
const api = window.__KZ_SEARCH_TEST__;
const records = Object.values(window.KZ.streamsYears).flat();
assert.equal(records.length, meta.total);
for (const row of records) {
  assert.ok(['self','other','unknown'].includes(row.w), row.i);
  assert.equal(typeof row.live,'boolean',row.i);
  if (row.w !== 'unknown') assert.equal(row.live,['self','other'].includes(row.q),row.i);
}
const kinds = ['live','song','liveshow','kuronan','cellmates','clip','short','anken'];
const windows = ['self','other','unknown'];
const fixture = windows.flatMap(w=>kinds.flatMap(kind=>[false,true].map(ad=>({
  i:[w,kind,ad].join('-'), w, k:['short','clip'].includes(kind)?kind:'live',
  q:kind==='live'?w:kind, live:kind==='live', a:ad,
  p:'youtube', av:ad?'private':'ok'
}))));
for (const rows of [records,fixture]) {
  api.setStreams(rows);
  function verify(w,t,expected,av='') {
    const actual = api.streamsFiltered({w,t,av});
    assert.deepEqual(Array.from(actual,s=>s.i),Array.from(expected,s=>s.i),[w,t,av].join('/'));
  }
  for (const w of ['','self','other']) {
    const inWindow = rows.filter(s=>!w || s.w===w);
    verify(w,'',inWindow);
    for (const t of kinds) {
      const expected = inWindow.filter(s=>{
        if (t==='anken') return !!s.a;
        if (t==='live') return s.live;
        if (t==='clip'||t==='short') return s.k===t;
        return s.q===t;
      });
      if (rows===fixture) assert.ok(expected.length);
      verify(w,t,expected);
      if (t!=='anken') verify(w,t+',anken',expected.filter(s=>s.a));
    }
    const multi = inWindow.filter(s=>s.q==='song'||s.live);
    verify(w,'song,live',multi);
    verify(w,'live,song,anken',multi.filter(s=>s.a));
    verify(w,'song,live',multi.filter(s=>s.p==='youtube'&&s.av==='private'),'private');
  }
}
console.log('Stream window checks passed for',records.length,'records and synthetic combinations.');
