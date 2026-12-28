// Build the small, default live-only aggregates without fetching year shards on the homepage.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const data = new URL('../site/assets/data/',import.meta.url);
const window = {};
const read = name => fs.readFileSync(new URL(name+'.js',data),'utf8');
const run = name => vm.runInNewContext(read(name),{window});
for(const name of ['meta','stats','streams','games'])run(name);
const {meta,stats,streamsMeta}=window.KZ;
const months={}, combined={}, years={}, calendar={};
const ids=new Set();
const contentCounts=Object.create(null);
const knownGames=new Set(window.KZ.games.map(g=>g.n));
const broadcasts=[];
const sum=(map,key,m)=>{const cell=map[key]??=[0,0];cell[0]+=m;cell[1]++};
let count=0,minutes=0;
for(const year of streamsMeta.years){
  run('streams-'+year);
  const rows=window.KZ.streamsYears[year];
  assert(rows.length,'Empty year '+year);
  for(const s of rows){
    assert(s.d.startsWith(year+'-') && s.i && !ids.has(s.i),'Invalid record '+s.i);
    ids.add(s.i);
    // Card/filter categories include the primary label and later segments,
    // but count each recording once per distinct label. Game hours stay separate.
    const contents=new Set([s.c,...(s.g||[]).map(part=>part.c)]
      .filter(v=>typeof v==="string").map(v=>v.trim()).filter(Boolean));
    for(const c of contents)contentCounts[c]=(contentCounts[c]||0)+1;
    const ym=s.d.slice(0,7);
    if(s.k==="live")combined[ym]=(combined[ym]||0)+1;
    if(s.k!=='live'||['歌','歌ってみた','番組','公式番組'].includes(s.c))continue;
    broadcasts.push(s);
    const m=Number(s.m||0);
    assert(Number.isFinite(m)&&m>=0);
    sum(years,year,m);sum(months,s.d.slice(0,7),m);sum(calendar,s.d,m/60);
    minutes+=m;count++;
  }
}
assert.equal(ids.size,meta.counts.streams);
const streamIndexMarker='window.KZ.streamsMeta = ';
const streamIndex=read('streams').split(streamIndexMarker)[0]+streamIndexMarker+
  JSON.stringify({...streamsMeta,contents:Object.fromEntries(Object.entries(contentCounts).sort(([a],[b])=>a<b?-1:a>b?1:0))})+';\n';
if(process.argv.includes('--check'))assert(read('streams')===streamIndex,'Rebuild stream content index');
else fs.writeFileSync(new URL('streams.js',data),streamIndex);
assert.equal(count,meta.counts.live);
assert.equal(Math.round(minutes/60),meta.counts.hours);
// First appearances use the full live archive, independent of the selected year or filters.
const firsts={},seen={games:new Set(),people:new Set()};
for(const s of broadcasts.sort((a,b)=>a.d.localeCompare(b.d)||a.i.localeCompare(b.i))){
  const group=firsts[s.d.slice(0,4)]??={games:[],people:[]};
  function add(kind,name){
    if(!name||seen[kind].has(name))return;
    seen[kind].add(name);
    group[kind].push([name,s.d,s.t,s.u]);
  }
  for(const name of [s.c,...(s.g||[]).map(g=>g.c)])if(knownGames.has(name))add("games",name);
  for(const name of s.r||[])if(name!=="葛葉")add("people",name);
}
const firstFile='window.KZ.firsts = '+JSON.stringify(firsts)+';\n';
if(process.argv.includes('--check'))assert(read('firsts')===firstFile,'Rebuild first appearances');
else fs.writeFileSync(new URL('firsts.js',data),firstFile);
for(const d in calendar)calendar[d][0]=+calendar[d][0].toFixed(2);
const pack={years,months,calendar,combined};
const marker='window.KZ.liveArchive = ';
const output=read('stats').split(marker)[0].trimEnd()+'\n'+marker+JSON.stringify(pack)+';\n';
if(process.argv.includes('--check'))assert(output===read('stats'),'Rebuild live archive');
else fs.writeFileSync(new URL('stats.js',data),output);
console.log('Verified',ids.size,'records,',count,'live broadcasts,',stats.yearly.length,'years');
