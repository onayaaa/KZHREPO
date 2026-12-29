// Desktop and mobile checks, run from the repository root after prerendering.
import cp from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {startBrowser as edge} from './prerender_pages.mjs';
fs.mkdirSync('.tmp',{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let b=await edge(),server=cp.spawn(process.execPath,['tools/serve.mjs','--port','8987','--no-open'],{windowsHide:true,stdio:'ignore'});
 try{
 const p=await b.newPage();p.setDefaultTimeout(5000);
 await p.setRequestInterception(true);
 p.on("request",r=>r.url().startsWith('http://127.0.0.1:8987/')||r.url().startsWith('data:')?r.continue():r.abort());
 const errors=[];p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
 const goto=async url=>{
   await p.goto('http://127.0.0.1:8987'+url,{waitUntil:'load'});
   await p.waitForSelector('#view[data-ready="true"]');
   await wait(440);
 };
 const click=async q=>{await p.waitForSelector(q);await p.$eval(q,el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));await wait(250)};
 const act=k=>click('[data-archive="'+k+'"]');
 const snap=async name=>{
 const info=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('#view').innerText.slice(0,65),[...document.querySelectorAll('#view *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,2).map(e=>e.className)]);
 console.log(name,info.slice(0,2));if(info[0]>info[1]+1)errors.push(name+' overflow');
 await p.screenshot({path:'.tmp/ax-'+name+'.png'});
 };
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await wait(900);
 for(const [url,id] of [['/','home'],['/streams/','list'],['/streams/?y=2024&q=VALORANT&sort=old','filtered'],['/songs/','songs'],['/events/','events'],['/games/','games'],['/games/?g=Apex%20Legends','game'],['/annual/','annual'],['/collabs/','collabs'],['/?find=VALORANT','results']]){
  try{
   await goto(url);await snap(id);
   assert(!await p.$('details .page-note'));
   assert(!await p.$eval('#view',el=>el.innerText.includes('本配信')));
   if(id==='list'){await act('density');await snap('compact');await click('[data-act=more]');await p.waitForFunction(()=>document.querySelectorAll('.card').length>12)}
   if(id==='filtered')assert.equal(await p.$$eval('.card',a=>a.length),await p.evaluate(()=>window.KZ.streamsYears['2024'].filter(s=>s._q.includes('valorant')).length));
   if(id==='annual'){await act('compare');await p.waitForSelector('#ax-a');await snap('compare');
    assert(!await p.$('.annual,.annual-tools'));
    await p.$eval('.ax-ranking',el=>el.scrollIntoView());
    await snap('ranks-mobile');await act('image');await snap('poster');await p.select('#ax-ratio','square');await p.select('#ax-ratio','long');await act('close');
    assert(!await p.$('[data-archive="scope"]'));
    assert(!await p.$eval('#view',el=>/総合|综合/.test(el.innerText)));
    assert(await p.$eval('.ax-rule summary',el=>/収録内訳|收录明细/.test(el.textContent)));
    assert(await p.$$eval('.ax-rule a',els=>els.length>0));
    assert(!await p.$eval('.program-bar',el=>el.innerText.includes('コラボ統計')));
    assert.equal(await p.$$eval('.program-bar',els=>els.length),1);
    await click('[data-act="programs"][data-v="1"]');
    await p.waitForFunction(()=>{
     const btn=document.querySelector('[data-act="programs"][data-v="1"]');const cmp=document.querySelector('#ax-compare');
     return btn&&btn.getAttribute('aria-pressed')==='true'&&cmp&&cmp.exportModel&&cmp.exportModel.lines.some(line=>line.includes('番組を含む'));
    });
    await click('[data-act="programs"][data-v="0"]');
    await p.waitForFunction(()=>{
     const btn=document.querySelector('[data-act="programs"][data-v="0"]');const cmp=document.querySelector('#ax-compare');
     return btn&&btn.getAttribute('aria-pressed')==='true'&&cmp&&cmp.exportModel&&cmp.exportModel.lines.some(line=>line.includes('番組を含まない'));
    })}
   if(id==='game'){await act('image');await p.waitForSelector('#ax-save[href]');await act('close')}
   if(id==='collabs')assert(!await p.$('#ax-net'));
   if(id==='home'){
    assert(await p.$eval('.wordmark-bat',el=>el.getBoundingClientRect().width>0));
    assert(await p.$$eval('.t-date',els=>els.length&&els.every(el=>/^\d\d\.\d\d$/.test(el.textContent))));
    assert(!await p.$('#ax-today'));
    assert(!await p.$('[data-archive="scope"]'));
    assert(!await p.$eval('#view',el=>/総合|综合/.test(el.innerText)));
    assert(await p.$eval('.ax-rule summary',el=>/収録内訳|收录明细/.test(el.textContent)));
    assert(await p.$$eval('.ax-rule a',els=>els.length>0));
   }
   if(id==='results'){await act('search');await p.type('dialog input','Apex');await wait(420);await snap('quick');await p.keyboard.press('Enter');await wait(500);console.log(p.url())}
  }catch(e){console.error(id,e.message);errors.push(id)}
 }
 // Actual list click regression: second game must be independently clickable,
 // and filtering it must retain this same recording.
 await goto('/streams/?y=2026&m=01&sort=old');
 const multiCard='[data-stream-id="2026-01-01-01"]';
 const labels=await p.$$eval(multiCard+' .card-content [data-act="content"]',els=>els.map(el=>el.dataset.v));
 assert.deepEqual(labels,['League of Legends','Codenames']);
 await click(multiCard+' [data-act="content"][data-v="Codenames"]');
 await p.waitForFunction(()=>new URL(location.href).searchParams.get('c')==='Codenames'&&!!document.querySelector('#view[data-ready="true"] [data-stream-id="2026-01-01-01"]'));
 assert(await p.$(multiCard));
 // The selected content's total is from its segments; card runtime stays the full video.
 const expected=await p.evaluate(()=>{
  const rows=window.KZ.streamsYears['2026'].filter(s=>s.d.startsWith('2026-01')&&(s.c==='Codenames'||s.g.some(g=>g.c==='Codenames')));
  return rows.reduce((sum,s)=>{
   const durations=s.g.reduce((n,g)=>n+(g.m||0),0);
   return sum+(s.c==='Codenames'?s.m-durations:0)+s.g.filter(g=>g.c==='Codenames').reduce((n,g)=>n+(g.m||0),0);
  },0)
 });
 assert(expected>0);
 const expectedSeconds=Math.round(expected*60);
 const line=await p.$eval('.count-line',el=>el.textContent);
 assert(/内容時間|内容时长/.test(line));
 if(expectedSeconds<3600){
  assert(line.includes(String(Math.floor(expectedSeconds/60))));
  assert(line.includes(String(expectedSeconds%60).padStart(2,'0')));
 }else assert(line.includes(String(Math.floor(expectedSeconds/3600))));
 await snap('multi-game');
 await goto('/games/?g=Codenames&y=2026');
 assert(await p.$(multiCard),'Segment-only game detail must link the original stream');
 const otherPartner=encodeURIComponent('ふらんしすこ');
 const otherRecording='[data-stream-id="2025-06-12-02"]';
 await goto('/streams/?y=2025&m=06&c=Civilization%20VII&p='+otherPartner);
 assert(!await p.$(otherRecording),'Participant in a different game segment must not match');
 await goto('/streams/?y=2025&m=06&c=Grand%20Theft%20Auto%20V&p='+otherPartner);
 assert(await p.$(otherRecording),'Participant explicitly named in GTA V segment must match, even when duration is zero');

 await p.setViewport({width:1366,height:840,isMobile:false,hasTouch:false});
 for(const name of ['','annual','streams','events','collabs','games','songs']){await goto(name?'/'+name+'/':'/');await snap('desk'+name)}
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await goto('/');
 await click('#nav-toggle');await p.keyboard.press('Escape');
 assert.equal(await p.$eval('#nav-toggle',el=>el.getAttribute('aria-expanded')),'false');
 const yearLink='#chart-yearly [data-y="2024"]';
 await p.$eval(yearLink,el=>el.scrollIntoView({block:'center'}));
 const position=await p.evaluate(()=>scrollY);
 await click(yearLink);
 await p.waitForSelector('#view[data-ready=true] .card');
 assert.equal(new URL(p.url()).searchParams.get('y'),'2024');
 assert(await p.$eval('#filter-open',el=>el.textContent.includes('2024')));
 await click('#filter-open');await click('#filter-sheet [data-act="year"][data-v="2025"]');
 await p.waitForSelector('#view[data-ready=true] .card');
 assert(await p.evaluate(()=>document.activeElement.closest('#filter-sheet')&&document.activeElement.dataset.v==='2025'));
 await p.keyboard.press('Escape');
 assert(await p.evaluate(()=>document.getElementById('filter-sheet').hidden&&document.activeElement.id==='filter-open'));
 await p.goBack();await p.waitForFunction(y=>location.pathname==='/'&&Math.abs(scrollY-y)<10,{},position);
 await goto('/streams/');
 assert.equal(await p.$$eval('.card',n=>n.length),12);
 assert((await p.$eval('.count-line',e=>e.textContent)).includes('12'));
 await act('density');
 const initial=await p.evaluateHandle(()=>({
   rows:[...document.querySelectorAll('.card-grid--streams .card')],
   input:document.getElementById('search-input')
 }));
 await click('[data-act=more]');
 await p.waitForFunction(()=>document.querySelectorAll('.card').length===72);
 assert(await p.evaluate(({rows,input})=>{
   const now=document.querySelectorAll('.card-grid--streams .card');
   return rows.length===12&&rows.every((row,i)=>row===now[i])&&input===document.getElementById('search-input');
 },initial),'Appending streams must retain prerendered cards and the search input');
 await initial.dispose();
 await p.evaluate(()=>window.scrollTo(0,1420));await wait(200);
 await click('a[data-nav=games]');
 await p.goBack();await wait(750);
 console.log('restored',await p.evaluate(()=>[scrollY,document.querySelectorAll('.card').length]));
 assert(await p.evaluate(()=>Math.abs(scrollY-1420)<10&&document.querySelectorAll('.card').length===72&&document.querySelector('#view').classList.contains('ax-compact')));
 await goto('/annual/?y=2025');
 assert.equal(await p.$$eval('.ax-first',els=>els.length),2);
 assert(await p.$('.ax-first a[href]'));
 assert(await p.$$eval('.gm-bar',bars=>{
  const colors=rank=>new Set(bars.flatMap(bar=>[...bar.querySelectorAll(rank)].map(el=>getComputedStyle(el).backgroundColor)));
  const first=colors('.is-a'),second=colors('.is-b');
  return first.size===1&&second.size===1&&!first.has([...second][0]);
 }));
 const posterStart=Date.now();
 await click('[data-act=annualexport]');
 await p.waitForFunction(()=>document.getElementById('export-image').naturalWidth===1080,{timeout:40000});
 console.log("legacy export",Date.now()-posterStart,"ms",await p.$eval('#export-image',e=>[e.naturalWidth,e.naturalHeight]));
 await click('#export-tabs [data-v=set]');
 await p.waitForFunction(()=>document.querySelectorAll('#export-gallery img').length===5&&
   [...document.querySelectorAll('#export-gallery img')].every(img=>img.naturalWidth===1080),{timeout:40000});
 await click('#export-tabs [data-v=long]');
 await p.waitForFunction(()=>document.getElementById('export-image').naturalWidth===1080);
 await click('#export-modal-close');
 await click('#lang-toggle');
 await act('compare');await p.waitForSelector('#ax-a');
 await p.select('#ax-a','2023');await p.select('#ax-b','2024');
 await act('period');
 assert.equal(await p.$$eval('.ax-ranking',els=>els.length),2);
 assert(!await p.$('.annual,.annual-tools'));
 await click('[data-archive=period][data-value=year]');
 assert(await p.$eval('.ax-rank',el=>el.innerText.includes('#4 → #1')&&el.innerText.includes('291.9')));
 await p.$eval('.ax-key',el=>el.scrollIntoView());
 await snap('ranks-desktop');
 assert(await p.$$eval('.ax-cal .heat-cell[data-date]',cells=>cells.length>0&&cells.every(cell=>{
  const d=cell.dataset.date;
  const template=document.createElement('template');
  template.innerHTML=window.KZCharts.heatCell(d,window.KZ.liveArchive.calendar[d]);
  return cell.dataset.l===template.content.firstChild.dataset.l;
 })));
 await act('image');
 for(const ratio of ['portrait','square','long']){
   await p.select('#ax-ratio',ratio);
   const dims=await p.$eval('#ax-preview',c=>[c.width,c.height]);
   assert.equal(dims[0],1080);
   if(ratio!=='long')assert.equal(dims[1],ratio==='square'?1080:1350);
   console.log('PNG',ratio,dims)
 }
 await act('close');
 await act('single');await p.waitForSelector('.annual');
 assert(!await p.$('#ax-compare'));
 await goto('/collabs/');
 assert(!await p.$('#ax-net'));
 await p.type('#search-input','叶');await wait(500);
 assert(await p.$eval('.partners',el=>el.innerText.includes('叶')));
 await goto('/events/');await click('[data-act=pl]');await p.waitForSelector('.record-pl:not([hidden]) .pl-link');
 await goto('/streams/?y=2024&q=VALORANT&sort=old');await click('[data-act=clear]');await p.waitForFunction(()=>document.querySelector('.card-meta')?.textContent.includes('2018'));
 await goto('/streams/?y=2024');
 const search=await p.$('#search-input');
 await click('.type-chip[data-v="clip"]');
 await click('.type-chip[data-v="short"]');
 await p.waitForFunction(()=>new URLSearchParams(location.search).get('t')==='clip,short'&&document.querySelector('#view[data-ready=true]'));
 assert(await p.evaluate(el=>el===document.getElementById('search-input'),search),'Keep the toolbar when changing stream types');
 await click('[data-act=more]');
 await p.waitForFunction(()=>document.querySelectorAll('.card').length===window.KZ.streamsYears['2024'].filter(s=>['clip','short'].includes(s.k)).length);
 assert(await p.evaluate(()=>{
   const expected=window.KZ.streamsYears['2024'].filter(s=>['clip','short'].includes(s.k)).sort((a,b)=>b.d.localeCompare(a.d));
   return [...document.querySelectorAll('.card-title')].every((el,i)=>el.textContent===expected[i].t)&&!document.querySelector('[data-act=more]');
 }),'Last page must preserve order, with no duplicates or remaining load button');
 await search.dispose();
 await goto('/streams/?y=2024&q=VALORANT&sort=old');
 await p.focus('#search-input');
 await p.evaluate(()=>{
   const input=document.activeElement;
   input.value='VALOR';input.setSelectionRange(2,2);
   input.dispatchEvent(new Event('input',{bubbles:true}));
 });
 await p.waitForFunction(()=>new URLSearchParams(location.search).get('q')==='VALOR');
 assert(await p.evaluate(()=>document.activeElement.id==='search-input'&&document.activeElement.selectionStart===2),'Search should keep the caret');
 await p.type('#search-input','x');
 await click('a[data-nav=games]');await wait(300);
 assert.equal(new URL(p.url()).searchParams.get('q'),null,'Stale search should not leak into the next page');
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await goto('/');
 assert(await p.evaluate(()=>document.querySelectorAll('.kpi[href]').length===6&&
   !document.querySelector('#view').getAnimations({subtree:true}).length));
 await p.emulateMediaFeatures([]);
 console.log('extra checks passed');
 console.log('errors',errors);assert.equal(errors.length,0);
 }finally{server.kill();await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
