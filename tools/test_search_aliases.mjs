// Offline targeted tests for the shared search aliases (no browser/network).
// Run: node tools/test_search_aliases.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = path.join(ROOT, 'site');
const dataPath = (name) => path.join(SITE, 'assets', 'data', name);
const read = (name) => fs.readFileSync(dataPath(name), 'utf8');

function loadData(name) {
  const sandbox = { window: { KZ: {} }, console };
  sandbox.window.window = sandbox.window;
  vm.runInNewContext(read(name), sandbox);
  return sandbox.window.KZ;
}

const index = (() => {
  const sandbox = { window: { KZ: {} }, console };
  sandbox.window.window = sandbox.window;
  vm.runInNewContext(read('search-aliases.js'), sandbox);
  return sandbox.window.KZ.searchAliases;
})();
assert.ok(index && index.entities && index.aliases && index.exact && index.grams, 'search-aliases.js missing index fields');

// Run app.js in a minimal DOM stub; boot() is skipped because readyState is "loading".
const appSandbox = {
  window: {
    KZ: { meta: { years: ['2026'], counts: {} }, stats: {} },
    KZCharts: { esc: (v) => String(v ?? '') },
    KZI18N: { lang: 'zh' },
    __KZ_SEARCH_TEST__: true,
  },
  document: {
    readyState: 'loading',
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
  },
  localStorage: { getItem() { return null; } },
  console,
  setTimeout,
  clearTimeout,
};
appSandbox.window.window = appSandbox.window;
appSandbox.window.document = appSandbox.document;
appSandbox.window.localStorage = appSandbox.localStorage;
vm.createContext(appSandbox);
vm.runInContext(fs.readFileSync(path.join(SITE, 'assets', 'js', 'app.js'), 'utf8'), appSandbox);
const api = appSandbox.window.__KZ_SEARCH_TEST__;
assert.ok(api, 'app.js did not expose search test hook');
api.setSearchAliases(index);

const canon = (q) => {
  const ctx = api.searchContext(q);
  return {
    ctx,
    p: Object.keys(ctx.partners || {}),
    g: Object.keys(ctx.games || {}),
  };
};
const hasP = (q, name) => assert.ok(canon(q).p.includes(name), `partner "${name}" not matched by "${q}" (got ${canon(q).p.join(',')})`);
const hasG = (q, name) => assert.ok(canon(q).g.includes(name), `game "${name}" not matched by "${q}" (got ${canon(q).g.join(',')})`);
const notG = (q, name) => assert.ok(!canon(q).g.includes(name), `game "${name}" unexpectedly matched by "${q}"`);
const notP = (q, name) => assert.ok(!canon(q).p.includes(name), `partner "${name}" unexpectedly matched by "${q}"`);

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (err) {
    console.error('FAIL ' + name + ': ' + err.message);
    process.exitCode = 1;
  }
}

check('normalization NFKC/kana/macron', () => {
  assert.equal(api.normalizeSearchKey(' ＫＥＮＭＯＣＨＩ　ＴＯＹＡ '), 'kenmochitoya');
  assert.equal(api.normalizeSearchKey('カナエ'), 'かなえ');
  assert.equal(api.normalizeSearchKey('uzuki kō'), 'uzukiko');
});

check('verified readings and structured game segments', () => {
  hasP('kaga sumire', '花芽すみれ');
  hasP('しろなしずく', '白那しずく');
  hasP('よう', '葉');
  notP('はなめすみれ', '花芽すみれ');
  notP('しらなしずく', '白那しずく');
  const stream = {t:'test',c:'雑談',r:[],e:'',g:[{c:'League of Legends'}]};
  assert.ok(api.streamMatches(stream,api.searchContext('英雄联盟')));
  assert.ok(api.streamMatches(stream,api.searchContext('League of Legends')));
  assert.ok(!api.streamMatches(stream,api.searchContext('VALO')));
});

check('stream cards show and filter every distinct recorded content label', () => {
  const rows = loadData('streams-2026.js').streamsYears['2026'];
  const multi = rows.find(s => s.i === '2026-01-01-01');
  assert.ok(multi, 'missing known multi-game recording');
  assert.equal(JSON.stringify(api.streamContentValues(multi)), JSON.stringify(['League of Legends', 'Codenames']));
  const html = api.streamContentHtml(multi);
  assert.ok(html.includes('data-v="League of Legends"'));
  assert.ok(html.includes('data-v="Codenames"'));
  assert.ok(api.streamHasContent(multi, 'Codenames'));
  assert.ok(api.streamHasContent(multi, 'League of Legends'));
  assert.ok(!api.streamHasContent(multi, 'VALORANT'));
  const duplicate = {c:'雑談',g:[{c:' 雑談 '},{m:2},{c:'Teamfight Tactics'},{c:'Teamfight Tactics'}]};
  assert.equal(JSON.stringify(api.streamContentValues(duplicate)), JSON.stringify(['雑談','Teamfight Tactics']));
  assert.equal((api.streamContentHtml(duplicate).match(/data-act="content"/g)||[]).length,2);
  assert.equal(api.streamContentHtml({c:'公式番組',g:[]}), '');
  const ankenHtml = api.streamContentHtml({c:'案件',g:[{c:'Codenames'}]});
  assert.ok(ankenHtml.includes('data-v="Codenames"'));
  assert.ok(!ankenHtml.includes('data-v="案件"'));
  assert.ok(api.streamContentHtml({c:'雑談',g:[{c:'歌'}]}).includes('data-v="歌"'));
  const gameAndSong = loadData('streams-2025.js').streamsYears['2025'].find(s => s.i === '2025-03-01-02');
  assert.ok(gameAndSong);
  assert.equal(JSON.stringify(api.streamContentValues(gameAndSong)), JSON.stringify(['モンスターハンターワイルズ','歌']));
  const gameAndSongHtml = api.streamContentHtml(gameAndSong);
  assert.ok(gameAndSongHtml.includes('data-act="content" data-v="モンスターハンターワイルズ"'));
  assert.ok(gameAndSongHtml.includes('data-act="content" data-v="歌"'));
  assert.equal((gameAndSongHtml.match(/data-act="content"/g)||[]).length,2);
  assert.ok(api.streamContentHtml({c:'歌',k:'live',q:'song',p:'youtube',g:[]}) === '');
  assert.ok(api.streamContentHtml({c:'歌',k:'live',q:'song',p:'twitch',g:[]}).includes('data-v="歌"'));
  const sameType = {c:'歌',k:'live',q:'song',p:'youtube',g:[{c:'歌ってみた'}]};
  const sameTypeHtml = api.streamContentHtml(sameType);
  assert.ok(!sameTypeHtml.includes('data-v="歌"'));
  assert.ok(sameTypeHtml.includes('data-v="歌ってみた"'));
  assert.ok(api.streamHasContent({c:'案件',g:[]}, '案件')); // legacy exact category
});

check('segment durations conserve time and merge repeated gameplay in one stream', () => {
  const actual = loadData('streams-2026.js').streamsYears['2026'].find(s=>s.i==='2026-01-01-01');
  assert.equal(JSON.stringify([...api.streamContentSeconds(actual)]), JSON.stringify([['League of Legends',11265],['Codenames',2293]]));
  const repeated={c:'A',m:100,g:[{c:'B',m:20},{c:'A',m:10},{m:5},{c:'B',m:15},{c:'C'}]};
  assert.equal(JSON.stringify([...api.streamContentSeconds(repeated)]), JSON.stringify([['A',3900],['B',2100],['C',0]]));
  const meta=loadData('streams.js').streamsMeta;
  for(const year of meta.years){
    for(const row of loadData('streams-'+year+'.js').streamsYears[year]){
      assert.equal([...api.streamContentSeconds(row).values()].reduce((a,b)=>a+b,0), Math.round((Number(row.m)||0)*60),row.i);
    }
  }
});

check('game and collaborator filters match the same source segment', () => {
  const actual=loadData('streams-2025.js').streamsYears['2025'].find(s=>s.i==='2025-06-12-02');
  assert.equal(api.streamContentPartnerSeconds(actual,'Civilization VII','らいじん'),9283);
  assert.equal(api.streamContentPartnerSeconds(actual,'Grand Theft Auto V','らいじん'),5719);
  assert.equal(api.streamContentPartnerSeconds(actual,'Civilization VII','ふらんしすこ'),null);
  assert.equal(api.streamContentPartnerSeconds(actual,'Grand Theft Auto V','ふらんしすこ'),0);
});

check('solo content filters match confirmed whole-record solo and explicit solo segments', () => {
  const actual=loadData('streams-2025.js').streamsYears['2025'].find(s=>s.i==='2025-11-10-05');
  assert.ok(actual);
  assert.equal(actual.ps[0][3],1);
  assert.equal(actual.ps[1][3],0);
  assert.equal(api.streamContentPartnerSeconds(actual,'雑談','ソロ'),actual.ps[0][1]);
  assert.equal(api.streamContentPartnerSeconds(actual,'League of Legends','ソロ'),null);
  assert.equal(api.streamContentPartnerSeconds(actual,'League of Legends','k4sen'),actual.ps[1][1]);
  assert.ok(api.streamContentPartnerSeconds(actual,'雑談','k4sen')===null);
  const sameGame=loadData('streams-2025.js').streamsYears['2025'].find(s=>s.i==='2025-01-11-01');
  assert.ok(sameGame);
  assert.equal(api.streamContentPartnerSeconds(sameGame,'Path of Exile 2','ソロ'),sameGame.ps[0][1]);
  assert.equal(api.streamContentPartnerSeconds(sameGame,'Path of Exile 2','叶'),sameGame.ps[1][1]);
  const stripped={...actual};
  delete stripped.ps;
  assert.equal(api.streamContentPartnerSeconds(stripped,'League of Legends','ソロ'),null);
  assert.equal(api.streamContentPartnerSeconds(stripped,'雑談','ソロ'),null);
  const threeSolo=[
    ['2023-02-11-01','パチンコ',4380],
    ['2023-12-24-01','ライブ',5400],
    ['2023-12-24-02','ライブ',0],
  ];
  for(const [id,content,secs] of threeSolo){
    const row=loadData('streams-2023.js').streamsYears['2023'].find(s=>s.i===id);
    assert.ok(row,id);
    assert.equal(row.solo,1);
    assert.equal(row.e,'ソロ');
    assert.equal(row.g.length,0);
    assert.ok(row.r.length>0);
    assert.ok(!Array.isArray(row.ps));
    assert.equal(api.streamContentPartnerSeconds(row,content,'ソロ'),secs);
    assert.equal(api.streamContentPartnerSeconds(row,'別内容','ソロ'),null);
  }
  const pachinko=loadData('streams-2023.js').streamsYears['2023'].find(s=>s.i==='2023-02-11-01');
  assert.ok(pachinko.r.includes('伏見ガク'));
  assert.equal(api.streamContentPartnerSeconds(pachinko,'パチンコ','伏見ガク'),4380);

  const baseSolo=loadData('streams-2018.js').streamsYears['2018'].find(s=>s.i==='2018-07-30-02');
  assert.ok(baseSolo);
  assert.equal(baseSolo.solo,1);
  assert.ok(baseSolo.ps.every(p=>p[3]===0&&p[2].length===0));
  assert.equal(api.streamContentPartnerSeconds(baseSolo,'Among the sleep','ソロ'),
               Math.round(baseSolo.m*60));
  assert.equal(api.streamContentPartnerSeconds(baseSolo,'Among the sleep','ソロ'),
               baseSolo.ps.reduce((n,p)=>n+p[1],0));
  assert.equal(api.streamContentPartnerSeconds(baseSolo,'Among the sleep','P'),null);
  const noFlagsSolo={c:'A',m:5,solo:1,g:[{c:'B',m:1}],r:[],ps:[
    ['A',240,[],0],['B',60,[],0],
  ]};
  assert.equal(api.streamContentPartnerSeconds(noFlagsSolo,'A','ソロ'),240);
  assert.equal(api.streamContentPartnerSeconds(noFlagsSolo,'B','ソロ'),60);
  assert.equal(api.streamContentPartnerSeconds({...noFlagsSolo,solo:0},'A','ソロ'),null);
  assert.equal(api.streamContentPartnerSeconds({...noFlagsSolo,solo:undefined},'A','ソロ'),null);

  const unknown={c:'A',m:5,solo:1,g:[{c:'A',m:1}],r:['P'],ps:[
    ['A',240,['P'],0],['A',60,[],0],
  ]};
  assert.equal(api.streamContentPartnerSeconds(unknown,'A','ソロ'),null);
  assert.equal(api.streamContentPartnerSeconds(unknown,'A','P'),240);
  const mixed={c:'A',m:10,solo:1,g:[{c:'A',m:4},{c:'B',m:1}],r:['P'],ps:[
    ['A',120,['P'],0],['A',120,[],0],['A',60,[],1],['B',60,[],1],
  ]};
  assert.equal(api.streamContentPartnerSeconds(mixed,'A','ソロ'),60);
  assert.equal(api.streamContentPartnerSeconds(mixed,'B','ソロ'),60);
  assert.equal(api.streamContentPartnerSeconds(mixed,'A','P'),120);
  const mixedOther={c:'A',m:10,solo:1,g:[{c:'A',m:4},{c:'B',m:1}],r:['P'],ps:[
    ['A',240,['P'],0],['A',60,[],0],['B',60,[],1],
  ]};
  assert.equal(api.streamContentPartnerSeconds(mixedOther,'A','ソロ'),null);
  const flaggedCollab={c:'A',m:5,solo:1,r:['P'],ps:[
    ['A',60,['P'],1],['A',240,['P'],0],
  ]};
  assert.equal(api.streamContentPartnerSeconds(flaggedCollab,'A','ソロ'),null);
  const legacy={c:'A',m:5,solo:1,g:[{c:'A',m:1}],r:['P'],ps:[['A',300,['P']]]};
  assert.equal(api.streamContentPartnerSeconds(legacy,'A','ソロ'),null);
  const legacySolo={c:'A',m:5,solo:1,g:[{c:'A',m:1}],r:[],ps:[['A',300,[]]]};
  assert.equal(api.streamContentPartnerSeconds(legacySolo,'A','ソロ'),300);
  const single={c:'A',m:1,solo:1,g:[],r:[]};
  assert.equal(api.streamContentPartnerSeconds(single,'A','ソロ'),60);
  assert.equal(api.streamContentPartnerSeconds({c:'A',m:1,solo:0,g:[],r:[]},'A','ソロ'),null);
  const singleCollab={c:'A',m:5,solo:1,e:'ソロ',g:[],r:['P']};
  assert.equal(api.streamContentPartnerSeconds(singleCollab,'A','ソロ'),300);
  const pureMulti={c:'A',m:5,solo:1,g:[{c:'B',m:1}],r:[]};
  assert.equal(api.streamContentPartnerSeconds(pureMulti,'A','ソロ'),240);
  assert.equal(api.streamContentPartnerSeconds(pureMulti,'B','ソロ'),60);
  const mixedNoPs={c:'A',m:5,solo:1,e:'ソロ',g:[{c:'B',m:1}],r:['P']};
  assert.equal(api.streamContentPartnerSeconds(mixedNoPs,'A','ソロ'),null);
  assert.equal(api.streamContentPartnerSeconds(mixedNoPs,'B','ソロ'),null);
});

check('solo content filters and cumulative duration use list entry points', () => {
  const baseSolo=loadData('streams-2018.js').streamsYears['2018'].find(s=>s.i==='2018-07-30-02');
  const mixed=loadData('streams-2025.js').streamsYears['2025'].find(s=>s.i==='2025-11-10-05');
  const rows2023=loadData('streams-2023.js').streamsYears['2023'];
  const pachinko=rows2023.find(s=>s.i==='2023-02-11-01');
  const livePaid=rows2023.find(s=>s.i==='2023-12-24-01');
  const liveFree=rows2023.find(s=>s.i==='2023-12-24-02');
  assert.ok(baseSolo&&mixed&&pachinko&&livePaid&&liveFree);
  const stripped={...mixed,i:'2025-11-10-05-stripped'};
  delete stripped.ps;
  const allRows=[baseSolo,mixed,stripped,pachinko,livePaid,liveFree];
  const saved={...api.state};
  try {
    api.setStreams(allRows);
    Object.assign(api.state,{route:'streams',p:'ソロ',c:'Among the sleep',
      y:'',m:'',q:'',t:''});
    const soloFiltered=api.streamsFiltered();
    assert.equal(JSON.stringify(soloFiltered.map(s=>s.i)),JSON.stringify([baseSolo.i]));
    assert.equal(api.streamListMinutes(soloFiltered),Number(baseSolo.m));
    assert.equal(api.streamsMinutesForView(),Number(baseSolo.m));

    Object.assign(api.state,{p:'ソロ',c:''});
    assert.equal(JSON.stringify(api.streamsFiltered().map(s=>s.i).sort()),
      JSON.stringify(allRows.filter(s=>s.solo).map(s=>s.i).sort()));

    Object.assign(api.state,{p:'ソロ',c:'パチンコ'});
    const pachinkoFiltered=api.streamsFiltered();
    assert.equal(JSON.stringify(pachinkoFiltered.map(s=>s.i)),JSON.stringify([pachinko.i]));
    assert.equal(api.streamListMinutes(pachinkoFiltered),73);
    assert.equal(api.streamsMinutesForView(),73);

    Object.assign(api.state,{p:'ソロ',c:'ライブ'});
    const liveFiltered=api.streamsFiltered();
    assert.equal(JSON.stringify(liveFiltered.map(s=>s.i)),JSON.stringify([livePaid.i,liveFree.i]));
    assert.equal(api.streamContentPartnerSeconds(liveFree,'ライブ','ソロ'),0);
    assert.equal(api.streamListMinutes(liveFiltered),90);
    assert.equal(api.streamsMinutesForView(),90);

    Object.assign(api.state,{p:'ソロ',c:'雑談'});
    const mixedFiltered=api.streamsFiltered();
    assert.equal(JSON.stringify(mixedFiltered.map(s=>s.i)),JSON.stringify([mixed.i]));
    assert.equal(api.streamListMinutes(mixedFiltered),
      api.streamContentPartnerSeconds(mixed,'雑談','ソロ')/60);
    assert.equal(api.streamsMinutesForView(),
      api.streamContentPartnerSeconds(mixed,'雑談','ソロ')/60);

    Object.assign(api.state,{p:'ソロ',c:'League of Legends'});
    assert.equal(api.streamsFiltered().length,0);
    assert.equal(api.streamsMinutesForView(),0);

    Object.assign(api.state,{p:'k4sen',c:'League of Legends'});
    const collabFiltered=api.streamsFiltered();
    assert.equal(JSON.stringify(collabFiltered.map(s=>s.i)),JSON.stringify([mixed.i]));
    assert.equal(api.streamListMinutes(collabFiltered),
      api.streamContentPartnerSeconds(mixed,'League of Legends','k4sen')/60);
  } finally {
    Object.assign(api.state,saved);
    api.setStreams([]);
  }
});

check('content filter counts match unique primary and segment labels across all year shards', () => {
  const meta = loadData('streams.js').streamsMeta;
  const counts = Object.create(null);
  for (const year of meta.years) {
    for (const row of loadData('streams-'+year+'.js').streamsYears[year]) {
      for (const label of api.streamContentValues(row)) counts[label]=(counts[label]||0)+1;
    }
  }
  assert.equal(JSON.stringify(Object.entries(counts).sort()), JSON.stringify(Object.entries(meta.contents).sort()));
});

check('player handles, channel names and MADTOWN character aliases', () => {
  for (const [name, queries] of Object.entries({
    ThintoN: ['ティントン', 'てぃんとん', 'thintonlol'],
    Ruytv: ['るいてぃーびー', 'るいTV', 'RUYLOG'],
    Qloud: ['くらうど', 'クラウド'],
    LeeYun: ['リーユン', 'LxxYun', 'MarcyK', 'Ace'],
    MAH: ['マー', 'MAH（SiM）', 'SiM MAH'],
    'クロノア': ['クロノア', '変な獣', 'くろのあ', 'kuronoa'],
    '天唄サウ': ['天唄サウ', 'あまうたさう', 'amauta sau'],
    'けっつん': ['けっつん', 'ケッツン', 'kettsun'],
  })) {
    for (const query of queries) hasP(query, name);
  }
});

check('formal partner corrections, merged aliases and split combos', () => {
  for (const [name, queries] of Object.entries({
    'あれる': ['あれる', 'Alelu', 'alelu'],
    'デューク': ['デューク', 'でゅーく', 'dexyuku', 'dyuuku', 'duke'],
    'KAWAII CLUB': ['KAWAII CLUB', 'カワクラ', 'かわいいくらぶ', 'かわくら'],
    '那和ツムグ': ['那和ツムグ', 'アム郎レイ', 'なわつむぐ', 'あむろうれい'],
    '神成きゅぴ': ['神成きゅぴ', 'ハンティング馬', 'かみなりきゅぴ', 'はんてぃんぐうま', 'kaminari qpi', 'hunting uma'],
    '虹深°ぬふ': ['虹深°ぬふ', '虹深ぬふ', 'にじぷかぬふ', 'nijipuka nuhu'],
    'マリー・トリコロール': ['マリー・トリコロール', 'マリートリコロール', 'まりーとりころーる'],
    '夕凪潮': ['夕凪潮', 'ゆうなぎうしお'],
    '葉山翠': ['葉山翠', 'はやまみどり'],
    'ちぐさくん': ['ちぐさくん', 'ちぐさ'],
    'クロノア': ['クロノア', '変な獣', 'くろのあ', 'kuronoa'],
    '宙星ぱる': ['宙星ぱる', 'ぱる', 'そらほしぱる'],
    Dep: ['Dep', 'でっぷ'],
    DJFoy: ['DJFoy', 'DJ', 'Foy', 'でぃーじぇい'],
    'アンジョー': ['アンジョー', 'あんじょー', 'MonsterZ', 'もんすたーず', 'MonsterZ MATE', 'MATE(アンジョー/コーサカ)', 'アンジョーコーサカ', 'アンジョー/コーサカ'],
    'コーサカ': ['コーサカ', 'こーさか', 'MonsterZ', 'もんすたーず', 'MonsterZ MATE', 'MATE(アンジョー/コーサカ)', 'アンジョーコーサカ'],
    'めぐみちゃんだよ！': ['めぐみちゃんだよ！', 'めぐみちゃんだよ', 'めぐみちゃんだよ！VaVa'],
    VaVa: ['VaVa', 'vava', 'めぐみちゃんだよ！VaVa'],
    'カイト': ['カイト', 'かいと'],
    'DJ Genki': ['DJ Genki', 'でぃーじぇいげんき'],
    '西園チグサ': ['西園チグサ', 'にしぞのちぐさ'],
  })) {
    for (const query of queries) hasP(query, name);
  }
  notP('DJFoy', 'DJ Genki');
  notP('めぐみ', 'VaVa');
  notP('アンジョ', 'コーサカ');
});

check('required person examples', () => {
  for (const q of ['かなえ', 'kanae', 'KANAE', 'kana']) hasP(q, '叶');
  for (const q of ['けんもちとうや', 'けんもち とうや', 'けんもち', 'とうや', 'kenmochi toya', 'kenmochi', 'toya', 'touya', 'tōya']) hasP(q, '剣持刀也');
  for (const q of ['ふわみなと', 'ふわ みなと', 'fuwa minato', 'fuwa', 'minato']) hasP(q, '不破湊');
  for (const q of ['さえぐさあきな', 'さえぐさ あきな', 'saegusa akina', 'saegusa', 'akina']) hasP(q, '三枝明那');
  for (const q of ['うづきこう', 'うずきこう', 'uzuki kou', 'uzuki kō', 'uzuki ko', 'uzukikou', 'uzukiko', 'uzuki']) hasP(q, '卯月コウ');
  for (const q of ['釈迦', 'しゃか', 'SHAKA', 'shaka']) hasP(q, 'SHAKA');
  for (const q of ['StylishNoob', 'スタヌ', 'すたぬ', 'stylish noob']) hasP(q, '関優太');
  hasP('かな', '叶');
  hasP('ＫＥＮＭＯＣＨＩ　ＴＯＹＡ', '剣持刀也');
});

check('short ambiguous aliases stay exact-only', () => {
  hasP('叶', '叶');
  notP('か', '叶'); // 1-char query cannot partial-match かなえ
  hasG('瓦', 'VALORANT');
  hasG('瓦罗', 'VALORANT'); // longer alias 瓦罗兰特 still supports partial matching
  notG('lo', 'League of Legends'); // "lol" (3 ASCII chars) is exact-only
  hasG('lol', 'League of Legends');
});

check('multiple readings and 叶/葉 distinction', () => {
  hasP('あまもりさよ', '雨森小夜');
  hasP('あめもりさよ', '雨森小夜');
  hasP('あずちもも', '安土桃');
  hasP('あづちもも', '安土桃');
  hasP('まちだちま', '町田ちま');
  hasP('まちたちま', '町田ちま');
  notP('kanae', '葉');
});

check('required game examples and sequel separation', () => {
  for (const q of ['LOL', 'LoL', 'ロル', 'ろる', '英雄联盟', '英雄聯盟', 'リーグ・オブ・レジェンド']) hasG(q, 'League of Legends');
  for (const q of ['エペ', 'APEX', 'apex legends']) hasG(q, 'Apex Legends');
  notG('Apex Legends', 'Apex Legends Mobile');
  hasG('Apex Legends Mobile', 'Apex Legends Mobile');
  notG('apex', 'Apex Legends Mobile');
  for (const q of ['GTA5', 'GTAV', 'GTA V', '侠盗猎车手5']) hasG(q, 'Grand Theft Auto V');
  for (const q of ['瓦', '无畏契约', 'ヴァロラント', 'ヴァロ', 'VALO']) hasG(q, 'VALORANT');
  hasG('SF6', 'ストリートファイター6');
  notG('SF6', 'ストリートファイターⅤ');
  hasG('TFT', 'Teamfight Tactics');
  hasG('PUBG', 'PUBG');
  notG('PUBG', 'PUBG MOBILE');
  hasG('PUBG MOBILE', 'PUBG MOBILE');
  hasG('Overwatch', 'オーバーウォッチ');
  notG('Overwatch', 'Overwatch2');
  hasG('Overwatch2', 'Overwatch2');
  hasG('宝可梦朱', 'ポケットモンスタースカーレット');
  hasG('宝可梦', 'ポケットモンスタースカーレット');
});

check('reused valid normalization aliases, excluded typos/residues', () => {
  hasP('スタンミじゃぱん', 'スタンミ');
  hasP('おじじ', 'CRおじじ');
  hasP('トナカイト', 'ヘンディー');
  hasP('白上ふぶき', '白上フブキ');
  hasG('第五人格', 'IdentityV');
  hasG('スマブラ', '大乱闘スマッシュブラザーズSP');
  hasG('ツイキャス', 'Twitcasting');
  notP('コーサカ)', 'コーサカ');
  notP('(三枝明那)', '三枝明那');
  notP('MOTHER4', 'MOTHER3');
  notG('MOTHER4', 'MOTHER3');
  notG('CoD:WORZONE', 'CoD:WARZONE');
});

const events = loadData('events.js').events;
const songs = loadData('songs.js').songs;
const partners = loadData('partners.js').partners;
const games = loadData('games.js').games;

check('event content abbreviations map through structured content', () => {
  const lol = events.find((e) => e.content === 'LoL' && /LTK/i.test(e.name));
  assert.ok(lol, 'no LTK/LoL event found');
  for (const q of ['英雄联盟', 'LOL', 'LoL', 'ロル', 'ろる', 'リーグ・オブ・レジェンド']) {
    assert.ok(api.eventMatches(lol, api.searchContext(q)), `LoL event not matched by ${q}`);
  }
  assert.equal(lol.name.includes('英雄联盟'), false, 'event title must not be rewritten');
  const valo = events.find((e) => e.content === 'VALO');
  assert.ok(valo);
  for (const q of ['无畏契约', '瓦', 'valorant', 'VALO']) assert.ok(api.eventMatches(valo, api.searchContext(q)));
  const sf6 = events.find((e) => e.content === 'SF6');
  assert.ok(sf6);
  for (const q of ['ストリートファイター6', 'SF6', 'street fighter 6']) assert.ok(api.eventMatches(sf6, api.searchContext(q)));
  const sfv = events.find((e) => e.content === 'SFV');
  assert.ok(sfv);
  assert.ok(!api.eventMatches(sfv, api.searchContext('SF6')));
  const tft = events.find((e) => e.content === 'TFT');
  assert.ok(tft);
  for (const q of ['Teamfight Tactics', 'TFT', '云顶之弈']) assert.ok(api.eventMatches(tft, api.searchContext(q)));
  // members also match through partner aliases
  const memberEvent = events.find((e) => e.members.includes('叶'));
  assert.ok(memberEvent);
  assert.ok(api.eventMatches(memberEvent, api.searchContext('kanae')));
});

check('streams match raw text, partner aliases and game aliases', () => {
  const years = loadData('streams-2026.js').streamsYears;
  const rows = Object.values(years).flat();
  const lol = rows.find((s) => s.c === 'League of Legends');
  assert.ok(lol);
  assert.ok(api.streamMatches(lol, api.searchContext('英雄联盟')));
  assert.ok(api.streamMatches(lol, api.searchContext('lol')));
  const partnerRow = rows.find((s) => s.r.includes('叶'));
  assert.ok(partnerRow);
  assert.ok(api.streamMatches(partnerRow, api.searchContext('kanae')));
  const rawRow = rows.find((s) => s.t.includes('VALORANT') || s.c === 'VALORANT');
  assert.ok(rawRow);
  assert.ok(api.streamMatches(rawRow, api.searchContext('VALOR')));
  assert.ok(!api.streamMatches({t:'VALORANT',c:'VALORANT',e:'',r:[]}, api.searchContext('kanae')));
});

check('songs match participants through shared partner matcher', () => {
  const withMochi = songs.find((s) => s.r.includes('剣持刀也'));
  assert.ok(withMochi);
  for (const q of ['けんもちとうや', 'kenmochi toya', 'toya', '刀也']) assert.ok(api.songMatches(withMochi, api.searchContext(q)));
  const withKanae = songs.find((s) => s.r.includes('叶'));
  assert.ok(withKanae);
  assert.ok(api.songMatches(withKanae, api.searchContext('kanae')));
  const rawTitle = songs.find((s) => /[A-Za-z]{3}/.test(s.t));
  assert.ok(rawTitle);
  assert.ok(api.songMatches(rawTitle, api.searchContext(rawTitle.t.slice(0, 3))));
});

check('partners/games/goods row matchers', () => {
  const kanae = partners.find((p) => p.n === '叶');
  assert.ok(api.partnerMatches(kanae, api.searchContext('kanae')));
  assert.ok(api.partnerMatches(kanae, api.searchContext('叶')));
  const lol = games.find((g) => g.n === 'League of Legends');
  assert.ok(api.gameMatches(lol, api.searchContext('英雄联盟')));
  assert.ok(api.gameMatches(lol, api.searchContext('lol')));
  const goods = loadData('goods.js').goods;
  const g = goods.find((x) => x.t || x.n);
  assert.ok(g);
  assert.ok(api.goodsMatches(g, api.searchContext((g.t || g.n).slice(0, 4))));
});

check('amane source spelling migration is searchable', () => {
  const names = partners.map(p => p.n).filter(n => n === '天音あむ' || n === 'あまねあむ');
  assert.equal(names.length, 1, 'expected exactly one source spelling');
  for (const query of ['天音あむ', 'あまねあむ', 'amaneamu']) hasP(query, names[0]);
});

check('dictionary integrity and coverage', () => {
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'search_aliases.json'), 'utf8'));
  const partnerSet = new Set(partners.map((p) => p.n));
  const gameSet = new Set(games.map((g) => g.n));
  for (const [k, spec] of Object.entries(json.partners)) {
    const matches = [k, spec.legacyCanonical].filter(name => partnerSet.has(name));
    assert.equal(matches.length, 1, 'unknown or ambiguous partner key ' + k);
  }
  for (const k of Object.keys(json.games)) assert.ok(gameSet.has(k), 'unknown game key ' + k);
  for (const oldName of ['Alelu', 'dexyuku', 'カワクラ', 'アム郎レイ', 'ハンティング馬', '虹深ぬふ', 'マリートリコロール', 'ゆうなぎうしお', 'はやまみどり', 'ちぐさ', '変な獣', 'ぱる', 'でっぷ', 'DJ', 'MonsterZ', 'めぐみちゃんだよ！VaVa']) {
    assert.ok(!partnerSet.has(oldName), 'legacy name must not remain a standalone partner: ' + oldName);
    assert.ok(!Object.prototype.hasOwnProperty.call(json.partners, oldName), 'legacy dictionary key must be removed: ' + oldName);
  }
  for (const formal of ['あれる', 'デューク', 'KAWAII CLUB', '那和ツムグ', '神成きゅぴ', '虹深°ぬふ', 'マリー・トリコロール', '夕凪潮', '葉山翠', 'ちぐさくん', 'クロノア', '宙星ぱる', 'Dep', 'DJFoy', 'アンジョー', 'コーサカ', 'めぐみちゃんだよ！', 'VaVa', 'カイト', 'DJ Genki', '西園チグサ']) {
    assert.ok(partnerSet.has(formal), 'missing formal partner: ' + formal);
  }
  const byName = new Map(partners.map((p) => [p.n, p]));
  const are = byName.get('あれる');
  assert.ok(are && are.l <= '2020-12-07' && are.f >= '2024-04-15', 'merged first/last dates must follow formal name');
  const djfoy = byName.get('DJFoy');
  assert.ok(djfoy && djfoy.l <= '2021-07-01' && djfoy.f >= '2021-08-06', 'DJFoy stats must combine DJ/Foy without duplication');
  assert.ok(Object.keys(json.partners).length >= 500, 'partner coverage too low');
  assert.ok(Object.keys(json.games).length >= 300, 'game coverage too low');
  assert.ok(Object.keys(index.contentGames).length >= 45, 'event content mapping too low');
  for (const [content, names] of Object.entries(index.contentGames)) {
    assert.ok(names.length > 0, 'empty content map ' + content);
    for (const name of names) assert.ok(gameSet.has(name), 'unknown game in contentGames ' + name);
  }
  for (let i = 0; i < index.entities.length; i++) {
    assert.ok(index.aliases[i].length > 0, 'entity without aliases ' + index.entities[i][1]);
  }
});

check('shared logic is wired into list/search entry points', () => {
  const src = fs.readFileSync(path.join(SITE, 'assets', 'js', 'app.js'), 'utf8');
  for (const fn of ['streamMatches', 'songMatches', 'eventMatches', 'partnerMatches', 'gameMatches', 'goodsMatches']) {
    assert.ok(src.includes(fn + '('), 'missing shared matcher usage: ' + fn);
  }
  for (const name of ['streams', 'songs', 'events', 'goods', 'partners', 'games']) {
    const start = src.indexOf('function ' + name + 'Filtered(');
    assert.ok(start >= 0, 'missing list filter: ' + name);
    const body = src.slice(start, src.indexOf('\nfunction ', start + 1));
    const state = Object.freeze({ q: 'committed' });
    const queries = [];
    const filter = vm.runInNewContext('(' + body + ')', {
      state, yearsList: [], pad2: String, parseTypes: () => [],
      streams: [], songs: [], events: [], goods: [], partners: [], games: [],
      searchContext(q) { queries.push(q); return {}; },
    });
    filter({ q: 'draft' });
    filter({ q: '' });
    filter();
    assert.deepEqual(queries, ['draft', '', 'committed'], name + ' draft search isolation');
  }
  assert.ok(src.includes('loadData("search-aliases")'));
  assert.ok(src.includes('normalizeSearchText'));
});

if (!process.exitCode) console.log(`\nsearch alias tests passed: ${passed} groups`);
