(function(){
"use strict";
var KZ=window.KZ||{};
var Charts=window.KZCharts;
var I18N=window.KZI18N;
var ICON=window.KZIcon||function(){return"";};
var esc=Charts.esc;
var ASSET_V = "8382ad9e";
var PRERENDER_ROUTE=typeof window.__KZ_PRERENDER__==="string"?window.__KZ_PRERENDER__:"";
function t(key,vars){
return I18N?I18N.t(key,vars):key;
}
var meta=KZ.meta||{};
var stats=KZ.stats||{};
var partners=KZ.partners||[];
var songs=KZ.songs||[];
var events=KZ.events||[];
var goods=KZ.goods||[];
var games=KZ.games||[];
var streams=KZ.streams||null;
var searchAliases=null;
var YOUTUBE_TIMELINE={
"2018":[
{date:"2018-11-26",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=lqYSo-RN7QI"},
],
"2019":[
{date:"2019-11-26",name:"3Dお披露目",url:"https://www.youtube.com/watch?v=WSAaLJuDdX4"},
],
"2020":[
{date:"2020-01-28",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=pJ0uP4C0z0E"},
{date:"2020-04-29",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=_lT8oipmQ0I"},
{date:"2020-06-06",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=rQDhlKRA9BE"},
{date:"2020-08-22",name:"ド葛本社MUSICLIVE",url:"https://www.youtube.com/watch?v=e__LwrjH0Ug"},
],
"2021":[
{date:"2021-10-31",name:"サーニャお披露目",url:"https://www.youtube.com/watch?v=WHUgx5qO_r8"},
{date:"2021-12-27",name:"新3Dお披露目",url:"https://www.youtube.com/watch?v=7Sm4HrE6wG0"},
],
"2022":[
{date:"2022-02-27",name:"ChroNoiR Winter Live",url:"https://www.youtube.com/watch?v=IH3CbMbU5gc"},
{date:"2022-04-09",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=RHBqvnQtaKQ"},
{date:"2022-04-28",name:"くろのわ新衣装お披露目",url:"https://www.youtube.com/watch?v=VRQcEE3KI-E"},
{date:"2022-11-23",name:"ゲマズライブ",url:"https://www.youtube.com/watch?v=XyTXaZ2Pyd8"},
],
"2023":[
{date:"2023-11-23",name:"ゲマズライブ2023",url:"https://www.youtube.com/watch?v=yaYGprJ9DwI"},
],
"2024":[
{date:"2024-03-08",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=W8C_RLoPkaM"},
{date:"2024-04-01",name:"サーニャ新衣装お披露目",url:"https://www.youtube.com/watch?v=STWaWhgNkgc"},
{date:"2024-10-12",name:"新3Dお披露目",url:"https://www.youtube.com/watch?v=Kp2l1nqkJDw"},
{date:"2024-11-10",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=unFsxdgAeNs"},
{date:"2024-11-13",name:"ド葛本社3Dライブ",url:"https://www.youtube.com/watch?v=bGNNMMgOraY"},
{date:"2024-12-29",name:"EXゲーマーズ24時間リレー",url:""},
],
"2025":[
{date:"2025-06-11",name:"200万人記念3Dライブ",url:"https://www.youtube.com/watch?v=W1Z3niPY2rA"},
{date:"2025-09-28",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=P-1IAqYQQ0s"},
],
"2026":[
{date:"2026-11-10",name:"新衣装お披露目",url:"https://www.youtube.com/watch?v=pzXrwP6W_D4"},
],
};
var state={
route:"summary",p:"",y:"",m:"",c:"",t:"",w:"",q:"",sort:"new",tab:"events",limit:60,heatYear:"",r:"",n:"",g:"",dy:"",ry:"",};
var expandedTags=Object.create(null);
var expandedPlaylists=Object.create(null);
var playlistLimits=Object.create(null);
var typeFilterOpen=false;
var playlistsLoad=null;
var dataStamp=0;
var lastRenderedRoute=null;
var enterTimer=null;
var summaryMotionDone=false;
var listOpSeq=0;
var searchTimer=null;
var composing=false;
var searchDirty=false;
var skipEnterOnce=false;
var routes=["summary","annual","streams","songs","events","collabs","games"];
var SEARCH_ROUTES={streams:1,songs:1,events:1,collabs:1,games:1};
var RESULT_ORDER=["champion","runnerup","third","top10","out","host","other","unknown"];
function cancelPendingSearch(){
if(searchTimer){clearTimeout(searchTimer);searchTimer=null;}
composing=false;
searchDirty=false;
}
function invalidatePendingSearchRequest(){
searchDirty=true;
listOpSeq++;
var v=document.getElementById("view");
if(v&&v.getAttribute("data-loading")==="true")setViewBusy(v,false);
}
function resultRank(result){
var r=String(result==null?"":result).trim();
if(!r||r==="-"||r==="？"||r==="?")return"unknown";
if(/主催/.test(r))return"host";
if(/準優勝/.test(r))return"runnerup";
if(/優勝|チャンピオン|MVP|勝利/.test(r)||/^1\s*位/.test(r))return"champion";
if(/^2\s*位/.test(r))return"runnerup";
if(/^3\s*位/.test(r))return"third";
if(/^[4-9]\s*位/.test(r)||/^10\s*位/.test(r))return"top10";
if(/敗退|負け|予選/.test(r))return"out";
return"other";
}
function pad2(n){
n=String(n);
return n.length<2?"0"+n:n;
}
function num(n,digits){
if(n==null||isNaN(n))return"—";
if(digits){
return Charts.num(n,digits);
}
var i=String(Math.round(Number(n)));
var sign="";
if(i.charAt(0)==="-"){
sign="-";
i=i.slice(1);
}
return sign+i.replace(/\B(?=(\d{3})+(?!\d))/g,",");
}
function prefersReducedMotion(){
try{
return!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}catch(e){
return false;
}
}
function fdate(iso){
if(!iso)return"—";
return iso.slice(0,4)+"."+iso.slice(5,7)+"."+iso.slice(8,10);
}
function dur(min){
if(!min)return"";
if(min>0&&min<1)return"<1 "+t("unit.minutes");
var total=Math.round(min);
var h=Math.floor(total/60);
var m=total%60;
if(!h)return m+" "+t("unit.minutes");
return h+" "+t("unit.hours")+(m?" "+m+" "+t("unit.minutes"):"");
}
function clockDur(min){
if(min==null||min==="")return"";
var v=Number(min);
if(!isFinite(v)||v<=0)return"";
var total=Math.round(v*60);
var h=Math.floor(total/3600);
var m=Math.floor((total%3600)/60);
var s=total%60;
if(h)return h+":"+pad2(m)+":"+pad2(s);
return m+":"+pad2(s);
}
function hoursText(h,digits){
if(h==null||isNaN(h))return"—";
var d=digits==null?(h>=1000?0:1):digits;
var s=num(h,d);
if(d>0)s=s.replace(/\.0$/,"");
return s+" "+t("unit.hours");
}
function viewsText(n){
var v=Number(n);
if(n==null||!isFinite(v)||v<0)return"";
var unit=t("unit.views");
if(v<10000)return num(v)+" "+unit;
return(v/10000).toFixed(1).replace(/\.0$/,"")+"万"+unit;
}
function thumbFor(s,size){
if(s.p==="youtube"&&s.v)return"https://i.ytimg.com/vi/"+s.v+"/"+(size||"maxresdefault")+".jpg";
return"";
}
function thumbAt(url,size){
if(!url)return url;
return String(url).replace(/\/(maxresdefault|sddefault|hqdefault|mqdefault|default)\.jpg/,"/"+(size||"mqdefault")+".jpg");
}
function typeKeyOf(s){
if(s.k==="clip")return "clip";
if(s.k==="short")return "short";
if(s.q==="kuronan")return "kuronan";
if(s.q==="cellmates")return "cellmates";
if(s.c==="歌"||s.c==="歌ってみた")return "song";
if(s.c==="ライブ")return "liveshow";
if(s.c==="案件")return "anken";
if(s.c==="公式番組"||s.c==="番組")return "bangumi";
if(s.k==="live")return "live";
return "";
}
function typeLabelOf(s){
var key=typeKeyOf(s);
if(key)return t("type."+key);
return s.c||t("type.live");
}
/* 卡片标题下的「内容」：仅当卡片实际显示的类型标签与内容重复时隐藏 */
var CONTENT_TYPE_KEY={"歌":"song","歌ってみた":"song","ライブ":"liveshow","案件":"anken","公式番組":"bangumi","番組":"bangumi","公式切り抜き":"clip","Shorts":"short"};
// The first row carries the primary category; later rows of the same stream
// carry additional content in g. Keep their original order and deduplicate.
function streamContentValues(s){
 var values=[s.c].concat((s.g||[]).map(part=>part.c));
 return [...new Set(values.filter(v=>typeof v==="string").map(v=>v.trim()).filter(Boolean))];
}
function streamHasContent(s,content){
 return streamContentValues(s).includes(content);
}
// Keep in sync with tools/game_stats.py. The source total includes all
// continuations; assign only the remainder to the primary content.
function streamContentSeconds(s){
 const sec=v=>Math.round((Number(v)||0)*60);
 const total=sec(s.m),primary=(s.c||"").trim()||"未分類";
 let current=primary;
 const parts=(s.g||[]).map(part=>{
  current=typeof part.c==="string"&&part.c.trim()||current;
  return [current,sec(part.m)];
 });
 let remaining=total-parts.reduce((n,p)=>n+p[1],0);
 // The build rejects an inconsistent source; allow one second of rounding.
 if(remaining< -1)throw new Error("Segment time exceeds total: "+s.i);
 if(remaining<0){
  for(let i=parts.length-1;i>=0;i--)if(parts[i][1]>0){parts[i][1]+=remaining;break;}
  remaining=0;
 }
 const result=new Map([[primary,remaining]]);
 for(const [name,duration] of parts)result.set(name,(result.get(name)||0)+duration);
 return result;
}
function streamContentPartnerSeconds(s,content,partner){
 if(partner===SOLO_PARTNER){
  if(Array.isArray(s.ps)){
   let hasExplicit=false,hasPartner=false,found=false,seconds=0;
   for(const part of s.ps){
    const people=Array.isArray(part[2])?part[2]:[];
    if(people.length)hasPartner=true;
    if(part.length>3&&part[3]){
     hasExplicit=true;
     if(part[0]===content&&people.length===0){found=true;seconds+=part[1];}
    }
   }
   if(hasExplicit)return found?seconds:null;
   // Older/whole-record solo streams have no per-row ソロ marker. Only use the
   // whole-stream confirmation when no source segment names a collaborator.
   if(!s.solo||hasPartner||(s.r&&s.r.length)||!streamHasContent(s,content))return null;
   return streamContentSeconds(s).get(content)??null;
  }
  // Without ps, a single-line record with an explicit solo marker can list
  // event partners in r; multi-segment records with partners are not confirmed solo.
  if(!s.solo||!streamHasContent(s,content))return null;
  const parts=Array.isArray(s.g)?s.g:[];
  if(parts.length&&Array.isArray(s.r)&&s.r.length)return null;
  return streamContentSeconds(s).get(content)??null;
 }
 if(Array.isArray(s.ps)){
  let found=false,seconds=0;
  for(const [name,duration,people] of s.ps){
   if(name===content&&people.includes(partner)){found=true;seconds+=duration;}
  }
  return found?seconds:null;
 }
 if((s.g||[]).length||!s.r.includes(partner))return null;
 return streamContentSeconds(s).get(content)??null;
}
function contentLabelDuplicatesCard(s,c){
 if(platformLabel(s.p))return false;
 var primary=typeof s.c==="string"?s.c.trim():"";
 if(!primary||c!==primary)return false;
 var key=CONTENT_TYPE_KEY[c];
 return !!key&&key===typeKeyOf(s);
}
function streamContentHtml(s){
 var labels=streamContentValues(s).filter(c=>!contentLabelDuplicatesCard(s,c));
 return labels.length?'<p class="card-content" lang="ja">'+labels.map(c=>
 '<button type="button" class="p-link" data-act="content" data-v="'+esc(c)+'">'+esc(c)+"</button>"
 ).join(' <span aria-hidden="true">／</span> ')+"</p>":"";
}
var PLATFORM_LABEL={bilibili:"bilibili",tiktok:"TikTok",twitch:"Twitch",niconico:"niconico",abema:"ABEMA",x:"X",twitcasting:"TwitCasting",instagram:"Instagram",radiko:"radiko"};
function platformLabel(p){
return PLATFORM_LABEL[p]||"";
}
function partnerLink(name){
return"/streams/?p="+encodeURIComponent(name);
}
function emptyState(message,showClear){
return('<div class="empty">'+"<p>"+esc(message)+"</p>"+(showClear?'<button type="button" class="btn-text" data-act="clear">'+esc(t("empty.clear"))+"</button>":"")+"</div>"
);
}
function hasFilters(){
if(state.p&&!(state.route==="events"&&state.tab==="goods"))return true;
return!!(state.y||state.m||state.c||state.t||state.w||state.r||state.u||state.n||state.q||state.g||state.av||state.ev);
}
var NORMAL_TYPE_ORDER=["live","song","liveshow","kuronan","cellmates","clip","short"];
var LEGACY_TYPES=["bangumi","anken"];
var TYPE_ORDER=NORMAL_TYPE_ORDER.concat(LEGACY_TYPES);
var WINDOW_TYPES=["self","other"];
var SOLO_PARTNER="ソロ";
function partnerFilterLabel(v){
return v===SOLO_PARTNER?t("filter.solo"):v;
}
/* 商业合作单列为附加条件，bangumi 仅兼容旧链接。 */
var TYPE_BAR_TYPES=NORMAL_TYPE_ORDER.slice();
function parseTypes(t){
var seen=Object.create(null),out=[];
String(t||"").split(",").forEach(function(x){
x=x.trim();
if(TYPE_ORDER.indexOf(x)>=0&&!seen[x]){seen[x]=1;out.push(x);}
});
out.sort(function(a,b){return TYPE_ORDER.indexOf(a)-TYPE_ORDER.indexOf(b);});
return out;
}
function typeLabel(key){
if(key==="self")return t("type.self");
if(key==="other")return t("type.other");
if(key==="song")return t("type.song");
if(key==="liveshow")return t("type.liveshow");
if(key==="kuronan")return t("type.kuronan");
if(key==="cellmates")return t("type.cellmates");
if(key==="live")return t("type.live");
if(key==="bangumi")return t("type.bangumi");
if(key==="anken")return t("type.anken");
if(key==="clip")return t("type.clip");
if(key==="short")return t("type.short");
return key;
}
function streamIsNormalLive(s){
if(typeof s.live==="boolean")return s.live;
return s.k==="live"&&(s.q==="self"||s.q==="other");
}
function streamWindowOf(s){
if(s&&(s.w==="self"||s.w==="other"||s.w==="unknown"))return s.w;
if(s&&(s.q==="self"||s.q==="other"))return s.q;
return"unknown";
}
function matchStreamWindow(s,w){
if(!w)return true;
return streamWindowOf(s)===w;
}
function matchStreamType(s,key){
if(key==="live")return streamIsNormalLive(s);
if(key==="song"||key==="liveshow"||key==="kuronan"||key==="cellmates")return s.q===key;
if(key==="bangumi")return s.k==="live"&&(s.c==="公式番組"||s.c==="番組");
if(key==="anken")return!!s.a;
if(key==="clip")return s.k==="clip";
if(key==="short")return s.k==="short";
return false;
}
function defaultSort(route){
return route==="collabs"||route==="games"?"h":"new";
}
var SORT_OPTIONS={
streams:["new","old","dur","views"],songs:["new","title"],events:["new","old"],collabs:["h","s","so","recent"],games:["h","last","name"],};
var ROUTE_PATHS={
summary:"/",annual:"/annual/",streams:"/streams/",songs:"/songs/",events:"/events/",collabs:"/collabs/",games:"/games/",};
function routeFromPath(pathname){
var p=String(pathname||"/").replace(/index\.html$/i,"").replace(/\/+$/,"");
if(p==="")return"summary";
var key=p.replace(/^\//,"");
return routes.indexOf(key)>=0?key:"";
}
function parseQuery(query,route){
var out={
route:route,find:"",p:"",y:"",m:"",c:"",t:"",w:"",u:"",q:"",r:"",n:"",g:"",av:"",ev:"",sort:defaultSort(route),tab:"events",limit:60,heatYear:"",
dy:"",ry:"",};
query.split("&").forEach(function(pair){
if(!pair)return;
var i=pair.indexOf("=");
var k=decodeURIComponent(i<0?pair:pair.slice(0,i));
var v=i<0?"":decodeURIComponent(pair.slice(i+1).replace(/\+/g," "));
if(k==="hy")k="heatYear";
if(Object.prototype.hasOwnProperty.call(out,k)&&k!=="route"&&k!=="limit")out[k]=v;
});
if(route!=="summary")out.find="";
if(route==="streams"&&!["ok","private","deleted"].includes(out.av))out.av="";
if(route==="summary"){
if(out.heatYear==="")out.heatYear=latestYear();
}else{
out.heatYear="";
out.dy="";
out.ry="";
}
if(route==="annual"){
var annualList=annualYears();
out.y=annualList.indexOf(out.y)>=0?out.y:annualList.length?annualList[annualList.length-1]:"";
}
var byYear=stats.durationsByYear||{};
if(route==="summary"&&out.dy&&!Object.prototype.hasOwnProperty.call(byYear,out.dy))out.dy="";
if(route==="summary"&&out.ry&&!Object.prototype.hasOwnProperty.call(byYear,out.ry))out.ry="";
if(route!=="events")out.tab="events";
if(route==="streams"){
var rawTypes=String(out.t||"").split(",").map(function(x){return x.trim();}).filter(Boolean);
var legacyWindow=[];
var normalTokens=[];
rawTypes.forEach(function(x){
if(x==="self"||x==="other"){
if(legacyWindow.indexOf(x)<0)legacyWindow.push(x);
}else normalTokens.push(x);
});
out.t=parseTypes(normalTokens.join(",")).join(",");
var explicitW=String(out.w||"").trim().toLowerCase();
if(explicitW!=="self"&&explicitW!=="other")explicitW="";
var legacyW="";
if(legacyWindow.indexOf("self")>=0&&legacyWindow.indexOf("other")>=0)legacyW="";
else if(legacyWindow.indexOf("self")>=0)legacyW="self";
else if(legacyWindow.indexOf("other")>=0)legacyW="other";
out.w=explicitW||legacyW;
if(out.w!=="self"&&out.w!=="other")out.w="";
if(/^\d{1,2}$/.test(out.m)){
var mn=Number(out.m);
if(mn>=1&&mn<=12)out.m=pad2(mn);
}
out.u="";out.r="";out.n="";out.g="";out.tab="events";
}else{
out.ev="";out.av="";out.w="";out.m="";out.t="";
if(route==="songs"){
out.r="";out.g="";out.tab="events";
}else if(route==="events"){
if(out.tab==="goods"){
out.p="";out.r="";
}else{
out.tab="events";
}
out.u="";out.n="";out.g="";
}else if(route==="collabs"){
out.c="";out.u="";out.n="";out.r="";out.g="";out.tab="events";
}else if(route==="games"){
out.p="";out.c="";out.u="";out.n="";out.r="";out.tab="events";
}else if(route==="summary"){
out.p="";out.y="";out.c="";out.u="";out.r="";out.n="";out.g="";out.tab="events";
}else if(route==="annual"){
out.p="";out.c="";out.u="";out.q="";out.r="";out.n="";out.g="";out.tab="events";
}else{
out.p="";out.y="";out.c="";out.u="";out.q="";out.r="";out.n="";out.g="";out.tab="events";
}
}
if(route!=="streams"&&route!=="songs"&&route!=="events"&&route!=="collabs"&&route!=="games")out.q="";
if(SORT_OPTIONS[out.route]&&SORT_OPTIONS[out.route].indexOf(out.sort)<0){
out.sort=defaultSort(out.route);
}
return out;
}
function parseUrl(){
var route=routeFromPath(location.pathname);
var known=!!route;
var query=location.search.replace(/^\?/,"");
var legacy=location.hash.match(/^#\/?([^?&]*)(?:\?(.*))?$/);
if(legacy&&legacy[1]){
var lr=legacy[1];
route=routes.indexOf(lr)>=0?lr:"notfound";
if(legacy[2])query=legacy[2];
return parseQuery(query,route);
}
if(!known)route=location.pathname==="/"?"summary":"notfound";
return parseQuery(query,route);
}
function currentPath(){
if(state.find)return "/?find="+enc(state.find);
var parts=[];
if(state.route==="summary"){
if(state.heatYear)parts.push("hy="+encodeURIComponent(state.heatYear));
if(state.dy)parts.push("dy="+encodeURIComponent(state.dy));
if(state.ry)parts.push("ry="+encodeURIComponent(state.ry));
}else if(state.route==="annual"){
if(state.y)parts.push("y="+encodeURIComponent(state.y));
}else if(state.route==="streams"){
if(state.p)parts.push("p="+encodeURIComponent(state.p));
if(state.y)parts.push("y="+encodeURIComponent(state.y));
if(state.m)parts.push("m="+encodeURIComponent(state.m));
if(state.c)parts.push("c="+encodeURIComponent(state.c));
if(state.w)parts.push("w="+encodeURIComponent(state.w));
if(state.t)parts.push("t="+parseTypes(state.t).join(","));
if(state.av)parts.push("av="+encodeURIComponent(state.av));
if(state.ev)parts.push("ev="+encodeURIComponent(state.ev));
if(state.q)parts.push("q="+encodeURIComponent(state.q));
if(state.sort&&state.sort!==defaultSort(state.route))parts.push("sort="+encodeURIComponent(state.sort));
}else if(state.route==="songs"){
if(state.p)parts.push("p="+encodeURIComponent(state.p));
if(state.y)parts.push("y="+encodeURIComponent(state.y));
if(state.c)parts.push("c="+encodeURIComponent(state.c));
if(state.q)parts.push("q="+encodeURIComponent(state.q));
if(state.u)parts.push("u="+encodeURIComponent(state.u));
if(state.n)parts.push("n="+encodeURIComponent(state.n));
if(state.sort&&state.sort!==defaultSort(state.route))parts.push("sort="+encodeURIComponent(state.sort));
}else if(state.route==="events"){
if(state.tab!=="goods"&&state.p)parts.push("p="+encodeURIComponent(state.p));
if(state.y)parts.push("y="+encodeURIComponent(state.y));
if(state.c)parts.push("c="+encodeURIComponent(state.c));
if(state.q)parts.push("q="+encodeURIComponent(state.q));
if(state.tab!=="events")parts.push("tab="+state.tab);
if(state.tab!=="goods"&&state.r)parts.push("r="+encodeURIComponent(state.r));
if(state.sort&&state.sort!==defaultSort(state.route))parts.push("sort="+encodeURIComponent(state.sort));
}else if(state.route==="collabs"){
if(state.p)parts.push("p="+encodeURIComponent(state.p));
if(state.y)parts.push("y="+encodeURIComponent(state.y));
if(state.q)parts.push("q="+encodeURIComponent(state.q));
if(state.sort&&state.sort!==defaultSort(state.route))parts.push("sort="+encodeURIComponent(state.sort));
}else if(state.route==="games"){
if(state.g)parts.push("g="+encodeURIComponent(state.g));
if(state.y)parts.push("y="+encodeURIComponent(state.y));
if(state.q)parts.push("q="+encodeURIComponent(state.q));
if(state.sort&&state.sort!==defaultSort(state.route))parts.push("sort="+encodeURIComponent(state.sort));
}
return(ROUTE_PATHS[state.route]||"/")+(parts.length?"?"+parts.join("&"):"");
}
function latestYear(){
var years=(stats.yearly||[])
.filter(function(r){return r.n;})
.map(function(r){return r.y;});
return String(years.length?years[years.length-1]:2026);
}
function yearRangeText(){
var ys=(meta.years||[]).slice().sort(function(a,b){return a-b;});
return ys.length?ys[0]+"-"+ys[ys.length-1]:"";
}
function applyYearRangeText(){
var el=document.querySelector('[data-i18n="footer.note"]');
var range=yearRangeText();
if(!el||!range)return;
el.textContent=el.textContent.replace(/20\d{2}\s*[–—-]\s*20\d{2}/,range);
}
function applyDataNotes(){
var c=meta.counts||{};
var range=meta.range||[];
var songCount=songTitleCount()||c.songs;
var values={
scope:{
from:range.length===2?fdate(range[0]):"—",to:range.length===2?fdate(range[1]):"—",updated:meta.generated?fdate(meta.generated):"—",},streams:{streams:num(c.streams),hours:num(c.hours)},
songs:{singing:num(c.songs),songs:num(songCount)},};
Object.keys(values).forEach(function(key){
var el=document.querySelector('[data-note="'+key+'"]');
if(el)el.textContent=t("notes."+key,values[key]);
});
}
function syncUrl(push){
var target=currentPath();
var current=location.pathname+location.search;
if(current===target)return;
try{
if(push)history.pushState(null,"",target);
else history.replaceState(null,"",target);
}catch(e){
location.href=target;
}
}
function navigateTo(route,search){
cancelPendingSearch();
remember();restorePoint=null;searchGroup="";searchLimit=20;
closeMenu();
setNav(false);
setFilterSheet(false,{restore:false});
setDataModal(false);
invalidateExport();
if(route==="annual"){
comparison=false;
annualCompareError=false;
samePeriod=null;
pair=yearsList.slice(-2);
}
if(route==="songs"||route==="events"||route==="collabs"||route==="games"){
listTagsExpanded=false;
listDesktopUi=Object.create(null);
}
if(route==="events")eventsTabSnapshots=Object.create(null);
Object.assign(state,parseQuery(String(search||"").replace(/^\?/,""),route));
syncUrl(true);
renderRoute();
window.scrollTo({top:0,behavior:"auto"});
}
function onDocumentClick(ev){
if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
var el=ev.target;
var a=el&&el.closest?el.closest("a[href]"):null;
if(!a)return;
if(a.target==="_blank"||a.hasAttribute("download"))return;
var href=a.getAttribute("href")||"";
if(href.charAt(0)!=="/"||href.charAt(1)==="/")return;
var url;
try{
url=new URL(a.href,location.href);
}catch(e){
return;
}
var route=routeFromPath(url.pathname);
if(!route)return;
ev.preventDefault();
if(route==="collabs"||route==="games")listRememberOrigin(route,url.search);
navigateTo(route,url.search);
if(route==="songs"&&a.hasAttribute("data-song-list")&&window.matchMedia("(max-width: 767px)").matches){
scrollToSongsList();
}
}
function setState(patch,opts){
var keys=patch?Object.keys(patch):[];
var onlyMore=keys.length===1&&keys[0]==="limit";

const switching=patch.route&&patch.route!==state.route;
const push=!!(switching||(opts&&opts.push));
if(push)remember();
Object.assign(state,patch||{});
syncUrl(push);
if(!switching&&LIST_ROUTES[state.route]&&listShellReady()){
refreshListRoute();
restorePendingFocus();
}else renderRoute();
if(opts&&opts.scroll!==false&&!onlyMore){
window.scrollTo({top:0,behavior:"auto"});
}
}
function navigate(route,patch){
cancelPendingSearch();
if(filterSheetOpen)setFilterSheet(false,{restore:false});
remember();
var next=Object.assign({},patch||{});
if(route!==state.route&&!("sort"in next))next.sort=defaultSort(route);
if(route!=="streams")next.w="";
else if(route!==state.route&&!("w"in next))next.w="";
next.route=route;
if(!("limit"in next))next.limit=60;
Object.assign(state,next,{find:""});
syncUrl(true);
renderRoute();
window.scrollTo({top:0,behavior:"auto"});
}
var DATA_ROUTES={
summary:["partners"],annual:["firsts","partners","games","songs","events","goods"],streams:["partners"],songs:["songs","partners"],events:["events","goods","partners"],collabs:["partners","songs","events"],
games:["games"],};
// Keep one promise per data file. Failed requests can be retried.
const dataWait=new Map(), loaded=new Set();
let yearIndex=null, songGroupCache=null, renderToken=0, streamsComplete=false;
function syncData(name){
 if(name==="songs"||name==="events")yearIndex=null;
 if(name==="songs")songGroupCache=null;
 partners=KZ.partners||partners;
 songs=KZ.songs||songs;
 events=KZ.events||events;
 goods=KZ.goods||goods;
 games=KZ.games||games;
 if(KZ.searchAliases)searchAliases=KZ.searchAliases;
 if(KZ.streams){streams=KZ.streams;prepareStreams(streams)}
 dataStamp++;
}
function loadData(name){
 if(dataWait.has(name))return dataWait.get(name);
 const request=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="/assets/data/"+name+".js?v="+ASSET_V;
  script.onload=resolve;
  script.onerror=()=>reject(new Error(name));
  document.body.appendChild(script);
 }).then(()=>{
  if(name.startsWith("streams-"))mergeStreamYear(name.slice(8));
  else syncData(name);
  loaded.add(name);
 }).catch(error=>{dataWait.delete(name);throw error});
 dataWait.set(name,request);
 return request;
}
function neededData(route){
 var need;
 if(route==="streams"&&state.ev)need=["partners","events","playlists"];
 else need=(DATA_ROUTES[route]||[]).slice();
 if(state.q&&SEARCH_ROUTES[route]&&need.indexOf("search-aliases")<0)need.push("search-aliases");
 return need;
}
function prepareStreams(rows){
 for(const s of rows){
  if(s._y)continue;
  s._y=s.d.slice(0,4);
  s._m=s.d.slice(5,7);
  streamSearchText(s);
 }
}
function mergeStreamYear(year){
 const rows=KZ.streamsYears?.[year];
 if(!rows)throw new Error("streams-"+year);
 if(!rows.length)return;
 prepareStreams(rows);
 if(!streams)streams=[];
 for(const row of rows)streams.push(row);
 viewCountsFlag=null;
 dataStamp++;
}
function loadStreamsYear(year){
 const key="streams-"+year;
 if(!dataWait.has(key)&&KZ.streamsYears?.[year]){
  mergeStreamYear(year);
  loaded.add(key);
  dataWait.set(key,Promise.resolve());
 }
 return loadData(key);
}
function streamsListStable(){
return!(state.av||state.q||state.y||state.m||state.c||state.t||state.w||state.p||state.ev)&&state.sort==="new";
}
function refreshStreamsCount(){
var total=streamsTotal();
var el=document.querySelector(".count-line");
if(el&&streams){
setCountLineHtml(countLineHtml(total,Math.min(state.limit,total),streamsMinutesForView()));
}
var more=document.querySelector('[data-act="more"]');
if(more&&streams){
var rest=total-Math.min(state.limit,total);
more.textContent=rest>0?t("loadmore",{n:num(rest)}):"";
if(rest<=0&&more.parentNode)more.parentNode.removeChild(more);
}
}
function streamsTotal(){
var m=window.KZ.streamsMeta||{};
return m.total||(streams?streams.length:0);
}
function streamsIndexMinutes(){
var m=window.KZ.streamsMeta||{};
return typeof m.minutes==="number"?m.minutes:null;
}
function streamListMinutes(list,cond){
cond=cond||state;
var sum=0;
for(var i=0;i<(list||[]).length;i++){
 const row=list[i];
  if(cond.c&&cond.p)sum+=(streamContentPartnerSeconds(row,cond.c,cond.p)||0)/60;
  else sum+=cond.c?(streamContentSeconds(row).get(cond.c)||0)/60:(Number(row.m)||0);
}
return sum;
}
function streamsMinutesForView(){
if(!hasFilters()){
var im=streamsIndexMinutes();
if(im!=null)return im;
}
return streamListMinutes(streamsFiltered());
}
function countTextParts(total,shown,minutes){
var sec=Math.round((Number(minutes)||0)*60);
var value;
if(sec>=3600){
value=num(Math.floor(sec/3600))+" "+t("unit.hours");
}else{
value=Math.floor(sec/60)+" "+t("unit.minutesShort")+" "+pad2(sec%60)+" "+t("unit.seconds");
}
var full=t(state.c?"count.streamsWithContentDuration":"count.streamsWithDuration",{
total:num(total),shown:num(shown),hours:value,
});
var sep=" ／ ";
var i=full.indexOf(sep);
return i<0?[full]:[full.slice(0,i),full.slice(i+sep.length)];
}
function countLineHtml(total,shown,minutes){
var parts=countTextParts(total,shown,minutes);
if(parts.length<2)return esc(parts[0]);
return '<span class="count-part">'+esc(parts[0])+'</span><span class="count-sep"> ／ </span><span class="count-part">'+esc(parts[1])+"</span>";
}
function streamsNeedsAll(){
return!streamsComplete&&(state.route==="streams"||state.route==="collabs"||state.route==="games");
}
async function ensureAllStreams(){
 if(streamsComplete)return;
 await ensureStreams();
 await Promise.all(KZ.streamsMeta.years.map(loadStreamsYear));
 streamsComplete=true;
}
// A new year can contain fewer rows than the first page. Only consecutive
// recent years count: an older shard may already be cached from a filter.
function missingStreamYear(limit){
 const index=KZ.streamsMeta;
 if(!index?.years?.length)return null;
 let remaining=Math.min(limit,index.total??limit);
 for(let i=index.years.length-1;i>=0&&remaining>0;i--){
  const year=index.years[i],rows=KZ.streamsYears?.[year];
  if(!rows||!loaded.has('streams-'+year))return year;
  remaining-=rows.length;
 }
 return null;
}
async function ensureStreams(limit=1){
 await loadData("streams");
 if(!KZ.streamsMeta?.years?.length)throw new Error("streams-meta");
 let year;
 while((year=missingStreamYear(limit))!=null)await loadStreamsYear(year);
}
function ensureStreamsForView(){
 const year=state.y;
 if(state.route!=="streams")return ensureAllStreams();
 if(state.ev)return ensureAllStreams();
 if(year&&yearsList.includes(year))return Promise.all([loadData("streams"),loadStreamsYear(year)]);
 if(hasFilters()||state.sort!=="new"||state.limit>60||restorePoint)return ensureAllStreams();
 return ensureStreams(state.limit);
}
function prefetchRest(){
["partners","games","songs","events","goods"].forEach(function(name){
loadData(name).catch(function(){});
});
}
function schedulePrefetch(){
var c=navigator.connection;
if(c&&(c.saveData||/2g/.test(c.effectiveType||"")))return;
var idle=window.requestIdleCallback;
var run=function(){
if(idle)idle(prefetchRest,{timeout:3000});
else prefetchRest();
};
setTimeout(run,state.route==="streams"?4000:2000);
}
function renderRoute(){
var token=++renderToken;
listOpSeq++;
const currentView=document.getElementById("view");
currentView.removeAttribute("data-ready");
currentView.setAttribute("aria-busy","true");
currentView.inert=lastRenderedRoute!==null&&lastRenderedRoute!==state.route;
 const jobs=neededData(state.route).filter(name=>!loaded.has(name)).map(name=>name==="search-aliases"?loadData(name).catch(function(){}):loadData(name));
if(state.route==="streams")jobs.push(ensureStreamsForView());
if((state.route==="collabs"&&state.p)||(state.route==="games"&&state.g))jobs.push(ensureAllStreams());
if(!jobs.length){render();return}
setViewBusy(currentView,true);
Promise.all(jobs).then(function(){
if(token!==renderToken)return;
render();
},function(){
if(token!==renderToken)return;
var view=document.getElementById("view");
if(view){
view.inert=false;
view.removeAttribute("aria-busy");
view.removeAttribute("data-loading");
view.innerHTML='<div class="empty"><p>'+esc(t("error.streams"))+"</p>"+'<button type="button" class="btn btn-ghost" data-act="retry">'+esc(t("error.retry"))+"</button></div>";
}
}
);
}
function prefetchRoute(route){
neededData(route).forEach(function(name){
loadData(name).catch(function(){});
});
if(route==="streams")ensureStreams().catch(function(){});
}
function renderChrome(){
if(document.querySelectorAll){
document.querySelectorAll("[data-nav]").forEach(function(a){
if(a.getAttribute("data-nav")===state.route)a.setAttribute("aria-current","page");
else a.removeAttribute("aria-current");
});
}
document.title=t("doc.title",{page:state.find?L("検索結果","搜索结果"):t("page."+state.route)});
}
var navState={open:false,lastFocus:null};
var filterSheetOpen=false;
var dataModalOpen=false;
var dataModalLastFocus=null;
var exportOpen=false;
var exportLastFocus=null;
var exportModes={};
var exportUrlsByMode={};
var exportMode="";
var exportYear="";
var exportBusy=false;
var pendingPosterSet=null;
var exportToken=0;
var exportKitWait=null;
function setNav(open){
var nav=document.getElementById("site-nav");
var toggle=document.getElementById("nav-toggle");
var scrim=document.getElementById("nav-scrim");
if(!nav||!toggle)return;
var next=!!open;
if(next===navState.open)return;
navState.open=next;
if(next){
navState.lastFocus=document.activeElement;
setFilterSheet(false,{restore:false});
setDataModal(false);
}
if(nav.classList)nav.classList.toggle("is-open",next);
if(scrim&&scrim.classList)scrim.classList.toggle("is-open",next);
if(document.body&&document.body.classList){
document.body.classList.toggle("is-nav-open",next);
}
toggle.innerHTML=ICON(next?"x":"menu");
toggle.setAttribute("aria-expanded",String(next));
toggle.setAttribute("data-i18n-aria",next?"nav.close":"nav.open");
toggle.setAttribute("aria-label",t(next?"nav.close":"nav.open"));
if(next){
var first=nav.querySelector?nav.querySelector("a"):null;
if(first&&first.focus)first.focus();
}else{
var back=navState.lastFocus;
navState.lastFocus=null;
if(back&&back.focus&&back!==document.body)back.focus();
}
}
function hoverable(){
try{
return!!(window.matchMedia&&window.matchMedia("(hover: hover) and (min-width: 1024px)").matches);
}catch(e){
return false;
}
}
function monthsForYear(y){
var h={};
(stats.monthly||[]).forEach(function(r){
if(y&&r.y!==Number(y))return;
h[r.m]=(h[r.m]||0)+r.n;
});
var out=[];
for(var i=1;i<=12;i++){
var n=h[i]||0;
if(!n)continue;
out.push({v:pad2(i),n:n});
}
return out;
}
function filterGroups(){
var groups=[];
if(state.route==="streams"){
var years=(meta.years||[]).map(function(y){
var h=0;
(stats.monthly||[]).forEach(function(r){
if(r.y===Number(y))h+=r.n;
});
return{v:String(y),n:h};
});
groups.push({act:"year",key:"y",label:t("filter.year"),items:years,sub:true});
groups.push({act:"month",key:"m",label:t("filter.month"),items:monthsForYear(state.y),pad:true});
 var soloMeta=(window.KZ.streamsMeta||{}).cats||{};
 var soloCount=soloMeta.solo&&soloMeta.solo.n||0;
 var partnerItems=[{v:SOLO_PARTNER,label:t("filter.solo"),n:soloCount}].concat(partners.slice(0,14).map(function(p){
 return{v:p.n,n:p.s};
 }));
 if(state.p&&!partnerItems.some(function(x){return x.v===state.p;})){
 partnerItems.splice(1,0,{v:state.p,n:0});
 }
groups.push({act:"partner",key:"p",label:t("filter.partner"),items:partnerItems});
// Counts include segmented content once per recording; do not reuse the
// primary-game aggregate, which deliberately has a different definition.
var contentCounts=(window.KZ.streamsMeta||{}).contents||{};
var contents=(stats.games||[]).slice(0,12).map(function(g){
return{v:g.name,n:contentCounts[g.name]||0};
});
if(state.c&&!contents.some(function(x){return x.v===state.c;})){
contents.unshift({v:state.c,n:contentCounts[state.c]||0});
}
groups.push({act:"content",key:"c",label:t("filter.content"),items:contents});
var av=stats.avail||{};
if((av.ok||0)+(av.private||0)+(av.deleted||0)>0){
groups.push({act:"avail",key:"av",label:t("filter.avail"),items:[
{v:"ok",n:av.ok||0,label:t("avail.ok")},
{v:"private",n:av.private||0,label:t("avail.private")},
{v:"deleted",n:av.deleted||0,label:t("avail.deleted")},
]});
}
return groups;
}
if(state.route==="songs"){
var songYearCount={};
songs.forEach(function(s){
var y=String(s.d||"").slice(0,4);
if(/^\d{4}$/.test(y))songYearCount[y]=(songYearCount[y]||0)+1;
});
var songYears=Object.keys(songYearCount)
.sort()
.reverse()
.map(function(k){return{v:k,n:songYearCount[k]};});
groups.push({act:"year",key:"y",label:t("filter.year"),items:songYears});
var kindCount={};
songs.forEach(function(s){
kindCount[s.k]=(kindCount[s.k]||0)+1;
});
var kinds=Object.keys(kindCount).map(function(k){
return{v:k,n:kindCount[k]};
});
groups.push({act:"kind",key:"c",label:t("filter.category"),items:kinds});
var unitCount={};
songs.forEach(function(s){
if(!s.e)return;
unitCount[s.e]=(unitCount[s.e]||0)+1;
});
var units=Object.keys(unitCount)
.sort(function(a,b){return unitCount[b]-unitCount[a];})
.slice(0,8)
.map(function(u){return{v:u,n:unitCount[u]};});
if(state.u&&!units.some(function(x){return x.v===state.u;}))units.unshift({v:state.u,n:0});
groups.push({act:"unit",key:"u",label:t("filter.unit"),items:units});
var noteCount={};
songs.forEach(function(s){
var note=s.n||"";
if(!note)return;
noteCount[note]=(noteCount[note]||0)+1;
});
var notes=Object.keys(noteCount)
.sort(function(a,b){return noteCount[b]-noteCount[a]||(a<b?-1:1);})
.map(function(k){return{v:k,n:noteCount[k]};});
if(state.n&&!notes.some(function(x){return x.v===state.n;})){
notes.unshift({v:state.n,n:0});
}
groups.push({act:"event",key:"n",label:t("filter.event"),items:notes});
var top=partners
.filter(function(p){return p.so>0;})
.sort(function(a,b){return b.so-a.so||b.s-a.s;})
.slice(0,10)
.map(function(p){
return{v:p.n,n:p.so};
});
if(state.p&&!top.some(function(x){return x.v===state.p;}))top.unshift({v:state.p,n:0});
groups.push({act:"partner",key:"p",label:t("filter.partner"),items:top});
return groups;
}
if(state.route==="events"){
if(state.tab!=="goods"){
var eventYearCount={};
events.forEach(function(e){
var y=String(e.date||e.dateText||"").slice(0,4);
if(/^\d{4}$/.test(y))eventYearCount[y]=(eventYearCount[y]||0)+1;
});
var eventYears=Object.keys(eventYearCount)
.sort()
.reverse()
.map(function(k){return{v:k,n:eventYearCount[k]};});
groups.push({act:"year",key:"y",label:t("filter.year"),items:eventYears});
var rc={};
events.forEach(function(e){
var rk=resultRank(e.result);
rc[rk]=(rc[rk]||0)+1;
});
var resultItems=RESULT_ORDER.filter(function(k){return rc[k];}).map(function(k){
return{v:k,n:rc[k],label:t("result."+k)};
});
groups.push({act:"result",key:"r",label:t("filter.result"),items:resultItems});
var cc={};
events.forEach(function(e){
if(!e.content)return;
cc[e.content]=(cc[e.content]||0)+1;
});
var contentItems=Object.keys(cc)
.sort(function(a,b){return cc[b]-cc[a]||(a<b?-1:1);})
.slice(0,14)
.map(function(k){return{v:k,n:cc[k]};});
if(state.c&&!contentItems.some(function(x){return x.v===state.c;})){
contentItems.unshift({v:state.c,n:0});
}
groups.push({act:"content",key:"c",label:t("filter.content"),items:contentItems});
var members=partners.slice(0,12).map(function(p){
return{v:p.n,n:p.ev||0};
});
if(state.p&&!members.some(function(x){return x.v===state.p;}))members.unshift({v:state.p,n:0});
groups.push({act:"partner",key:"p",label:t("filter.member"),items:members});
}else{
var goodsYearCount={};
goods.forEach(function(g){
var y=String(g.d||"").slice(0,4);
if(/^\d{4}$/.test(y))goodsYearCount[y]=(goodsYearCount[y]||0)+1;
});
var goodsYears=Object.keys(goodsYearCount)
.sort()
.reverse()
.map(function(k){return{v:k,n:goodsYearCount[k]};});
groups.push({act:"year",key:"y",label:t("filter.year"),items:goodsYears});
var gk={};
goods.forEach(function(g){
gk[g.k]=(gk[g.k]||0)+1;
});
var gItems=Object.keys(gk)
.sort(function(a,b){return gk[b]-gk[a];})
.map(function(k){return{v:k,n:gk[k]};});
groups.push({act:"kind",key:"c",label:t("filter.kind"),items:gItems});
}
return groups;
}
if(state.route==="collabs"){
var yc={};
partners.forEach(function(p){
var yset=new Set();
Object.keys(p.y||{}).forEach(function(k){yset.add(k);});
Object.keys(p.yp||{}).forEach(function(k){yset.add(k);});
yset.forEach(function(k){
var st=partnerYearStat(p,k);
if(st.s>0||st.h>0)yc[k]=(yc[k]||0)+1;
});
});
var ys=Object.keys(yc)
.sort()
.reverse()
.map(function(k){return{v:k,n:yc[k]};});
groups.push({act:"year",key:"y",label:t("filter.year"),items:ys});
var recent;
if(state.y){
recent=partners
.filter(function(p){var st=partnerYearStat(p,state.y);return st.s>0||st.h>0;})
.sort(function(a,b){return partnerYearStat(b,state.y).s-partnerYearStat(a,state.y).s;})
.slice(0,12)
.map(function(p){return{v:p.n,n:partnerYearStat(p,state.y).s};});
}else{
recent=partners
.filter(function(p){return p.f&&p.f>="2025-01-01";})
.slice(0,12)
.map(function(p){return{v:p.n,n:partnerTotal(p).s};});
}
groups.push({act:"partner",key:"p",label:t("filter.partner"),items:recent});
return groups;
}
if(state.route==="games"){
var gy={};
games.forEach(function(g){
Object.keys(g.y||{}).forEach(function(k){
if(g.y[k]&&g.y[k][0])gy[k]=(gy[k]||0)+1;
});
});
var gys=Object.keys(gy)
.sort()
.reverse()
.map(function(k){return{v:k,n:gy[k]};});
groups.push({act:"year",key:"y",label:t("filter.year"),items:gys});
return groups;
}
return groups;
}
function filterValueLabel(group){
var v=state[group.key]||"";
if(!v)return"";
if(group.act==="year")return String(v);
if(group.act==="month")return t("filter.monthValue",{m:Number(v)});
if(group.act==="type")return t("type."+v);
if(group.act==="avail")return t("avail."+v);
if(group.act==="result")return t("result."+v);
if(group.act==="partner")return partnerFilterLabel(v);
return v;
}
function optionHtml(group,item){
var selected=String(state[group.key]||"")===String(item.v);
var label=item.label!=null?item.label:item.v;
if(group.pad&&item.v)label=String(Number(item.v));
var hasSub=!!(group.sub&&item.v);
return('<button type="button" class="fopt" data-act="'+group.act+'" data-k="'+group.key+'" data-v="'+esc(item.v)+'"'+(group.act==="year"?' data-y="'+esc(item.v)+'"':"")+
(group.act==="month"?' data-m="'+esc(item.v)+'" data-y="'+esc(state.y)+'"':"")+(hasSub?' data-sub="1"':"")+' aria-pressed="'+selected+'">'+'<span class="fopt-label">'+esc(String(label))+"</span>"+
(hasSub?'<span class="chev is-right">'+ICON("chevron-down")+"</span>":"")+(item.n?'<span class="n" aria-hidden="true">'+num(item.n)+"</span>":"")+"</button>"
);
}
function groupHtml(group,idx){
var id="fp-"+group.key+"-"+idx;
var val=filterValueLabel(group);
var items=[{v:"",label:t("filter.all"),n:0}].concat(group.items);
return('<div class="filter" data-fg="'+idx+'" data-key="'+group.key+'">'+'<button type="button" class="filter-btn" aria-expanded="false" aria-controls="'+id+'">'+'<span class="f-label">'+esc(group.label)+"</span>"+
(val?'<span class="filter-val">'+esc(val)+"</span>":"")+'<span class="chev">'+ICON("chevron-down")+"</span></button>"+'<div class="filter-panel" id="'+id+'" role="group" aria-label="'+esc(group.label)+'" hidden>'+
items.map(function(item){return optionHtml(group,item);}).join("")+"</div>"+'<div class="filter-sub" role="group" aria-label="'+esc(t("filter.month"))+'" hidden></div>'+"</div>"
);
}
function sheetOptionHtml(group,item){
var selected=String(state[group.key]||"")===String(item.v);
var label=item.label!=null?item.label:item.v;
if(group.pad&&item.v)label=String(Number(item.v));
return('<button type="button" class="fopt" data-act="'+group.act+'" data-k="'+group.key+'" data-v="'+esc(item.v)+'"'+(group.act==="year"?' data-y="'+esc(item.v)+'"':"")+
(group.act==="month"?' data-m="'+esc(item.v)+'" data-y="'+esc(state.y)+'"':"")+' aria-pressed="'+selected+'">'+'<span class="fopt-label">'+esc(String(label))+"</span>"+
(item.n?'<span class="n" aria-hidden="true">'+num(item.n)+"</span>":"")+"</button>"
);
}
function sheetGroupHtml(group){
var items=[{v:"",label:t("filter.all"),n:0}].concat(group.items);
return('<section class="filter-sheet-group" data-key="'+group.key+'">'+'<h3 class="filter-sheet-label">'+esc(group.label)+"</h3>"+'<div class="filter-sheet-opts">'+
items.map(function(item){return sheetOptionHtml(group,item);}).join("")+"</div></section>"
);
}
function setFilterSheet(open,opts){
opts=opts||{};
var sheet=document.getElementById("filter-sheet");
if(!sheet)return;
var next=!!open;
if(next===filterSheetOpen)return;
var isStreams=state.route==="streams";
var isList=isListDraftRoute(state.route);
var usesDraft=isStreams||isList;
var wasOpen=filterSheetOpen;
if(next){
if(isList&&searchDirty)commitListSearchInput();
setNav(false);
setDataModal(false);
setExportModal(false);
}
if(!next&&wasOpen){
if(isStreams)discardStreamsDraft();
else if(isList)discardListDraft();
}
filterSheetOpen=next;
sheet.hidden=!next;
if(document.body&&document.body.classList){
document.body.classList.toggle("is-filter-open",next);
}
var trigger=document.getElementById("filter-open");
if(trigger)trigger.setAttribute("aria-expanded",String(next));
if(next){
syncFilterSheetChrome();
if(usesDraft){
filterSheetReturnFocus=document.activeElement;
filterSheetScrollY=window.pageYOffset||document.documentElement.scrollTop||0;
filterSheetRoute=state.route;
if(isStreams)openStreamsDraft();
else openListDraft();
var first=sheet.querySelector('[data-act="filtersheet-cancel"]')||document.getElementById("filter-close");
if(first&&first.focus)first.focus({preventScroll:true});
}else{
var close=document.getElementById("filter-close");
if(close&&close.focus)close.focus();
}
}else{
var restore=opts.restore!==false;
if(usesDraft&&wasOpen){
var back=filterSheetReturnFocus;
filterSheetReturnFocus=null;
if(restore){
if(back&&back.isConnected&&back.focus)back.focus({preventScroll:true});
var oldScroll=filterSheetScrollY;
var openRoute=filterSheetRoute;
var restoreScroll=function(){
if(state.route===openRoute&&!filterSheetOpen)window.scrollTo({top:oldScroll,behavior:"auto"});
};
if(typeof requestAnimationFrame==="function")requestAnimationFrame(restoreScroll);
else restoreScroll();
}
}else if(trigger&&trigger.focus&&trigger.offsetParent!==null){
trigger.focus();
}
}
}
function dataTableMarkup(kind){
if(kind==="trend")return trendTableHtml();
if(kind==="daily")return dailyTableHtml(state.heatYear||latestYear());
if(kind==="subs")return subsTableHtml();
return"";
}
function dataTableTitle(kind){
if(kind==="trend")return t("table.trend");
if(kind==="daily")return t("table.daily");
if(kind==="subs")return t("table.subs");
return"";
}
function setDataModal(open,kind,trigger){
var modal=document.getElementById("data-modal");
var body=document.getElementById("data-modal-body");
var title=document.getElementById("data-modal-title");
var close=document.getElementById("data-modal-close");
if(!modal||!body||!title)return;
var next=!!open;
if(!next&&!dataModalOpen)return;
if(next){
dataModalLastFocus=trigger||document.activeElement;
setNav(false);
setFilterSheet(false,{restore:false});
setExportModal(false);
body.innerHTML=dataTableMarkup(kind);
title.textContent=dataTableTitle(kind);
modal.hidden=false;
dataModalOpen=true;
if(document.body&&document.body.classList)document.body.classList.add("is-data-open");
if(close&&close.focus)close.focus();
}else{
modal.hidden=true;
dataModalOpen=false;
body.innerHTML="";
body.scrollTop=0;
if(document.body&&document.body.classList)document.body.classList.remove("is-data-open");
if(dataModalLastFocus&&dataModalLastFocus.focus&&dataModalLastFocus!==document.body&&document.contains(dataModalLastFocus)
){
dataModalLastFocus.focus();
}
dataModalLastFocus=null;
}
}
function setExportStatus(text){
var el=document.querySelector(".annual-export-status");
if(el)el.textContent=text||"";
}
function loadScript(src){
return new Promise(function(resolve,reject){
var s=document.createElement("script");
s.src=src;
s.onload=function(){resolve();};
s.onerror=function(){reject(new Error(src));};
document.body.appendChild(s);
});
}
function loadExportKit(){
if(window.KZPoster&&window.snapdom)return Promise.resolve(window.KZPoster);
if(exportKitWait)return exportKitWait;
exportKitWait=loadScript("/assets/js/vendor/snapdom-3.9.0.js?v="+ASSET_V)
.then(function(){return loadScript("/assets/js/poster.js?v="+ASSET_V);})
.then(function(){
if(!window.KZPoster||!window.snapdom)throw new Error("export-kit");
return window.KZPoster;
});
exportKitWait.catch(function(){exportKitWait=null;});
return exportKitWait;
}
function posterCanShare(blob,filename){
try{
if(!navigator.canShare||!navigator.share||typeof File==="undefined")return false;
return navigator.canShare({files:[new File([blob],filename,{type:"image/png"})]});
}catch(e){
return false;
}
}
function revokeExportUrls(){
Object.keys(exportUrlsByMode).forEach(function(mode){
var urls=exportUrlsByMode[mode]||[];
for(var i=0;i<urls.length;i++)URL.revokeObjectURL(urls[i]);
});
exportUrlsByMode={};
}
function exportPack(){
return exportModes[exportMode]||{blobs:[],filenames:[]};
}
function exportUrls(){
return exportUrlsByMode[exportMode]||[];
}
function renderExportContent(){
var img=document.getElementById("export-image");
var gallery=document.getElementById("export-gallery");
var save=document.getElementById("export-save");
var saveAll=document.getElementById("export-save-all");
var share=document.getElementById("export-share");
var title=document.getElementById("export-modal-title");
var hint=document.getElementById("export-hint");
var tabs=document.getElementById("export-tabs");
if(!img||!save)return;
var isSet=exportMode==="set";
var pack=exportPack();
var urls=exportUrls();
if(tabs){
var tabButtons=tabs.querySelectorAll('[data-act="export-tab"]');
for(var i=0;i<tabButtons.length;i++){
var on=tabButtons[i].getAttribute("data-v")===exportMode;
tabButtons[i].setAttribute("aria-pressed",String(on));
tabButtons[i].classList.toggle("is-on",on);
}
}
if(gallery){
gallery.hidden=!isSet;
gallery.innerHTML=isSet
?urls.map(function(url,i){
return'<img class="export-image" src="'+url+'" alt="'+esc(t("annual.exportAlt",{year:exportYear}))+" "+(i+1)+'" loading="eager">';
}).join("")
:"";
}
img.hidden=isSet;
if(!isSet){
img.src=urls[0]||"";
img.alt=t("annual.exportAlt",{year:exportYear});
}else{
img.removeAttribute("src");
img.alt="";
}
if(title)title.textContent=isSet
?t("annual.exportSetTitle",{year:exportYear})
:t("annual.exportTitle",{year:exportYear});
if(hint)hint.textContent=isSet?t("annual.exportSetHint"):t("annual.exportHint");
save.hidden=isSet;
if(!isSet){
save.href=urls[0]||"#";
save.setAttribute("download",pack.filenames[0]||"kuzuha-annual.png");
save.textContent=t("annual.exportSave");
}
if(saveAll){
saveAll.hidden=!isSet;
saveAll.textContent=t("annual.exportSaveAll");
}
if(share){
share.hidden=isSet||!posterCanShare(pack.blobs[0],pack.filenames[0]);
share.textContent=t("annual.exportShare");
}
}
function setExportModal(open,payload){
var modal=document.getElementById("export-modal");
var img=document.getElementById("export-image");
var save=document.getElementById("export-save");
var close=document.getElementById("export-modal-close");
if(!modal||!img||!save)return;
var next=!!open;
if(!next&&!exportOpen)return;
if(next){
exportLastFocus=payload.trigger||document.activeElement;
setNav(false);
setFilterSheet(false,{restore:false});
setDataModal(false);
revokeExportUrls();
exportModes=payload.modes||{};
pendingPosterSet=payload.setRequest;
exportYear=String(payload.year);
Object.keys(exportModes).forEach(function(mode){
exportUrlsByMode[mode]=(exportModes[mode].blobs||[]).map(function(blob){return URL.createObjectURL(blob);});
});
exportMode=exportModes.long?"long":Object.keys(exportModes)[0]||"long";
var tabLong=document.querySelector('#export-tabs [data-v="long"]');
var tabSet=document.querySelector('#export-tabs [data-v="set"]');
var tabs=document.getElementById("export-tabs");
if(tabLong)tabLong.textContent=t("annual.exportTabLong");
if(tabSet){tabSet.removeAttribute("aria-busy");tabSet.textContent=t("annual.exportTabSet");}
if(tabs)tabs.setAttribute("aria-label",t("annual.exportTabs"));
renderExportContent();
modal.hidden=false;
exportOpen=true;
if(document.body&&document.body.classList)document.body.classList.add("is-export-open");
if(close&&close.focus)close.focus();
}else{
modal.hidden=true;
exportOpen=false;
pendingPosterSet=null;
img.removeAttribute("src");
img.alt="";
var gallery=document.getElementById("export-gallery");
if(gallery){
gallery.innerHTML="";
gallery.hidden=true;
}
revokeExportUrls();
exportModes={};
exportMode="";
if(document.body&&document.body.classList)document.body.classList.remove("is-export-open");
if(exportLastFocus&&exportLastFocus.focus&&document.contains(exportLastFocus))exportLastFocus.focus();
else{
var b=document.querySelector('[data-act="annualexport"]');
if(b&&b.focus)b.focus();
}
exportLastFocus=null;
}
}
async function switchExportMode(mode){
// A long poster is useful on its own. Only rasterize the other five images on demand.
if(mode==="set"&&!exportModes.set&&pendingPosterSet){
const request=pendingPosterSet;
if(request.busy)return;
const tab=document.querySelector('#export-tabs [data-v="set"]');
request.busy=true;
tab.setAttribute("aria-busy","true");
tab.textContent=t("annual.exporting");
try{
const {blobs}=await request.kit.renderSet(request.model);
if(pendingPosterSet!==request||!exportOpen)return;
exportModes.set={blobs,filenames:blobs.map((_,i)=>setFilename(request.model,i))};
exportUrlsByMode.set=blobs.map(blob=>URL.createObjectURL(blob));
}catch(error){
if(pendingPosterSet===request)$("export-hint").textContent=t("annual.exportError");
return;
}finally{
request.busy=false;
if(pendingPosterSet===request){
tab.removeAttribute("aria-busy");
tab.textContent=t("annual.exportTabSet");
}
}
}
if(!exportModes[mode]||mode===exportMode)return;
exportMode=mode;
renderExportContent();
var body=document.querySelector(".export-modal-body");
if(body)body.scrollTop=0;
}
function saveAllPosters(){
var pack=exportPack();
var urls=exportUrls();
if(exportMode!=="set"||!urls.length)return;
for(var i=0;i<urls.length;i++){
var a=document.createElement("a");
a.href=urls[i];
a.download=pack.filenames[i]||"kuzuha-annual-set-"+(i+1)+".png";
document.body.appendChild(a);
a.click();
a.remove();
}
}
function sharePoster(){
var pack=exportPack();
if(!pack.blobs.length||typeof File==="undefined")return;
try{
var file=new File([pack.blobs[0]],pack.filenames[0],{type:"image/png"});
if(!navigator.canShare||!navigator.canShare({files:[file]}))return;
navigator.share({files:[file],title:t("annual.exportTitle",{year:exportYear})}).catch(function(){});
}catch(e){}
}
function invalidateExport(){
exportToken+=1;
exportBusy=false;
setExportModal(false);
}
function setFilename(model,index){
var base="kuzuha-annual-"+model.year+"-"+(I18N&&I18N.lang==="zh"?"zh":"ja");
if(index<4)return base+"-set-"+(index+1)+".png";
return base+"-timeline.png";
}
function runExport(btn){
if(exportBusy)return;
var year=annualSelectedYear();
var d=year?annualData(year):null;
if(!d)return;
exportBusy=true;
var token=++exportToken;
setExportStatus("");
if(btn){
btn.disabled=true;
btn.setAttribute("aria-busy","true");
btn.textContent=t("annual.exporting");
}
var model;
try{
model=posterModel(d);
}catch(e){
exportBusy=false;
if(btn){
btn.disabled=false;
btn.removeAttribute("aria-busy");
btn.textContent=t("annual.exportOpen");
}
setExportStatus(t("annual.exportError"));
return;
}
loadExportKit()
.then(function(P){
return P.render(model).then(function(longRes){
return{
modes:{long:{blobs:[longRes.blob],filenames:[model.filename]}},
setRequest:{kit:P,model:model,busy:false},
year:year,
trigger:btn
};
});
})
.then(function(payload){
if(token!==exportToken||state.route!=="annual"||annualSelectedYear()!==year)return;
setExportModal(true,payload);
})
.catch(function(){
if(token===exportToken)setExportStatus(t("annual.exportError"));
})
.then(function(){
if(token!==exportToken)return;
exportBusy=false;
if(btn&&btn.isConnected){
btn.disabled=false;
btn.removeAttribute("aria-busy");
btn.textContent=t("annual.exportOpen");
}
});
}
function exportAnnual(btn){
runExport(btn);
}
var filtersSig="";
function filterCondSummary(){
var entries=[];
if(state.y)entries.push(t("filter.yearValue",{y:state.y}));
if(state.m)entries.push(t("filter.monthValue",{m:Number(state.m)}));
if(state.p)entries.push(partnerFilterLabel(state.p));
if(state.c)entries.push(state.c);
if(state.w)entries.push(t("filter.window")+" "+t("type."+state.w));
var types=parseTypes(state.t);
if(types.length)entries.push(t("filter.typeCount",{n:types.length}));
if(state.r)entries.push(t("result."+state.r));
if(state.u)entries.push(state.u);
if(state.n)entries.push(state.n);
if(state.av)entries.push(t("avail."+state.av));
if(state.ev){
var ev=eventById(state.ev);
entries.push(t("streams.event")+" "+(ev?ev.name:state.ev));
}
if(!entries.length)return"";
var sep=" · ";
var full=entries.join(sep);
var width=0;
for(var i=0;i<full.length;i++)width+=full.charCodeAt(i)>255?2:1;
if(full.length>18||width>22){
if(entries.length>1){
if(state.y)return t("filter.yearValue",{y:state.y})+sep+t("filter.moreGroups",{n:entries.length-1});
return entries[0]+sep+t("filter.moreGroups",{n:entries.length-1});
}
}
return full;
}
function renderFilters(){
 const bar=document.getElementById("filter-bar");
 if(!bar)return;
 closeMenu();
 if(state.route==="streams"){
  bar.hidden=true;
  bar.replaceChildren();
  filtersSig="";
  if(!filterSheetOpen)syncFilterSheetChrome();
  syncStreamsControls();
  return;
 }
 syncFilterSheetChrome();
 if(!LIST_ROUTES[state.route]){
  bar.hidden=true;
  bar.replaceChildren();
  filtersSig="";
  setFilterSheet(false,{restore:false});
  return;
 }
 bar.hidden=true;
 bar.replaceChildren();
 filtersSig="";
 var view=document.getElementById("view");
 if(view&&lastRenderedRoute===state.route)syncListFilterChrome(view);
 return;
}
var menu={el:null,sub:null,subItem:null,anchor:null,openT:0,closeT:0,subT:0};
function clearTimers(){
clearTimeout(menu.openT);
clearTimeout(menu.closeT);
clearTimeout(menu.subT);
menu.openT=0;
menu.closeT=0;
menu.subT=0;
}
function closeMenu(){
clearTimers();
if(menu.el){
var btn=menu.el.querySelector(".filter-btn");
var panel=menu.el.querySelector(".filter-panel");
var sub=menu.el.querySelector(".filter-sub");
if(btn)btn.setAttribute("aria-expanded","false");
if(panel)panel.hidden=true;
if(sub){
sub.hidden=true;
sub.innerHTML="";
}
menu.el.classList.remove("is-open");
}
menu.el=null;
menu.sub=null;
menu.subItem=null;
menu.anchor=null;
}
function openMenu(el,anchor){
if(menu.el&&menu.el!==el)closeMenu();
clearTimers();
var btn=el.querySelector(".filter-btn");
var panel=el.querySelector(".filter-panel");
if(!btn||!panel)return;
menu.el=el;
btn.setAttribute("aria-expanded","true");
panel.hidden=false;
el.classList.add("is-open");
if(anchor)menu.anchor={x:anchor.x,y:anchor.y};
}
function positionSub(sub,panel){
var left=248;
sub.style.left=left+"px";
sub.style.top="8px";
try{
if(panel&&panel.getBoundingClientRect){
var pr=panel.getBoundingClientRect();
if(pr.width)left=pr.width+8;
}
sub.style.left=left+"px";
if(sub.getBoundingClientRect&&window.innerWidth){
var sr=sub.getBoundingClientRect();
if(sr.width&&sr.right>window.innerWidth-16)sub.style.left=-sr.width-8+"px";
}
}catch(e){}
}
function openSub(item,anchor){
if(!menu.el||!item)return;
var sub=menu.el.querySelector(".filter-sub");
if(!sub)return;
var y=item.getAttribute("data-y")||state.y||"";
var months=monthsForYear(y);
sub.innerHTML='<button type="button" class="fopt" data-act="month" data-y="'+esc(y)+'" data-m="" aria-pressed="false">'+'<span class="fopt-label">'+esc(t("filter.all"))+"</span></button>"+months
.map(function(m){
var selected=state.y===y&&state.m===m.v;
return('<button type="button" class="fopt" data-act="month" data-y="'+esc(y)+'" data-m="'+m.v+'" aria-pressed="'+selected+'"><span class="fopt-label">'+Number(m.v)+"月"+
'</span><span class="n">'+num(m.n)+"</span></button>"
);
})
.join("");
sub.hidden=false;
positionSub(sub,menu.el.querySelector(".filter-panel"));
menu.sub=sub;
menu.subItem=item;
if(anchor)menu.anchor={x:anchor.x,y:anchor.y};
}
function closeSub(){
if(!menu.el)return;
var sub=menu.el.querySelector(".filter-sub");
if(sub){
sub.hidden=true;
sub.innerHTML="";
}
menu.sub=null;
menu.subItem=null;
}
function pointInTriangle(px,py,ax,ay,bx,by,cx,cy){
function sign(x1,y1,x2,y2,x3,y3){
return(x1-x3)*(y2-y3)-(x2-x3)*(y1-y3);
}
var d1=sign(px,py,ax,ay,bx,by);
var d2=sign(px,py,bx,by,cx,cy);
var d3=sign(px,py,cx,cy,ax,ay);
var hasNeg=d1<0||d2<0||d3<0;
var hasPos=d1>0||d2>0||d3>0;
return!(hasNeg&&hasPos);
}
function inSafeTriangle(px,py){
if(!menu.sub||!menu.anchor||menu.sub.hidden)return false;
var r;
try{
r=menu.sub.getBoundingClientRect();
}catch(e){
return false;
}
if(!r||!r.width)return false;
return pointInTriangle(px,py,menu.anchor.x,menu.anchor.y,r.left,r.top,r.left,r.bottom);
}
window.KZMenu={pointInTriangle:pointInTriangle,inSafeTriangle:inSafeTriangle};
function scheduleClose(){
clearTimeout(menu.closeT);
menu.closeT=setTimeout(function(){
menu.closeT=0;
closeMenu();
},250);
}
function cancelClose(){
clearTimeout(menu.closeT);
menu.closeT=0;
}
function bindFilterMenus(){
var bar=document.getElementById("filter-bar");
if(!bar)return;
bar.addEventListener("click",function(ev){
var btn=ev.target.closest(".filter-btn");
if(!btn)return;
ev.preventDefault();
var el=btn.closest(".filter");
if(menu.el===el)closeMenu();
else openMenu(el,{x:ev.clientX,y:ev.clientY});
});
bar.addEventListener("pointerover",function(ev){
if(!hoverable()||!menu.el)return;
var item=ev.target.closest(".fopt[data-sub]");
if(!item||item===menu.subItem)return;
var x=ev.clientX;
var y=ev.clientY;
clearTimeout(menu.subT);
menu.subT=setTimeout(function(){
if(!menu.el)return;
openSub(item,{x:x,y:y});
},120);
});
bar.addEventListener("pointermove",function(ev){
if(!menu.sub||!menu.anchor||!hoverable())return;
if(ev.target.closest&&ev.target.closest(".filter-sub"))cancelClose();
var item=ev.target.closest(".fopt[data-sub]");
if(item&&menu.el)menu.anchor={x:ev.clientX,y:ev.clientY};
});
bar.addEventListener("pointerout",function(ev){
if(!hoverable()||!menu.el)return;
var el=menu.el;
var to=ev.relatedTarget;
if(to&&el.contains(to))return;
if(to&&to.closest&&to.closest(".filter")===el)return;
scheduleClose();
});
document.addEventListener("pointermove",function(ev){
if(!menu.closeT)return;
if(inSafeTriangle(ev.clientX,ev.clientY)){
cancelClose();
return;
}
var target=ev.target;
var inside=(target.closest&&target.closest(".filter")===menu.el)||(target.closest&&target.closest(".filter-sub"));
if(inside)cancelClose();
});
document.addEventListener("click",function(ev){
if(!menu.el)return;
if(ev.target.closest&&(ev.target.closest("#filter-bar")||ev.target.closest("#streams-filter-bar")||ev.target.closest("#list-filter-bar")))return;
closeMenu();
});
document.addEventListener("keydown",function(ev){
if(!menu.el)return;
var active=document.activeElement;
if(!active||!menu.el.contains(active))return;
var panel=menu.el.querySelector(".filter-panel");
var sub=menu.el.querySelector(".filter-sub");
var options=panel?Array.prototype.slice.call(panel.querySelectorAll(".fopt")):[];
var subOptions=sub&&!sub.hidden?Array.prototype.slice.call(sub.querySelectorAll(".fopt")):[];
if(ev.key==="Escape"){
ev.preventDefault();
var btn=menu.el.querySelector(".filter-btn");
closeMenu();
if(btn&&btn.focus)btn.focus();
return;
}
if(ev.key==="ArrowDown"||ev.key==="ArrowUp"){
if(active&&active.tagName==="INPUT")return;
var pool=subOptions.length&&sub.contains(active)?subOptions:options;
if(!pool.length)return;
ev.preventDefault();
var i=pool.indexOf(active);
var next=ev.key==="ArrowDown"?(i+1)%pool.length:i<=0?pool.length-1:i-1;
pool[next].focus();
return;
}
if(ev.key==="ArrowRight"){
var cur=active.closest?active.closest(".fopt[data-sub]"):null;
if(!cur)return;
ev.preventDefault();
openSub(cur,{x:0,y:0});
var first=menu.el.querySelector(".filter-sub .fopt");
if(first&&first.focus)first.focus();
return;
}
if(ev.key==="ArrowLeft"){
if(!sub||sub.hidden)return;
ev.preventDefault();
var item=menu.subItem;
closeSub();
if(item&&item.focus)item.focus();
}
});
document.addEventListener("keydown",function(ev){
if(!filterSheetOpen)return;
if(ev.key==="Escape"){
ev.preventDefault();
setFilterSheet(false);
return;
}
if(ev.key!=="Tab")return;
var sheet=document.getElementById("filter-sheet");
if(!sheet)return;
var focusables=sheet.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
);
if(!focusables.length)return;
var first=focusables[0];
var last=focusables[focusables.length-1];
if(ev.shiftKey&&document.activeElement===first){
ev.preventDefault();
last.focus();
}else if(!ev.shiftKey&&document.activeElement===last){
ev.preventDefault();
first.focus();
}
});
window.addEventListener("resize",function(){
if(filterSheetOpen&&window.innerWidth>=768)setFilterSheet(false,{restore:false});
});
document.addEventListener("keydown",function(ev){
if(!dataModalOpen)return;
if(ev.key==="Escape"){
ev.preventDefault();
setDataModal(false);
return;
}
if(ev.key!=="Tab")return;
var modal=document.getElementById("data-modal");
if(!modal)return;
var focusables=modal.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
);
if(!focusables.length)return;
var first=focusables[0];
var last=focusables[focusables.length-1];
if(ev.shiftKey&&document.activeElement===first){
ev.preventDefault();
last.focus();
}else if(!ev.shiftKey&&document.activeElement===last){
ev.preventDefault();
first.focus();
}
});
document.addEventListener("keydown",function(ev){
if(!exportOpen)return;
if(ev.key==="Escape"){
ev.preventDefault();
setExportModal(false);
return;
}
if(ev.key!=="Tab")return;
var modal=document.getElementById("export-modal");
if(!modal)return;
var focusables=modal.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
if(!focusables.length)return;
var first=focusables[0];
var last=focusables[focusables.length-1];
if(ev.shiftKey&&document.activeElement===first){
ev.preventDefault();
last.focus();
}else if(!ev.shiftKey&&document.activeElement===last){
ev.preventDefault();
first.focus();
}
});
}
function sortStreams(out){
// streamsFiltered always returns a new array.
if(state.sort==="old")out.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0;});
else if(state.sort==="dur")out.sort(function(a,b){return(b.m||0)-(a.m||0);});
else if(state.sort==="views"){
out.sort(function(a,b){
var av=typeof a.vw==="number"?a.vw:-1;
var bv=typeof b.vw==="number"?b.vw:-1;
if(av!==bv)return bv-av;
if(a.d!==b.d)return a.d>b.d?-1:1;
return a.i<b.i?-1:a.i>b.i?1:0;
});
}else out.sort(function(a,b){return a.d>b.d?-1:a.d<b.d?1:0;});
return out;
}
var viewCountsFlag=null;
function hasViewCounts(){
 return viewCountsFlag??=(streams||[]).some(s=>typeof s.vw==="number");
}
var searchContextQ=null,searchContextIndex=null,searchContextValue=null;
function normalizeSearchText(v){
 var s=String(v==null?"":v).normalize("NFKC").toLowerCase();
 s=s.replace(/[\u30a1-\u30f6]/g,function(ch){return String.fromCharCode(ch.charCodeAt(0)-0x60);});
 return s.replace(/\s+/g," ").trim();
}
function normalizeSearchKey(v){
 return normalizeSearchText(v)
 .replace(/[āīūēōâîûêô]/g,function(ch){return({ā:"a",ī:"i",ū:"u",ē:"e",ō:"o",â:"a",î:"i",û:"u",ê:"e",ô:"o"})[ch]||ch;})
 .replace(/[\s\u3000・･·\-_\/\\:：!！?？'’"“”.,，。、]/g,"");
}
function searchSetHas(set,key){
 return !!set&&Object.prototype.hasOwnProperty.call(set,key);
}
function searchIdsToSet(ids,entities,kind){
 var out=Object.create(null),any=false;
 for(var id in ids){
  var e=entities[id];
  if(e&&e[0]===kind){out[e[1]]=1;any=true;}
 }
 return any?out:null;
}
function searchAliasCanonicalSet(kind,keyQ){
 if(!keyQ||!searchAliases||!searchAliases.entities)return null;
 var entities=searchAliases.entities, exact=searchAliases.exact||{};
 var ids=Object.create(null);
 var exactList=exact[keyQ];
 if(exactList){
  for(var i=0;i<exactList.length;i++){
   var eid=exactList[i],ent=entities[eid];
   if(ent&&ent[0]===kind)ids[eid]=1;
  }
 }
 if(keyQ.length>=2&&searchAliases.grams&&searchAliases.aliases){
  var lists=[],complete=true;
  for(var g=0;g<keyQ.length-1;g++){
   var gram=keyQ.slice(g,g+2),list=searchAliases.grams[gram];
   if(!list){complete=false;break;}
   lists.push(list);
  }
  if(complete&&lists.length){
   var best=lists[0];
   for(var b=1;b<lists.length;b++)if(lists[b].length<best.length)best=lists[b];
   var aliasRows=searchAliases.aliases;
   for(var k=0;k<best.length;k++){
    var id=best[k];
    if(ids[id])continue;
    var row=entities[id];
    if(!row||row[0]!==kind)continue;
    var keys=aliasRows[id]||[];
    for(var n=0;n<keys.length;n++){
     if(keys[n].length>=2&&keys[n].indexOf(keyQ)>=0){ids[id]=1;break;}
    }
   }
  }
 }
 return searchIdsToSet(ids,entities,kind);
}
function searchContext(q){
 var raw=String(q==null?"":q);
 if(searchContextValue&&searchContextQ===raw&&searchContextIndex===searchAliases)return searchContextValue;
 var textQ=normalizeSearchText(raw),keyQ=normalizeSearchKey(raw);
 var ctx={q:raw,textQ:textQ,keyQ:keyQ,partners:null,games:null};
 if(keyQ&&searchAliases){
  ctx.partners=searchAliasCanonicalSet("p",keyQ);
  ctx.games=searchAliasCanonicalSet("g",keyQ);
 }
 searchContextQ=raw;searchContextIndex=searchAliases;searchContextValue=ctx;
 return ctx;
}
function partnerSearchText(p){
 if(p._sq==null)p._sq=normalizeSearchText(p.n);
 return p._sq;
}
function gameSearchText(g){
 if(g._sq==null)g._sq=normalizeSearchText(g.n);
 return g._sq;
}
function eventSearchText(e){
 if(e._sq==null)e._sq=normalizeSearchText(e.name+" "+e.content+" "+e.team+" "+e.members.join(" "));
 return e._sq;
}
function songSearchText(s){
 if(s._sq==null)s._sq=normalizeSearchText(s.t+" "+s.e+" "+(s.n||"")+" "+s.r.join(" "));
 return s._sq;
}
function goodsSearchText(g){
 if(g._sq==null)g._sq=normalizeSearchText(g.t+" "+g.k+" "+g.n);
 return g._sq;
}
function streamSearchText(s){
 if(s._q==null){
  const parts=(s.g||[]).map(part=>part.c).join(" ");
  s._q=normalizeSearchText(s.t+" "+s.c+" "+s.r.join(" ")+" "+s.e+(s.a?" 案件":"")+" "+parts);
 }
 return s._q;
}
function searchCanonicalField(value,set){
 if(!set||!value)return false;
 if(searchSetHas(set,value))return true;
 var parts=String(value).split(/\s*[\/、,，]\s*/);
 for(var i=0;i<parts.length;i++)if(parts[i]&&searchSetHas(set,parts[i]))return true;
 return false;
}
function eventContentGameMatches(content,ctx){
 if(!ctx.games||!searchAliases||!searchAliases.contentGames)return false;
 var key=normalizeSearchKey(content||"");
 if(!key)return false;
 var names=searchAliases.contentGames[key];
 if(!names)return false;
 for(var i=0;i<names.length;i++)if(searchSetHas(ctx.games,names[i]))return true;
 return false;
}
function streamMatches(s,ctx){
 if(!ctx.textQ)return true;
 if(streamSearchText(s).indexOf(ctx.textQ)>=0)return true;
 if(ctx.partners&&s.r){
  for(var i=0;i<s.r.length;i++)if(searchSetHas(ctx.partners,s.r[i]))return true;
 }
 if(ctx.games){
  if(searchCanonicalField(s.c,ctx.games))return true;
  for(const part of s.g||[])if(searchCanonicalField(part.c,ctx.games))return true;
 }
 return false;
}
function songMatches(s,ctx){
 if(!ctx.textQ)return true;
 if(songSearchText(s).indexOf(ctx.textQ)>=0)return true;
 if(ctx.partners&&s.r){
  for(var i=0;i<s.r.length;i++)if(searchSetHas(ctx.partners,s.r[i]))return true;
 }
 return false;
}
function eventMatches(e,ctx){
 if(!ctx.textQ)return true;
 if(eventSearchText(e).indexOf(ctx.textQ)>=0)return true;
 if(ctx.partners&&e.members){
  for(var i=0;i<e.members.length;i++)if(searchSetHas(ctx.partners,e.members[i]))return true;
 }
 if(ctx.games&&eventContentGameMatches(e.content,ctx))return true;
 return false;
}
function goodsMatches(g,ctx){
 return !ctx.textQ||goodsSearchText(g).indexOf(ctx.textQ)>=0;
}
function partnerMatches(p,ctx){
 if(!ctx.textQ)return true;
 if(partnerSearchText(p).indexOf(ctx.textQ)>=0)return true;
 return !!(ctx.partners&&searchSetHas(ctx.partners,p.n));
}
function gameMatches(g,ctx){
 if(!ctx.textQ)return true;
 if(gameSearchText(g).indexOf(ctx.textQ)>=0)return true;
 return !!(ctx.games&&searchSetHas(ctx.games,g.n));
}
function streamsFiltered(cond){
 cond=cond||state;
 const list=yearsList.includes(cond.y)&&KZ.streamsYears?.[cond.y]||streams||[];
 const month=pad2(cond.m);
 var ctx=searchContext(cond.q);
 var types=parseTypes(cond.t);
var otherTypes=types.filter(function(k){return k!=="anken";});
var needAnken=types.indexOf("anken")>=0;
var evInfo=cond.ev?eventFilterInfo(cond.ev):null;
if(cond.ev&&(!evInfo||!evInfo.valid))return[];
return list.filter(function(s){
 if(cond.p){
  if(cond.p===SOLO_PARTNER){if(!s.solo)return false;}
  else if(s.r.indexOf(cond.p)<0)return false;
 }
 if(cond.ev){
  if(s.p!=="youtube"||!s.v||!evInfo.ids[s.v])return false;
 }
 if(cond.y&&s._y!==cond.y)return false;
 if(cond.m&&s._m!==month)return false;
 if(cond.c&&!streamHasContent(s,cond.c))return false;
 if(cond.c&&cond.p&&streamContentPartnerSeconds(s,cond.c,cond.p)===null)return false;
 if(cond.av){
  if(s.p!=="youtube")return false;
  if((s.av||"")!==cond.av)return false;
 }
 if(cond.w&&!matchStreamWindow(s,cond.w))return false;
 if(types.length){
  if(needAnken&&!s.a)return false;
  if(otherTypes.length){
  var hit=false;
  for(var ti=0;ti<otherTypes.length;ti++){
   if(matchStreamType(s,otherTypes[ti])){hit=true;break;}
  }
  if(!hit)return false;
  }
 }
 if(ctx.textQ&&!streamMatches(s,ctx))return false;
 return true;
});
}
function songsFiltered(cond){
cond=cond||state;
var ctx=searchContext(cond.q);
 return songs
.filter(function(s){
if(cond.p&&s.r.indexOf(cond.p)<0)return false;
if(cond.y&&s.d.slice(0,4)!==cond.y)return false;
if(cond.c&&s.k!==cond.c)return false;
if(cond.u&&s.e!==cond.u)return false;
if(cond.n&&(s.n||"")!==cond.n)return false;
 if(ctx.textQ&&!songMatches(s,ctx))return false;
return true;
})
.sort(function(a,b){return a.d>b.d?-1:a.d<b.d?1:0;});
}
function allSongGroups(){
if(!songGroupCache)songGroupCache=songGroups(songs||[]);
return songGroupCache;
}
function songTitleCount(){
var c=meta.counts&&meta.counts.songTitles;
if(c!=null)return c;
return songs&&songs.length?allSongGroups().length:0;
}
function songGroups(list){
var map=Object.create(null);
var order=[];
list.forEach(function(s){
var key=String(s.t||"").replace(/\s+/g," ").trim();
if(!key)key="(無題)";
var g=map[key];
if(!g){
g=map[key]={title:key,rows:[],first:s.d,last:s.d,kinds:[]};
order.push(key);
}
g.rows.push(s);
if(s.d<g.first)g.first=s.d;
if(s.d>g.last)g.last=s.d;
if(s.k&&g.kinds.indexOf(s.k)<0)g.kinds.push(s.k);
});
return order
.map(function(k){
var g=map[k];
g.rows.sort(function(a,b){return a.d>b.d?-1:a.d<b.d?1:0;});
return g;
})
.sort(function(a,b){return a.last>b.last?-1:a.last<b.last?1:0;});
}
function eventsFiltered(cond){
cond=cond||state;
var ctx=searchContext(cond.q);
return events
.filter(function(e){
if(cond.p&&e.members.indexOf(cond.p)<0)return false;
if(cond.y&&e.date.slice(0,4)!==cond.y)return false;
if(cond.r&&resultRank(e.result)!==cond.r)return false;
if(cond.c&&e.content!==cond.c)return false;
 if(ctx.textQ&&!eventMatches(e,ctx))return false;
return true;
})
.sort(function(a,b){
var da=a.date||"0000";
var db=b.date||"0000";
if(cond.sort==="old")return da<db?-1:da>db?1:0;
return da>db?-1:da<db?1:0;
});
}
function goodsFiltered(cond){
cond=cond||state;
var ctx=searchContext(cond.q);
return goods
.filter(function(g){
if(cond.y&&g.d.slice(0,4)!==cond.y)return false;
if(cond.c&&g.k!==cond.c)return false;
 if(ctx.textQ&&!goodsMatches(g,ctx))return false;
return true;
})
.sort(function(a,b){
if(cond.sort==="old")return a.d<b.d?-1:a.d>b.d?1:0;
return a.d>b.d?-1:a.d<b.d?1:0;
});
}
function countByYear(rows,dateKey,namesKey){
 const index=Object.create(null);
 for(const row of rows){
  const year=(row[dateKey]||"").slice(0,4);
  if(!year)continue;
  for(const name of row[namesKey]){
   const years=index[name]??=Object.create(null);
   years[year]=(years[year]||0)+1;
  }
 }
 return index;
}
function partnerYearStat(p,y){
 yearIndex??={songs:countByYear(songs,"d","r"),events:countByYear(events,"date","members")};
 const base=p.y?.[y]||[0,0];
 const prog=includePrograms&&p.yp?.[y]?p.yp[y]:[0,0];
 return {s:(base[0]||0)+(prog[0]||0),h:(base[1]||0)+(prog[1]||0),so:yearIndex.songs[p.n]?.[y]||0,ev:yearIndex.events[p.n]?.[y]||0};
}
function partnerYearScatterCount(p,y){
 const base=p.yc?.[y]!=null?Number(p.yc[y]):Number(p.y?.[y]?.[0]||0);
 const prog=includePrograms&&p.yp?.[y]?Number(p.yp[y][0])||0:0;
 return base+prog;
}
function partnerTotal(p){
 if(!includePrograms)return {s:p.s||0,h:p.h||0};
 return {s:(p.s||0)+(p.ps||0),h:(p.h||0)+(p.ph||0)};
}
function programScopeName(){
 return includePrograms?t("scope.include"):t("scope.exclude");
}
function programScopeDetail(){
 return includePrograms?t("scope.programsNoteInclude"):t("scope.programsNoteExclude");
}
function programScopeBadgeHtml(){
 return '<span class="scope-badge">'+esc(t("scope.partners")+"："+programScopeName())+'</span>';
}
function programToggleHtml(showLabel){
 if(showLabel==null)showLabel=true;
 return '<div class="program-bar">'+(showLabel?'<span class="scope-label">'+esc(t("scope.partners"))+'</span>':"")+
  '<div class="chips program-toggle" role="group" aria-label="'+esc(t("scope.programsToggleLabel"))+'">'+
  '<button type="button" class="chip" data-act="programs" data-v="0" aria-pressed="'+(!includePrograms)+'">'+esc(t("scope.exclude"))+'</button>'+
  '<button type="button" class="chip" data-act="programs" data-v="1" aria-pressed="'+includePrograms+'">'+esc(t("scope.include"))+'</button>'+
  '</div><span class="scope-note">'+esc(programScopeDetail())+'</span></div>';
}
function partnersFiltered(cond){
 cond=cond||state;
 const ctx=searchContext(cond.q), y=cond.y;
 const rows=[];
 for(const p of partners){
  if(!partnerMatches(p,ctx))continue;
  if(y){
   const st=partnerYearStat(p,y);
   if(!(st.s>0||st.h>0))continue;
   rows.push({n:p.n,f:p.f,...st});
  }else{
   const tot=partnerTotal(p);
   if(!(tot.s>0||tot.h>0||p.so>0||p.ev>0))continue;
   rows.push({n:p.n,f:p.f,so:p.so||0,ev:p.ev||0,s:tot.s,h:tot.h});
  }
 }
 const sort=cond.sort||state.sort;
 if(sort==="recent")return rows.sort((a,b)=>a.f>b.f?-1:1);
 const key=sort==="so"||sort==="s"?sort:"h";
 return rows.sort((a,b)=>b[key]-a[key]);
}
function pageNote(extraKey){
var extra=extraKey==null?[]:Array.isArray(extraKey)?extraKey:[extraKey];
return('<p class="page-note">'+"<span>"+esc(t("notes.page"))+"</span>"+extra
.map(function(key){
return"<span>"+esc(t(key))+"</span>";
})
.join("")+"</p>"
);
}
function pageHead(titleKey,metaText,noteExtra,extraClass){
return('<div class="page-head'+(extraClass?" "+extraClass:"")+'">'+'<div class="page-head-main">'+"<h1>"+esc(t(titleKey))+"</h1>"+pageNote(noteExtra)+"</div>"+(metaText?'<span class="page-meta">'+esc(metaText)+"</span>":"")+"</div>"
);
}
function searchField(placeholder){
return('<label class="search-field">'+ICON("search")+'<input id="search-input" type="search" value="'+esc(state.q)+'" placeholder="'+esc(placeholder)+
'" aria-label="'+esc(placeholder)+'" autocomplete="off" spellcheck="false">'+"</label>"
);
}
function searchPlaceholder(){
if(state.route==="streams")return t("search.placeholder.streams");
if(state.route==="songs")return t("search.placeholder.songs");
if(state.route==="events"){
return t(state.tab==="goods"?"search.placeholder.goods":"search.placeholder.events");
}
if(state.route==="collabs")return t("search.placeholder.collabs");
if(state.route==="games")return t("search.placeholder.games");
return t("search.placeholder");
}
function selectHtml(id,act,options,value,label){
return('<span class="select-wrap"><select class="select" id="'+id+'" data-act="'+act+'"'+(label?' aria-label="'+esc(label)+'"':"")+">"+options
.map(function(o){
return'<option value="'+o.v+'"'+(o.v===value?" selected":"")+">"+esc(o.label)+"</option>";
})
.join("")+"</select>"+ICON("chevron-down","chev")+"</span>"
);
}
function chipsHtml(items,act,current){
return('<div class="chips">'+items
.map(function(it){
return('<button type="button" class="chip" data-act="'+act+'" data-v="'+esc(it.v)+'" aria-pressed="'+(String(current||"")===String(it.v))+'">'+esc(it.label)+
(it.n!=null?'<span class="n">'+esc(it.n)+"</span>":"")+"</button>"
);
})
.join("")+"</div>"
);
}
function partnerHead(kind){
var labels=kind==="games"
?[t("col.game"),t("col.gameMetrics"),t("col.gameLast"),t("col.gameBar")]
:[t("col.name"),t("col.partnerMetrics"),t("col.partnerDetail"),t("col.bar")];
return('<div class="list-head partner-head" aria-hidden="true">'+labels.map(function(x){return"<span>"+esc(x)+"</span>";}).join("")+"</div>"
);
}
function takesHead(){
return('<div class="list-head takes-head" aria-hidden="true">'+[t("col.songDate"),t("col.songUnit"),t("col.songMembers"),t("col.songNote"),""]
.map(function(x){return"<span>"+esc(x)+"</span>";}).join("")+"</div>"
);
}
function streamTagsHtml(s){
var names=expandedTags[s.i]?s.r:s.r.slice(0,3);
var parts=names.map(function(n){
return'<button type="button" class="p-link" lang="ja" data-act="partner" data-v="'+esc(n)+'">'+esc(n)+"</button>";
});
if(s.r.length>3){
var open=!!expandedTags[s.i];
parts.push('<button type="button" class="more-tags" data-act="tags" data-v="'+esc(s.i)+'" aria-expanded="'+open+'">'+esc(open?t("more.tagsClose"):t("more.tags",{n:num(s.r.length-3)}))+"</button>"
);
}
return parts.join("");
}
function streamCard(s,i,mediaDuration){
var url=s.u||"";
var thumb=thumbFor(s,"sddefault");
var eager=typeof i==="number"&&i<3;
var typeLabel=typeLabelOf(s);
var plat=platformLabel(s.p);
/* 非 YouTube は「配信」より平台名のほうが有用なので种类标签を置き換える */
var tagLabel=plat||typeLabel;
var id=s.p==="youtube"&&s.v?s.v:"";
var srcset=id
?["mqdefault.jpg 320w","hqdefault.jpg 480w","sddefault.jpg 640w"]
.map(function(v){return"https://i.ytimg.com/vi/"+id+"/"+v;})
.join(", ")
:"";
var duration="";
var durationBadge="";
var durationSr="";
if(mediaDuration===true){
duration=clockDur(s.m);
if(duration){
durationBadge='<span class="card-duration" aria-hidden="true">'+esc(duration)+"</span>";
durationSr='<span class="sr-only">'+esc(t("duration.label")+" "+duration)+"</span>";
}
}
var media;
if(thumb){
media='<a class="card-media" href="'+esc(url||"#")+'" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">'+'<span class="card-placeholder">'+ICON("play")+"<span>"+esc(tagLabel)+"</span></span>"+
'<img src="'+thumb+'"'+(srcset?' srcset="'+srcset+'" sizes="(min-width: 1200px) 362px, (min-width: 1024px) 30vw, (min-width: 768px) 45vw, 92vw"':'')+' width="640" height="360" loading="'+(eager?"eager":"lazy")+'"'+(eager?' fetchpriority="high"':'')+' decoding="async" referrerpolicy="no-referrer" alt=""'+
' onerror="this.onerror=null;var s=this.src;this.removeAttribute(\'srcset\');this.src=s.indexOf(\'/maxresdefault.jpg\')>-1?s.replace(\'maxresdefault\',\'sddefault\'):s.replace(\'sddefault\',\'hqdefault\');this.onerror=function(){this.remove();};"'+">"+durationBadge+'<span class="card-touch-play" aria-hidden="true">'+ICON("play")+"</span></a>";
}else{
media='<span class="card-media"><span class="card-placeholder">'+ICON("play")+"<span>"+esc(tagLabel)+"</span></span>"+durationBadge+"</span>";
}
var meta=[esc(fdate(s.d))];
if(s.m&&mediaDuration!==true)meta.push(esc(dur(s.m)));
meta.push(plat?'<span class="card-platform">'+esc(plat)+"</span>":esc(typeLabel));
var views=viewsText(s.vw);
if(views)meta.push(esc(views));
if(s.av==="private"||s.av==="deleted")meta.unshift('<span class="card-flag is-'+s.av+'">'+esc(t("avail."+s.av))+"</span>");
var content=streamContentHtml(s);
 return('<article class="card'+(url?" is-linked":"")+'" data-stream-id="'+esc(s.i)+'">'+media+'<div class="card-body">'+"<h2 class=\"card-title\" lang=\"ja\">"+
(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.t)+"</a>":esc(s.t))+"</h2>"+
content+
'<p class="card-meta">'+meta.map(function(x){return"<span>"+x+"</span>";}).join("")+"</p>"+durationSr+
(s.r&&s.r.length?'<p class="card-partners">'+streamTagsHtml(s)+"</p>":"")+
(s.fr?'<p class="card-note" lang="ja">'+esc(s.fr)+"</p>":"")+(url
?'<div class="card-actions"><a class="card-watch" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(t("video.watch"))+"</a></div>"
:"")+"</div></article>"
);
}
function titleTip(el){
var text=(el.textContent||"").replace(/\s+/g," ").trim();
if(!text)return"";
var clampedH=el.clientHeight;
var prevDisplay=el.style.display;
var prevClamp=el.style.webkitLineClamp;
el.style.display="block";
el.style.webkitLineClamp="unset";
var fullH=el.scrollHeight;
el.style.display=prevDisplay;
el.style.webkitLineClamp=prevClamp;
return fullH-clampedH>1?text:"";
}
window.KZTitleTip=titleTip;
function songRow(s,withTitle){
var parts=[];
if(s.f&&s.f.movie)parts.push(t("flag.movie"));
if(s.f&&s.f.offline)parts.push(t("flag.offline"));
if(s.f&&s.f.online)parts.push(t("flag.online"));
if(s.f&&s.f.cd)parts.push(t("flag.cd"));
var notes=parts.join(" / ");
if(s.n)notes=notes?notes+" ／ "+s.n:s.n;
return('<li class="take">'+(withTitle?'<span class="take-song" lang="ja">'+esc(s.t)+"</span>":"")+'<span class="take-date">'+esc(fdate(s.d))+"</span>"+
'<span class="take-unit" lang="ja">'+esc(s.e&&s.e!=="ソロ"?s.e:"")+"</span>"+'<span class="take-members" lang="ja">'+esc(s.r.length?s.r.join("、"):"")+"</span>"+'<span class="take-meta">'+esc(notes)+"</span>"+(s.u
?'<a class="take-play" href="'+esc(s.u)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(s.t)+" "+esc(t("video.watch"))+'">'+ICON("play")+"</a>"
:'<span class="take-play is-none" aria-hidden="true"></span>')+"</li>"
);
}
function songGroupCard(g){
var facts=[];
if(g.kinds.length)facts.push(g.kinds.join(" / "));
var span=g.first.slice(0,4)===g.last.slice(0,4)
?g.first.slice(0,4)
:g.first.slice(0,4)+"-"+g.last.slice(0,4);
facts.push(span);
facts.push(num(g.rows.length)+" "+t("unit.times"));
return('<li class="song">'+'<div class="song-head"><h2 class="song-title" lang="ja">'+esc(g.title)+"</h2>"+'<span class="song-facts">'+esc(facts.join(" ／ "))+"</span></div>"+
'<ol class="takes">'+g.rows.map(function(s){return songRow(s);}).join("")+"</ol></li>"
);
}
function thumbHtml(src,fallback){
var fb=' data-fallback="'+esc(fallback||"")+'"';
return src
?'<span class="record-thumb"'+fb+'><img src="'+esc(thumbAt(src,"mqdefault"))+'" width="112" height="63" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" onerror="this.parentNode.classList.add(\'is-empty\');this.remove();"></span>'
:'<span class="record-thumb is-empty" aria-hidden="true"'+fb+"></span>";
}
function eventRow(e){
var rk=resultRank(e.result);
var resultText=e.result==null?"":String(e.result).trim();
var resultHtml="";
if(resultText&&resultText!=="-"&&resultText!=="—"&&resultText!=="－"&&resultText!=="?"&&resultText!=="？"){
resultHtml='<span class="record-result'+(rk==="champion"?" is-champion":rk==="host"?" is-host":"")+'" lang="ja">'+esc(resultText)+"</span>";
}
var plSide="";
if(e.pn){
var open=!!expandedPlaylists[e.i];
plSide='<span class="record-pl-tools"><button type="button" class="record-link record-toggle" data-act="pl" data-v="'+esc(e.i)+'" aria-expanded="'+(open?"true":"false")+'" aria-controls="pl-'+esc(e.i)+'">'+esc(t("section.collections"))+'<span class="pl-count">'+esc(t("events.playlistCount",{n:num(e.pn)}))+'</span><span class="record-toggle-caret" aria-hidden="true">'+ICON("chevron-down")+"</span></button>"+
'<a class="record-link record-streams-link" href="/streams/?ev='+encodeURIComponent(eventFilterKey(e))+'">'+esc(t("events.viewStreams"))+"</a></span>";
}else if(e.playlist){
plSide='<a class="record-link" href="'+esc(e.playlist)+'" target="_blank" rel="noopener noreferrer">'+esc(t("section.collections"))+"</a>";
}
var side=resultHtml+plSide;
var thumbFallback=e.content||(resultText&&resultText!=="-"&&resultText!=="—"&&resultText!=="－"&&resultText!=="?"&&resultText!=="？"?resultText:"");
var panel="";
if(e.pn){
var panelBody=open
?(window.KZ.playlists?playlistPanelHtml(e):'<p class="pl-empty">'+esc(t("events.playlistLoading"))+"</p>")
:"";
panel='<div class="record-pl" id="pl-'+esc(e.i)+'"'+(open?"":' hidden')+">"+panelBody+"</div>";
}
return('<li class="record record--event has-thumb'+(rk==="champion"?" is-champion":rk==="host"?" is-host":"")+'">'+'<span class="record-date">'+esc(e.dateText||fdate(e.date))+"</span>"+thumbHtml(e.m,thumbFallback)+
'<div class="record-main">'+'<h3 class="record-title" lang="ja">'+(e.announce?'<a href="'+esc(e.announce)+'" target="_blank" rel="noopener noreferrer">'+esc(e.name)+"</a>":esc(e.name))+"</h3>"+
(side?'<span class="record-side">'+side+"</span>":"")+'</div>'+'<p class="record-sub">'+(e.content?'<span><span class="k">'+esc(t("filter.content"))+'</span><span class="v">'+esc(e.content)+"</span></span>":"")+
(e.team?'<span><span class="k">'+esc(t("field.team"))+'</span><span class="v">'+esc(e.team)+"</span></span>":"")+
(e.members.length?'<span class="record-field record-field--members"><span class="k">'+esc(t("filter.member"))+'</span><span class="v">'+esc(e.members.join("、"))+"</span></span>":"")+
(e.note&&e.note!=="-"?'<span><span class="k">'+esc(t("field.note"))+'</span><span class="v">'+esc(e.note)+"</span></span>":"")+(e.announce?'<a class="record-link" href="'+esc(e.announce)+'" target="_blank" rel="noopener noreferrer">'+L("告知","公告")+" ↗</a>":"")+"</p>"+panel+"</li>"
);
}
/* 大会の再生リスト（playlists.js はクリック時に初めて読む） */
function ensurePlaylists(){
if(window.KZ.playlists)return Promise.resolve();
if(playlistsLoad)return playlistsLoad;
playlistsLoad=loadData("playlists").catch(function(err){
playlistsLoad=null;
throw err;
});
return playlistsLoad;
}
// Row numbers change as events are added. A playlist can also cover more than one event.
function eventFilterKey(e){
const list=/[?&]list=([A-Za-z0-9_-]+)/.exec(e.playlist||"");
return list?(e.date||e.dateText)+"."+list[1]:e.i;
}
function eventById(id){
for(var i=0;i<(events||[]).length;i++){
if(events[i].i===id||eventFilterKey(events[i])===id)return events[i];
}
return null;
}
function eventPlaylistRows(evId){
var pls=window.KZ&&window.KZ.playlists||{};
var rows=pls[evId];
return Array.isArray(rows)?rows:[];
}
function eventFilterInfo(evId){
 evId=evId==null?state.ev:evId;
 if(!evId)return null;
 var ev=eventById(evId);
var rows=ev?eventPlaylistRows(ev.i):[];
var valid=!!(ev&&rows.length);
var ids=null;
if(valid){
ids=Object.create(null);
for(var i=0;i<rows.length;i++){
var row=rows[i];
if(row&&row[0])ids[row[0]]=1;
}
}
var total=rows.length;
var included=0;
if(valid){
if(typeof ev.plm==="number")included=ev.plm;
else{
var have=Object.create(null);
var all=streams||[];
for(var j=0;j<all.length;j++){
if(all[j].p==="youtube"&&all[j].v)have[all[j].v]=1;
}
var seen=Object.create(null);
for(var k=0;k<rows.length;k++){
var id=rows[k]&&rows[k][0];
if(id&&!seen[id]&&have[id]){seen[id]=1;included++;}
}
}
}
 return{id:evId,event:ev||null,rows:rows,valid:valid,ids:ids,total:total,included:included,diff:valid&&included!==total};
}
function eventConditionHtml(){
 if(!state.ev)return"";
 var info=eventFilterInfo(state.ev);
 var name=info&&info.event?info.event.name:state.ev;
 var html='<div class="stream-event" data-ev="'+esc(state.ev)+'"><span class="sr-only">'+esc(t("streams.event")+" "+name)+"</span>";
 if(info&&info.valid){
var coverage=info.diff
?t("streams.playlistDiff",{total:num(info.total),included:num(info.included),missing:num(info.total-info.included)})
:t("streams.playlistCoverage",{total:num(info.total),included:num(info.included)});
html+='<span class="stream-event-coverage'+(info.diff?" is-diff":"")+'">'+esc(coverage)+"</span>";
}else{
html+='<span class="stream-event-coverage is-diff">'+esc(t("streams.eventInvalid"))+"</span>";
}
return html+"</div>";
}
function playlistPanelHtml(e){
var rows=((window.KZ.playlists||{})[e.i]||[]);
if(!rows.length)return'<p class="pl-empty">'+esc(t("events.playlistFail"))+"</p>";
var limit=playlistLimits[e.i]||8;
var shown=rows.slice(0,limit);
var items=shown.map(function(r){
var meta=esc(dur(r[2]))+(r[3]?" ／ "+esc(r[3]):"");
return'<li class="pl-item"><a class="pl-link" href="https://www.youtube.com/watch?v='+esc(r[0])+'" target="_blank" rel="noopener noreferrer">'+
'<span class="pl-thumb"><img src="https://i.ytimg.com/vi/'+esc(r[0])+"/mqdefault.jpg\" width=\"320\" height=\"180\" loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" alt=\"\""+
' onerror="this.parentNode.classList.add(\'is-empty\');this.remove();"></span>'+
'<span class="pl-body"><span class="pl-title" lang="ja">'+esc(r[1])+"</span>"+'<span class="pl-meta">'+meta+"</span></span></a></li>";
}).join("");
var more=rows.length>limit
?'<button type="button" class="pl-more" data-act="plmore" data-v="'+esc(e.i)+'">'+esc(t("events.playlistMore",{n:num(rows.length-limit)}))+"</button>"
:"";
var foot=e.playlist
?'<a class="pl-open" href="'+esc(e.playlist)+'" target="_blank" rel="noopener noreferrer">'+esc(t("events.playlistOpen"))+"</a>"
:"";
return'<ul class="pl-list">'+items+"</ul>"+more+foot;
}
function togglePlaylist(btn,id){
var panel=document.getElementById("pl-"+id);
if(!panel)return;
var open=btn.getAttribute("aria-expanded")==="true";
if(open){
btn.setAttribute("aria-expanded","false");
delete expandedPlaylists[id];
panel.hidden=true;
panel.innerHTML="";
return;
}
btn.setAttribute("aria-expanded","true");
expandedPlaylists[id]=1;
panel.hidden=false;
var paint=function(){
var p=document.getElementById("pl-"+id);
if(!p)return;
p.innerHTML=playlistPanelHtml(eventById(id)||{i:id,playlist:""});
};
if(window.KZ.playlists){
paint();
return;
}
panel.innerHTML='<p class="pl-empty">'+esc(t("events.playlistLoading"))+"</p>";
ensurePlaylists().then(function(){
if(expandedPlaylists[id])paint();
}).catch(function(){
var p=document.getElementById("pl-"+id);
if(p)p.innerHTML='<p class="pl-empty">'+esc(t("events.playlistFail"))+"</p>";
});
}
function goodsRow(g){
return('<li class="record has-thumb">'+'<span class="record-date">'+esc(fdate(g.d))+"</span>"+thumbHtml(g.m,g.k)+'<div class="record-main"><h3 class="record-title" lang="ja">'+(g.u
?'<a href="'+esc(g.u)+'" target="_blank" rel="noopener noreferrer">'+esc(g.t)+"</a>"
:esc(g.t))+"</h3></div>"+'<p class="record-sub">'+(g.k?'<span><span class="k">'+esc(t("filter.kind"))+'</span><span class="v'+(g.k==="ライブ"?" is-kind-live":"")+'" lang="ja">'+esc(g.k)+"</span></span>":"")+
(g.n?'<span><span class="k">'+esc(t("field.note"))+'</span><span class="v" lang="ja">'+esc(g.n)+"</span></span>":"")+"</p></li>"
);
}
function trendTableHtml(){
var rows=(stats.monthly||[]).slice().sort(function(a,b){
return a.y*12+a.m-(b.y*12+b.m);
});
if(!rows.length)return"";
return('<div class="table-wrap"><table class="table"><thead><tr>'+"<th>"+esc(t("table.ym"))+'</th><th class="num">'+esc(t("table.hours"))+
'</th><th class="num">'+esc(t("table.live"))+'</th><th class="num">'+esc(t("table.clip"))+'</th><th class="num">'+esc(t("table.short"))+"</th></tr></thead><tbody>"+rows.map(function(r){
return"<tr><td>"+r.y+"."+pad2(r.m)+'</td><td class="num">'+num(r.lh,1)+'</td><td class="num">'+num(r.live??r.n)+'</td><td class="num">'+num(r.cn)+'</td><td class="num">'+num(r.sn)+"</td></tr>";
}).join("")+"</tbody></table></div>"
);
}
function dailyTableHtml(year){
var cal=stats.calendar||{};
var keys=Object.keys(cal).filter(function(k){return k.slice(0,4)===String(year);}).sort();
if(!keys.length)return"";
return('<div class="table-wrap"><table class="table">'+"<caption>"+esc(t("table.dailyOfYear",{y:year}))+"</caption>"+"<thead><tr><th>"+esc(t("table.date"))+'</th><th class="num">'+esc(t("table.hours"))+
'</th><th class="num">'+esc(t("table.live"))+"</th></tr></thead><tbody>"+keys.map(function(k){
var rec=cal[k]||[0,0];
return"<tr><td>"+esc(fdate(k))+'</td><td class="num">'+num(rec[0],1)+'</td><td class="num">'+num(rec[1])+"</td></tr>";
}).join("")+"</tbody></table></div>"
);
}
function subsTableHtml(){
var rows=(meta.subscribers||[]).slice().sort(function(a,b){return a.d<b.d?-1:1;});
if(!rows.length)return"";
var byYear={};
rows.forEach(function(r){byYear[r.d.slice(0,4)]=r;});
var keys=Object.keys(byYear).sort();
return('<div class="table-wrap"><table class="table">'+"<thead><tr><th>"+esc(t("table.year"))+'</th><th class="num">'+esc(t("kpi.subscribers"))+"</th></tr></thead><tbody>"+keys.map(function(k){
var r=byYear[k];
return"<tr><td>"+k+'</td><td class="num">'+num(r.n)+"</td></tr>";
}).join("")+"</tbody></table></div>"
);
}
function yearChips(act,current){
var years=Object.keys(stats.durationsByYear||{}).sort();
if(!years.length)return"";
return chipsHtml([{v:"",label:t("filter.all")}].concat(years.map(function(y){
return{v:y,label:y};
})
),act,current
);
}
function recordCell(label,value,sub){
return('<div class="fact">'+'<span class="fact-label">'+esc(label)+"</span>"+'<span class="fact-value">'+value+"</span>"+'<span class="fact-sub">'+sub+"</span></div>"
);
}
function viewSummary(){
var c=meta.counts||{};
var peak=(meta.subscribers||[]).slice().sort(function(a,b){return b.n-a.n;})[0]||{n:0};
var range=meta.range&&meta.range.length===2
?fdate(meta.range[0])+"〜"+fdate(meta.range[1])
:meta.years&&meta.years.length
?meta.years[0]+"〜"+meta.years[meta.years.length-1]
:"";
var songCount=songTitleCount();
var youtube=(meta.links||[]).filter(function(l){return l.label==="YouTube";})[0];
var kpi=[
{label:t("kpi.subscribers"),value:num(peak.n),unit:t("unit.people"),href:youtube&&youtube.url,external:true},{label:t("kpi.streams"),value:num(c.streams),unit:t("unit.streams"),href:"/streams/"},
{label:t("kpi.hours"),value:num(c.hours),unit:t("unit.hours"),href:"/streams/?t=live"},{
label:t("kpi.songs")+" ／ "+num(c.songs)+" "+t("unit.singing"),value:num(songCount||c.songs),unit:t("unit.songs"),href:"/songs/",},{label:t("kpi.events"),value:num(c.events),unit:t("unit.events"),href:"/events/"},
{label:t("kpi.partners"),value:num(c.partners),unit:t("unit.people"),href:"/collabs/"},];
var kpiHtml=kpi
.map(function(k){
var arrow=k.href?'<span class="kpi-arrow'+(k.external?" is-ext":"")+'" aria-hidden="true">'+(k.external?"↗":"→")+"</span>":"";
var inner='<div class="kpi-value">'+k.value+"<small>"+esc(k.unit)+'</small></div><div class="kpi-label"><span>'+esc(k.label)+"</span>"+arrow+"</div>";
if(!k.href)return'<div class="kpi">'+inner+"</div>";
return('<a class="kpi" href="'+esc(k.href)+'"'+(k.external?' target="_blank" rel="noopener noreferrer"':"")+">"+inner+"</a>"
);
})
.join("");
var timeline=(meta.milestones||[])
.map(function(m){
return'<li><span class="t-date">'+esc(fdate(m.d).slice(5))+'</span><span class="t-label">'+esc(m.label)+"</span></li>";
})
.join("");
var topPartners=(partners||[]).map(function(p){
var tot=partnerTotal(p);
return{p:p,s:tot.s,value:tot.h};
}).filter(function(x){return x.value>0||x.s>0;}).sort(function(a,b){
return b.value-a.value||b.s-a.s||(a.p.n<b.p.n?-1:a.p.n>b.p.n?1:0);
}).slice(0,12).map(function(x){
return{name:x.p.n,value:x.value,href:partnerLink(x.p.n)};
});
var maxP=topPartners.length?topPartners[0].value:1;
var partnerBars=topPartners
.map(function(it){
var pct=Math.max(2,(it.value/(maxP||1))*100);
return('<div class="bar-row">'+'<a class="b-name" lang="ja" href="'+esc(it.href)+'" title="'+esc(it.name)+'">'+esc(it.name)+"</a>"+
'<span class="b-track"><span class="b-fill" style="width:'+pct.toFixed(1)+'%"></span></span>'+'<span class="b-value">'+esc(hoursText(it.value))+"</span></div>"
);
})
.join("");
var games=(stats.games||[]).slice(0,10);
var maxG=games.length?games[0].h:1;
var gameBars=games
.map(function(g){
var pct=Math.max(2,(g.h/(maxG||1))*100);
return('<div class="bar-row">'+'<button type="button" class="b-name" lang="ja" data-act="content" data-v="'+esc(g.name)+'">'+esc(g.name)+"</button>"+
'<span class="b-track"><span class="b-fill" style="width:'+pct.toFixed(1)+'%"></span></span>'+'<span class="b-value">'+esc(hoursText(g.h))+"</span></div>"
);
})
.join("");
var links=(meta.links||[])
.map(function(l){
return('<a class="link-row" href="'+esc(l.url||"#")+'" target="_blank" rel="noopener noreferrer">'+'<span class="link-name">'+esc(l.text||l.label)+"</span>"+ICON("arrow-up-right")+"</a>"
);
})
.join("");
var collections=meta.collections||[];
var colHtml="";
var listHtml="";
var heatYear=Number(state.heatYear||latestYear());
var heatRows=(stats.monthly||[]).filter(function(r){return r.y===heatYear;});
var heatSum=heatRows.reduce(function(acc,r){
acc.lh+=r.lh;
acc.n+=r.live??r.n;
acc.cn+=r.cn;
acc.sn+=r.sn;
return acc;
},{lh:0,n:0,cn:0,sn:0}
);
var tableHead='<thead><tr><th scope="col">'+esc(t("table.month"))+'</th><th scope="col" class="num">'+esc(t("table.hours"))+
'</th><th scope="col" class="num">'+esc(t("table.live"))+'</th><th scope="col" class="num">'+esc(t("table.clip"))+'</th><th scope="col" class="num">'+esc(t("table.short"))+"</th></tr></thead>";
var heatTable='<details class="disclosure"><summary>'+ICON("chevron-down","chev")+esc(t("table.show"))+"</summary>"+'<div class="disc-body"><div class="table-wrap"><table class="table">'+
"<caption>"+esc(t("table.monthOfYear",{y:heatYear}))+"</caption>"+tableHead+"<tbody>"+heatRows
.map(function(r){
return("<tr><td>"+r.m+'</td><td class="num">'+num(r.lh,1)+'</td><td class="num">'+num(r.live??r.n)+'</td><td class="num">'+num(r.cn)+'</td><td class="num">'+num(r.sn)+"</td></tr>"
);
})
.join("")+'<tr><td><b>'+esc(t("table.total"))+'</b></td><td class="num"><b>'+num(heatSum.lh,1)+'</b></td><td class="num"><b>'+num(heatSum.n)+'</b></td><td class="num"><b>'+num(heatSum.cn)+
'</b></td><td class="num"><b>'+num(heatSum.sn)+"</b></td></tr>"+"</tbody></table></div></div></details>";
var monthlyTable="";
return('<div class="page-head page-head--masthead">'+'<div class="page-head-main">'+'<h1 class="masthead-title"><span class="masthead-name" lang="ja">葛葉</span>'+
'<span class="masthead-archive">'+esc(t("site.archive"))+"</span></h1>"+pageNote()+"</div>"+(range?'<p class="page-meta masthead-range">'+esc(range)+"</p>":"")+"</div>"+
'<section class="kpis" aria-label="'+esc(t("page.summary"))+'">'+kpiHtml+"</section>"+'<div class="summary-pair">'+
'<section class="section summary-timeline"><div class="section-head"><h2>'+esc(t("section.timeline"))+"</h2></div>"+
'<ol class="timeline">'+timeline+"</ol></section>"+'<section class="section summary-yearly"><div class="section-head"><h2>'+esc(t("section.yearly"))+"</h2></div>"+'<div class="chart" id="chart-yearly"></div></section></div>'+
'<section class="section"><div class="section-head"><h2>'+esc(t("section.trend"))+"</h2>"+'<button type="button" class="section-action" data-act="datatable" data-table="trend">'+esc(t("action.dataView"))+"</button></div>"+
'<p class="chart-scope-note">'+esc(t("summary.trendLinkNote"))+"</p>"+
'<div class="chart" id="chart-trend"></div></section>'+'<section class="section"><div class="section-head"><h2>'+esc(t("section.duration"))+"</h2></div>"+
'<div class="chart-scope"><span class="chart-scope-label">'+esc(t("summary.durationYear")+" · "+t("scope.onlyThisChart"))+"</span>"+yearChips("duryear",state.dy)+"</div>"+'<div class="chart" id="chart-duration"></div></section>'+
'<section class="section"><div class="section-head"><h2>'+esc(t("section.calendar"))+"</h2>"+'<button type="button" class="section-action" data-act="datatable" data-table="daily">'+esc(t("action.dataView"))+"</button></div>"+
'<div class="chart-scope"><span class="chart-scope-label">'+esc(t("summary.calendarYear")+" · "+t("scope.onlyThisChart"))+'</span><div class="chips" id="heat-years"></div></div>'+'<div class="heat-wrap" id="chart-heat"></div>'+heatTable+"</section>"+'<div class="two-col">'+
'<section class="section"><div class="section-head"><h2>'+esc(t("section.partners"))+"</h2>"+'<a class="section-link" href="/collabs/">'+esc(t("section.allPartners"))+"</a></div>"+
programToggleHtml()+'<p class="chart-scope-note">'+esc(t("summary.partnersOnly"))+"</p>"+
'<div class="bar-list">'+partnerBars+"</div></section>"+'<section class="section"><div class="section-head"><h2>'+esc(t("section.games"))+"</h2></div>"+'<div class="bar-list">'+gameBars+"</div></section></div>"+
'<section class="section"><div class="section-head"><h2>'+esc(t("section.subs"))+"</h2>"+'<button type="button" class="section-action" data-act="datatable" data-table="subs">'+esc(t("action.dataView"))+"</button></div>"+
'<div class="chart" id="chart-subs"></div></section>'+'<section class="section"><div class="section-head"><h2>'+esc(t("section.links"))+"</h2></div>"+'<div class="links">'+links+"</div></section>"
);
}
function annualYears(){
 const now=new Date();
 return (stats.yearly||[]).filter(r=>r.n&&new Date(Number(r.y),6,1)<=now)
  .map(r=>String(r.y)).sort((a,b)=>a-b);
}
function annualRangeText(){
var years=annualYears();
return years.length?years[0]+"–"+years[years.length-1]:"";
}
function annualSelectedYear(){
var years=annualYears();
if(!years.length)return"";
return years.indexOf(String(state.y))>=0?String(state.y):years[years.length-1];
}
function annualYoyText(p){
return(p>=0?"+":"-")+Math.abs(p).toFixed(1).replace(/\.0$/,"");
}
function annualData(year){
var y=String(year);
const yearly=stats.yearly?.find(r=>String(r.y)===y);
if(!yearly)return null;
const months=(stats.monthly||[]).filter(r=>String(r.y)===y).sort((a,b)=>a.m-b.m);
var songsInYear=(songs||[]).filter(function(s){
return String(s.d||"").slice(0,4)===y;
});
var originals=0;
var covers=0;
songsInYear.forEach(function(s){
if(s.k==="オリジナル")originals+=1;
else if(s.k==="カバー")covers+=1;
});
var eventsInYear=(events||[]).filter(function(e){
return String(e.date||"").slice(0,4)===y;
});
const byRank=rank=>eventsInYear.filter(e=>resultRank(e.result)===rank)
 .sort((a,b)=>(a.date||"")<(b.date||"")?-1:(a.date||"")>(b.date||"")?1:0);
const championEvents=byRank("champion");
const hostEvents=byRank("host");
const byHours=(a,b)=>b.hours-a.hours||b.streams-a.streams||(a.name<b.name?-1:a.name>b.name?1:0);
 const partnerRows=partners.map(p=>{
  const st=partnerYearStat(p,y);
  const sc=partnerYearScatterCount(p,y);
  return{name:p.n,streams:sc,hours:st.h,keep:st.s>0||st.h>0||sc>0};
 }).filter(r=>r.keep).map(({name,streams,hours})=>({name,streams,hours})).sort(byHours);
const gameRows=games.filter(g=>g.y?.[y]?.[1]>0).map(g=>({
 name:g.n,streams:g.y[y][0]||0,hours:g.y[y][1]||0
})).sort(byHours);
var start=y+"-01-01";
var end=y+"-12-31";
if(meta.range&&meta.range[0]&&meta.range[0]>start)start=meta.range[0];
if(meta.range&&meta.range[1]&&meta.range[1]<end)end=meta.range[1];
var partial=end<y+"-12-31";
var liveEvents=(goods||[])
.filter(function(g){
return(String(g.d||"").slice(0,4)===y&&g.k==="ライブ"&&g.d&&g.d<=end&&!/キャンセル/.test(g.n||"")
);
})
.slice()
.sort(function(a,b){
return a.d<b.d?-1:a.d>b.d?1:0;
});
var timeline=[];
championEvents.forEach(function(e){
timeline.push({
kind:"champion",date:e.date,dateText:e.dateText||fdate(e.date),name:e.name,url:e.announce||"",});
});
hostEvents.forEach(function(e){
timeline.push({
kind:"host",date:e.date,dateText:e.dateText||fdate(e.date),name:e.name,url:e.announce||"",});
});
liveEvents.forEach(function(g){
timeline.push({
kind:"live",date:g.d,dateText:fdate(g.d),name:g.t,url:g.u||"",});
});
(YOUTUBE_TIMELINE[y]||[]).forEach(function(e){
timeline.push({
kind:"youtube",date:e.date,dateText:fdate(e.date),name:e.name,url:e.url||"",});
});
var anniversaryEvents=[];
if(y==="2018"){
var anniversaryLabels={"VTuberデビュー":1,"ChroNoiR結成":1,"にじさんじゲーマーズデビュー":1,"ド葛本社結成":1};
(meta.milestones||[]).forEach(function(m){
if(String(m.d||"").slice(0,4)!=="2018"||!anniversaryLabels[m.label])return;
timeline.push({
kind:"anniversary",date:m.d,dateText:fdate(m.d).slice(5),name:m.label,url:"",});
anniversaryEvents.push(m);
});
}
var subMilestones=[];
var subsForMilestone=(meta.subscribers||[]).slice().sort(function(a,b){
return a.d<b.d?-1:a.d>b.d?1:0;
});
[[1000000,"annual.milestone.subs100"],[2000000,"annual.milestone.subs200"]].forEach(function(pair){
var target=pair[0];
var hit=null;
for(var si=0;si<subsForMilestone.length;si++){
var s=subsForMilestone[si];
if(Number(s.n)>=target){hit=s;break;}
}
if(hit&&String(hit.d||"").slice(0,4)===y){
timeline.push({
kind:"milestone",date:hit.d,dateText:fdate(hit.d),name:t(pair[1]),url:"",});
subMilestones.push(hit);
}
});
var kindOrder={champion:0,host:1,live:2,youtube:3,anniversary:4,milestone:5};
timeline.sort(function(a,b){
if(a.date!==b.date)return a.date<b.date?-1:1;
return kindOrder[a.kind]-kindOrder[b.kind]||(a.name<b.name?-1:a.name>b.name?1:0);
});
var timelineCounts={
champion:championEvents.length,host:hostEvents.length,live:liveEvents.length,
youtube:(YOUTUBE_TIMELINE[y]||[]).length,anniversary:anniversaryEvents.length,milestone:subMilestones.length,};
const subsAll=subsForMilestone;
var lastSub=null;
var prevSub=null;
subsAll.forEach(function(s){
if(s.d<y+"-01-01")prevSub=s;
if(String(s.d||"").slice(0,4)===y)lastSub=s;
});
var subGain=lastSub?lastSub.n-(prevSub?prevSub.n:0):null;
const prevYearly=stats.yearly.find(r=>Number(r.y)===Number(y)-1);
var yoy=prevYearly&&prevYearly.lh>0
?((Number(yearly.lh)-Number(prevYearly.lh))/Number(prevYearly.lh))*100
:null;
var peak=null;
months.forEach(function(m){
if(!peak||(m.lh||0)>(peak.lh||0))peak=m;
});
var allGamesHours=0;
gameRows.forEach(function(g){
allGamesHours+=g.hours;
});
var gameTotal=Math.max(Number(yearly.lh)||0,allGamesHours);
function gameShare(h){
return gameTotal?(h/gameTotal)*100:0;
}
var topGames=gameRows.slice(0,5);
var otherGames=gameRows.slice(5);
var otherGamesHours=0;
otherGames.forEach(function(g){
otherGamesHours+=g.hours;
});
var nonGameHours=Math.max(0,(Number(yearly.lh)||0)-allGamesHours);
var otherHours=otherGamesHours+nonGameHours;
var gameCells=topGames.map(function(g){
return{
name:g.name,fullName:g.name,hours:g.hours,count:g.streams,share:gameShare(g.hours),type:"game",};
});
if(otherHours>0.01){
gameCells.push({
name:t("annual.other"),fullName:t("annual.other"),hours:otherHours,count:otherGames.length,share:gameShare(otherHours),type:"other",sub:t("annual.otherBreakdown",{
n:num(otherGames.length),h:hoursText(nonGameHours),}),});
}
var topPartners=partnerRows.slice(0,10);
var restPartners=partnerRows.slice(10);
var otherPartnerHours=0;
restPartners.forEach(function(p){
otherPartnerHours+=p.hours;
});
var resultCounts={champion:0,runnerup:0,third:0,top10:0,out:0,host:0,other:0};
eventsInYear.forEach(function(e){
var k=resultRank(e.result);
if(k==="unknown"||k==="other")k="other";
if(resultCounts[k]==null)k="other";
resultCounts[k]+=1;
});
var resultOrder=["champion","runnerup","third","top10","out","host","other"];
var results=[];
resultOrder.forEach(function(k){
if(!resultCounts[k])return;
results.push({
key:k,label:t("result."+k),count:resultCounts[k],});
});
var resultTotal=eventsInYear.length;
var acc=0;
results.forEach(function(s,i){
var pct=i===results.length-1
?100-acc
:Math.round((s.count/(resultTotal||1))*10000)/100;
s.pct=pct;
acc+=pct;
});
return{
year:y,yearly:yearly,months:months,hours:Number(yearly.lh)||0,streams:Number(yearly.live)||0,records:Number(yearly.n)||0,songs:songsInYear.length,originals:originals,covers:covers,events:eventsInYear.length,
champions:championEvents.length,championEvents:championEvents,hostEvents:hostEvents,liveEvents:liveEvents,timeline:timeline,timelineCounts:timelineCounts,partners:partnerRows.length,topPartners:topPartners,
otherPartners:{count:restPartners.length,hours:otherPartnerHours},games:gameRows,topGames:topGames,gameCells:gameCells,gameTotal:gameTotal,nonGameHours:nonGameHours,gameMonths:(stats.gamesMonthly||{})[y]||null,
peak:peak,dates:{start:start,end:end,partial:partial},lastSub:lastSub,subGain:subGain,yoy:yoy,results:results,resultTotal:resultTotal,};
}
function annualSummary(d){
var parts=[];
parts.push(t("annual.summary.s1",{
year:d.year,streams:num(d.streams),hours:hoursText(d.hours),})
);
var topGame=d.topGames[0];
var topPartner=d.topPartners[0];
if(topGame&&topPartner){
parts.push(t("annual.summary.s2",{game:topGame.name,partner:topPartner.name}));
}else if(topGame){
parts.push(t("annual.summary.s2Game",{game:topGame.name}));
}else if(topPartner){
parts.push(t("annual.summary.s2Partner",{partner:topPartner.name}));
}
if(d.champions){
parts.push(t("annual.summary.s3",{
songs:num(d.songs),events:num(d.events),wins:num(d.champions),})
);
}else{
parts.push(t("annual.summary.s3NoWin",{
songs:num(d.songs),events:num(d.events),})
);
}
return parts.join("");
}
function annualFacts(d,onPage=false){
var topPartner=d.topPartners[0];
var hoursSub=d.dates.partial
?t("annual.partial",{d:fdate(d.dates.end)})
:d.yoy==null
?t("annual.f.hoursNoPrev")
:t("chart.yoy",{p:annualYoyText(d.yoy)});
return[
{label:t("annual.f.hours"),value:hoursText(d.hours),sub:hoursSub},
{label:t("annual.f.streams"),value:num(d.streams),sub:(onPage?"":scopeName()+" · ")+t("annual.f.streamsSub",{n:num(d.records)})},
{label:t("annual.f.songs"),value:num(d.songs),sub:t("annual.f.songsSub",{o:num(d.originals),c:num(d.covers)})},
{label:t("annual.f.events"),value:num(d.events),sub:d.champions?t("annual.f.eventsSub",{w:num(d.champions)}):t("annual.f.eventsSubNone")},
{label:t("annual.f.partners"),value:num(d.partners),linkName:onPage&&topPartner?.name,sub:topPartner?topPartner.name+"（"+hoursText(topPartner.hours)+"）":"—"},
{label:t("annual.f.subs"),value:d.subGain==null?"—":(d.subGain>0?"+":"")+num(d.subGain),sub:d.lastSub?t("annual.f.subsSub",{n:num(d.lastSub.n),d:fdate(d.lastSub.d)}):"—"},
];
}
function rankFirsts(items, hoursOf) {
  return items
    .map((item, index) => {
      const h = hoursOf(item[0]);
      const t = Date.parse(item[1]);
      return {
        item,
        hours: Number.isFinite(h) && h > 0 ? h : 0,
        date: Number.isNaN(t) ? Infinity : t,
        index
      };
    })
    .sort((a, b) => b.hours - a.hours || a.date - b.date || a.index - b.index)
    .map(({ item, hours }) => ({ item, hours }));
}

function renderFirstGroup(label, ranked, entry) {
  const total = ranked.length;
  const entries = ranked.slice(0, 5).map(r => entry(r.item, r.hours)).join("");
  return `<div class="ax-first"><h3>${label} <strong>${num(total)}</strong></h3>${entries}</div>`;
}
function firstGroups(d){
 const year=String(d.year);
 const data=KZ.firsts?.[year]||{};
 const gameByName=new Map(games.map(g=>[g.n,g]));
 const partnerByName=new Map(partners.map(p=>[p.n,p]));
 return [
  [t("record.firstGames"),rankFirsts(data.games||[],name=>Number(gameByName.get(name)?.y?.[year]?.[1]))],
  [t("record.firstPeople"),rankFirsts(data.people||[],name=>{
   const partner=partnerByName.get(name);
   return partner?Number(partnerYearStat(partner,year).h):0;
  })]
 ];
}
function posterRecords(d){
 return firstGroups(d).map(([label,ranked])=>{
  const best=ranked[0];
  const sub=best?.hours
   ?fdate(best.item[1])+" "+best.item[0]+"（"+t("record.firstLongest",{h:hoursText(best.hours)})+"）"
   :(ranked.length?t("record.firstNoDuration"):"");
  return {label,value:num(ranked.length),sub};
 });
}
function timelineSummary(d){
 return ["champion","host","live","anniversary","milestone"]
  .filter(key=>d.timelineCounts[key]>0)
  .map(key=>t("annual.timeline."+key)+" "+num(d.timelineCounts[key])).join(t("annual.metaSep"));
}
function posterModel(d){
var bg="";
try{
bg=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
}catch(e){}
var showPeriod=d.year==="2018"||d.dates.partial;
return{
lang:I18N?I18N.lang:"ja",bg:bg||"#17150f",filename:"kuzuha-annual-"+d.year+(I18N&&I18N.lang==="zh"?"-zh":"-ja")+".png",
year:d.year,period:showPeriod?fdate(d.dates.start)+"–"+fdate(d.dates.end):"",partial:showPeriod&&d.dates.partial?t("annual.inProgress"):"",summary:annualSummary(d),
numbers:{title:t("annual.section.numbers"),items:annualFacts(d)},
months:{title:t("annual.section.shape"),meta:hoursText(d.hours),unit:t("chart.hoursUnit"),peakLabel:d.peak?t("chart.yearPeak",{m:d.peak.m,h:num(d.peak.lh,1)}):"",rows:d.months},
games:{title:t("annual.games"),meta:hoursText(d.gameTotal),total:d.gameTotal,rows:d.gameCells,note:t("annual.gamesNote")},
 partners:{title:t("annual.partners"),meta:t("annual.partnersMeta")+" ／ "+programScopeName(),rows:d.topPartners,read:t("annual.partnersRead"),note:annualPartnersRule(d.year)+" "+programScopeDetail(),other:d.otherPartners.count>0?t("annual.otherPartners",{n:num(d.otherPartners.count),h:hoursText(d.otherPartners.hours)}):""},
results:{title:t("annual.results"),meta:t("annual.resultsTotal",{n:num(d.resultTotal)}),rows:d.results,note:t("annual.resultsNote")},
records:{title:t("annual.section.records"),note:t("record.firstNote"),rows:posterRecords(d)},
timeline:{title:t("annual.timeline"),meta:timelineSummary(d),rows:d.timeline.map(function(ev){return{date:ev.dateText,kind:ev.kind,kindLabel:t("annual.timeline."+ev.kind),name:ev.name};})},
footer:[t("notes.source"),t("notes.page"),"kzhrepo.vercel.app"],
};
}
function annualYearsChipsHtml(selected){
var years=annualYears();
var current=String(selected||"");
return('<div class="annual-years" role="group" aria-label="'+esc(t("annual.yearGroup"))+'">'+chipsHtml(years.map(function(y){
return{v:y,label:y};
}),"annualyear",current
)+"</div>"+'<label class="annual-year-picker"><span class="annual-year-label">'+esc(t("annual.yearGroup"))+"</span>"+
selectHtml("annual-year-select","annualyear",years.map(function(y){
return{v:y,label:y};
}),current,t("annual.yearGroup"))+"</label>"
);
}
function selectAnnualYear(v,focusSelect){
if(!v||v===state.y)return;
invalidateExport();
state.y=v;
syncUrl();
renderContent();
var target=focusSelect
?document.getElementById("annual-year-select")
:document.querySelector('.chip[data-act="annualyear"][data-v="'+v+'"]');
if(target&&target.focus)target.focus();
}
function annualResultsHtml(d){
if(!d.results.length)return"";
var total=d.resultTotal;
var head='<div class="annual-subhead"><h3>'+esc(t("annual.results"))+"</h3>"+'<span class="annual-subhead-meta">'+esc(t("annual.resultsTotal",{n:num(total)}))+"</span></div>";
if(d.results.length<2){
return('<div class="annual-results">'+head+'<p class="annual-results-single">'+esc(d.results[0].label+" "+num(d.results[0].count)+" "+t("unit.events"))+"</p>"+
'<p class="annual-note">'+esc(t("annual.resultsNote"))+"</p></div>"
);
}
var bar=d.results
.map(function(s){
return('<span class="results-seg results-seg--'+s.key+'" style="width:'+s.pct.toFixed(2)+'%" title="'+esc(s.label+" "+num(s.count))+'"></span>'
);
})
.join("");
var legend=d.results
.map(function(s){
return('<li><span class="results-swatch results-swatch--'+s.key+'"></span>'+'<span class="results-label">'+esc(s.label)+"</span>"+'<span class="results-count">'+num(s.count)+"</span></li>"
);
})
.join("");
return('<div class="annual-results">'+head+'<div class="results-bar" aria-hidden="true">'+bar+"</div>"+'<ul class="results-legend">'+legend+"</ul>"+'<p class="annual-note">'+esc(t("annual.resultsNote"))+"</p></div>"
);
}
function annualTimelineHtml(d){
if(!d.timeline.length){
return'<p class="annual-note">'+esc(t("annual.timelineEmpty"))+"</p>";
}
var rows=d.timeline
.map(function(ev){
var name=ev.url
?'<a class="annual-timeline-name" lang="ja" href="'+esc(ev.url)+'" target="_blank" rel="noopener noreferrer">'+esc(ev.name)+"</a>"
:'<span class="annual-timeline-name" lang="ja">'+esc(ev.name)+"</span>";
return('<li class="annual-timeline-item is-'+ev.kind+'">'+'<span class="annual-timeline-date">'+esc(ev.dateText)+"</span>"+'<span class="annual-timeline-dot" aria-hidden="true"></span>'+'<div class="annual-timeline-body">'+
'<span class="annual-timeline-kind is-'+ev.kind+'">'+esc(t("annual.timeline."+ev.kind))+"</span>"+name+"</div></li>"
);
})
.join("");
return'<ol class="annual-timeline">'+rows+"</ol>";
}
function annualRecordsHtml(d){
 function entry([name,date,title,url], hours){
  const side='<span class="ax-first-side"><span class="ax-first-hours">'+E(hours>0?hoursText(hours):"—")+'</span>'+(url?'<span class="ax-first-arrow">↗</span>':"")+'</span>';
  const label='<time datetime="'+E(date)+'">'+fdate(date).slice(5)+'</time><span class="ax-first-name" lang="ja">'+E(name)+'</span>';
  return url?'<a href="'+E(url)+'" title="'+E(title)+'" target="_blank" rel="noopener noreferrer">'+label+side+'</a>':
    '<div>'+label+side+'<small lang="ja">'+E(title)+'</small></div>';
 }
 const groups=firstGroups(d).map(([label,ranked])=>renderFirstGroup(E(label),ranked,entry));
 return '<p class="annual-note">'+E(t("record.firstNote"))+' '+E(t("record.firstHoursNote"))+'</p><div class="ax-split">'+groups.join("")+'</div>';
}
function annualPartnersRule(year){
/* 2023 以后取「联动20XX」表，不再按配信长度自算，2018–2022 的注释只在那些年显示 */
return t(Number(year)<=2022?"annual.partnersNoteOld":"annual.partnersNote");
}
function viewAnnual(d){
 if(comparison)return pageHead("page.compare",annualRangeText(),null,"page-head--annual");
 if(!d)return pageHead("page.annual","","notes.annualRule")+emptyState(t("annual.empty"),false);
 const year=d.year;
 const facts=annualFacts(d,true).map(({label,value,sub,linkName})=>{
  const detail=linkName?'<a href="'+esc(partnerLink(linkName))+'" lang="ja">'+esc(linkName)+"</a>（"+esc(hoursText(d.topPartners[0].hours))+"）":esc(sub);
  return recordCell(label,esc(value),detail);
 });
var gameBlock;
if(d.gameCells.length>=4){
gameBlock='<div class="annual-games-block">'+
'<div class="annual-wide annual-treemap"><div class="chart" id="chart-games"></div></div>'+'<p class="annual-note">'+esc(t("annual.gamesNote"))+"</p></div>";
}else{
gameBlock='<p class="annual-note">'+esc(t("annual.gamesEmpty"))+"</p>";
}
var gameMonthBlock="";
if(d.gameMonths&&d.gameCells.length>=4){
gameMonthBlock='<div class="annual-games-block">'+'<div class="annual-subhead"><h3>'+esc(t("annual.gamesMonth"))+"</h3></div>"+
'<div class="annual-wide"><div class="chart" id="chart-games-month"></div></div>'+"</div>";
}
var otherPartners=d.otherPartners.count>0
?'<p class="annual-other-row">'+esc(t("annual.otherPartners",{n:num(d.otherPartners.count),h:hoursText(d.otherPartners.hours)}))+"</p>"
:"";
var records=annualRecordsHtml(d);
var results=annualResultsHtml(d);
var timelineHtml=annualTimelineHtml(d);
var partnersMeta=t("annual.partnersMeta")+" ／ "+programScopeName();
var timelineMeta=timelineSummary(d);
 return(pageHead("page.annual",annualRangeText(),Number(year)<=2022?["notes.annualRule","notes.partnersOld"]:["notes.annualRule"],"page-head--annual")+'<div class="annual-tools">'+annualYearsChipsHtml(year)+
'<button type="button" class="btn btn-ghost annual-export" data-act="annualexport">'+esc(t("annual.exportOpen"))+'</button>'+
'<span class="annual-export-status" role="status" aria-live="polite"></span></div>'+'<article class="annual" aria-labelledby="annual-year">'+'<div class="annual-head">'+
'<h2 class="annual-year" id="annual-year">'+esc(d.year)+"</h2>"+'<div class="annual-head-body">'+'<p class="annual-period">'+esc(fdate(d.dates.start)+"–"+fdate(d.dates.end))+(d.dates.partial
?' <span class="annual-partial">'+esc(t("annual.inProgress"))+"</span>"
:"")+"</p>"+'<p class="annual-summary">'+esc(annualSummary(d))+"</p>"+"</div></div>"+'<section class="section">'+'<div class="section-head"><h2>'+esc(t("annual.section.numbers"))+"</h2></div>"+
'<div class="facts-grid annual-facts">'+facts.join("")+"</div></section>"+'<section class="section">'+'<div class="section-head"><h2>'+esc(t("annual.section.shape"))+"</h2></div>"+'<div class="chart" id="chart-annual"></div></section>'+'<section class="section">'+
'<div class="section-head annual-section-head"><h2>'+esc(t("annual.games"))+'</h2><span class="annual-subhead-meta">'+esc(hoursText(d.gameTotal))+"</span></div>"+gameBlock+gameMonthBlock+"</section>"+'<section class="section">'+'<div class="section-head annual-section-head"><h2>'+esc(t("annual.partners"))+"</h2>"+
'<span class="annual-subhead-meta">'+esc(partnersMeta)+"</span></div>"+'<div class="annual-wide annual-scatter"><div class="chart" id="chart-partners"></div></div>'+otherPartners+
'<p class="annual-note">'+esc(t("annual.partnersRead"))+"</p>"+'<p class="annual-note">'+esc(annualPartnersRule(d.year))+"</p></section>"+'<section class="section">'+
'<div class="section-head"><h2>'+esc(t("annual.section.records"))+"</h2></div>"+records+results+
"</section>"+'<section class="section">'+
'<div class="section-head"><h2>'+esc(t("annual.timeline"))+"</h2>"+'<span class="annual-subhead-meta">'+esc(timelineMeta)+"</span></div>"+timelineHtml+"</section></article>"
);
}
function viewStreamsSkeleton(){
return pageHead("page.streams")+'<div class="skeleton">'+esc(t("skeleton.streams"))+"</div>";
}
function viewNotFound(){
return('<div class="page-head">'+'<div class="page-head-main">'+"<h1>"+esc(t("page.notfound"))+"</h1></div></div>"+'<div class="empty"><p>'+esc(t("error.notfound"))+"</p>"+
'<a class="btn btn-primary" href="/">'+esc(t("error.home"))+"</a></div>"
);
}
function typeFilterSummary(sel){
var labels=sel.map(typeLabel);
if(!labels.length)return{text:t("filter.all"),aria:t("filter.all")};
if(labels.length===1)return{text:labels[0],aria:labels[0]};
return{
text:t("filter.typeMore",{name:labels[0],n:num(labels.length-1)}),
aria:labels.join("、")+"（"+t("filter.typeCount",{n:num(labels.length)})+"）",
};
}
function typeFilterToggleHtml(sel){
var summary=typeFilterSummary(sel);
var label=t("filter.streamTypes");
return'<button type="button" class="filter-btn type-filter-toggle" data-act="typefilter" aria-expanded="'+typeFilterOpen+'" aria-controls="stream-type-chips" aria-label="'+esc(label+"："+summary.aria)+'">'+
'<span class="f-label">'+esc(label)+'</span><span class="filter-val type-filter-value">'+esc(summary.text)+'</span><span class="chev">'+ICON("chevron-down")+"</span></button>";
}
function syncTypeFilterToggle(view){
var box=view&&view.querySelector?view.querySelector(".type-filter"):null;
if(!box)return;
var btn=box.querySelector('[data-act="typefilter"]');
if(!btn)return;
var summary=typeFilterSummary(parseTypes(state.t));
var value=btn.querySelector(".type-filter-value");
if(value&&value.textContent!==summary.text)value.textContent=summary.text;
var aria=t("filter.streamTypes")+"："+summary.aria;
if(btn.getAttribute("aria-label")!==aria)btn.setAttribute("aria-label",aria);
btn.setAttribute("aria-expanded",String(typeFilterOpen));
box.classList.toggle("is-open",typeFilterOpen);
}
function setTypeFilterOpen(open){
typeFilterOpen=!!open;
syncTypeFilterToggle(document.getElementById("view"));
}
function streamTypeBarHtml(){
var sel=parseTypes(state.t);
var allOn=!sel.length;
function chip(key,label){
var on=sel.indexOf(key)>=0;
return'<button type="button" class="chip type-chip" data-act="type" data-v="'+esc(key)+'" aria-pressed="'+on+'">'+esc(label)+"</button>";
}
var buttons=TYPE_BAR_TYPES.map(function(k){return chip(k,typeLabel(k));}).join("");
return'<div class="type-filter type-filter--collapsible'+(typeFilterOpen?" is-open":"")+'">'+
typeFilterToggleHtml(sel)+
'<div class="chips type-chips" id="stream-type-chips" role="group" aria-label="'+esc(t("filter.streamTypes"))+'">'+
'<button type="button" class="chip type-chip" data-act="type" data-v="" aria-pressed="'+allOn+'">'+esc(t("filter.all"))+"</button>"+buttons+
"</div></div>";
}
var LIST_ROUTES={streams:1,songs:1,events:1,collabs:1,games:1};
function streamsDataReadyForView(extra=0){
 if(state.route!=="streams")return true;
 if(state.ev)return !!(streamsComplete&&streams);
 if(state.y&&yearsList.includes(state.y)){
  return !!(streams&&KZ.streamsYears&&KZ.streamsYears[state.y]);
 }
if(hasFilters()||state.sort!=="new"||state.limit+extra>60||restorePoint)return !!(streamsComplete&&streams);
return !!(streams&&KZ.streamsMeta?.years?.length&&missingStreamYear(state.limit+extra)==null);
}
function streamCardListHtml(list,from,to){
var out="";
for(var i=from;i<to;i++)out+=streamCard(list[i],i,true);
return out;
}
function streamsTotalForList(list){
return hasFilters()?list.length:streamsTotal();
}
function streamResultsHtml(list){
var condition=eventConditionHtml();
if(!list.length)return condition+streamsEmptyStateHtml();
var shownCount=Math.min(state.limit,list.length);
var total=streamsTotalForList(list);
return condition+'<div class="card-grid card-grid--streams">'+streamCardListHtml(list,0,shownCount)+"</div>"+(total>shownCount
?'<button type="button" class="load-more" data-act="more">'+esc(t("loadmore",{n:num(total-shownCount)}))+"</button>"
:"");
}
function replaceAfterToolbar(view,html){
 const bar=view.querySelector(".toolbar");
 if(!bar)return false;
 // Every list renders its results and optional pagination directly after its toolbar.
 while(bar.nextSibling)bar.nextSibling.remove();
 bar.insertAdjacentHTML("afterend",html);
 return true;
}
function updateStreamMoreButton(view,list,shownCount){
var btn=view.querySelector('[data-act="more"]');
var rest=streamsTotalForList(list)-shownCount;
if(rest>0){
var text=t("loadmore",{n:num(rest)});
if(btn){
btn.textContent=text;
btn.removeAttribute("aria-busy");
}else{
var grid=view.querySelector(".card-grid--streams");
if(grid)grid.insertAdjacentHTML("afterend",'<button type="button" class="load-more" data-act="more">'+esc(text)+"</button>");
}
}else if(btn&&btn.parentNode){
btn.parentNode.removeChild(btn);
}
}
function updateStreamCountForList(list,shownCount){
var total=list.length;
var minutes=streamListMinutes(list);
if(!hasFilters()){
total=streamsTotal();
var im=streamsIndexMinutes();
if(im!=null)minutes=im;
}
setCountLineHtml(countLineHtml(total,shownCount,minutes));
}
function setCountLineHtml(html){
var el=document.querySelector(".count-line");
if(el&&el.innerHTML!==html)el.innerHTML=html;
}
function setInputValuePreservingCaret(input,val){
if(!input||input.value===val)return;
var focused=document.activeElement===input;
var start=input.selectionStart;
var end=input.selectionEnd;
input.value=val;
if(focused&&input.setSelectionRange){
var len=val.length;
var s=start==null?len:Math.min(start,len);
var e=end==null?len:Math.min(end,len);
try{input.setSelectionRange(s,e);}catch(err){}
}
}
function syncSearchControl(){
var input=document.getElementById("search-input");
if(!input)return;
var ph=searchPlaceholder();
if(input.getAttribute("placeholder")!==ph){
input.setAttribute("placeholder",ph);
input.setAttribute("aria-label",ph);
}
setInputValuePreservingCaret(input,state.q||"");
var clear=input.parentNode&&input.parentNode.querySelector?input.parentNode.querySelector(".search-clear"):null;
if(clear)clear.hidden=!state.q;
}
function syncProgramControls(){
var include=!!includePrograms;
var nodes=document.querySelectorAll('[data-act="programs"]');
for(var i=0;i<nodes.length;i++){
var n=nodes[i];
var on=(n.getAttribute("data-v")==="1")===include;
if(n.getAttribute("aria-pressed")!==String(on))n.setAttribute("aria-pressed",String(on));
}
var notes=document.querySelectorAll(".scope-note");
for(var j=0;j<notes.length;j++)notes[j].textContent=programScopeDetail();
var badges=document.querySelectorAll(".scope-badge");
for(var k=0;k<badges.length;k++)badges[k].textContent=t("scope.partners")+"："+programScopeName();
}
function syncListControls(){
 const view=document.getElementById("view");
 if(!composing&&!searchDirty)syncSearchControl();
 if(state.route==="collabs")syncProgramControls();
 const sort=view.querySelector('[data-act="sortsel"]');
 if(sort&&sort.value!==state.sort)sort.value=state.sort;
 const types=parseTypes(state.t);
 for(const chip of view.querySelectorAll('.type-chip,[data-act="songkind"],.tab[data-act="tab"]')){
  const {act,v}=chip.dataset;
  const on=act==="type"?(v?types.includes(v):!types.length):v===(act==="tab"?state.tab:state.c);
  if(chip.getAttribute("aria-pressed")!==String(on))chip.setAttribute("aria-pressed",String(on));
 }
 if(state.route==="songs")syncSongKindChips(view,state);
 syncTypeFilterToggle(view);
}
function setViewBusy(view,busy){
if(!view)return;
if(busy){
view.setAttribute("aria-busy","true");
view.setAttribute("data-loading","true");
view.removeAttribute("data-ready");
if(!view.querySelector(".loading-note")){
view.insertAdjacentHTML("beforeend",'<span class="loading-note" role="status">'+esc(t("loading"))+"</span>");
}
}else{
view.removeAttribute("aria-busy");
view.removeAttribute("data-loading");
view.setAttribute("data-ready","true");
view.querySelector('[data-act="more"]')?.removeAttribute("aria-busy");
var note=view.querySelector(".loading-note");
if(note&&note.parentNode)note.parentNode.removeChild(note);
}
}
function listShellReady(){
var view=document.getElementById("view");
if(!view||lastRenderedRoute!==state.route)return false;
if(state.find)return false;
if(!LIST_ROUTES[state.route])return false;
if(!view.querySelector(".toolbar"))return false;
if(state.route==="collabs"&&state.p)return false;
if(state.route==="games"&&state.g)return false;
if(view.getAttribute("data-prerender")==="streams"&&PRERENDER_ROUTE==="streams")return false;
return true;
}
function applyStreamsResults(view,list=sortStreams(streamsFiltered())){
if(!replaceAfterToolbar(view,streamResultsHtml(list))){
renderContent();
return;
}
var shownCount=Math.min(state.limit,list.length);
updateStreamCountForList(list,shownCount);
if(Charts&&Charts.hideTip)Charts.hideTip();
}
function applyOtherListResults(route,view){
 const renderList={songs:viewSongs,events:viewEvents,collabs:viewCollabs,games:viewGames}[route];
 const {countHtml,resultsHtml}=renderList(true);
 replaceAfterToolbar(view,resultsHtml);
 setCountLineHtml(countHtml);
 if(Charts&&Charts.hideTip)Charts.hideTip();
}
function refreshListRoute(opts){
opts=opts||{};
var route=state.route;
if(!listShellReady()){renderRoute();return;}
var view=document.getElementById("view");
var seq=++listOpSeq;
syncListControls();
renderFilters();
var jobs=[];
 neededData(route).forEach(function(name){
  if(!loaded.has(name))jobs.push(name==="search-aliases"?loadData(name).catch(function(){}):loadData(name));
 });
 if(route==="streams"){
if(!streamsDataReadyForView())jobs.push(ensureStreamsForView());
}
var finish=function(){
if(seq!==listOpSeq||state.route!==route)return;
if(route==="streams")applyStreamsResults(view);
else applyOtherListResults(route,view);
setViewBusy(view,false);
if(opts.remember)remember();
};
if(jobs.length){
setViewBusy(view,true);
Promise.all(jobs).then(finish,function(){
if(seq!==listOpSeq||state.route!==route)return;
setViewBusy(view,false);
replaceAfterToolbar(view,'<div class="empty" role="alert"><p>'+esc(t("error.streams"))+'</p><button type="button" class="btn btn-ghost" data-act="retry">'+esc(t("error.retry"))+'</button></div>');
});
}else finish();
}
function moreStreams(){
 const view=document.getElementById("view");
 const btn=view.querySelector('[data-act="more"]');
 if(!btn||btn.getAttribute("aria-busy")==="true"||view.hasAttribute("data-loading"))return;
 if(!listShellReady()){state.limit+=60;renderRoute();return;}
 const seq=++listOpSeq;
 const finish=function(){
  if(seq!==listOpSeq||!btn.isConnected)return;
  const list=sortStreams(streamsFiltered());
  const grid=view.querySelector(".card-grid--streams");
  const mounted=grid?.children;
  const count=mounted?.length||0;
  // Loading more yearly shards changes dataStamp even when the visible prefix is unchanged.
  const samePrefix=count>0&&count<=list.length&&Array.prototype.every.call(mounted,
    (card,i)=>card.dataset.streamId===String(list[i].i));
  const focused=document.activeElement===btn;
  state.limit+=60;
  if(samePrefix){
   const end=Math.min(state.limit,list.length);
   grid.insertAdjacentHTML("beforeend",streamCardListHtml(list,count,end));
   updateStreamMoreButton(view,list,end);
   updateStreamCountForList(list,end);
  }else applyStreamsResults(view,list);
  setViewBusy(view,false);
  if(focused&&!btn.isConnected){
   const firstNew=view.querySelector(".card-grid--streams")?.children[count];
   const target=view.querySelector('[data-act="more"]')||firstNew?.querySelector(".card-title a,.card-watch");
   target?.focus({preventScroll:true});
  }
  remember();
 };
 if(streamsDataReadyForView(60))return finish();
 btn.setAttribute("aria-busy","true");
 setViewBusy(view,true);
 ensureAllStreams().then(finish,function(){
  if(seq!==listOpSeq)return;
  btn.removeAttribute("aria-busy");
  setViewBusy(view,false);
  btn.textContent=t("error.retry");
 });
}
function viewStreams(){
var list=sortStreams(streamsFiltered());
var shown=list.slice(0,state.limit);
var total=list.length;
var minutes=streamListMinutes(list);
if(!hasFilters()){
total=streamsTotal();
var im=streamsIndexMinutes();
if(im!=null)minutes=im;
}
var sorts=[
{v:"new",label:t("sort.new")},{v:"old",label:t("sort.old")},{v:"dur",label:t("sort.dur")},{v:"views",label:t("sort.views")},];
return(pageHead("page.streams","",hasViewCounts()?"notes.views":"")+streamsControlsHtml(sorts,total,shown.length,minutes)+streamResultsHtml(list));
}
function songYearRows(){
var byYear=Object.create(null);
(songs||[]).forEach(function(s){
var y=(s.d||"").slice(0,4);
if(!y)return;
var r=byYear[y]||(byYear[y]={y:y,cover:0,original:0});
if(s.k==="オリジナル")r.original+=1;
else if(s.k==="カバー")r.cover+=1;
});
return Object.keys(byYear)
.sort()
.map(function(y){
return byYear[y];
});
}
function viewSongs(resultsOnly=false){
var list=songsFiltered();
var groups=songGroups(list);
if(state.sort==="title"){
groups.sort(function(a,b){return a.title.localeCompare(b.title,"ja");});
}
var shown=groups.slice(0,state.limit);
var sorts=[
{v:"new",label:t("sort.new")},{v:"title",label:t("sort.title")},];
var kindChips=songKindChipsHtml(state);
var topSongs=allSongGroups()
.slice()
.sort(function(a,b){
return b.rows.length-a.rows.length||(a.title<b.title?-1:a.title>b.title?1:0);
})
.slice(0,8);
var maxSing=topSongs.length?topSongs[0].rows.length:1;
var topBars=topSongs
.map(function(g){
return('<div class="bar-row">'+'<a class="b-name" lang="ja" href="/songs/?q='+encodeURIComponent(g.title)+'" title="'+esc(g.title)+'" data-song-list>'+esc(g.title)+"</a>"+'<span class="b-track"><span class="b-fill" style="width:'+
Math.max(2,(g.rows.length/maxSing)*100).toFixed(1)+'%"></span></span>'+'<span class="b-value">'+num(g.rows.length)+" "+esc(t("unit.times"))+"</span></div>"
);
})
.join("");
const countHtml=esc(t("count.songs",{groups:num(groups.length),list:num(list.length),shown:num(shown.length)}));
const resultsHtml=(list.length
?takesHead()+'<ol class="records">'+shown.map(songGroupCard).join("")+"</ol>"+(groups.length>shown.length
?'<button type="button" class="load-more" data-act="more">'+esc(t("loadmore",{n:num(groups.length-shown.length)}))+"</button>"
:"")
:listEmptyStateHtml("songs",t("empty.songs"),state));
if(resultsOnly)return {countHtml,resultsHtml};
return(pageHead("page.songs")+'<section class="section"><div class="section-head"><h2>'+esc(t("section.songStats"))+"</h2></div>"+'<div class="chart" id="chart-song-years"></div></section>'+
'<section class="section"><div class="section-head section-head--song-top"><h2>'+esc(t("section.topSongs"))+' <span class="scope-badge">'+esc(t("song.topAllYears"))+"</span></h2>"+'<a class="section-link" href="/songs/" data-song-list>'+esc(t("section.allSongs"))+"</a></div>"+
'<div class="bar-list bar-list--songs">'+topBars+"</div></section>"+'<div class="songs-list-start" id="songs-list" style="margin-bottom:var(--s4)">'+kindChips+"</div>"+
listToolbarHtml("songs",state,countHtml,sorts)+resultsHtml
);
}
function viewEvents(resultsOnly=false){
var isGoods=state.tab==="goods";
var list=isGoods?goodsFiltered():eventsFiltered();
var shown=list.slice(0,state.limit);
var champions=isGoods?0:list.filter(function(e){return resultRank(e.result)==="champion";}).length;
var sorts=[
{v:"new",label:t("sort.new")},{v:"old",label:t("sort.old")},];
const countHtml=esc(t(isGoods?"count.goods":"count.events",{total:num(list.length),shown:num(shown.length)}))+(isGoods||!champions
?""
:'<span class="sep" aria-hidden="true">／</span><span class="count-accent">'+esc(t("count.champions",{n:num(champions)}))+"</span>");
const resultsHtml=(list.length
?'<ol class="records">'+shown.map(isGoods?goodsRow:eventRow).join("")+"</ol>"+(list.length>shown.length
?'<button type="button" class="load-more" data-act="more">'+esc(t("loadmore",{n:num(list.length-shown.length)}))+"</button>"
:"")
:listEmptyStateHtml("events",t("empty.events"),state));
if(resultsOnly)return {countHtml,resultsHtml};
return(pageHead("page.events")+'<div class="tabs" role="group" aria-label="'+esc(t("page.events"))+'">'+'<button type="button" class="tab" data-act="tab" data-v="events" aria-pressed="'+(!isGoods)+'">'+
esc(t("tab.events"))+"</button>"+'<button type="button" class="tab" data-act="tab" data-v="goods" aria-pressed="'+isGoods+'">'+esc(t("tab.goods"))+"</button></div>"+
listToolbarHtml("events",state,countHtml,sorts)+resultsHtml
);
}
function partnerFirstLive(name){
var rows=streams||[];
var best=null;
for(var i=0;i<rows.length;i++){
var s=rows[i];
if(!s||!s.r||s.r.indexOf(name)<0)continue;
if(s.q!=="self"&&s.q!=="other")continue;
if(!best||s.d<best.d||(s.d===best.d&&s.i<best.i))best=s;
}
return best;
}
function partnerDetail(p){
var y=state.y;
var inYear=function(d){return!y||String(d||"").slice(0,4)===y;};
 var allList=(streams||[])
 .filter(function(s){
 if(s.r.indexOf(p.n)<0)return false;
 if(s.px&&!s.pf)return false;
 if(s.pg&&!includePrograms)return false;
 return true;
})
.sort(function(a,b){return a.d>b.d?-1:1;});
var list=y?allList.filter(function(s){return inYear(s.d);}):allList;
var recent=list.slice(0,6);
var songsWithAll=songs
.filter(function(s){return s.r.indexOf(p.n)>=0&&inYear(s.d);})
.sort(function(a,b){return a.d>b.d?-1:1;});
var eventsWithAll=events
.filter(function(e){return e.members.indexOf(p.n)>=0&&inYear(e.date);})
.sort(function(a,b){return(a.date||"")>(b.date||"")?-1:1;});
var songsWith=songsWithAll.slice(0,6);
var eventsWith=eventsWithAll.slice(0,6);
var st=y?partnerYearStat(p,y):Object.assign({so:p.so,ev:p.ev},partnerTotal(p));
var firstLive=partnerFirstLive(p.n);
var firstDate=firstLive?firstLive.d:"";
var lastDate=list.length?list[0].d:y?"":p.f;
var yearly={};
var yKeySet={};
Object.keys(p.y||{}).forEach(function(k){yKeySet[k]=1;});
Object.keys(p.yp||{}).forEach(function(k){yKeySet[k]=1;});
Object.keys(yKeySet).forEach(function(k){yearly[k]=partnerYearStat(p,k).h;});
var yKeys=Object.keys(yearly).filter(function(k){
var yst=partnerYearStat(p,k);
return yst.h>0.0001||yst.s>0;
}).sort();
var maxY=Math.max.apply(null,yKeys.map(function(k){return yearly[k];}).concat([1]));
var miniBars=yKeys
.map(function(k){
return('<div class="bar-row'+(String(y)===String(k)?" is-on":"")+'">'+'<span class="b-name">'+k+"</span>"+'<span class="b-track"><span class="b-fill" style="width:'+
Math.max(2,(yearly[k]/maxY)*100).toFixed(1)+'%"></span></span>'+'<span class="b-value">'+esc(hoursText(yearly[k]))+"</span></div>"
);
})
.join("");
var yearItems=[{v:"",label:t("partner.allYears")}].concat(yKeys.slice().reverse().map(function(k){
return{v:k,label:t("partner.yearOption",{y:k})};
})
);
var firstStreamHtml=firstLive
?'<section class="section partner-first-stream" aria-labelledby="partner-first-title">'+'<div class="section-head"><h2 id="partner-first-title">'+esc(t("partner.firstStream"))+"</h2></div>"+'<div class="partner-first-card">'+streamCard(firstLive,0)+"</div></section>"
:"";
return('<div class="page-head page-head--detail">'+'<div class="page-head-main">'+"<h1>"+esc(t("partner.title",{name:p.n}))+"</h1>"+pageNote("notes.partnersOld")+"</div>"+
(y?'<span class="page-meta">'+esc(t("partner.yearOption",{y:y}))+"</span>":"")+"</div>"+programToggleHtml()+'<div class="stat-line">'+"<span>"+esc(t("partner.liveCount"))+" <b>"+num(st.s)+"</b></span>"+
"<span>"+esc(t("partner.hours"))+" <b>"+esc(hoursText(st.h))+"</b></span>"+"<span>"+esc(t("partner.songs"))+" <b>"+num(st.so)+"</b></span>"+"<span>"+esc(t("partner.events"))+" <b>"+num(st.ev)+"</b></span>"+
(firstDate?"<span>"+esc(t("partner.first"))+" <b>"+esc(fdate(firstDate))+"</b></span>":"")+(lastDate?"<span>"+esc(t("partner.last"))+" <b>"+esc(fdate(lastDate))+"</b></span>":"")+"</div>"+
chipsHtml(yearItems,"year",state.y)+listSelectedHtml("collabs",state)+'<div class="bar-list bar-list--detail" style="margin-top:var(--s6)">'+miniBars+"</div>"+'<div class="detail-actions">'+
'<button type="button" class="btn btn-primary" data-act="partner" data-v="'+esc(p.n)+'">'+esc(t("partner.filter"))+"</button>"+'<a class="btn-text" href="'+esc("/collabs/"+buildListSearch("collabs",{y:y,q:state.q,sort:state.sort}))+'" data-act="listback" data-route="collabs">'+esc(t("partner.back"))+"</a></div>"+
firstStreamHtml+
'<section class="section"><div class="section-head"><h2>'+esc(t("partner.recent"))+"</h2>"+'<span class="section-link">'+esc(t("partner.recentCount",{total:num(list.length),shown:num(recent.length)}))+
"</span></div>"+'<div class="card-grid">'+recent.map(streamCard).join("")+"</div></section>"+(songsWith.length
?'<section class="section"><div class="section-head"><h2>'+esc(t("partner.songsTitle"))+'</h2><span class="section-link">'+esc(t("partner.newest",{total:num(songsWithAll.length),shown:num(songsWith.length)}))+
'</span></div><ol class="takes takes--titled">'+songsWith.map(function(s){return songRow(s,true);}).join("")+"</ol></section>"
:"")+(eventsWith.length
?'<section class="section"><div class="section-head"><h2>'+esc(t("partner.eventsTitle"))+'</h2><span class="section-link">'+esc(t("partner.newest",{total:num(eventsWithAll.length),shown:num(eventsWith.length)}))+
'</span></div><ol class="records">'+eventsWith.map(eventRow).join("")+"</ol></section>"
:"")
);
}
function viewCollabs(resultsOnly=false){
if(state.p&&!streams){
return pageHead("page.collabs")+'<div class="skeleton">'+esc(t("skeleton.partners"))+"</div>";
}
var selected=null;
if(state.p)selected=partners.find(p=>p.n===state.p);
if(selected)return partnerDetail(selected);
var list=partnersFiltered();
var shown=list.slice(0,state.limit);
var y=state.y;
const maxH=list.reduce((max,p)=>Math.max(max,p.h),1);
var rows=shown
.map(function(p){
 return('<a class="partner-row" href="'+esc("/collabs/"+buildListSearch("collabs",{p:p.n,y:y,q:state.q,sort:state.sort}))+'">'+'<span class="p-name" lang="ja">'+esc(p.n)+"</span>"+
'<span class="p-metrics">'+esc(hoursText(p.h))+" ／ "+num(p.s)+" "+esc(t("unit.times"))+"</span>"+'<span class="p-more"><span class="k">'+esc(t("partner.songs"))+"</span> "+num(p.so)+
' ／ <span class="k">'+esc(t("partner.events"))+"</span> "+num(p.ev)+" ／ "+esc(fdate(p.f))+"</span>"+'<span class="p-bar"><i style="width:'+Math.max(2,(p.h/maxH)*100).toFixed(1)+'%"></i></span></a>'
);
})
.join("");
var sorts=[
{v:"h",label:t("sort.h")},{v:"s",label:t("sort.s")},{v:"so",label:t("sort.so")},{v:"recent",label:t("sort.recent")},];
const countHtml=esc(y?t("count.yearPartners",{y:y,total:num(list.length),shown:num(shown.length)})
:t("count.partners",{total:num(list.length),shown:num(shown.length)}));
const resultsHtml=(list.length
?'<div class="partners">'+partnerHead("collabs")+rows+"</div>"+(list.length>shown.length
?'<button type="button" class="load-more" data-act="more">'+esc(t("loadmore",{n:num(list.length-shown.length)}))+"</button>"
:"")
:listEmptyStateHtml("collabs",y?t("empty.partnersYear",{y:y}):t("empty.partners"),state));
if(resultsOnly)return {countHtml,resultsHtml};
return(pageHead("page.collabs","","notes.partnersOld")+programToggleHtml()+
listToolbarHtml("collabs",state,countHtml,sorts)+resultsHtml
);
}
function gamesFiltered(cond){
cond=cond||state;
var ctx=searchContext(cond.q);
 return games
 .filter(function(g){
 if(!gameMatches(g,ctx))return false;
if(cond.y&&!(g.y&&g.y[cond.y]&&g.y[cond.y][0]))return false;
return true;
})
.sort(function(a,b){
var sort=cond.sort||state.sort;
if(sort==="last")return a.f>b.f?-1:a.f<b.f?1:0;
if(sort==="name")return a.n.localeCompare(b.n,"ja");
var ha=cond.y?(a.y[cond.y]||[0,0])[1]:a.h;
var hb=cond.y?(b.y[cond.y]||[0,0])[1]:b.h;
return hb-ha;
});
}
function gameYearPartners(g,y){
/* 构建时写入的 g.py: {年: [[名前, 本数, 時間], …]}（その年の上位 8 人） */
var rows=(g.py&&g.py[y])||[];
return rows.map(function(r){
return{n:r[0],s:r[1],h:r[2]};
});
}
function gameDetail(g){
var y=state.y;
var stat=y?g.y[y]||[0,0]:[g.s,g.h];
var yKeys=Object.keys(g.y||{}).sort();
var maxY=1;
yKeys.forEach(function(k){
if(g.y[k][1]>maxY)maxY=g.y[k][1];
});
var miniBars=yKeys
.map(function(k){
return('<div class="bar-row'+(String(y)===String(k)?" is-on":"")+'"><span class="b-name">'+k+"</span>"+'<span class="b-track"><span class="b-fill" style="width:'+
Math.max(2,(g.y[k][1]/maxY)*100).toFixed(1)+'%"></span></span>'+'<span class="b-value">'+esc(hoursText(g.y[k][1]))+"</span></div>"
);
})
.join("");
var yearItems=[{v:"",label:t("partner.allYears")}].concat(yKeys.slice().reverse().map(function(k){
return{v:k,label:t("partner.yearOption",{y:k})};
})
);
var recent=[];
if(streams){
recent=streams
.filter(function(s){
return live(s)&&streamHasContent(s,g.n)&&(!y||s.d.slice(0,4)===y);
})
.sort(function(a,b){return a.d>b.d?-1:1;})
.slice(0,6);
}
var partners=y?gameYearPartners(g,y):(g.p||[]);
var maxP=partners.length?partners[0].h:1;
return('<div class="page-head page-head--detail">'+'<div class="page-head-main">'+'<h1 lang="ja">'+esc(g.n)+"</h1>"+pageNote()+"</div>"+
(y?'<span class="page-meta">'+esc(t("partner.yearOption",{y:y}))+"</span>":"")+"</div>"+'<div class="stat-line">'+"<span>"+esc(t("game.liveCount"))+" <b>"+num(stat[0])+"</b></span>"+
"<span>"+esc(t("game.hours"))+" <b>"+esc(hoursText(stat[1]))+"</b></span>"+"<span>"+esc(t("game.first"))+" <b>"+esc(fdate(g.l))+"</b></span>"+"<span>"+esc(t("game.last"))+" <b>"+esc(fdate(g.f))+"</b></span>"+
"</div>"+chipsHtml(yearItems,"year",state.y)+listSelectedHtml("games",state)+'<div class="bar-list bar-list--detail" style="margin-top:var(--s6)">'+miniBars+"</div>"+'<div class="detail-actions">'+
'<button type="button" class="btn btn-primary" data-act="gamefilter" data-v="'+esc(g.n)+'">'+esc(t("game.filter"))+"</button>"+'<a class="btn-text" href="'+esc("/games/"+buildListSearch("games",{y:y,q:state.q,sort:state.sort}))+'" data-act="listback" data-route="games">'+esc(t("game.back"))+"</a></div>"+(partners.length
?'<section class="section"><div class="section-head"><h2>'+esc(t("game.topPartners"))+"</h2></div>"+'<p class="page-note">'+esc(t("game.partnerNote"))+"</p>"+'<div class="partners">'+partners
.map(function(p){
return('<a class="partner-row" href="'+partnerLink(p.n)+'">'+'<span class="p-name" lang="ja">'+esc(p.n)+"</span>"+'<span class="p-metrics">'+esc(hoursText(p.h))+" ／ "+num(p.s)+" "+esc(t("unit.times"))+"</span>"+
'<span class="p-more"></span><span class="p-bar"><i style="width:'+Math.max(2,(p.h/(maxP||1))*100).toFixed(1)+'%"></i></span></a>'
);
})
.join("")+"</div></section>"
:(y?'<section class="section"><div class="section-head"><h2>'+esc(t("game.topPartners"))+"</h2></div>"+'<p class="empty">'+esc(t("game.partnersEmpty"))+"</p></section>":""))+'<section class="section"><div class="section-head"><h2>'+esc(t("game.recent"))+"</h2>"+'<span class="section-link">'+esc(t("partner.recentCount",{total:num(stat[0]),shown:num(recent.length)}))+"</span></div>"+
(recent.length
?'<div class="card-grid">'+recent.map(streamCard).join("")+"</div>"
:'<p class="empty">'+esc(t("skeleton.streams"))+"</p>")+"</section>"
);
}
function viewGames(resultsOnly=false){
var selected=null;
if(state.g)selected=games.filter(function(g){return g.n===state.g;})[0]||null;
if(selected)return gameDetail(selected);
var list=gamesFiltered();
var shown=list.slice(0,state.limit);
var maxH=1;
list.forEach(function(g){
var h=state.y?(g.y[state.y]||[0,0])[1]:g.h;
if(h>maxH)maxH=h;
});
var rows=shown
.map(function(g){
var s=state.y?(g.y[state.y]||[0,0])[0]:g.s;
var h=state.y?(g.y[state.y]||[0,0])[1]:g.h;
 return('<a class="partner-row" href="'+esc("/games/"+buildListSearch("games",{g:g.n,y:state.y,q:state.q,sort:state.sort}))+'">'+'<span class="p-name" lang="ja">'+esc(g.n)+"</span>"+
'<span class="p-metrics">'+esc(hoursText(h))+" ／ "+num(s)+" "+esc(t("unit.times"))+"</span>"+'<span class="p-more"><span class="k">'+esc(t("game.last"))+"</span> "+esc(fdate(g.f))+"</span>"+
'<span class="p-bar"><i style="width:'+Math.max(2,(h/maxH)*100).toFixed(1)+'%"></i></span></a>'
);
})
.join("");
const countHtml=esc(state.y
?t("game.countYear",{y:state.y,total:num(list.length),shown:num(shown.length)})
:list.length===shown.length
?t("game.countTotal",{total:num(list.length)})
:t("game.count",{total:num(list.length),shown:num(shown.length)})
);
const resultsHtml=(list.length
?'<div class="partners">'+partnerHead("games")+rows+"</div>"+(list.length>shown.length
?'<button type="button" class="load-more" data-act="more">'+esc(t("loadmore",{n:num(list.length-shown.length)}))+"</button>"
:"")
:listEmptyStateHtml("games",t("game.empty"),state));
if(resultsOnly)return {countHtml,resultsHtml};
return(pageHead("page.games")+
listToolbarHtml("games",state,countHtml,[
{v:"h",label:t("sort.gameHours")},{v:"last",label:t("sort.gameRecent")},{v:"name",label:t("sort.gameName")},])+resultsHtml
);
}
/* 预渲染 HTML が「今のデータ」で作られたか。違えば保活をやめて描き直す。
   古いまま残すと、刷新したのに件数・カードが前回ビルドのもの、という状態になる。 */
function prerenderStampFresh(el){
var stamp=el&&el.getAttribute("data-prerender-stamp");
if(!stamp)return true;
var m=(window.KZ&&window.KZ.meta)||{};
var live=(m.generated||"")+"|"+((m.counts&&m.counts.streams)||0);
return stamp===live;
}
function renderContent(){
var view=document.getElementById("view");
if(!view)return;
var prevRoute=lastRenderedRoute;
var routeChanged=state.route!==prevRoute;
var firstRoute=prevRoute===null;
var skipEnter=skipEnterOnce;
skipEnterOnce=false;
lastRenderedRoute=state.route;
/* スナップショットが古いときは、保持をやめて普通に描き直す（印も外す）。
   ただしデータが来るまでは古い DOM をそのまま出しておく——一度骨架屏に
   差し替えてから描き直すと、ちらつきが増えるだけなので。 */
if(PRERENDER_ROUTE==="streams"&&state.route==="streams"&&!prerenderStampFresh(view)){
view.removeAttribute("data-prerender");
view.removeAttribute("data-prerender-limit");
if(!streams){ensureStreamsForView().then(render).catch(function(){});return;}
}
if(routeChanged&&state.route==="streams"){
streamsFilterUndo=[];
streamsTagsExpanded=false;
resetStreamsDesktopGroups();
}else if(routeChanged&&LIST_ROUTES[state.route]){
listTagsExpanded=false;
listDesktopUi=Object.create(null);
listFilterUndo=Object.create(null);
if(state.route==="events")eventsTabSnapshots=Object.create(null);
}
var html="";
let annual;
if(state.find)html=section("ax-full",L("検索結果","搜索结果"),searchForm(state.find));
else if(state.route==="summary")html=viewSummary();
else if(state.route==="annual"){
 if(!comparison)annual=annualData(annualSelectedYear());
 html=viewAnnual(annual);
}
else if(state.route==="streams")html=streams?viewStreams():viewStreamsSkeleton();
else if(state.route==="songs")html=viewSongs();
else if(state.route==="events")html=viewEvents();
else if(state.route==="collabs")html=viewCollabs();
else if(state.route==="games")html=viewGames();
else if(state.route==="notfound")html=viewNotFound();
// A deep link or a language change replaces the snapshot instead of adopting it.
if(PRERENDER_ROUTE){
 PRERENDER_ROUTE="";
 view.removeAttribute("data-prerender");
 view.removeAttribute("data-prerender-limit");
}
view.innerHTML=html;
if(Charts&&Charts.hideTip)Charts.hideTip();
if(view.classList){
if(routeChanged&&!firstRoute&&!skipEnter&&!prefersReducedMotion()&&!state.find){
view.classList.remove("is-enter");
view.classList.add("is-enter");
if(enterTimer){clearTimeout(enterTimer);enterTimer=null;}
enterTimer=setTimeout(function(){
view.classList.remove("is-enter");
enterTimer=null;
},280);
}else{
view.classList.remove("is-enter");
if(enterTimer){clearTimeout(enterTimer);enterTimer=null;}
}
}
enhance();
if(state.route==="streams")syncStreamsTagOverflow();
else if(LIST_ROUTES[state.route])syncListTagOverflow();
if(!state.find&&!$("ax-compare"))restoreScroll();
if(state.route==="summary"&&!state.find)mountSummaryCharts();
if(annual)mountAnnualCharts(annual);
if(state.route==="songs"&&Charts&&Charts.songYearBars){
Charts.songYearBars(document.getElementById("chart-song-years"),songYearRows());
}
if((state.route==="streams"&&!streams)||(state.route==="collabs"&&state.p&&!streams)||(state.route==="games"&&state.g&&!streams)
){
ensureStreamsForView()
.then(render)
.catch(function(){
view.innerHTML='<div class="empty"><p>'+esc(t("error.streams"))+"</p>"+'<button type="button" class="btn btn-ghost" data-act="retry">'+esc(t("error.retry"))+"</button></div>";
});
}
}
function fitAnnualTimeline(){
var list=document.querySelector(".annual-timeline");
if(!list)return;
var dates=list.querySelectorAll(".annual-timeline-date");
if(!dates.length)return;
var cs=window.getComputedStyle(dates[0]);
// A max-content column measures the widest date in one layout pass.
const probe=document.createElement("div");
probe.setAttribute("aria-hidden","true");
probe.style.cssText="position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;width:max-content";
for(const key of ["fontFamily","fontSize","fontWeight","letterSpacing","fontVariantNumeric"])probe.style[key]=cs[key];
for(const date of dates){
 const line=document.createElement("div");
 line.textContent=date.textContent;
 probe.appendChild(line);
}
document.body.appendChild(probe);
const width=probe.getBoundingClientRect().width;
probe.remove();
list.style.setProperty("--timeline-date-w",Math.max(120,Math.ceil(width+4))+"px");
}
function mountAnnualCharts(d){
if(!d||!Charts)return;
if(Charts.yearLine){
Charts.yearLine(document.getElementById("chart-annual"),d.year,d.months,{
total:d.hours,});
}
if(Charts.gameTreemap&&d.gameCells.length>=4){
Charts.gameTreemap(document.getElementById("chart-games"),d.gameCells,{year:d.year,total:d.gameTotal}
);
}
if(Charts.gameMonths&&d.gameMonths&&d.gameCells.length>=4){
Charts.gameMonths(document.getElementById("chart-games-month"),d.gameMonths,d.year);
}
if(Charts.partnerScatter&&d.topPartners.length>=4){
Charts.partnerScatter(document.getElementById("chart-partners"),d.topPartners,{year:d.year}
);
}
fitAnnualTimeline();
if(document.fonts&&document.fonts.ready){
document.fonts.ready.then(fitAnnualTimeline);
}
}
function mountSummaryCharts(){
var animate=false;
if(!summaryMotionDone){
summaryMotionDone=true;
animate=!prefersReducedMotion();
}
if(Charts){
Charts.yearlyBars(document.getElementById("chart-yearly"),stats.yearly||[],latestYear());
Charts.trend(document.getElementById("chart-trend"),stats.monthly||[],animate);
var durEl=document.getElementById("chart-duration");
var durBins=(state.dy&&stats.durationsByYear&&stats.durationsByYear[state.dy])||stats.durations||[];
if(Charts.durationBars)Charts.durationBars(durEl,durBins);
else if(durEl)durEl.innerHTML="";
Charts.subscribers(document.getElementById("chart-subs"),meta.subscribers||[],animate);
}
var hy=Number(state.heatYear||latestYear());
var heat=document.getElementById("chart-heat");
var yearsEl=document.getElementById("heat-years");
if(yearsEl){
var years=(stats.yearly||[]).filter(function(r){return r.n;}).map(function(r){return r.y;});
yearsEl.innerHTML=years
.map(function(y){
return('<button type="button" class="chip" data-act="heatyear" data-v="'+y+'" aria-pressed="'+(hy===y)+'">'+y+"</button>"
);
})
.join("");
}
if(heat&&Charts)Charts.heatmap(heat,stats.calendar||{},hy);
}
function redrawCurrentCharts(){
if(!Charts||state.find)return;
if(Charts.hideTip)Charts.hideTip();
if(state.route==="summary"){
mountSummaryCharts();
}else if(state.route==="annual"&&!comparison){
var d=annualData(annualSelectedYear());
if(d)mountAnnualCharts(d);
}
}
function render(){
renderChrome();
renderFilters();
renderContent();
restorePendingFocus();
const view=document.getElementById("view");
view.inert=false;
view.removeAttribute("aria-busy");
view.removeAttribute("data-loading");
var loadingNote=view.querySelector(".loading-note");
if(loadingNote&&loadingNote.parentNode)loadingNote.parentNode.removeChild(loadingNote);
view.dataset.ready="true";
}
function setPartner(name){
var next={p:name};
if(state.route==="summary"){next.route="streams";next.w="";}
setState(next);
}
function restoreSheetFocus(spec){
if(!spec)return;
var nodes=document.querySelectorAll("#filter-sheet .fopt");
for(var i=0;i<nodes.length;i++){
var n=nodes[i];
if(n.getAttribute("data-act")===spec.act&&n.getAttribute("data-k")===spec.k&&n.getAttribute("data-v")===spec.v
){
if(n.focus)n.focus({preventScroll:true});
return;
}
}
}
function toggleType(v){
if(!v&&!state.t)return;
var cur=parseTypes(state.t);
if(!v){
cur=[];
}else{
var i=cur.indexOf(v);
if(i>=0)cur.splice(i,1);
else cur.push(v);
cur=parseTypes(cur.join(","));
}
if(state.route==="streams"){
streamsSetFilter({t:cur.join(",")});
return;
}
pendingFocusSel='.type-chip[data-v="'+String(v||"")+'"]';
setState({t:cur.join(","),limit:60},{push:true,scroll:false});
}
var pendingFocusSel=null;
function restorePendingFocus(){
if(!pendingFocusSel)return;
var sel=pendingFocusSel;
pendingFocusSel=null;
var el=document.querySelector(sel);
if(el&&el.focus)el.focus();
}
function setPrograms(on){
var next=!!on;
if(next===includePrograms)return;
includePrograms=next;
try{
localStorage.setItem("kz-include-programs",next?"1":"0");
}catch(e){}
if(typeof panel!=="undefined"&&panel&&panel.open)panel.close();
pendingFocusSel='[data-act="programs"][data-v="'+(next?"1":"0")+'"]';
invalidateExport();
if(state.route==="collabs"&&!state.p&&listShellReady())refreshListRoute();
else{
renderFilters();
renderContent();
}
restorePendingFocus();
}
function syncProgramsFromStorage(){
var next=false;
try{
next=localStorage.getItem("kz-include-programs")==="1";
}catch(e){
return;
}
if(next===includePrograms)return;
includePrograms=next;
if(typeof panel!=="undefined"&&panel&&panel.open)panel.close();
invalidateExport();
if(state.route==="summary"||state.route==="annual"||state.route==="collabs")renderRoute();
}
function scrollToSongsList(){
var target=document.getElementById("songs-list");
if(!target)return;
target.scrollIntoView({block:"start",behavior:"auto"});
var first=target.querySelector(".chip");
if(first&&first.focus)first.focus({preventScroll:true});
}
function handleAction(el){
var act=el.getAttribute("data-act");
var v=el.getAttribute("data-v");
if(state.route==="streams"){
if(act==="fgroup-expand"||act==="fgroup-more"||act==="fgroup-clear"||act==="fgroup-retry"){
handleStreamsGroupUiAction(act,el);
return;
}
if(act==="tagstoggle"){
streamsTagsExpanded=!streamsTagsExpanded;
syncStreamsTagOverflow();
return;
}
if(filterSheetOpen&&el.closest&&el.closest("#filter-sheet")&&handleStreamsSheetAction(act,el)){
return;
}
}
if(act==="lfgroup-expand"||act==="lfgroup-more"||act==="lfgroup-clear"||act==="lfgroup-retry"){
handleListGroupUiAction(act,el);
return;
}
if(act==="lfset"){
if(filterSheetOpen&&el.closest&&el.closest("#filter-sheet")&&listDraft){
var lfk=el.getAttribute("data-k")||"";
if(lfk)updateListDraftField(lfk,el.getAttribute("data-v")||"");
return;
}
if(state.route!=="streams"&&LIST_ROUTES[state.route]){
var fkey=el.getAttribute("data-k")||"";
var fval=el.getAttribute("data-v")||"";
var focusSel='#list-filter-bar .filter[data-lg="'+fkey+'"] .filter-btn';
if(!listSetFilter({[fkey]:fval},{},focusSel)){
var trigger=document.querySelector(focusSel);
if(trigger&&trigger.focus)trigger.focus({preventScroll:true});
}
closeMenu();
}
return;
}
if(filterSheetOpen&&el.closest&&el.closest("#filter-sheet")&&handleListSheetAction(act,el)){
return;
}
if(act==="tagstoggle"&&state.route!=="streams"){
listTagsExpanded=!listTagsExpanded;
syncListTagOverflow();
return;
}
if(act==="programs"){
setPrograms(v==="1");
return;
}
if(act==="filtersheet"){
setFilterSheet(!filterSheetOpen);
return;
}
if(act==="filtersheet-close"||act==="filtersheet-apply"){
setFilterSheet(false);
return;
}
if(act==="typefilter"){
setTypeFilterOpen(!typeFilterOpen);
return;
}
if(act==="datatable"){
setDataModal(true,el.getAttribute("data-table"),el);
return;
}
if(act==="datamodal-close"){
setDataModal(false);
return;
}
if(act==="annualexport"){
exportAnnual(el);
return;
}
if(act==="export-tab"){
switchExportMode(el.getAttribute("data-v"));
return;
}
if(act==="export-save-all"){
saveAllPosters();
return;
}
if(act==="export-close"){
setExportModal(false);
return;
}
if(act==="export-share"){
sharePoster();
return;
}
if(act==="retry"){renderRoute();return;}
if(act==="year"){
if(state.route==="streams"){
var sy=el.getAttribute("data-v");
if(sy==null)sy=el.getAttribute("data-y")||"";
streamsSetFilter({y:sy});
}else{
var y=el.getAttribute("data-y");
if(y==null)y=el.getAttribute("data-v")||"";
if(state.route==="summary")navigate("streams",{y:y,m:""});
else{
var nextY=y===state.y?"":y;
pendingFocusSel='.chip[data-act="year"][data-v="'+String(nextY||"")+'"]';
setState({y:nextY,m:""});
}
}
}else if(act==="partner"){
var name=v||"";
if(state.route==="streams"){
streamsSetFilter({p:el.getAttribute("data-src")==="panel"?name:(name===state.p?"":name)});
}else if(state.route==="collabs"&&name&&state.p===name){
navigate("streams",{p:name,y:state.y||"",m:"",c:"",t:"",q:"",u:"",r:"",ev:"",w:"",av:""});
}else{
setPartner(name===state.p?"":name);
}
}else if(act==="month"){
if(state.route==="streams"){
var sm=el.getAttribute("data-v");
if(sm==null)sm=el.getAttribute("data-m")||"";
streamsSetFilter({m:sm});
}else{
var yy=el.getAttribute("data-y")||"";
var mm=el.getAttribute("data-m")||"";
if(state.route!=="streams")navigate("streams",{y:yy,m:mm});
else setState({y:yy,m:mm});
}
}else if(act==="content"){
if(state.route==="events")setState({c:v===state.c?"":v,limit:60});
else if(state.route!=="streams")navigate("streams",{c:v===state.c?"":v,p:"",y:"",m:"",t:""});
else streamsSetFilter({c:el.getAttribute("data-src")==="panel"?(v||""):(v===state.c?"":v)});
}else if(act==="type"){
toggleType(v||"");
 }else if(act==="avail"){
 if(state.route==="streams"){
 streamsSetFilter({av:el.getAttribute("data-src")==="panel"?(v||""):(v===state.av?"":v)});
 }else setState({av:v===state.av?"":v});
 }else if(act==="window"){
 if(state.route==="streams")streamsSetFilter({w:v||""});
 }else if(act==="kind"){
setState({c:v===state.c?"":v});
}else if(act==="unit"){
setState({u:v===state.u?"":v});
}else if(act==="event"){
setState({n:v===state.n?"":v,limit:60});
}else if(act==="pl"){
togglePlaylist(el,v);
}else if(act==="plmore"){
var shownBefore=playlistLimits[v]||8;
playlistLimits[v]=999;
var pPanel=document.getElementById("pl-"+v);
if(pPanel){
pPanel.innerHTML=playlistPanelHtml(eventById(v)||{i:v,playlist:""});
var pLinks=pPanel.querySelectorAll(".pl-link");
if(pLinks[shownBefore])pLinks[shownBefore].focus();
}
}else if(act==="tags"){
if(expandedTags[v])delete expandedTags[v];
else expandedTags[v]=1;
var foot=el.closest?el.closest(".card-partners"):null;
var target=null;
for(var si=0;si<(streams||[]).length;si++){
if(streams[si].i===v){target=streams[si];break;}
}
if(foot&&target)foot.innerHTML=streamTagsHtml(target);
}else if(act==="result"){
setState({r:v===state.r?"":v});
}else if(act==="tab"){
if(state.route==="events")switchEventsTab(v);
else setState({tab:v,limit:60});
}else if(act==="heatyear"){
state.heatYear=v;
syncUrl();
pendingFocusSel='[data-act="heatyear"][data-v="'+String(v||"")+'"]';
renderContent();
 }else if(act==="annualyear"){
 selectAnnualYear(v,false);
 return;
}else if(act==="duryear"){
state.dy=v;
syncUrl();
pendingFocusSel='[data-act="duryear"][data-v="'+String(v||"")+'"]';
renderContent();
}else if(act==="recyear"){
state.ry=v;
syncUrl();
pendingFocusSel='[data-act="recyear"][data-v="'+String(v||"")+'"]';
renderContent();
}else if(act==="songkind"){
if(state.route==="songs")listSetFilter({c:v||""},{},'.chip[data-act="songkind"][data-v="'+String(v||"")+'"]');
else setState({c:v,limit:60});
}else if(act==="gamefilter"){
navigate("streams",{c:v,y:state.y,m:"",p:"",t:"live",q:"",r:"",g:"",ev:""});
}else if(act==="clearevent"){
if(state.route==="streams")streamsSetFilter({ev:""});
else setState({ev:"",limit:60});
 }else if(act==="clear"){
 if(state.route==="streams"){
 streamsClearFilters();
 }else if(LIST_ROUTES[state.route]){
 listClearFilters();
 }else{
 cancelPendingSearch();
 Object.assign(state,{p:"",y:"",m:"",c:"",t:"",w:"",q:"",u:"",r:"",n:"",g:"",av:"",ev:"",limit:60});
syncUrl();
if(LIST_ROUTES[state.route]&&listShellReady())refreshListRoute();
else renderRoute();
if(!filterSheetOpen){
var si=document.getElementById("search-input");
if(si&&si.focus)si.focus({preventScroll:true});
}
 }
 }else if(act==="clearall"){
 if(state.route==="streams")streamsClearAll();
 else if(LIST_ROUTES[state.route])listClearAll();
 else{
 cancelPendingSearch();
 state.q="";
 syncUrl();
 if(listShellReady())refreshListRoute();
 else renderRoute();
 }
 }else if(act==="clearq"){
 if(state.route==="streams")streamsClearKeyword();
 else if(LIST_ROUTES[state.route])listClearKeyword();
 }else if(act==="clearmonth"){
 if(state.route==="streams")streamsSetFilter({m:""});
 }else if(act==="tagclear"){
 if(state.route==="streams")streamsRemoveFilterTag(el.getAttribute("data-k")||"",el.getAttribute("data-v")||"");
 else if(LIST_ROUTES[state.route])listRemoveFilterTag(el.getAttribute("data-k")||"",el.getAttribute("data-v")||"");
 }else if(act==="streamsfilter-undo"){
 if(state.route==="streams")streamsUndoCommittedFilter();
 else if(LIST_ROUTES[state.route])listUndoCommitted();
 }else if(act==="listback"){
 backToList(el.getAttribute("data-route")||"collabs",el);
 return;
 }else if(act==="more"){
if(state.route==="streams")moreStreams();
else{
state.limit+=60;
if(listShellReady())refreshListRoute({remember:true});
else renderRoute();
}
}
if(act!=="more"&&act!=="tags"&&act!=="heatyear")closeMenu();
}
function bindNav(){
var toggle=document.getElementById("nav-toggle");
if(toggle){
toggle.addEventListener("click",function(){
setNav(!navState.open);
});
}
var scrim=document.getElementById("nav-scrim");
if(scrim){
scrim.addEventListener("click",function(){
setNav(false);
});
}
var nav=document.getElementById("site-nav");
if(nav){
nav.addEventListener("click",function(ev){
var a=ev.target&&ev.target.closest?ev.target.closest("a"):null;
if(a)setNav(false);
});
}
document.querySelectorAll("[data-nav]").forEach(function(a){
var route=a.getAttribute("data-nav");
var prefetchTimer=null;
var prefetch=function(){
clearTimeout(prefetchTimer);
prefetchTimer=setTimeout(function(){
prefetchRoute(route);
},150);
};
a.addEventListener("pointerenter",prefetch);
a.addEventListener("pointerleave",function(){
clearTimeout(prefetchTimer);
});
a.addEventListener("focus",prefetch,{once:true});
});
document.addEventListener("keydown",function(ev){
if(ev.key==="Escape"&&navState.open)setNav(false);
});
window.addEventListener("resize",function(){
if(navState.open&&window.innerWidth>=768)setNav(false);
});
}
function bindEvents(){
function prefetchExport(ev){
var el=ev.target&&ev.target.closest?ev.target.closest('[data-act="annualexport"]'):null;
if(el)loadExportKit().catch(function(){});
}
document.addEventListener("pointerover",prefetchExport);
document.addEventListener("focusin",prefetchExport);
document.addEventListener("click",function(ev){
 var el=ev.target&&ev.target.closest?ev.target.closest("[data-act]"):null;
 if(!el)return;
 var act=el.getAttribute("data-act");
 if(act==="sortsel"||(act==="annualyear"&&el.tagName==="SELECT"))return;
 ev.preventDefault();
var sheetFocus=filterSheetOpen&&el.closest&&el.closest("#filter-sheet")
?{act:act,k:el.getAttribute("data-k"),v:el.getAttribute("data-v")}
:null;
handleAction(el);
if(sheetFocus&&filterSheetOpen)restoreSheetFocus(sheetFocus);
else if(!filterSheetOpen)restorePendingFocus();
});
 document.addEventListener("change",function(ev){
 var sel=ev.target;
 if(!sel||!sel.getAttribute)return;
 var act=sel.getAttribute("data-act");
 if(act==="sortsel")setState({sort:sel.value,limit:60});
 else if(act==="annualyear")selectAnnualYear(sel.value,true);
 else if(act==="listyear"){
 if(state.route!=="streams"&&LIST_ROUTES[state.route])listSetFilter({y:sel.value},{},'#list-year-'+state.route);
 }
 });
function applyPageSearch(v){
clearTimeout(searchTimer);searchTimer=null;
if(v===state.q){
if(searchDirty){
searchDirty=false;
if(LIST_ROUTES[state.route]&&listShellReady())refreshListRoute();
else renderContent();
if(filterSheetOpen&&state.route==="streams")requestStreamsDraftPreview();
}
return;
}
searchDirty=false;
state.q=v;
state.limit=60;
syncUrl();
if(LIST_ROUTES[state.route]&&listShellReady())refreshListRoute();
else renderContent();
}
document.addEventListener("compositionstart",function(ev){
if(ev.target&&ev.target.id==="search-input"){
composing=true;
clearTimeout(searchTimer);
searchTimer=null;
invalidatePendingSearchRequest();
}
},true
);
document.addEventListener("compositionend",function(ev){
if(ev.target&&ev.target.id==="search-input"){
composing=false;
applyPageSearch(ev.target.value);
}
},true
);
document.addEventListener("input",function(ev){
if(ev.target.id!=="search-input")return;
if(composing||ev.isComposing)return;
clearTimeout(searchTimer);
invalidatePendingSearchRequest();
var v=ev.target.value;
searchTimer=setTimeout(function(){
searchTimer=null;
applyPageSearch(v);
},260);
});
document.addEventListener("keydown",function(ev){
if(ev.target.id!=="search-input")return;
if(ev.key!=="Enter"||ev.isComposing)return;
ev.preventDefault();
applyPageSearch(ev.target.value);
});
bindFilterMenus();
bindStreamsFilterEvents();
bindListFilterEvents();
bindNav();
var toTop=document.getElementById("to-top");
if(toTop){
var toTopTick=false;
var syncToTop=function(){
var y=window.pageYOffset||document.documentElement.scrollTop||0;
var vh=window.innerHeight||0;
var on=y>Math.max(600,vh);
if(on===toTop.hidden)toTop.hidden=!on;
};
var onScroll=function(){
if(toTopTick)return;
toTopTick=true;
if(window.requestAnimationFrame){
window.requestAnimationFrame(function(){
toTopTick=false;
syncToTop();
});
}else{
toTopTick=false;
syncToTop();
}
};
window.addEventListener("scroll",onScroll,{passive:true});
window.addEventListener("resize",syncToTop,{passive:true});
toTop.addEventListener("click",function(){
window.scrollTo({top:0});
var mainEl=document.getElementById("main");
if(mainEl&&mainEl.focus)mainEl.focus({preventScroll:true});
syncToTop();
});
syncToTop();
}
window.addEventListener("popstate",function(){
cancelPendingSearch();
skipEnterOnce=true;
closeMenu();
setNav(false);
setFilterSheet(false,{restore:false});
setDataModal(false);
invalidateExport();
panel?.close();
Object.assign(state,parseUrl());
resume();renderRoute();
if(state.route==="annual")syncUrl();
});
window.addEventListener("storage",function(ev){
if(ev.key==="kz-include-programs"||ev.key===null)syncProgramsFromStorage();
});
window.addEventListener("pageshow",function(){
syncProgramsFromStorage();
});
document.addEventListener("click",onDocumentClick);
window.KZ_onLangChange=function(){
cancelPendingSearch();
I18N.applyStatic();
applyYearRangeText();
applyDataNotes();
closeMenu();
setNav(false);
setFilterSheet(false,{restore:false});
setDataModal(false);
invalidateExport();
renderRoute();
};
var toggleEl=document.getElementById("lang-toggle");
if(toggleEl){
toggleEl.addEventListener("click",function(){
if(I18N)I18N.set(I18N.lang==="zh"?"ja":"zh");
});
}
var chartResizeTimer=null;
var chartWidth=document.documentElement.clientWidth;
window.addEventListener("resize",function(){
if(document.documentElement.clientWidth===chartWidth)return;
chartWidth=document.documentElement.clientWidth;
if(chartResizeTimer)clearTimeout(chartResizeTimer);
chartResizeTimer=setTimeout(function(){
chartResizeTimer=null;
redrawCurrentCharts();
},160);
},{passive:true});
}
function setStaticIcons(){
var nt=document.getElementById("nav-toggle");
if(nt)nt.innerHTML=ICON("menu");
var fc=document.getElementById("filter-close");
if(fc)fc.innerHTML=ICON("x");
var dmc=document.getElementById("data-modal-close");
if(dmc)dmc.innerHTML=ICON("x");
var emc=document.getElementById("export-modal-close");
if(emc)emc.innerHTML=ICON("x");
}

// Archive views. Keep user-provided search terms and source labels out of HTML attributes.
const L=(ja,zh)=>I18N.lang==="zh"?zh:ja;
const $=id=>document.getElementById(id);
const E=v=>esc(String(v??""));
const enc=encodeURIComponent;
const btn=(key,label,value="",on=false)=>`<button type="button" class="ax-btn" data-archive="${key}" data-value="${E(value)}" aria-pressed="${on}">${E(label)}</button>`;
const link=(href,label)=>`<a class="ax-link" href="${E(href)}">${E(label)} ↗</a>`;
const section=(id,title,body)=>`<section class="ax" id="${id}"><h2>${E(title)}</h2>${body}</section>`;
const pick=(id,label,values,value)=>`<label class="ax-field">${E(label)}<select id="${id}">${values.map(([v,n])=>`<option value="${E(v)}" ${String(value)===String(v)?"selected":""}>${E(n)}</option>`).join("")}</select></label>`;
const live=s=>s.k==="live"&&!["歌","歌ってみた","番組","公式番組"].includes(s.c);
const allStats=stats, detail=KZ.liveArchive;
let compact=false, comparison=false, samePeriod=null, searchGroup="", searchLimit=20, annualCompareError=false;
let includePrograms=false;
try{includePrograms=localStorage.getItem("kz-include-programs")==="1";}catch(e){}
const yearsList=meta.years.map(String);
let pair=yearsList.slice(-2), panel, downloadData, restorePoint;
function useStats(){
 stats=allStats;
 if(detail){
  function normalize(r,cell=[0,0]){
    return {...r,live:cell[1],lh:Math.round(cell[0]/60*100)/100};
  }
  stats={...allStats,calendar:detail.calendar,yearly:allStats.yearly.map(r=>normalize(r,detail.years[r.y])),
   monthly:allStats.monthly.map(r=>normalize(r,detail.months[r.y+"-"+pad2(r.m)]))};
 }
}
function scopeName(){return L("配信のみ","仅纯直播")}
function scopeTools(cls){
 const names={live:L("配信","直播"),bangumi:L("番組","节目"),song:L("歌","歌曲"),clip:L("切り抜き","切片"),short:"Shorts"};
  return '<details class="ax-rule'+(cls?" "+cls:"")+'"><summary>'+L("収録内訳","收录明细")+' · '+num(meta.counts.streams)+'</summary>'+
  stats.types.filter(r=>names[r.k]).map(r=>link("/streams/?t="+r.k,names[r.k]+" "+num(r.n))).join(" ")+
  '</details>';
}
function modal(html){
 if(!panel){
  panel=document.createElement("dialog");panel.className="ax-dialog";document.body.append(panel);
  panel.addEventListener("click",e=>{if(e.target.closest("a:not([download])"))panel.close()});
 }
 panel.innerHTML='<div class="ax-modal">'+btn("close","×")+html+'</div>';
 panel.querySelector("button").setAttribute("aria-label",L("閉じる","关闭"));
 panel.setAttribute("aria-label",panel.querySelector("h2")?.textContent||"葛葉");
 if(!panel.open)panel.showModal();panel.onclose=()=>{if(!panel.open){panel.innerHTML="";downloadData=null}};
}
const imageBtn=()=>btn("image",L("画像を書き出す","导出图片"));
const failure=()=>'<p role="alert">'+E(t("error.streams"))+'</p>'+btn("reload",t("error.retry"));
function task(id,load,fn){
 const target=$(id);
 if(!target)return;
 target.innerHTML='<p role="status">…</p>';
 load.then(()=>{if(target.isConnected){fn(target);restoreScroll()}}).catch(e=>{console.error(e);if(target.isConnected)target.innerHTML=failure()});
}
const loadGroups=()=>Promise.all([ensureAllStreams(),loadData("search-aliases").catch(()=>{}),...["partners","games","songs","events","goods"].map(loadData)]);
function lookup(q,mini){
 const ctx=searchContext(q);
 if(!ctx.textQ)return "";
 const byDateDesc=key=>(a,b)=>{
  const da=String(a[key]||""),db=String(b[key]||"");
  if(!da||!db)return da?-1:db?1:0;
  return db.localeCompare(da);
 };
 const matches=streams.filter(s=>streamMatches(s,ctx)).sort(byDateDesc("d"));
 const sets=[
  [L("配信","配信记录"),matches,s=>link(s.u||"/streams/?q="+enc(s.t),s.d+"  "+s.t)],
  [L("ゲーム","游戏"),games.filter(g=>gameMatches(g,ctx)),g=>link("/games/?g="+enc(g.n),g.n+" · "+g.h+" h")],
  [L("大会","大会"),events.filter(e=>eventMatches(e,ctx)).sort(byDateDesc("date")),e=>link("/events/?q="+enc(e.name),[e.date,e.name,e.team].join(" "))],
  [L("コラボ","联动"),partners.filter(p=>partnerMatches(p,ctx)),p=>link("/collabs/?p="+enc(p.n),p.n)],
  [L("楽曲","歌曲"),songs.filter(s=>songMatches(s,ctx)).sort(byDateDesc("d")),s=>link("/songs/?q="+enc(s.t),s.t+" · "+s.d)],
  [L("グッズ","周边"),goods.filter(g=>goodsMatches(g,ctx)),g=>link("/events/?tab=goods&q="+enc(g.t||g.n),g.t||g.n)]];
 let out=mini?"":'<div class="ax-tools">'+btn("group",L("すべて","全部"),"",!searchGroup)+sets.map(([title,items],i)=>btn("group",title+" "+items.length,i,searchGroup===String(i))).join("")+'</div>';
 let count=0;
 sets.forEach(([title,items,render],i)=>{
  if(!mini&&searchGroup&&searchGroup!==String(i))return;
  if(!items.length)return;
  count+=items.length;
  const n=mini?2:searchGroup?searchLimit:4;
  out+='<h3>'+title+' · '+items.length+'</h3>'+items.slice(0,n).map(render).join("");
  if(!mini&&items.length>n)out+=btn(searchGroup?"next":"group",L("もっと見る","查看更多"),i);
 });
 return out+(count?"":'<p>'+L("該当なし","没有匹配记录")+'</p>');
}
function searchForm(q=""){
 const label=L("全体検索（人名・ゲーム・別名）","全站搜索（人名、游戏、别名）");
 return '<form id="ax-form" class="ax-tools"><input type="search" required maxlength="160" id="ax-query" aria-label="'+E(label)+'" placeholder="'+E(label)+'" value="'+E(q)+'"><button>'+L("検索","搜索")+'</button></form><div id="ax-results" aria-live="polite"></div>';
}
function showSearch(){
 modal('<h2>'+L("クイック検索","快速搜索")+'</h2>'+searchForm());
 panel.querySelector("input").focus();
}
function showResults(){
 task("ax-results",loadGroups(),el=>{el.innerHTML=lookup(state.find,false)});
}
function rankMap(map){return [...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
function summarize(y,cut){
  const start=y+"-01-01",end=y+"-"+cut;
  const inRange=d=>d&&d>=start&&d<=end;
  const inRangeRows=streams.filter(s=>inRange(s.d));
  const rows=inRangeRows.filter(s=>live(s));
  const collabRows=inRangeRows.filter(s=>{
   if(s.px&&!s.pf)return false;
   if(s.pg)return includePrograms;
   return live(s);
  });
  const month=Array(12).fill(0),days=new Map(),people=new Map(),play=new Map(),collab=new Map(),known=new Set(games.map(g=>g.n));
  const add=(map,key,n)=>map.set(key,(map.get(key)||0)+n);
  let minutes=0;
  for(const s of rows){
   const m=s.m||0;
   minutes+=m;month[+s._m-1]+=m;add(days,s.d,1);
   for(const [name,sec] of streamContentSeconds(s))if(known.has(name))add(play,name,sec/60);
  }
  for(const s of collabRows){
   const m=Number(s.m)||0;
   new Set(s.r).forEach(name=>{
    add(people,name,1);
    if(m>0)add(collab,name,m);
   });
  }
   return {y,month,days,people,play,collab,rows,minutes,cut,songs:songs.filter(s=>inRange(s.d)).length,events:events.filter(e=>inRange(e.date)).length};
}
function partnerCollabMinutes(y){
  const map=new Map();
  for(const p of partners){
   const h=Number(partnerYearStat(p,y).h)||0;
   if(h>0)map.set(p.n,h*60);
  }
  return map;
}
function partnerSamePeriodHours(p,y){
  const base=Number(p.ys?.[y]??0)||0;
  const prog=includePrograms?(Number(p.yps?.[y]??0)||0):0;
  return base+prog;
}
function partnerSamePeriodCollabMinutes(y){
  const map=new Map();
  for(const p of partners){
   const h=partnerSamePeriodHours(p,y);
   if(h>0)map.set(p.n,h*60);
  }
  return map;
}
function calendarOf(data){
 const first=Date.UTC(+data.y,0,1),last=Date.UTC(+data.y+1,0,1);
 let html="";
 for(let ms=first;ms<last;ms+=86400000){
  const d=new Date(ms).toISOString().slice(0,10);
  html+=d.slice(5)>data.cut?'<span class="heat-cell is-empty"></span>':Charts.heatCell(d,stats.calendar[d]);
 }
 return '<div class="ax-cal" style="--offset:'+(new Date(first).getUTCDay()+1)+'">'+html+'</div>';
}
function normalizeAnnualPair(){
  if(!yearsList.length){pair=[];return;}
  if(yearsList.length===1){pair=[yearsList[0],yearsList[0]];return;}
  var a=String(pair&&pair[0]||"");
  var b=String(pair&&pair[1]||"");
  if(yearsList.indexOf(a)<0)a=yearsList[yearsList.length-1];
  if(yearsList.indexOf(b)<0)b=yearsList[yearsList.length-2];
  if(a===b){
    var other=yearsList.filter(function(y){return y!==a;});
    b=other.length?other[other.length-1]:a;
  }
  pair=[a,b];
}
function annualComparePick(id,label,values,value,exclude){
  return'<label class="ax-field">'+E(label)+'<select id="'+E(id)+'">'+values.map(function(pair){
    return'<option value="'+E(pair[0])+'"'+(String(value)===String(pair[0])?' selected':'')+(String(pair[0])===String(exclude)?' disabled':'')+'>'+E(pair[1])+'</option>';
  }).join("")+'</select></label>';
}
function compareView(){
  const target=$("ax-compare");if(!target)return;
  normalizeAnnualPair();
  const latest=meta.range[1],partial=pair.includes(latest.slice(0,4))&&latest.slice(5)!=="12-31";
  const sync=samePeriod??partial;
  const cut=sync?latest.slice(5):"12-31";
  const [a,b]=pair.map(y=>summarize(y,y===latest.slice(0,4)?latest.slice(5):cut==="02-29"&&new Date(+y,1,29).getMonth()!==1?"02-28":cut));
  if(!sync){a.collab=partnerCollabMinutes(a.y);b.collab=partnerCollabMinutes(b.y);}
  else{
   if(+a.y>=2023)a.collab=partnerSamePeriodCollabMinutes(a.y);
   if(+b.y>=2023)b.collab=partnerSamePeriodCollabMinutes(b.y);
  }
  const syncEstimate=+a.y<=2022||+b.y<=2022;
  const syncNote=L("2022年以前の同期コラボ時間は配信の全長から推定しています。","2022 年及以前的同期联动时长按直播全长估算。");
  const title=pair.join("  /  ")+" · "+scopeName()+" · "+programScopeName();
  const metrics=[[L("配信数","直播场次"),d=>d.rows.length],[L("時間","时长"),d=>num(d.minutes/60,1)+" h"],[L("活動日","活跃天数"),d=>d.days.size],[L("コラボ人数","联动人数"),d=>d.people.size],[L("楽曲","歌曲演唱"),d=>d.songs],[L("大会","大会"),d=>d.events]];
  const labels=yearsList.map(y=>[y,y]);
  const ranges=[a,b].map(d=>d.y+" "+(meta.range[0].startsWith(d.y)?meta.range[0].slice(5):"01-01")+" ～ "+d.cut).join("   /   ");
  const compareLabel=t("annual.compareLabel",{a:a.y,b:b.y});
  let out='<div class="ax-tools">'+annualComparePick("ax-a",t("annual.compareBase"),labels,a.y,b.y)+annualComparePick("ax-b",t("annual.compareTarget"),labels,b.y,a.y)+btn("period",L("同期","同期"),"sync",sync)+btn("period",L("通年","全年"),"year",!sync)+imageBtn()+'</div>'+
  '<p class="annual-compare-summary" role="status">'+E(compareLabel)+'</p>'+
  (annualCompareError?'<p class="annual-compare-error" role="alert">'+E(t("annual.compareSame"))+'</p>':"")+
  '<p class="chart-scope-note">'+E(t("annual.compareScope"))+'</p><p>'+ranges+'</p>'+(sync&&syncEstimate?'<p>'+E(syncNote)+'</p>':"");
  out+='<table class="ax-table"><thead><tr><th>'+scopeName()+'</th><th>'+a.y+'</th><th>'+b.y+'</th></tr></thead><tbody>'+
  metrics.map(([key,f])=>'<tr><th>'+key+'</th><td>'+f(a)+'</td><td>'+f(b)+'</td></tr>').join("")+'</tbody></table>';
  const lines=[compareLabel+" · "+scopeName()+" · "+programScopeName(),ranges,programScopeName()+"  /  "+programScopeDetail()];
  if(sync&&syncEstimate)lines.push(syncNote);
  lines.push(...metrics.map(([key,f])=>key+"   "+f(a)+"  /  "+f(b)));
  const peak=Math.max(1,...a.month,...b.month);
  const hours=(d,i)=>i>=Number(d.cut.slice(0,2))?"—":num(d.month[i]/60,1);
  const monthly=L("月別配信時間","月度直播时长")+" · h";
 out+='<h3>'+monthly+'</h3>';lines.push(monthly);
 out+=a.month.map((m,i)=>{
  const values=hours(a,i)+" / "+hours(b,i);
  lines.push((i+1)+"月   "+values);
  return '<div class="ax-month"><span>'+(i+1)+'月</span><div><i style="width:'+100*m/peak+'%"></i><i style="width:'+100*b.month[i]/peak+'%"></i></div><span>'+values+'</span></div>';
 }).join("");
  for(const d of [a,b])out+='<h3>'+d.y+' · '+L("活動日","活跃日")+'</h3>'+calendarOf(d);
  out+='<div class="ax-key"><span>'+a.y+'</span><span>'+b.y+'</span></div><div class="ax-split">';
  for(const [label,k] of [[L("ゲーム順位","游戏排名"),"play"],[L("コラボ時間","联动时长"),"collab"]]){
   const game=k==="play",left=rankMap(a[k]),right=rankMap(b[k]);
   const ranks=[left,right].map(list=>new Map(list.map(([name],i)=>[name,"#"+(i+1)])));
   const names=[...new Set([...right,...left].map(x=>x[0]))];
   const max=Math.max(1,left[0]?.[1]||0,right[0]?.[1]||0);
   const unit="h";
   out+='<div class="ax-ranking"><h3>'+label+'<small>'+b.y+L(" 年順"," 年排序")+' · '+unit+'</small></h3>';
   lines.push(label+" · TOP 10  ("+unit+")");
   const ranking=names.map((n,index)=>{
    const rank=game?ranks.map(m=>m.get(n)||"—").join(" → "):"";
    const values=[a,b].map(d=>!d[k].has(n)?"—":num(d[k].get(n)/60,1));
    const widths=[a,b].map(d=>100*(d[k].get(n)||0)/max);
    if(index<10)lines.push({name:n,rank,widths,values});
    return '<div class="ax-rank"><div>'+E(n)+(rank?'<small>'+rank+'</small>':'')+'</div>'+
    [a,b].map((d,i)=>'<div class="ax-track"><i style="width:'+widths[i]+'%"></i><span><span class="sr-only">'+d.y+' </span>'+values[i]+'</span></div>').join("")+'</div>';
  });
  out+=ranking.slice(0,10).join("")+(ranking.length>10?'<details><summary>'+L("すべて表示","展开全部")+'</summary>'+ranking.slice(10).join("")+'</details>':"")+'</div>';
 }
 target.innerHTML=out+'</div>';target.exportModel={title,lines,bars:[a,b].map(d=>d.month)};
}

function presentExport(model){
 const {title,lines,bars}=model;
 modal('<h2>'+L("画像を書き出す","导出图片")+'</h2><div class="ax-tools">'+pick("ax-ratio",L("サイズ","尺寸"),[["square","1:1"],["portrait","4:5"],["long",L("長尺","长图")]],"portrait")+btn("prev","‹")+'<span id="ax-index"></span>'+btn("nextImage","›")+'</div><canvas id="ax-preview" width="1080"></canvas><a class="ax-primary" id="ax-save" download="archive.png">'+L("保存","保存图片")+'</a>');
 let page=0;
 const canvas=$("ax-preview"),ctx=canvas.getContext("2d");
 function wrap(line,font){
  ctx.font=font;
  let str="",result=[];
  for(const char of String(line)){
   if(ctx.measureText(str+char).width>948){result.push(str);str=""}
   str+=char;
  }
  result.push(str);return result;
 }
 const head=wrap(title,'bold 42px sans-serif');
 const text=lines.flatMap(l=>typeof l==="string"?wrap(l,'32px sans-serif'):[l]);
 function draw(){
  if(!canvas.isConnected)return;
  const ratio=$("ax-ratio").value,offset=148+head.length*54;
  const height=ratio==="square"?1080:ratio==="portrait"?1350:Math.min(8192,offset+100+text.length*58);
  const size=Math.max(1,Math.floor((height-offset-90)/58));
  const first=bars&&ratio!=="long"?Math.min(7,size):size;
  const pages=Math.max(1,1+Math.ceil((text.length-first)/size));
  page=Math.max(0,Math.min(page,pages-1));
  const from=page===0?0:first+(page-1)*size;
  canvas.height=height;
  ctx.fillStyle="#0e0e10";ctx.fillRect(0,0,1080,height);
  ctx.fillStyle="#eb354b";ctx.fillRect(60,52,7,40);ctx.font="bold 32px sans-serif";ctx.fillStyle="#faf8f4";ctx.fillText("葛葉   /   DATA ARCHIVE",86,84);
  ctx.font="bold 42px sans-serif";head.forEach((line,i)=>ctx.fillText(line,60,150+54*i));
  text.slice(from,from+(page===0?first:size)).forEach((line,i)=>{
   const y=offset+58*i;
   ctx.fillStyle="#303038";ctx.fillRect(60,y,960,1);ctx.fillStyle="#efeff3";
   ctx.font="32px sans-serif";
   if(typeof line==="string"){ctx.fillText(line,60,y+40);return}
   ctx.font="25px sans-serif";
   ctx.fillText(line.name,60,y+37,330);
   ctx.fillText(line.rank,400,y+37,134);
   line.widths.forEach((w,j)=>{
    ctx.fillStyle=j?"#fb526d":"#a4a9b7";ctx.fillRect(550,y+11+j*25,w*3.6,10);
    ctx.fillText(line.values[j],925,y+24+j*25,92);
   });
  });
  if(bars&&page===0&&ratio!=="long"){
    const peak=Math.max(1,...bars.flat()),bottom=Math.min(height-140,offset+900);
    const room=bottom-offset-first*58-40;
    ctx.font="23px sans-serif";
    bars.forEach((series,k)=>series.forEach((m,i)=>{
     const h=room*m/peak;
     ctx.fillStyle=k?"#ef3855":"#b7b7be";ctx.fillRect(68+i*80+k*30,bottom-h,27,h);
     if(!k)ctx.fillText((i+1)+"月",74+i*80,bottom+34);
    }));
  }
  ctx.font="25px sans-serif";ctx.fillStyle="#ccc";ctx.fillText("kzhrepo.vercel.app   ·   "+meta.generated+"     "+(page+1)+" / "+pages,60,height-36);
  $("ax-index").textContent=(page+1)+" / "+pages;
  $("ax-save").href=canvas.toDataURL("image/png");
  $("ax-save").download="kuzuha-"+ratio+"-"+(page+1)+".png";
 }
 downloadData=n=>{page=n===0?0:page+n;draw()};
 draw();

}
function remember(){
 const memo={y:scrollY,limit:state.limit,compact,comparison,pair,samePeriod,searchGroup,searchLimit};
 history.replaceState(memo,"",location.href);
}
function resume(){
 const memo=history.state;
 restorePoint=memo||{y:0};
 if(!memo){compact=false;comparison=false;searchGroup="";searchLimit=20;return}
 Object.assign(state,{limit:memo.limit||60});
 compact=memo.compact;comparison=memo.comparison;pair=memo.pair||pair;samePeriod=memo.samePeriod;
 searchGroup=memo.searchGroup||"";searchLimit=memo.searchLimit||20;useStats();
}
function restoreScroll(){
 const point=restorePoint;
 if(!point)return;
 requestAnimationFrame(()=>{if(restorePoint===point){scrollTo(0,point.y);restorePoint=null}});
}
function layoutSwitch(){
 const anchor=[...document.querySelectorAll("#view .card")].find(el=>el.getBoundingClientRect().bottom>95);
 const top=anchor?.getBoundingClientRect().top;
 compact=!compact;
 $("view").classList.toggle("ax-compact",compact);
 const sw=$("ax-density");sw.textContent=compact?L("大きな画像","大封面"):L("リスト","紧凑列表");
 if(anchor)scrollBy(0,anchor.getBoundingClientRect().top-top);
 remember();
}
function enhance(){
 const view=$("view");

 view.classList.toggle("ax-compact",!!compact&&state.route==="streams");
 if(!view.querySelector("#ax-density")&&state.route==="streams"){
  const bar=view.querySelector(".streams-sort")||view.querySelector(".toolbar");
  if(bar)bar.insertAdjacentHTML("beforeend",'<button type="button" class="ax-btn" data-archive="density" id="ax-density">'+(compact?L("大きな画像","大封面"):L("リスト","紧凑列表"))+'</button>');
 }
 if(state.find){showResults();return}
 if(state.route==="summary"){
  view.querySelector(".kpis")?.insertAdjacentHTML("beforeend",scopeTools("kpi-scope"));
 }
 if(state.route==="annual"){
  const head=view.querySelector(".page-head");
  const modes=btn("single",t("page.annual"),"",!comparison)+btn("compare",t("page.compare"),"",comparison);
  head?.insertAdjacentHTML("afterend",'<div class="ax-tools">'+modes+'</div>'+programToggleHtml(false)+scopeTools()+(comparison?'<section class="ax" id="ax-compare"></section>':""));
  if(comparison)task("ax-compare",Promise.all([ensureAllStreams(),loadData("partners")]),compareView);
 }

 if(state.route==="games"&&state.g){
  const g=games.find(g=>g.n===state.g);
  if(g){
   const head=view.querySelector(".page-head");
   head?.insertAdjacentHTML("beforeend",imageBtn());
   view.exportModel={title:g.n,lines:[L("初配信","首次收录")+"  "+g.l,L("最終配信","最后收录")+"  "+g.f,g.s+" ×   "+g.h+" h",...Object.entries(g.y).map(([y,v])=>y+"     "+v[0]+" ×      "+v[1]+" h"),...(g.p||[]).map(p=>p.n+"    "+p.h+" h")]};
  }
 }
}
function archiveEvents(){
 useStats();
 history.scrollRestoration="manual";
 const tools=document.querySelector(".header-tools");
 tools?.insertAdjacentHTML("afterbegin",'<button class="icon-btn ax-search" data-archive="search" aria-label="'+L("全体検索","全站搜索")+'">'+(ICON("search")||"⌕")+'</button>');
 document.addEventListener("submit",e=>{
  if(e.target.id!=="ax-form")return;
  e.preventDefault();
  const q=e.target.querySelector("input").value.trim();
  if(!q)return;
  panel?.close();if(panel)panel.innerHTML="";
  navigateTo("summary","?find="+enc(q));
 });
 let timer;
 document.addEventListener("input",e=>{
  if(e.target.id==="ax-query"&&panel?.open){
   const q=e.target.value;
   clearTimeout(timer);timer=setTimeout(()=>{
    if(!panel.open)return;
    const out=panel.querySelector("#ax-results");
    if(!out)return;
    out.textContent="…";
    loadGroups().then(()=>{if(e.target.value===q)out.innerHTML=lookup(q,true)},()=>out.innerHTML=failure());
   },150);
  }

 });
 document.addEventListener("change",e=>{
  const {id,value}=e.target;
  if(["ax-a","ax-b"].includes(id)){
   const i=id==="ax-a"?0:1;
   if(pair[1-i]===value){
    annualCompareError=true;
    compareView();
   }else{
    annualCompareError=false;
    pair[i]=value;
    samePeriod=null;
    compareView();
    remember();
   }
   const pickNode=$(id);
   if(pickNode&&pickNode.focus)pickNode.focus({preventScroll:true});
  }

  if(id==="ax-ratio")downloadData(0);
 });

 document.addEventListener("click",e=>{
  const el=e.target.closest("[data-archive]");if(!el)return;
  const {archive:key,value:v}=el.dataset;
  if(key==="search"){setNav(false);setFilterSheet(false,{restore:false});showSearch()}
  if(key==="close")panel.close();
  if(key==="density")layoutSwitch();
  if(key==="group"){searchGroup=v;searchLimit=20;showResults()}
  if(key==="next"){searchLimit+=30;showResults()}
   if(key==="single"||key==="compare"){
    if(key==="compare"&&!comparison){
     const year=annualSelectedYear();
     if(year&&!pair.includes(year))pair=[year,pair[1]];
    }
    comparison=key==="compare";
    if(comparison)normalizeAnnualPair();
    annualCompareError=false;
    invalidateExport();
    remember();
    renderContent();
    const modeBtn=document.querySelector('[data-archive="'+key+'"]');
    if(modeBtn&&modeBtn.focus)modeBtn.focus({preventScroll:true});
   }
   if(key==="period"){
    samePeriod=v==="sync";
    annualCompareError=false;
    compareView();
    remember();
    const periodBtn=document.querySelector('[data-archive="period"][data-value="'+v+'"]');
    if(periodBtn&&periodBtn.focus)periodBtn.focus({preventScroll:true});
   }

  if(key==="image")presentExport(el.closest("section,#view").exportModel);
  if(key==="prev")downloadData(-1);
  if(key==="nextImage")downloadData(1);
  if(key==="reload")location.reload();
 });
}

/* ---- Streams filter pilot ---- */
var STREAMS_FILTER_KEYS=["y","m","p","c","t","w","av","ev"];
var STREAMS_GROUP_BATCH=80;
var STREAMS_POPULAR_PARTNERS=14;
var STREAMS_POPULAR_CONTENTS=12;
var streamsTagsExpanded=false;
var streamsDesktopUi={partner:{q:"",expanded:false,limit:STREAMS_GROUP_BATCH},content:{q:"",expanded:false,limit:STREAMS_GROUP_BATCH}};
var streamsDraft=null;
var streamsSheetUi=null;
var streamsDraftUndo=[];
var streamsDraftSeq=0;
var streamsDraftStatus={busy:false,error:false,count:null};
var streamsFilterUndo=[];
var streamsSheetChromeApplied=false;
var filterSheetReturnFocus=null;
var filterSheetScrollY=0;
var participantIndexCache=null;
var participantIndexState="idle";
var participantIndexWait=null;
var aliasesWait=null;
var streamsFilterEventsBound=false;
var groupComposing=null;
function resetStreamsDesktopGroups(){
streamsDesktopUi={partner:{q:"",expanded:false,limit:STREAMS_GROUP_BATCH},content:{q:"",expanded:false,limit:STREAMS_GROUP_BATCH}};
}
function newStreamsGroupUi(){
return{q:"",expanded:false,limit:STREAMS_GROUP_BATCH};
}
function cloneStreamsFilters(src){
var out={};
STREAMS_FILTER_KEYS.forEach(function(k){out[k]=src&&src[k]!=null?String(src[k]):"";});
return out;
}
function streamsFiltersEqual(a,b){
for(var i=0;i<STREAMS_FILTER_KEYS.length;i++){
var k=STREAMS_FILTER_KEYS[i];
if(String(a&&a[k]||"")!==String(b&&b[k]||""))return false;
}
return true;
}
function hasStreamsAnyFilter(cond){
cond=cond||state;
return!!(cond.y||cond.m||cond.p||cond.c||parseTypes(cond.t).length||cond.w||cond.av||cond.ev);
}
function hasActiveSearchQuery(q){
return!!normalizeSearchText(q);
}
function streamsFilterGroupCount(cond){
cond=cond||state;
var n=0;
if(cond.y||cond.m)n++;
if(cond.p)n++;
if(cond.c)n++;
if(parseTypes(cond.t).length)n++;
if(cond.w)n++;
if(cond.av)n++;
if(cond.ev)n++;
return n;
}
function streamsTimeLabel(cond){
var y=cond.y||"",m=cond.m||"";
if(y&&m)return t("filter.yearMonth",{y:y,m:Number(m)});
if(y)return t("filter.yearValue",{y:y});
if(m)return t("filter.monthAllYears",{m:Number(m)});
return"";
}
function streamsTypeValue(cond){
var sel=parseTypes(cond.t);
return sel.length?typeFilterSummary(sel).text:"";
}
function streamsTagItems(cond){
var tags=[];
if(cond.y)tags.push({k:"y",v:"",label:t("filter.yearValue",{y:cond.y})});
if(cond.m)tags.push({k:"m",v:"",label:cond.y?t("filter.monthValue",{m:Number(cond.m)}):t("filter.monthAllYears",{m:Number(cond.m)})});
if(cond.p)tags.push({k:"p",v:"",label:partnerFilterLabel(cond.p)});
if(cond.c)tags.push({k:"c",v:"",label:t("filter.content")+" "+cond.c});
if(cond.w)tags.push({k:"w",v:"",label:t("filter.window")+" "+t("type."+cond.w)});
parseTypes(cond.t).forEach(function(key){
tags.push({k:"t",v:key,label:t("filter.types")+" "+typeLabel(key)});
});
if(cond.av)tags.push({k:"av",v:"",label:t("filter.avail")+" "+t("avail."+cond.av)});
if(cond.ev){
var ev=eventById(cond.ev);
tags.push({k:"ev",v:"",label:t("streams.event")+" "+(ev?ev.name:cond.ev)});
}
return tags;
}
function streamsSelectedHtml(cond){
var tags=streamsTagItems(cond);
if(!tags.length)return'<div class="streams-selected" id="streams-selected" hidden></div>';
var items=tags.map(function(tag){
var aria=t("filter.removeTag",{label:tag.label});
return'<button type="button" class="filter-tag" data-act="tagclear" data-k="'+esc(tag.k)+'" data-v="'+esc(tag.v||"")+'" aria-label="'+esc(aria)+'"><span class="filter-tag-label">'+esc(tag.label)+'</span><span class="tag-x" aria-hidden="true">×</span></button>';
}).join("");
var hasQ=hasActiveSearchQuery(state.q);
return'<div class="streams-selected" id="streams-selected">'+
'<span class="streams-selected-label">'+esc(t("filter.selected"))+'</span>'+
'<div class="streams-tag-items'+(streamsTagsExpanded?" is-expanded":" is-collapsed")+'" id="streams-tag-items">'+items+'</div>'+
'<button type="button" class="streams-tag-more" id="streams-tag-more" data-act="tagstoggle" aria-expanded="'+(streamsTagsExpanded?"true":"false")+'" hidden></button>'+
'<button type="button" class="filter-clear" data-act="clear">'+esc(t("filter.clearFilters"))+'</button>'+
(hasQ?'<button type="button" class="filter-clear" data-act="clearall">'+esc(t("filter.resetAll"))+'</button>':"")+
'</div>';
}
function streamsSearchFieldHtml(){
var ph=searchPlaceholder();
return'<div class="search-field streams-search">'+ICON("search")+
'<input id="search-input" type="search" value="'+esc(state.q)+'" placeholder="'+esc(ph)+'" aria-label="'+esc(ph)+'" autocomplete="off" spellcheck="false">'+
'<button type="button" class="search-clear" data-act="clearq" aria-label="'+esc(t("filter.clearKeyword"))+'"'+(state.q?'':' hidden')+'>×</button></div>';
}
function streamsMobileFilterTriggerHtml(cond){
var count=streamsFilterGroupCount(cond);
var label=count?t("filter.openCount",{n:num(count)}):t("filter.open");
return'<button type="button" class="filter-open streams-filter-open" id="filter-open" data-act="filtersheet" aria-expanded="'+filterSheetOpen+'" aria-controls="filter-sheet" aria-label="'+esc(label)+'">'+
'<span class="f-label">'+esc(t("filter.open"))+'</span>'+(count?'<span class="filter-count">'+num(count)+"</span>":"")+"</button>";
}
function streamsControlsHtml(sorts,total,shown,minutes){
return'<div class="toolbar toolbar--streams streams-controls">'+
streamsSearchFieldHtml()+
'<div class="streams-sort"><span class="sr-only">'+esc(t("sort.label"))+"</span>"+
selectHtml("sort-streams","sortsel",sorts,state.sort,t("sort.label"))+"</div>"+
'<div class="streams-filter-row">'+
'<div class="streams-filter-bar" id="streams-filter-bar" role="group" aria-label="'+esc(t("filter.title"))+'">'+streamsDesktopGroupsHtml(state)+"</div>"+
streamsMobileFilterTriggerHtml(state)+"</div>"+
streamsSelectedHtml(state)+
'<span class="count-line" id="streams-results-summary" tabindex="-1" aria-live="polite" aria-atomic="true">'+
countLineHtml(total,shown,minutes)+"</span></div>";
}
function streamsHasKnownAvail(){
var av=stats.avail||{};
return(av.ok||0)+(av.private||0)+(av.deleted||0)>0;
}
function streamsFilterGroupDefs(cond,forSheet){
var defs=[];
defs.push({key:"time",kind:"time",label:t("filter.time"),value:streamsTimeLabel(cond)});
if(forSheet&&cond.ev){
var ev=eventById(cond.ev);
defs.push({key:"ev",kind:"event",label:t("streams.event"),value:forSheet?(ev?ev.name:cond.ev):""});
}
defs.push({key:"p",kind:"partner",label:t("filter.partner"),value:cond.p?partnerFilterLabel(cond.p):""});
defs.push({key:"c",kind:"content",label:t("filter.content"),value:cond.c||""});
defs.push({key:"w",kind:"window",label:t("filter.window"),value:cond.w?t("type."+cond.w):""});
defs.push({key:"t",kind:"type",label:t("filter.types"),value:streamsTypeValue(cond)});
defs.push({
key:"av",kind:"avail",label:t("filter.avail"),
value:cond.av?t("avail."+cond.av):""
});
return defs;
}
function streamsOptionButton(act,key,value,label,selected,extra){
return'<button type="button" class="fopt" data-act="'+act+'" data-k="'+esc(key)+'" data-v="'+esc(value==null?"":String(value))+'"'+(extra||"")+' aria-pressed="'+(selected?"true":"false")+'"><span class="fopt-label">'+esc(label)+"</span></button>";
}
function streamsDesktopGroupsHtml(cond){
return streamsFilterGroupDefs(cond,false).map(function(def,idx){
return streamsDesktopGroupHtml(def,idx,cond);
}).join("");
}
function streamsDesktopGroupHtml(def,idx,cond){
var id="sfp-"+def.key;
var visibleVal=def.value||"";
var ariaVal=def.value||"";
var panel="";
if(def.kind==="time")panel=streamsTimePanelHtml(cond,"desktop");
else if(def.kind==="window")panel=streamsWindowPanelHtml(cond,"desktop");
else if(def.kind==="type")panel=streamsTypePanelHtml(cond,"desktop");
else if(def.kind==="avail")panel=streamsAvailPanelHtml(cond,"desktop");
else if(def.kind==="partner"||def.kind==="content")panel=streamsLongPanelHtml(def.kind,cond,"desktop");
return'<div class="filter streams-filter" data-sg="'+esc(def.key)+'" data-kind="'+esc(def.kind)+'">'+
'<button type="button" class="filter-btn" aria-expanded="false" aria-controls="'+id+'" aria-label="'+esc(def.label+(ariaVal?"："+ariaVal:""))+'">'+
'<span class="f-label">'+esc(def.label)+"</span>"+
(visibleVal?'<span class="filter-val">'+esc(visibleVal)+"</span>":"")+
'<span class="chev">'+ICON("chevron-down")+"</span></button>"+
'<div class="filter-panel" id="'+id+'" role="group" aria-label="'+esc(def.label)+'" hidden>'+panel+"</div></div>";
}
function streamsTimePanelHtml(cond,mode){
var actYear=mode==="sheet"?"sheet-set":"year";
var actMonth=mode==="sheet"?"sheet-set":"month";
var localExtra=mode==="sheet"?"":' data-src="panel"';
var yearOpts=streamsOptionButton(actYear,"y","",t("filter.yearAll"),!cond.y,localExtra);
(meta.years||[]).forEach(function(y){
y=String(y);
yearOpts+=streamsOptionButton(actYear,"y",y,t("filter.yearValue",{y:y}),String(cond.y||"")===y,localExtra);
});
var monthOpts=streamsOptionButton(actMonth,"m","",t("filter.monthAll"),!cond.m,localExtra);
for(var i=1;i<=12;i++){
var m=pad2(i);
monthOpts+=streamsOptionButton(actMonth,"m",m,t("filter.monthValue",{m:i}),String(cond.m||"")===m,localExtra);
}
var remove="";
if(cond.m){
remove='<div class="time-remove-row"><button type="button" class="btn-text time-remove" data-act="'+(mode==="sheet"?"sheet-clearmonth":"clearmonth")+'"'+localExtra+'>'+esc(t("filter.removeMonth"))+"</button></div>";
}
return'<div class="time-panel">'+
'<div class="time-row"><div class="time-row-head"><span class="time-row-label">'+esc(t("filter.year"))+'</span></div><div class="time-options">'+yearOpts+"</div></div>"+
'<div class="time-row"><div class="time-row-head"><span class="time-row-label">'+esc(t("filter.month"))+'</span></div><div class="time-options">'+monthOpts+"</div>"+remove+"</div></div>";
}
function streamsWindowPanelHtml(cond,mode){
var act=mode==="sheet"?"sheet-set":"window";
var localExtra=mode==="sheet"?"":' data-src="panel"';
var html='<div class="filter-sheet-opts">'+streamsOptionButton(act,"w","",t("filter.all"),!cond.w,localExtra);
WINDOW_TYPES.forEach(function(k){
html+=streamsOptionButton(act,"w",k,t("type."+k),cond.w===k,localExtra);
});
return html+"</div>";
}
function streamsTypePanelHtml(cond,mode){
var selected=parseTypes(cond.t);
var keys=TYPE_BAR_TYPES.slice();
selected.forEach(function(k){if(k!=="anken"&&keys.indexOf(k)<0)keys.push(k);});
var act=mode==="sheet"?"sheet-type":"type";
var localExtra=mode==="sheet"?"":' data-src="panel"';
var html='<div class="streams-type-panel"><div class="filter-sheet-opts">'+streamsOptionButton(act,"t","",t("filter.all"),!selected.length,localExtra);
keys.forEach(function(k){
html+=streamsOptionButton(act,"t",k,typeLabel(k),selected.indexOf(k)>=0,localExtra);
});
html+='</div><div class="streams-type-anken"><div class="filter-sheet-opts">'+
streamsOptionButton(act,"t","anken",t("filter.ankenOnly"),selected.indexOf("anken")>=0,localExtra)+"</div></div></div>";
return html;
}
function streamsAvailPanelHtml(cond,mode){
var act=mode==="sheet"?"sheet-set":"avail";
var localExtra=mode==="sheet"?"":' data-src="panel"';
var available=streamsHasKnownAvail();
var html='<div class="filter-sheet-opts">'+streamsOptionButton(act,"av","",t("filter.all"),!cond.av,localExtra);
["ok","private","deleted"].forEach(function(k){
html+=streamsOptionButton(act,"av",k,t("avail."+k),cond.av===k,localExtra+(available?"":" disabled"));
});
return html+'</div><p class="filter-panel-label">'+esc(t(available?"filter.availNote":"filter.availMissing"))+"</p>";
}
function streamsEventPanelHtml(cond){
var ev=cond.ev?eventById(cond.ev):null;
var name=ev?ev.name:cond.ev||"";
return'<div class="filter-sheet-opts">'+
streamsOptionButton("sheet-set","ev","",t("filter.all"),false,"")+
streamsOptionButton("sheet-set","ev",cond.ev,name,true,"")+"</div>";
}
function streamsLongPanelHtml(kind,cond,mode){
var ui=mode==="sheet"?(streamsSheetUi&&streamsSheetUi.groups[kind]):streamsDesktopUi[kind];
if(!ui)return"";
var label=t(kind==="partner"?"filter.groupSearch.partner":"filter.groupSearch.content");
return'<div class="fgroup" data-fgroup-kind="'+kind+'" data-fgroup-mode="'+mode+'">'+
'<div class="fgroup-search-wrap"><div class="fgroup-search-field">'+ICON("search")+
'<input type="search" class="fgroup-search" data-fgroup-search="'+kind+'" data-fgroup-mode="'+mode+'" value="'+esc(ui.q||"")+'" placeholder="'+esc(label)+'" aria-label="'+esc(label)+'" autocomplete="off" spellcheck="false">'+
"</div></div>"+
'<div class="fgroup-options" data-fgroup-options="'+kind+'" data-fgroup-mode="'+mode+'">'+streamsGroupOptionsHtml(kind,cond,mode)+"</div></div>";
}
function getParticipantIndex(){
if(!streamsComplete)return null;
if(participantIndexCache&&participantIndexCache.stamp===dataStamp)return participantIndexCache;
var counts=Object.create(null),order=[];
for(var i=0;i<(streams||[]).length;i++){
var s=streams[i];
if(!s||!Array.isArray(s.r))continue;
for(var j=0;j<s.r.length;j++){
var name=s.r[j];
if(typeof name!=="string")continue;
name=name.trim();
if(!name)continue;
if(counts[name]==null){counts[name]=0;order.push(name);}
counts[name]++;
}
}
order.sort(function(a,b){return(counts[b]-counts[a])||a.localeCompare(b,"ja");});
participantIndexCache={stamp:dataStamp,names:order,counts:counts};
return participantIndexCache;
}
function loadParticipantIndex(){
var ready=getParticipantIndex();
if(ready){participantIndexState="ready";return Promise.resolve(ready);}
if(participantIndexWait)return participantIndexWait;
participantIndexState="loading";
participantIndexWait=ensureAllStreams().then(function(){
participantIndexWait=null;
participantIndexState="ready";
return getParticipantIndex();
},function(err){
participantIndexWait=null;
participantIndexState="error";
throw err;
});
return participantIndexWait;
}
function ensureParticipantForOpen(kind,mode){
if(kind!=="partner"||getParticipantIndex()||participantIndexState==="error")return;
var p=(participantIndexState==="loading"&&participantIndexWait)?participantIndexWait:loadParticipantIndex();
refreshOpenGroupOptions("partner",mode);
p.then(function(){refreshOpenGroupOptions("partner",mode);},function(){refreshOpenGroupOptions("partner",mode);});
}
function retryParticipantForOpen(mode){
participantIndexState="idle";
participantIndexWait=null;
var p=loadParticipantIndex();
refreshOpenGroupOptions("partner",mode);
p.then(function(){refreshOpenGroupOptions("partner",mode);},function(){refreshOpenGroupOptions("partner",mode);});
}
function ensureAliasesForOpen(kind,mode){
if(searchAliases)return;
if(KZ.searchAliases){searchAliases=KZ.searchAliases;return;}
if(!aliasesWait){
aliasesWait=loadData("search-aliases").catch(function(){}).then(function(){aliasesWait=null;});
}
aliasesWait.then(function(){refreshOpenGroupOptions(kind,mode);});
}
function streamsPartnerFullOrder(){
var idx=getParticipantIndex();
if(!idx)return null;
var out=[SOLO_PARTNER],seen=Object.create(null);
seen[SOLO_PARTNER]=1;
partners.slice(0,STREAMS_POPULAR_PARTNERS).forEach(function(p){
var n=p&&p.n;
if(n&&!seen[n]&&idx.counts[n]!=null){seen[n]=1;out.push(n);}
});
idx.names.forEach(function(n){
if(!seen[n]){seen[n]=1;out.push(n);}
});
return out;
}
function streamsContentFullOrder(){
var metaContents=(window.KZ.streamsMeta||{}).contents||{};
var names=Object.keys(metaContents);
if(!names.length)names=(stats.games||[]).map(function(g){return g.name;});
var popular=(stats.games||[]).slice(0,STREAMS_POPULAR_CONTENTS).map(function(g){return g.name;});
var out=[],seen=Object.create(null);
popular.forEach(function(n){
if(Object.prototype.hasOwnProperty.call(metaContents,n)&&!seen[n]){seen[n]=1;out.push(n);}
});
names.filter(function(n){return!seen[n];}).sort(function(a,b){
return(Number(metaContents[b])||0)-(Number(metaContents[a])||0)||a.localeCompare(b,"ja");
}).forEach(function(n){seen[n]=1;out.push(n);});
return out;
}
function streamsPartnerFallbackItems(selected){
var out=[],seen=Object.create(null);
function add(n){if(!n||seen[n])return;seen[n]=1;out.push(n);}
add(selected);
add(SOLO_PARTNER);
partners.slice(0,STREAMS_POPULAR_PARTNERS).forEach(function(p){add(p&&p.n);});
return out;
}
function streamsGroupQueryUi(kind,mode){
return mode==="sheet"?(streamsSheetUi&&streamsSheetUi.groups&&streamsSheetUi.groups[kind]):streamsDesktopUi[kind];
}
function streamsGroupMatchRank(name,q,ctx,kind){
if(!q.active)return 0;
var nt=normalizeSearchText(name),nk=normalizeSearchKey(name);
var rank=-1;
if((q.text&&nt===q.text)||(q.key&&nk===q.key))rank=0;
else if((q.text&&nt.indexOf(q.text)===0)||(q.key&&nk.indexOf(q.key)===0))rank=1;
else if((q.text&&nt.indexOf(q.text)>=0)||(q.key&&nk.indexOf(q.key)>=0))rank=2;
var alias=false;
if(kind==="partner"&&ctx.partners&&searchSetHas(ctx.partners,name))alias=true;
if(kind==="content"&&ctx.games){
if(searchSetHas(ctx.games,name)||eventContentGameMatches(name,ctx))alias=true;
}
if(rank<0&&alias)rank=3;
return rank;
}
function streamsGroupModel(kind,cond,mode){
var key=kind==="partner"?"p":"c";
var selected=String(cond[key]||"");
var ui=streamsGroupQueryUi(kind,mode)||newStreamsGroupUi();
var raw=ui.q||"";
var q={raw:raw,text:normalizeSearchText(raw),key:normalizeSearchKey(raw)};
q.active=!!(q.text||q.key);
var result={
kind:kind,key:key,selected:selected,items:[],total:0,remaining:0,
allCount:0,matchCount:0,hasMore:false,canExpand:false,showExpand:false,showMore:false,
notReady:false,loading:false,error:false,queryActive:q.active
};
var full;
if(kind==="partner"){
full=streamsPartnerFullOrder();
if(!full){
result.notReady=true;
result.loading=participantIndexState==="loading";
result.error=participantIndexState==="error";
if(!q.active)result.items=streamsPartnerFallbackItems(selected);
result.total=result.items.length;
return result;
}
}else{
full=streamsContentFullOrder();
}
var candidates=full.slice();
if(selected&&candidates.indexOf(selected)<0)candidates.unshift(selected);
result.allCount=candidates.length;
if(q.active){
var ctx=searchContext(raw);
var matches=[];
for(var i=0;i<candidates.length;i++){
var rank=streamsGroupMatchRank(candidates[i],q,ctx,kind);
if(rank>=0)matches.push({name:candidates[i],rank:rank,idx:i});
}
matches.sort(function(a,b){return a.rank-b.rank||a.idx-b.idx;});
result.matchCount=matches.length;
var limit=ui.limit||STREAMS_GROUP_BATCH;
result.items=matches.slice(0,limit).map(function(m){return m.name;});
result.total=matches.length;
result.remaining=Math.max(0,matches.length-result.items.length);
result.hasMore=result.remaining>0;
result.showMore=result.hasMore;
return result;
}
if(!ui.expanded){
var collapsed=[];
if(selected&&collapsed.indexOf(selected)<0)collapsed.push(selected);
if(kind==="partner"){
var popularPartners=[SOLO_PARTNER].concat(partners.slice(0,STREAMS_POPULAR_PARTNERS).map(function(p){return p.n;}));
popularPartners.forEach(function(n){
if(collapsed.indexOf(n)<0&&candidates.indexOf(n)>=0)collapsed.push(n);
});
}else{
var popularContents=(stats.games||[]).slice(0,STREAMS_POPULAR_CONTENTS).map(function(g){return g.name;});
popularContents.forEach(function(n){
if(collapsed.indexOf(n)<0&&candidates.indexOf(n)>=0)collapsed.push(n);
});
}
result.items=collapsed;
result.total=candidates.length;
result.remaining=Math.max(0,candidates.length-collapsed.length);
result.canExpand=candidates.length>collapsed.length;
result.showExpand=result.canExpand;
return result;
}
var ordered=[];
if(selected&&ordered.indexOf(selected)<0)ordered.push(selected);
candidates.forEach(function(n){if(ordered.indexOf(n)<0)ordered.push(n);});
var lim=ui.limit||STREAMS_GROUP_BATCH;
result.items=ordered.slice(0,lim);
result.total=ordered.length;
result.remaining=Math.max(0,ordered.length-result.items.length);
result.hasMore=result.remaining>0;
result.showMore=result.hasMore;
return result;
}
function streamsGroupOptionsHtml(kind,cond,mode){
var model=streamsGroupModel(kind,cond,mode);
var key=kind==="partner"?"p":"c";
var baseAct=mode==="sheet"?"sheet-set":(kind==="partner"?"partner":"content");
var extra=mode==="sheet"?"":' data-src="panel"';
function labelFor(name){
if(kind==="partner"&&name===SOLO_PARTNER)return t("filter.solo");
return name;
}
var html=streamsOptionButton(baseAct,key,"",t("filter.all"),!model.selected,extra);
html+=model.items.map(function(name){
return streamsOptionButton(baseAct,key,name,labelFor(name),String(model.selected)===String(name),extra);
}).join("");
if(model.queryActive&&!model.notReady&&!model.error&&model.matchCount===0){
html+='<div class="fgroup-empty"><p>'+esc(t(kind==="partner"?"filter.groupNoMatch.partner":"filter.groupNoMatch.content"))+'</p>'+
'<button type="button" class="btn-text" data-act="fgroup-clear" data-kind="'+kind+'" data-mode="'+mode+'">'+esc(t("filter.groupSearchClear"))+"</button></div>";
}
if(model.loading)html+='<p class="fgroup-note" role="status">'+esc(t("loading"))+"</p>";
if(model.error){
html+='<div class="fgroup-note" role="alert"><span>'+esc(t("filter.loadError"))+'</span> '+
'<button type="button" class="btn-text" data-act="fgroup-retry" data-kind="'+kind+'" data-mode="'+mode+'">'+esc(t("filter.retry"))+"</button></div>";
}
if(model.showExpand){
html+='<button type="button" class="fopt fopt-action" data-act="fgroup-expand" data-kind="'+kind+'" data-mode="'+mode+'"><span class="fopt-label">'+esc(t("filter.expandAll",{n:num(model.total)}))+"</span></button>";
}
if(model.showMore){
html+='<button type="button" class="fopt fopt-action" data-act="fgroup-more" data-kind="'+kind+'" data-mode="'+mode+'"><span class="fopt-label">'+esc(t("filter.showMoreOptions",{n:num(model.remaining)}))+"</span></button>";
}
return html;
}
function refreshOpenGroupOptions(kind,mode){
var sel=mode==="sheet"
?'#filter-sheet-body .fgroup-options[data-fgroup-options="'+kind+'"][data-fgroup-mode="sheet"]'
:'#streams-filter-bar .fgroup-options[data-fgroup-options="'+kind+'"][data-fgroup-mode="desktop"]';
var node=document.querySelector(sel);
if(!node)return;
var cond=mode==="sheet"?streamsDraft:state;
if(mode==="sheet"&&!cond)return;
var html=streamsGroupOptionsHtml(kind,cond,mode);
if(node.innerHTML!==html)node.innerHTML=html;
}
function applyGroupSearchInput(input){
var kind=input.getAttribute("data-fgroup-search")||"";
var mode=input.getAttribute("data-fgroup-mode")||"desktop";
var ui=streamsGroupQueryUi(kind,mode);
if(!ui)return;
ui.q=input.value;
ui.limit=STREAMS_GROUP_BATCH;
var cond=mode==="sheet"?streamsDraft:state;
if(mode==="sheet"&&!cond)return;
ensureAliasesForOpen(kind,mode);
if(kind==="partner")ensureParticipantForOpen(kind,mode);
var wrap=input.closest?input.closest(".fgroup"):null;
var holder=wrap?wrap.querySelector(".fgroup-options"):null;
if(holder){
var html=streamsGroupOptionsHtml(kind,cond,mode);
if(holder.innerHTML!==html)holder.innerHTML=html;
}
}
function handleStreamsGroupUiAction(act,el){
var kind=el.getAttribute("data-kind")||"";
var mode=el.getAttribute("data-mode")||"desktop";
var ui=streamsGroupQueryUi(kind,mode);
if(!ui)return;
var cond=mode==="sheet"?streamsDraft:state;
if(mode==="sheet"&&!cond)return;
var wrap=el.closest?el.closest(".fgroup"):null;
var holder=wrap?wrap.querySelector(".fgroup-options"):null;
var input=wrap?wrap.querySelector(".fgroup-search"):null;
if(act==="fgroup-expand"){
ui.expanded=true;
ui.limit=STREAMS_GROUP_BATCH;
}else if(act==="fgroup-more"){
ui.limit=(ui.limit||STREAMS_GROUP_BATCH)+STREAMS_GROUP_BATCH;
}else if(act==="fgroup-clear"){
ui.q="";
ui.limit=STREAMS_GROUP_BATCH;
if(input)input.value="";
}else if(act==="fgroup-retry"){
if(kind==="partner")retryParticipantForOpen(mode);
else ensureAliasesForOpen(kind,mode);
}
if(holder){
var html=streamsGroupOptionsHtml(kind,cond,mode);
if(holder.innerHTML!==html)holder.innerHTML=html;
}
if(act==="fgroup-clear"&&input&&input.focus){
input.focus({preventScroll:true});
}else if(act==="fgroup-expand"||act==="fgroup-more"){
var more=holder&&holder.querySelector('[data-act="fgroup-more"]');
if(more&&more.focus)more.focus({preventScroll:true});
else{
var opt=holder&&holder.querySelector('.fopt:not([data-act="fgroup-expand"]):not([data-act="fgroup-more"])');
if(opt&&opt.focus)opt.focus({preventScroll:true});
}
}
}
function positionStreamsPanel(el){
const panel=el.querySelector(".filter-panel");
if(!panel||panel.hidden)return;
panel.style.translate="";
const rect=panel.getBoundingClientRect();
const shift=Math.max(16-rect.left,Math.min(0,document.documentElement.clientWidth-16-rect.right));
if(shift)panel.style.translate=shift+"px";
}
function bindStreamsFilterEvents(){
if(streamsFilterEventsBound)return;
streamsFilterEventsBound=true;
document.addEventListener("click",function(ev){
var target=ev.target;
if(!target||!target.closest)return;
var bar=target.closest("#streams-filter-bar");
if(!bar)return;
var btn=target.closest(".filter-btn");
if(btn){
ev.preventDefault();
var el=btn.closest(".filter");
if(menu.el===el){
closeMenu();
return;
}
var openKind=el.getAttribute("data-kind");
if(openKind==="partner"||openKind==="content"){
var openUi=streamsDesktopUi[openKind];
if(openUi){
openUi.q="";
openUi.expanded=false;
openUi.limit=STREAMS_GROUP_BATCH;
}
var openPanel=el.querySelector(".filter-panel");
if(openPanel)openPanel.innerHTML=streamsLongPanelHtml(openKind,state,"desktop");
}
openMenu(el,{x:ev.clientX,y:ev.clientY});
positionStreamsPanel(el);
var kind=el.getAttribute("data-kind");
if(kind==="partner"||kind==="content"){
ensureAliasesForOpen(kind,"desktop");
ensureParticipantForOpen(kind,"desktop");
}
if(ev.detail===0){
var panel=el.querySelector(".filter-panel");
var first=panel&&panel.querySelector("input,.fopt");
if(first&&first.focus)first.focus();
}
return;
}
var opt=target.closest(".fopt");
if(opt&&menu.el){
var optAct=opt.getAttribute("data-act")||"";
if(optAct==="fgroup-expand"||optAct==="fgroup-more"||optAct==="fgroup-clear"||optAct==="fgroup-retry")return;
var sg=menu.el.getAttribute("data-sg")||"";
if(sg)pendingFocusSel='#streams-filter-bar .filter[data-sg="'+sg+'"] .filter-btn';
}
},true);
document.addEventListener("compositionstart",function(ev){
var inp=ev.target;
if(inp&&inp.classList&&inp.classList.contains("fgroup-search"))groupComposing=inp;
},true);
document.addEventListener("compositionend",function(ev){
var inp=ev.target;
if(inp&&inp.classList&&inp.classList.contains("fgroup-search")&&groupComposing===inp){
groupComposing=null;
applyGroupSearchInput(inp);
}
},true);
document.addEventListener("input",function(ev){
var inp=ev.target;
if(!inp||!inp.classList||!inp.classList.contains("fgroup-search"))return;
if(groupComposing===inp||ev.isComposing)return;
applyGroupSearchInput(inp);
});
window.addEventListener("resize",function(){
if(state.route==="streams")syncStreamsTagOverflow();
if(menu.el&&menu.el.closest("#streams-filter-bar")){
if(window.innerWidth<768)closeMenu();
else positionStreamsPanel(menu.el);
}
});
}
function streamsSetFilter(patch,opts){
if(state.route!=="streams")return false;
var prev=cloneStreamsFilters(state);
var next=Object.assign({},prev);
Object.keys(patch||{}).forEach(function(k){
next[k]=patch[k]==null?"":String(patch[k]);
});
if(streamsFiltersEqual(prev,next))return false;
streamsFilterUndo.push(prev);
if(streamsFilterUndo.length>20)streamsFilterUndo.shift();
var full=Object.assign({limit:60},patch||{});
setState(full,Object.assign({push:false},opts||{}));
return true;
}
function streamsClearFilters(){
if(!hasStreamsAnyFilter(state))return;
streamsFilterUndo=[];
var patch={y:"",m:"",p:"",c:"",t:"",w:"",av:"",ev:""};
pendingFocusSel=streamsFilterFocusSelector();
setState(Object.assign({limit:60},patch),{push:false,scroll:false});
}
function streamsFilterFocusSelector(){
if(window.matchMedia&&window.matchMedia("(max-width: 767px)").matches)return"#filter-open";
return"#streams-filter-bar .filter-btn";
}
function streamsClearAll(){
cancelPendingSearch();
streamsFilterUndo=[];
pendingFocusSel='#search-input';
setState({y:"",m:"",p:"",c:"",t:"",w:"",av:"",ev:"",q:"",limit:60},{push:false,scroll:false});
}
function streamsClearKeyword(){
cancelPendingSearch();
if(!state.q)return;
pendingFocusSel='#search-input';
setState({q:"",limit:60},{push:false,scroll:false});
}
function streamsRemoveFilterTag(k,v){
var patch=null;
if(k==="t"){
var types=parseTypes(state.t);
var i=types.indexOf(v);
if(i<0)return;
types.splice(i,1);
patch={t:types.join(",")};
}else if(STREAMS_FILTER_KEYS.indexOf(k)>=0){
patch={};
patch[k]="";
}else return;
var next=cloneStreamsFilters(state);
Object.assign(next,patch);
pendingFocusSel=streamsTagItems(next).length?'#streams-selected .filter-tag':streamsFilterFocusSelector();
streamsSetFilter(patch);
}
function streamsUndoCommittedFilter(){
if(!streamsFilterUndo.length)return;
var prev=streamsFilterUndo.pop();
var patch={};
STREAMS_FILTER_KEYS.forEach(function(k){patch[k]=prev[k]||"";});
pendingFocusSel='#streams-results-summary';
setState(Object.assign(patch,{limit:60}),{push:false,scroll:false});
}
function streamsEmptyStateHtml(){
var tags=streamsTagItems(state);
var hasQ=hasActiveSearchQuery(state.q);
var html='<div class="empty streams-empty"><p>'+esc(t(state.av&&!streamsHasKnownAvail()?"filter.availMissing":"empty.streams"))+"</p>";
if(tags.length){
html+='<div class="streams-empty-tags"><p class="streams-empty-label">'+esc(t("filter.emptyActive"))+"</p>"+
tags.map(function(tag){return'<span class="streams-empty-tag">'+esc(tag.label)+"</span>";}).join("")+"</div>";
html+='<div class="empty-actions">';
if(streamsFilterUndo.length)html+='<button type="button" class="btn btn-primary" data-act="streamsfilter-undo">'+esc(t("filter.removeRecent"))+"</button>";
html+='<button type="button" class="btn '+(streamsFilterUndo.length?"btn-ghost":"btn-primary")+'" data-act="clear">'+esc(t("filter.clearFilters"))+"</button>";
if(hasQ)html+='<button type="button" class="btn btn-ghost" data-act="clearall">'+esc(t("filter.resetAll"))+"</button>";
html+="</div>";
}else if(hasQ){
html+='<div class="empty-actions"><button type="button" class="btn btn-primary" data-act="clearq">'+esc(t("filter.clearKeyword"))+"</button></div>";
}
html+="</div>";
return html;
}
function syncStreamsTagOverflow(){
var wrap=document.getElementById("streams-selected");
var items=document.getElementById("streams-tag-items");
var more=document.getElementById("streams-tag-more");
if(!wrap||!items||!more||wrap.hidden)return;
function measure(){
if(!items.isConnected||!more.isConnected)return;
if(!window.matchMedia||!window.matchMedia("(max-width: 767px)").matches){
items.style.maxHeight="";
items.classList.remove("is-collapsed","is-expanded");
more.hidden=true;
return;
}
items.style.maxHeight="";
items.classList.remove("is-collapsed");
items.classList.add("is-expanded");
var kids=Array.prototype.slice.call(items.children);
if(!kids.length){more.hidden=true;return;}
var rows=[],tops=[];
var itemsRect=items.getBoundingClientRect();
kids.forEach(function(el){
var top=Math.round(el.getBoundingClientRect().top-itemsRect.top);
if(tops.indexOf(top)<0)tops.push(top);
});
tops.sort(function(a,b){return a-b;});
var hasOverflow=tops.length>2;
var hiddenCount=0;
if(hasOverflow){
var thirdTop=tops[2];
kids.forEach(function(el){
var top=Math.round(el.getBoundingClientRect().top-itemsRect.top);
if(top>=thirdTop)hiddenCount++;
});
}
if(!hasOverflow){
more.hidden=true;
items.classList.remove("is-expanded");
return;
}
more.hidden=false;
more.setAttribute("aria-expanded",String(!!streamsTagsExpanded));
more.textContent=streamsTagsExpanded?t("filter.showLess"):t("filter.moreTags",{n:num(hiddenCount)});
if(streamsTagsExpanded){
items.classList.remove("is-collapsed");
items.classList.add("is-expanded");
}else{
items.style.maxHeight=Math.max(0,thirdTop)+"px";
items.classList.add("is-collapsed");
items.classList.remove("is-expanded");
}
}
measure();
if(typeof requestAnimationFrame==="function")requestAnimationFrame(measure);
}
function syncStreamsControls(){
if(state.route!=="streams")return;
var bar=document.getElementById("streams-filter-bar");
if(bar){
var html=streamsDesktopGroupsHtml(state);
if(bar.innerHTML!==html)bar.innerHTML=html;
}
var selectedWrap=document.getElementById("streams-selected");
if(selectedWrap){
var selHtml=streamsSelectedHtml(state);
if(selectedWrap.outerHTML!==selHtml)selectedWrap.outerHTML=selHtml;
}
var trigger=document.getElementById("filter-open");
if(trigger){
var count=streamsFilterGroupCount(state);
var label=count?t("filter.openCount",{n:num(count)}):t("filter.open");
trigger.setAttribute("aria-expanded",String(filterSheetOpen));
trigger.setAttribute("aria-label",label);
var f=trigger.querySelector(".f-label");
if(f)f.textContent=t("filter.open");
var badge=trigger.querySelector(".filter-count");
if(count){
if(!badge){trigger.insertAdjacentHTML("beforeend",'<span class="filter-count"></span>');badge=trigger.querySelector(".filter-count");}
badge.textContent=num(count);
}else if(badge)badge.remove();
}
var clear=document.querySelector(".streams-search .search-clear");
if(clear)clear.hidden=!state.q;
syncStreamsTagOverflow();
}
function newStreamsSheetUi(){
return{expanded:null,groups:{partner:newStreamsGroupUi(),content:newStreamsGroupUi()}};
}
function discardStreamsDraft(){
streamsDraft=null;
streamsSheetUi=null;
streamsDraftUndo=[];
streamsDraftSeq++;
streamsDraftStatus={busy:false,error:false,count:null};
}
function openStreamsDraft(){
streamsDraft=cloneStreamsFilters(state);
streamsSheetUi=newStreamsSheetUi();
streamsDraftUndo=[];
streamsDraftSeq++;
streamsDraftStatus={busy:true,error:false,count:null};
var body=document.getElementById("filter-sheet-body");
if(body)body.scrollTop=0;
renderStreamsSheetBody();
renderStreamsSheetFoot();
requestStreamsDraftPreview();
}
function ensureDataForPreview(name){
if(loaded.has(name))return Promise.resolve();
return loadData(name);
}
function ensureStreamsDataForCond(cond){
var p;
if(cond.ev){
p=Promise.all([ensureAllStreams(),ensureDataForPreview("events"),ensureDataForPreview("playlists")]);
}else if(cond.y&&yearsList.indexOf(String(cond.y))>=0){
p=Promise.all([ensureDataForPreview("streams"),loadStreamsYear(String(cond.y))]);
}else if(hasStreamsAnyFilter(cond)||hasActiveSearchQuery(cond.q)){
p=ensureAllStreams();
}else{
p=ensureDataForPreview("streams");
}
if(hasActiveSearchQuery(cond.q)){
p=p.then(function(){return ensureDataForPreview("search-aliases").catch(function(){});});
}
return p;
}
function streamsCountForCond(cond){
if(!hasStreamsAnyFilter(cond)&&!hasActiveSearchQuery(cond.q))return streamsTotal();
return streamsFiltered(cond).length;
}
function requestStreamsDraftPreview(){
if(!streamsDraft||!filterSheetOpen||state.route!=="streams")return;
var seq=++streamsDraftSeq;
var draftRef=streamsDraft;
streamsDraftStatus={busy:true,error:false,count:null};
renderStreamsSheetFoot();
var cond=Object.assign({},state,streamsDraft);
ensureStreamsDataForCond(cond).then(function(){
if(seq!==streamsDraftSeq||!filterSheetOpen||state.route!=="streams"||streamsDraft!==draftRef)return;
var count=streamsCountForCond(cond);
streamsDraftStatus={busy:false,error:false,count:count};
renderStreamsSheetFoot();
},function(){
if(seq!==streamsDraftSeq||!filterSheetOpen||state.route!=="streams"||streamsDraft!==draftRef)return;
streamsDraftStatus={busy:false,error:true,count:null};
renderStreamsSheetFoot();
});
}
function streamsSheetBodyHtml(){
if(!streamsDraft||!streamsSheetUi)return"";
var defs=streamsFilterGroupDefs(streamsDraft,true);
var expanded=streamsSheetUi.expanded;
var keys=defs.map(function(d){return d.key;});
if(expanded&&keys.indexOf(expanded)<0){
streamsSheetUi.expanded=null;
expanded=null;
}
return defs.map(function(def){
var isOpen=expanded===def.key;
var panelId="sheet-panel-"+def.key;
var panel="";
 if(isOpen){
 if(def.kind==="time")panel=streamsTimePanelHtml(streamsDraft,"sheet");
 else if(def.kind==="event")panel=streamsEventPanelHtml(streamsDraft);
 else if(def.kind==="window")panel=streamsWindowPanelHtml(streamsDraft,"sheet");
 else if(def.kind==="type")panel=streamsTypePanelHtml(streamsDraft,"sheet");
else if(def.kind==="avail")panel=streamsAvailPanelHtml(streamsDraft,"sheet");
else if(def.kind==="partner"||def.kind==="content")panel=streamsLongPanelHtml(def.kind,streamsDraft,"sheet");
}
return'<section class="filter-sheet-group streams-sheet-group" data-sheet-group="'+esc(def.key)+'">'+
'<button type="button" class="filter-sheet-row" data-act="sheet-group" data-k="'+esc(def.key)+'" aria-expanded="'+isOpen+'" aria-controls="'+panelId+'">'+
'<span class="filter-sheet-row-label">'+esc(def.label)+'</span>'+
'<span class="filter-sheet-row-value">'+esc(def.value||t("filter.all"))+'</span>'+
'<span class="chev" aria-hidden="true">'+ICON("chevron-down")+"</span></button>"+
'<div class="filter-sheet-group-panel" id="'+panelId+'"'+(isOpen?"":" hidden")+">"+(isOpen?panel:"")+"</div></section>";
}).join("");
}
function findSheetAction(root,act,k,v){
var nodes=root.querySelectorAll("[data-act]"),fallback=null;
for(var i=0;i<nodes.length;i++){
var n=nodes[i];
if(n.getAttribute("data-act")!==act)continue;
if(k!=null&&n.getAttribute("data-k")!==k)continue;
if(v!=null&&n.getAttribute("data-v")!==v)continue;
if(!fallback)fallback=n;
if(n.offsetParent!==null||n===document.activeElement)return n;
}
return fallback;
}
function captureSheetBodyFocus(body){
var active=document.activeElement;
if(!active||!body||!body.contains(active))return null;
if(active.classList&&active.classList.contains("fgroup-search")){
return{type:"search",kind:active.getAttribute("data-fgroup-search")||"",mode:active.getAttribute("data-fgroup-mode")||"sheet"};
}
if(active.classList&&active.classList.contains("filter-sheet-row")){
return{type:"row",k:active.getAttribute("data-k")};
}
if(active.hasAttribute&&active.hasAttribute("data-act")){
return{type:"act",act:active.getAttribute("data-act"),k:active.getAttribute("data-k"),v:active.getAttribute("data-v")};
}
return null;
}
function restoreSheetBodyFocus(spec){
if(!spec)return;
var root=document.getElementById("filter-sheet-body");
if(!root)return;
var target=null;
if(spec.type==="search"){
var inputs=root.querySelectorAll(".fgroup-search");
for(var i=0;i<inputs.length;i++){
if(inputs[i].getAttribute("data-fgroup-search")===spec.kind&&inputs[i].getAttribute("data-fgroup-mode")===spec.mode){target=inputs[i];break;}
}
}else if(spec.type==="row"){
var rows=root.querySelectorAll(".filter-sheet-row");
for(var j=0;j<rows.length;j++)if(rows[j].getAttribute("data-k")===spec.k){target=rows[j];break;}
}else if(spec.type==="act"){
target=findSheetAction(root,spec.act,spec.k,spec.v);
}
if(!target)target=root.querySelector(".filter-sheet-row")||document.querySelector('#filter-sheet [data-act="filtersheet-cancel"]');
if(target&&target.focus)target.focus({preventScroll:true});
}
function renderStreamsSheetBody(){
var body=document.getElementById("filter-sheet-body");
if(!body||!streamsDraft||!streamsSheetUi)return;
var scroll=body.scrollTop;
var spec=captureSheetBodyFocus(body);
var html=streamsSheetBodyHtml();
if(body.innerHTML!==html){
body.innerHTML=html;
body.scrollTop=scroll;
restoreSheetBodyFocus(spec);
}
}
function updateStreamsSheetLive(){
var live=document.getElementById("filter-sheet-live");
if(!live)return;
var text="";
if(streamsDraftStatus.busy)text=t("filter.counting");
else if(streamsDraftStatus.error)text=t("filter.previewError");
else if(streamsDraftStatus.count===0)text=t("filter.noResults");
else if(streamsDraftStatus.count>0)text=t("filter.applyCount",{n:num(streamsDraftStatus.count)});
if(live.textContent!==text)live.textContent=text;
}
function streamsSheetFootHtml(){
var st=streamsDraftStatus;
if(!streamsDraft)return"";
if(st.busy||(st.count==null&&!st.error)){
return'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-apply" disabled>'+esc(t("filter.counting"))+"</button>";
}
if(st.error){
return'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-retry">'+esc(t("filter.retry"))+"</button>";
}
if(st.count===0){
var undo=streamsDraftUndo.length
?'<button type="button" class="btn btn-ghost filter-sheet-undo" data-act="filtersheet-undo">'+esc(t("filter.undoLast"))+"</button>"
:"";
return undo+'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-apply" disabled>'+esc(t("filter.noResults"))+"</button>";
}
return'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-apply">'+esc(t("filter.applyCount",{n:num(st.count)}))+"</button>";
}
function renderStreamsSheetFoot(){
var foot=document.querySelector("#filter-sheet .filter-sheet-foot");
if(!foot)return;
var active=document.activeElement;
var wasInFoot=active&&foot.contains(active);
var focusAct=wasInFoot?active.getAttribute("data-act"):null;
var html=streamsSheetFootHtml();
if(foot.innerHTML!==html){
foot.innerHTML=html;
if(focusAct){
var btn=findSheetAction(foot,focusAct,null,null);
if(btn&&btn.focus)btn.focus({preventScroll:true});
}
}
updateStreamsSheetLive();
}
function applyStreamsDraftMutation(mutator){
if(!streamsDraft)return;
var before=cloneStreamsFilters(streamsDraft);
mutator(streamsDraft);
if(streamsFiltersEqual(before,streamsDraft))return;
streamsDraftUndo.push(before);
if(streamsDraftUndo.length>20)streamsDraftUndo.shift();
renderStreamsSheetBody();
requestStreamsDraftPreview();
}
function updateStreamsDraftField(k,v){
applyStreamsDraftMutation(function(d){d[k]=v==null?"":String(v);});
}
function toggleDraftType(v){
applyStreamsDraftMutation(function(d){
var cur=parseTypes(d.t);
if(!v)cur=[];
else{
var i=cur.indexOf(v);
if(i>=0)cur.splice(i,1);
else cur.push(v);
cur=parseTypes(cur.join(","));
}
d.t=cur.join(",");
});
}
function resetStreamsDraft(){
 if(!streamsDraft)return;
 var empty={};STREAMS_FILTER_KEYS.forEach(function(k){empty[k]="";});
var before=cloneStreamsFilters(streamsDraft);
if(streamsFiltersEqual(before,empty))return;
streamsDraftUndo.push(before);
if(streamsDraftUndo.length>20)streamsDraftUndo.shift();
streamsDraft=empty;
renderStreamsSheetBody();
requestStreamsDraftPreview();
}
function undoStreamsDraft(){
if(!streamsDraft||!streamsDraftUndo.length)return;
var prev=streamsDraftUndo.pop();
streamsDraft=cloneStreamsFilters(prev);
renderStreamsSheetBody();
requestStreamsDraftPreview();
var body=document.getElementById("filter-sheet-body");
var target=body&&(body.querySelector('.filter-sheet-row[aria-expanded="true"]')||body.querySelector(".filter-sheet-row"));
if(target&&target.focus)target.focus({preventScroll:true});
}
function setSheetGroupExpanded(key){
if(!streamsSheetUi)return;
streamsSheetUi.expanded=streamsSheetUi.expanded===key?null:key;
renderStreamsSheetBody();
var expanded=streamsSheetUi.expanded;
if(expanded==="partner"){
ensureAliasesForOpen("partner","sheet");
ensureParticipantForOpen("partner","sheet");
}else if(expanded==="content"){
ensureAliasesForOpen("content","sheet");
}
}
function focusStreamsResults(){
var run=function(){
if(state.route!=="streams"||filterSheetOpen)return;
var el=document.getElementById("streams-results-summary");
if(!el)return;
try{el.scrollIntoView({block:"start",behavior:"auto"});}catch(e){}
if(el.focus)el.focus({preventScroll:true});
};
if(typeof requestAnimationFrame==="function")requestAnimationFrame(run);
else run();
}
function applyStreamsDraft(){
if(!streamsDraft)return;
var patch=cloneStreamsFilters(streamsDraft);
var current=cloneStreamsFilters(state);
if(streamsFiltersEqual(patch,current)){
setFilterSheet(false,{restore:true});
return;
}
if(streamsDraftStatus.busy||streamsDraftStatus.error||streamsDraftStatus.count==null||streamsDraftStatus.count<=0)return;
setFilterSheet(false,{restore:false});
streamsSetFilter(patch,{push:false,scroll:false});
focusStreamsResults();
}
function handleStreamsSheetAction(act,el){
if(act==="filtersheet-cancel"||act==="filtersheet-close"){
setFilterSheet(false,{restore:true});
return true;
}
if(act==="filtersheet-reset"){
resetStreamsDraft();
return true;
}
if(act==="filtersheet-apply"){
applyStreamsDraft();
return true;
}
if(act==="filtersheet-retry"){
requestStreamsDraftPreview();
return true;
}
if(act==="filtersheet-undo"){
undoStreamsDraft();
return true;
}
if(act==="sheet-group"){
setSheetGroupExpanded(el.getAttribute("data-k")||"");
return true;
}
if(act==="sheet-set"){
var k=el.getAttribute("data-k")||"";
if(k)updateStreamsDraftField(k,el.getAttribute("data-v")||"");
return true;
}
if(act==="sheet-type"){
toggleDraftType(el.getAttribute("data-v")||"");
return true;
}
if(act==="sheet-clearmonth"){
updateStreamsDraftField("m","");
return true;
}
return false;
}
function syncFilterSheetChrome(){
var sheet=document.getElementById("filter-sheet");
if(!sheet)return;
var head=sheet.querySelector(".filter-sheet-head");
var foot=sheet.querySelector(".filter-sheet-foot");
if(state.route==="streams"||isListDraftRoute(state.route)){
sheet.classList.add("is-streams-sheet");
if(head){
var headHtml='<button type="button" class="filter-sheet-cancel" data-act="filtersheet-cancel">'+esc(t("filter.cancel"))+"</button>"+
'<h2 id="filter-sheet-title">'+esc(t("filter.title"))+"</h2>"+
'<div class="filter-sheet-head-actions"><button type="button" class="filter-sheet-reset" data-act="filtersheet-reset">'+esc(t("filter.reset"))+"</button>"+
'<button type="button" class="icon-btn" id="filter-close" data-act="filtersheet-close" aria-label="'+esc(t("filter.close"))+'">'+ICON("x")+"</button></div>";
if(head.innerHTML!==headHtml)head.innerHTML=headHtml;
}

if(!sheet.querySelector("#filter-sheet-live")){
var live=document.createElement("div");
live.id="filter-sheet-live";
live.className="sr-only";
live.setAttribute("role","status");
live.setAttribute("aria-live","polite");
live.setAttribute("aria-atomic","true");
sheet.appendChild(live);
}
streamsSheetChromeApplied=true;
}else if(streamsSheetChromeApplied){
streamsSheetChromeApplied=false;
sheet.classList.remove("is-streams-sheet");
if(head){
head.innerHTML='<h2 id="filter-sheet-title" data-i18n="filter.title">'+esc(t("filter.title"))+"</h2>"+
'<button type="button" class="icon-btn" id="filter-close" data-act="filtersheet-close" data-i18n-aria="filter.close" aria-label="'+esc(t("filter.close"))+'">'+ICON("x")+"</button>";
}
if(foot){
foot.innerHTML='<button type="button" class="btn btn-ghost" data-act="clear" data-i18n="filter.clear">'+esc(t("filter.clear"))+"</button>"+
'<button type="button" class="btn btn-primary" data-act="filtersheet-apply" data-i18n="filter.apply">'+esc(t("filter.apply"))+"</button>";
}
var liveEl=sheet.querySelector("#filter-sheet-live");
if(liveEl)liveEl.remove();
}
}

/* ---- Shared list filters for songs, events/goods, collabs and games ---- */
var LIST_FILTER_KEYS={songs:["y","c","u","n","p"],events:["y","r","c","p"],collabs:["y"],games:["y"]};
var LIST_DRAFT_ROUTES={songs:1,events:1};
var LIST_GROUP_BATCH=80;
var LIST_POPULAR=8;
var listDesktopUi=Object.create(null);
var listSheetUi=null;
var listDraft=null;
var listDraftRoute="";
var listDraftUndo=[];
var listDraftSeq=0;
var listDraftStatus={busy:false,error:false,count:null};
var listFilterUndo=Object.create(null);
var listTagsExpanded=false;
var listGroupComposing=null;
var listAliasesWait=null;
var listFilterEventsBound=false;
var filterSheetRoute="";
var listReturnMemo={collabs:null,games:null};
var eventsTabSnapshots=Object.create(null);

function isListDraftRoute(route){
return!!LIST_DRAFT_ROUTES[route];
}
function listTabOf(route,cond){
if(route!=="events")return"";
return cond&&cond.tab==="goods"?"goods":"events";
}
function listFilterKeys(route,cond){
if(route==="events")return listTabOf(route,cond)==="goods"?["y","c"]:["y","r","c","p"];
return(LIST_FILTER_KEYS[route]||[]).slice();
}
function listHasAnyFilter(cond,route){
var keys=listFilterKeys(route,cond);
for(var i=0;i<keys.length;i++){
if(String(cond[keys[i]]||"")!=="")return true;
}
return false;
}
function listFilterGroupDefs(route,cond){
var groups=[];
if(route==="songs"){
groups.push({key:"y",label:t("filter.year"),kind:"short",candidateKind:"year"});
groups.push({key:"u",label:t("filter.unit"),kind:"long",candidateKind:"unit",searchKey:"unit"});
groups.push({key:"n",label:t("filter.event"),kind:"long",candidateKind:"event",searchKey:"event"});
groups.push({key:"p",label:t("filter.partner"),kind:"long",candidateKind:"member",searchKey:"partner"});
}else if(route==="events"){
groups.push({key:"y",label:t("filter.year"),kind:"short",candidateKind:"year"});
if(listTabOf(route,cond)==="goods"){
groups.push({key:"c",label:t("filter.kind"),kind:"short",candidateKind:"goodsKind"});
}else{
groups.push({key:"r",label:t("filter.result"),kind:"short",candidateKind:"result"});
groups.push({key:"c",label:t("filter.content"),kind:"long",candidateKind:"content",searchKey:"content"});
groups.push({key:"p",label:t("filter.member"),kind:"long",candidateKind:"member",searchKey:"member"});
}
}
return groups;
}
function listYearValues(route,cond){
var tab=listTabOf(route,cond);
var set=Object.create(null);
if(route==="songs"){
songs.forEach(function(s){
var y=String(s.d||"").slice(0,4);
if(/^\d{4}$/.test(y))set[y]=1;
});
}else if(route==="events"){
(tab==="goods"?goods:events).forEach(function(row){
var y=String(row.d||row.date||"").slice(0,4);
if(/^\d{4}$/.test(y))set[y]=1;
});
}else if(route==="collabs"){
partners.forEach(function(p){
var keys=Object.keys(Object.assign({},p.y||{},p.yp||{}));
keys.forEach(function(k){
if(!/^\d{4}$/.test(k))return;
var st=partnerYearStat(p,k);
if(st.s>0||st.h>0)set[k]=1;
});
});
}else if(route==="games"){
games.forEach(function(g){
Object.keys(g.y||{}).forEach(function(k){
if(/^\d{4}$/.test(k)&&g.y[k]&&g.y[k][0])set[k]=1;
});
});
}
return Object.keys(set).sort().reverse();
}
function listOrderedNames(counts){
return Object.keys(counts).sort(function(a,b){
return counts[b]-counts[a]||a.localeCompare(b,"ja");
});
}
function listGroupFullValues(group,route,cond){
if(group.key==="y")return listYearValues(route,cond);
var tab=listTabOf(route,cond);
var counts=Object.create(null);
if(route==="songs"){
if(group.key==="u"){
songs.forEach(function(s){var v=String(s.e||"").trim();if(v)counts[v]=(counts[v]||0)+1;});
return listOrderedNames(counts);
}
if(group.key==="n"){
songs.forEach(function(s){var v=String(s.n||"").trim();if(v)counts[v]=(counts[v]||0)+1;});
return listOrderedNames(counts);
}
if(group.key==="p"){
songs.forEach(function(s){
var seen=Object.create(null);
(s.r||[]).forEach(function(name){
name=String(name||"").trim();
if(!name||seen[name])return;
seen[name]=1;counts[name]=(counts[name]||0)+1;
});
});
return listOrderedNames(counts);
}
}else if(route==="events"&&tab==="goods"){
if(group.key==="c"){
goods.forEach(function(g){var v=String(g.k||"").trim();if(v)counts[v]=(counts[v]||0)+1;});
return listOrderedNames(counts);
}
}else if(route==="events"){
if(group.key==="r"){
var present=Object.create(null);
events.forEach(function(e){present[resultRank(e.result)]=1;});
return RESULT_ORDER.filter(function(k){return present[k];});
}
if(group.key==="c"){
events.forEach(function(e){var v=String(e.content||"").trim();if(v)counts[v]=(counts[v]||0)+1;});
return listOrderedNames(counts);
}
if(group.key==="p"){
events.forEach(function(e){
var seen=Object.create(null);
(e.members||[]).forEach(function(name){
name=String(name||"").trim();
if(!name||seen[name])return;
seen[name]=1;counts[name]=(counts[name]||0)+1;
});
});
return listOrderedNames(counts);
}
}
return[];
}
function listOptionLabel(route,group,v){
v=String(v==null?"":v);
if(group.key==="y")return t("filter.yearValue",{y:v});
if(group.key==="r")return t("result."+v);
if(route==="songs"&&group.key==="c"){
if(v==="オリジナル")return t("song.original");
if(v==="カバー")return t("song.cover");
}
return v;
}
function listGroupValueLabel(route,group,v){
return v?listOptionLabel(route,group,v):"";
}
function listTagLabel(route,key,v,cond){
if(key==="y")return t("filter.yearValue",{y:v});
if(route==="songs"){
if(key==="c")return t("filter.category")+" "+listOptionLabel(route,{key:"c"},v);
if(key==="u")return t("filter.unit")+" "+v;
if(key==="n")return t("filter.event")+" "+v;
if(key==="p")return t("filter.partner")+" "+v;
}else if(route==="events"){
if(key==="r")return t("filter.result")+" "+t("result."+v);
if(key==="p")return t("filter.member")+" "+v;
if(key==="c")return t(listTabOf(route,cond)==="goods"?"filter.kind":"filter.content")+" "+v;
}
return v;
}
function listActiveTags(cond,route){
var tags=[];
listFilterKeys(route,cond).forEach(function(k){
var v=String(cond[k]||"");
if(v)tags.push({k:k,v:"",label:listTagLabel(route,k,v,cond)});
});
return tags;
}
function listFilteredRows(route,cond){
if(route==="songs")return songsFiltered(cond);
if(route==="events"){
var tab=listTabOf(route,cond);
return tab==="goods"?goodsFiltered(cond):eventsFiltered(cond);
}
if(route==="collabs")return partnersFiltered(cond);
if(route==="games")return gamesFiltered(cond);
return[];
}
function listCountForCond(route,cond){
var rows=listFilteredRows(route,cond);
if(route==="songs")return songGroups(rows).length;
return rows.length;
}
function listGroupCandidateCounts(route,group,cond,values){
var counts=Object.create(null);
var sets=Object.create(null);
var has=function(v){return Object.prototype.hasOwnProperty.call(counts,v);};
values.forEach(function(v){if(v!==""&&v!=null)counts[String(v)]=0;});
counts[""]=0;
var base=Object.assign({},cond);
base[group.key]="";
var rows=listFilteredRows(route,base);
if(route==="songs"){
sets[""]=Object.create(null);
values.forEach(function(v){if(v!==""&&v!=null)sets[String(v)]=Object.create(null);});
function addSong(v,title){
v=String(v==null?"":v);
if(!has(v))return;
sets[v][title]=1;
}
rows.forEach(function(s){
var title=String(s.t||"").replace(/\s+/g," ").trim()||"(無題)";
addSong("",title);
if(group.key==="y")addSong(String(s.d||"").slice(0,4),title);
else if(group.key==="c")addSong(s.k,title);
else if(group.key==="u")addSong(s.e,title);
else if(group.key==="n")addSong(s.n,title);
else if(group.key==="p"){
var seen=Object.create(null);
(s.r||[]).forEach(function(name){
name=String(name||"").trim();
if(!name||seen[name])return;
seen[name]=1;addSong(name,title);
});
}
});
Object.keys(sets).forEach(function(k){counts[k]=Object.keys(sets[k]).length;});
return counts;
}
function addRow(v){
v=String(v==null?"":v);
if(!v||!has(v))return;
counts[v]++;
}
var tab=listTabOf(route,cond);
rows.forEach(function(row){
counts[""]++;
if(group.key==="y"){
addRow(String(row.d||row.date||"").slice(0,4));
}else if(group.key==="r"){
addRow(resultRank(row.result));
}else if(group.key==="p"){
var seen=Object.create(null);
(row.members||[]).forEach(function(name){
name=String(name||"").trim();
if(!name||seen[name])return;
seen[name]=1;addRow(name);
});
}else if(group.key==="c"){
addRow(route==="events"&&tab==="goods"?row.k:row.content);
}
});
return counts;
}
function listShortOptionItems(route,group,cond){
var values=listGroupFullValues(group,route,cond);
var selected=String(cond[group.key]||"");
if(selected&&values.indexOf(selected)<0)values.unshift(selected);
var counts=listGroupCandidateCounts(route,group,cond,values);
var pinned=[],rest=[];
values.forEach(function(v,i){
var item={v:v,label:listOptionLabel(route,group,v),n:counts[v]||0,idx:i};
if(selected&&v===selected)pinned.push(item);
else rest.push(item);
});
rest.sort(function(a,b){return(a.n>0?0:1)-(b.n>0?0:1)||a.idx-b.idx;});
pinned.sort(function(a,b){return a.idx-b.idx;});
return[{v:"",label:t("filter.all"),n:counts[""]||0}].concat(pinned,rest);
}
function listOptionButton(route,group,value,label,n,selected){
return'<button type="button" class="fopt" data-act="lfset" data-k="'+esc(group.key)+'" data-v="'+esc(value)+'" aria-pressed="'+(selected?"true":"false")+'"><span class="fopt-label">'+esc(label)+'</span><span class="n" aria-hidden="true">'+num(n||0)+"</span></button>";
}
function listShortPanelHtml(route,cond,group,mode){
var selected=String(cond[group.key]||"");
var items=listShortOptionItems(route,group,cond);
return'<div class="filter-sheet-opts">'+items.map(function(item){
return listOptionButton(route,group,item.v,item.label,item.n,String(item.v)===selected);
}).join("")+"</div>";
}
function newListGroupUi(){
return{q:"",expanded:false,limit:LIST_GROUP_BATCH};
}
function newListSheetUi(){
return{expanded:null,groups:{}};
}
function listGroupUi(route,cond,key,mode){
if(mode==="sheet"){
if(!listSheetUi)listSheetUi=newListSheetUi();
if(!listSheetUi.groups[key])listSheetUi.groups[key]=newListGroupUi();
return listSheetUi.groups[key];
}
var scope=route+"|"+listTabOf(route,cond)+"|"+key;
if(!listDesktopUi[scope])listDesktopUi[scope]=newListGroupUi();
return listDesktopUi[scope];
}
function listGroupMatchRank(name,q,ctx,group){
if(!q.active)return-1;
var nt=normalizeSearchText(name),nk=normalizeSearchKey(name);
var rank=-1;
if((q.text&&nt===q.text)||(q.key&&nk===q.key))rank=0;
else if((q.text&&nt.indexOf(q.text)===0)||(q.key&&nk.indexOf(q.key)===0))rank=1;
else if((q.text&&nt.indexOf(q.text)>=0)||(q.key&&nk.indexOf(q.key)>=0))rank=2;
var alias=false;
if((group.searchKey==="partner"||group.searchKey==="member")&&ctx.partners&&searchSetHas(ctx.partners,name))alias=true;
if(group.searchKey==="content"&&ctx.games){
if(searchSetHas(ctx.games,name)||eventContentGameMatches(name,ctx))alias=true;
}
if(rank<0&&alias)rank=3;
return rank;
}
function listLongGroupModel(route,group,cond,mode){
var selected=String(cond[group.key]||"");
var ui=listGroupUi(route,cond,group.key,mode);
var raw=ui.q||"";
var q={raw:raw,text:normalizeSearchText(raw),key:normalizeSearchKey(raw)};
q.active=!!(q.text||q.key);
var candidates=listGroupFullValues(group,route,cond);
if(selected&&candidates.indexOf(selected)<0)candidates.unshift(selected);
var counts=listGroupCandidateCounts(route,group,cond,candidates);
var result={
selected:selected,items:[],total:candidates.length,remaining:0,matchCount:0,
counts:counts,queryActive:q.active,notReady:false,loading:false,error:false,
hasMore:false,canExpand:false,showExpand:false,showMore:false,
};
if(q.active){
var ctx=searchContext(raw);
var matches=[];
candidates.forEach(function(name,i){
var rank=listGroupMatchRank(name,q,ctx,group);
if(rank>=0)matches.push({name:name,rank:rank,idx:i,zero:(counts[name]||0)>0?0:1});
});
matches.sort(function(a,b){
return a.rank-b.rank||a.zero-b.zero||a.idx-b.idx;
});
result.matchCount=matches.length;
result.total=matches.length;
var limit=ui.limit||LIST_GROUP_BATCH;
result.items=matches.slice(0,limit).map(function(m){return m.name;});
result.remaining=Math.max(0,matches.length-result.items.length);
result.hasMore=result.remaining>0;
result.showMore=result.hasMore;
return result;
}
if(!ui.expanded){
var positive=[],zero=[];
candidates.forEach(function(n){
if(n===selected)return;
if((counts[n]||0)>0)positive.push(n);else zero.push(n);
});
var displayOrder=positive.concat(zero);
var collapsed=[];
if(selected&&collapsed.indexOf(selected)<0)collapsed.push(selected);
displayOrder.forEach(function(n){
if(collapsed.length>=LIST_POPULAR+1||collapsed.indexOf(n)>=0)return;
collapsed.push(n);
});
result.items=collapsed;
result.total=candidates.length;
result.remaining=Math.max(0,candidates.length-collapsed.length);
result.canExpand=candidates.length>collapsed.length;
result.showExpand=result.canExpand;
return result;
}
var ordered=[];
if(selected)ordered.push(selected);
var positiveOrder=[],zeroOrder=[];
candidates.forEach(function(n){
if(n===selected)return;
if((counts[n]||0)>0)positiveOrder.push(n);else zeroOrder.push(n);
});
positiveOrder.concat(zeroOrder).forEach(function(n){if(ordered.indexOf(n)<0)ordered.push(n);});
var lim=ui.limit||LIST_GROUP_BATCH;
result.items=ordered.slice(0,lim);
result.total=ordered.length;
result.remaining=Math.max(0,ordered.length-result.items.length);
result.hasMore=result.remaining>0;
result.showMore=result.hasMore;
return result;
}
function listGroupSearchLabelKey(group){
if(group.searchKey)return group.searchKey;
if(group.key==="p")return"partner";
return"content";
}
function listLongOptionsHtml(route,cond,group,mode){
var model=listLongGroupModel(route,group,cond,mode);
var selected=model.selected;
var searchKey=listGroupSearchLabelKey(group);
var html=listOptionButton(route,group,"",t("filter.all"),model.counts[""]||0,!selected);
html+=model.items.map(function(name){
return listOptionButton(route,group,name,listOptionLabel(route,group,name),model.counts[name]||0,String(selected)===String(name));
}).join("");
if(model.queryActive&&model.matchCount===0){
html+='<div class="fgroup-empty"><p>'+esc(t("filter.groupNoMatch."+searchKey))+'</p>'+
'<button type="button" class="btn-text" data-act="lfgroup-clear" data-kind="'+esc(group.key)+'" data-route="'+esc(route)+'" data-mode="'+esc(mode)+'">'+esc(t("filter.groupSearchClear"))+"</button></div>";
}
if(model.showExpand){
html+='<button type="button" class="fopt fopt-action" data-act="lfgroup-expand" data-kind="'+esc(group.key)+'" data-route="'+esc(route)+'" data-mode="'+esc(mode)+'"><span class="fopt-label">'+esc(t("filter.expandAll",{n:num(model.total)}))+"</span></button>";
}
if(model.showMore){
html+='<button type="button" class="fopt fopt-action" data-act="lfgroup-more" data-kind="'+esc(group.key)+'" data-route="'+esc(route)+'" data-mode="'+esc(mode)+'"><span class="fopt-label">'+esc(t("filter.showMoreOptions",{n:num(model.remaining)}))+"</span></button>";
}
return html;
}
function listLongPanelHtml(route,cond,group,mode){
var ui=listGroupUi(route,cond,group.key,mode);
var searchKey=listGroupSearchLabelKey(group);
var label=t("filter.groupSearch."+searchKey);
return'<div class="fgroup" data-lfgroup-kind="'+esc(group.key)+'" data-lfgroup-route="'+esc(route)+'" data-lfgroup-mode="'+esc(mode)+'">'+
'<div class="fgroup-search-wrap"><div class="fgroup-search-field">'+ICON("search")+
'<input type="search" class="lfgroup-search" data-lfgroup-search="'+esc(group.key)+'" data-lfgroup-route="'+esc(route)+'" data-lfgroup-mode="'+esc(mode)+'" value="'+esc(ui.q||"")+'" placeholder="'+esc(label)+'" aria-label="'+esc(label)+'" autocomplete="off" spellcheck="false">'+
"</div></div>"+
'<div class="fgroup-options lfgroup-options" data-lfgroup-options="'+esc(group.key)+'" data-lfgroup-route="'+esc(route)+'" data-lfgroup-mode="'+esc(mode)+'">'+listLongOptionsHtml(route,cond,group,mode)+"</div></div>";
}
function listDesktopGroupHtml(route,cond,group,idx){
var id="lfp-"+route+"-"+group.key+"-"+idx;
var val=listGroupValueLabel(route,group,cond[group.key]||"");
var panel=group.kind==="long"?listLongPanelHtml(route,cond,group,"desktop"):listShortPanelHtml(route,cond,group,"desktop");
return'<div class="filter streams-filter list-filter" data-lg="'+esc(group.key)+'" data-kind="'+esc(group.kind)+'">'+
'<button type="button" class="filter-btn" aria-expanded="false" aria-controls="'+id+'" aria-label="'+esc(group.label+(val?"："+val:""))+'">'+
'<span class="f-label">'+esc(group.label)+"</span>"+
(val?'<span class="filter-val">'+esc(val)+"</span>":"")+
'<span class="chev">'+ICON("chevron-down")+"</span></button>"+
'<div class="filter-panel" id="'+id+'" role="group" aria-label="'+esc(group.label)+'" hidden>'+panel+"</div></div>";
}
function listDesktopFilterBarHtml(route,cond){
return listFilterGroupDefs(route,cond).map(function(group,idx){
return listDesktopGroupHtml(route,cond,group,idx);
}).join("");
}
function listFilterGroupCount(cond,route){
return listActiveTags(cond,route).length;
}
function listMobileTriggerHtml(route,cond){
var count=listFilterGroupCount(cond,route);
var label=count?t("filter.openCount",{n:num(count)}):t("filter.open");
return'<button type="button" class="filter-open streams-filter-open list-filter-open" id="filter-open" data-act="filtersheet" aria-expanded="'+filterSheetOpen+'" aria-controls="filter-sheet" aria-label="'+esc(label)+'">'+
'<span class="f-label">'+esc(t("filter.open"))+"</span>"+(count?'<span class="filter-count">'+num(count)+"</span>":"")+"</button>";
}
function listSearchFieldHtml(route,cond){
var ph=searchPlaceholder();
return'<div class="search-field streams-search list-search">'+ICON("search")+
'<input id="search-input" type="search" value="'+esc(cond.q||"")+'" placeholder="'+esc(ph)+'" aria-label="'+esc(ph)+'" autocomplete="off" spellcheck="false">'+
'<button type="button" class="search-clear" data-act="clearq" aria-label="'+esc(t("filter.clearKeyword"))+'"'+((cond.q||"")?"":" hidden")+">×</button></div>";
}
function listDirectFiltersHtml(route,cond){
var group={key:"y",label:t("filter.year"),kind:"short",candidateKind:"year"};
var values=listYearValues(route,cond);
var selected=String(cond.y||"");
if(selected&&values.indexOf(selected)<0)values.unshift(selected);
var html='<label class="list-year-field"><span class="list-year-label">'+esc(t("filter.year"))+'</span><span class="select-wrap">'+
'<select class="select" id="list-year-'+esc(route)+'" data-act="listyear" aria-label="'+esc(t("filter.year"))+'">'+
'<option value=""'+(selected?"":" selected")+">"+esc(t("filter.yearAll"))+"</option>";
values.forEach(function(v){
html+='<option value="'+esc(v)+'"'+(selected===String(v)?" selected":"")+">"+esc(listOptionLabel(route,group,v))+"</option>";
});
return html+"</select>"+ICON("chevron-down","chev")+"</span></label>";
}
function listToolbarHtml(route,cond,countHtml,sorts){
var filterArea=isListDraftRoute(route)
?'<div class="streams-filter-row"><div class="streams-filter-bar list-filter-bar" id="list-filter-bar" role="group" aria-label="'+esc(t("filter.title"))+'">'+listDesktopFilterBarHtml(route,cond)+"</div>"+listMobileTriggerHtml(route,cond)+"</div>"
:'<div class="streams-filter-row"><div class="list-direct-filters" id="list-direct-filters">'+listDirectFiltersHtml(route,cond)+"</div></div>";
return'<div class="toolbar toolbar--streams toolbar--list streams-controls list-controls">'+
listSearchFieldHtml(route,cond)+
'<div class="streams-sort"><span class="sr-only">'+esc(t("sort.label"))+"</span>"+selectHtml("sort-"+route,"sortsel",sorts,cond.sort||state.sort,t("sort.label"))+"</div>"+
filterArea+
listSelectedHtml(route,cond)+
'<span class="count-line" id="list-results-summary" tabindex="-1" aria-live="polite" aria-atomic="true">'+countHtml+"</span></div>";
}
function listSelectedHtml(route,cond){
var tags=listActiveTags(cond,route);
if(!tags.length)return'<div class="streams-selected list-selected" id="list-selected" hidden></div>';
var items=tags.map(function(tag){
var aria=t("filter.removeTag",{label:tag.label});
return'<button type="button" class="filter-tag" data-act="tagclear" data-k="'+esc(tag.k)+'" data-v="'+esc(tag.v||"")+'" aria-label="'+esc(aria)+'"><span class="filter-tag-label">'+esc(tag.label)+'</span><span class="tag-x" aria-hidden="true">×</span></button>';
}).join("");
var hasQ=hasActiveSearchQuery(cond.q);
return'<div class="streams-selected list-selected" id="list-selected">'+
'<span class="streams-selected-label">'+esc(t("filter.selected"))+"</span>"+
'<div class="streams-tag-items'+(listTagsExpanded?" is-expanded":" is-collapsed")+'" id="list-tag-items">'+items+"</div>"+
'<button type="button" class="streams-tag-more" id="list-tag-more" data-act="tagstoggle" aria-expanded="'+(listTagsExpanded?"true":"false")+'" hidden></button>'+
'<button type="button" class="filter-clear" data-act="clear">'+esc(t("filter.clearFilters"))+"</button>"+
(hasQ?'<button type="button" class="filter-clear" data-act="clearall">'+esc(t("filter.resetAll"))+"</button>":"")+
"</div>";
}
function listUndoKey(route,tab){
return route+"|"+(route==="events"?(tab==="goods"?"goods":"events"):"");
}
function listUndoStack(route,tab){
var key=listUndoKey(route,tab);
if(!listFilterUndo[key])listFilterUndo[key]=[];
return listFilterUndo[key];
}
function listPushUndo(route,tab,snapshot){
var stack=listUndoStack(route,tab);
stack.push(snapshot);
if(stack.length>20)stack.shift();
}
function listEmptyStateHtml(route,message,cond){
cond=cond||state;
var tags=listActiveTags(cond,route);
var hasQ=hasActiveSearchQuery(cond.q);
var html='<div class="empty streams-empty list-empty"><p>'+esc(message)+"</p>";
if(tags.length){
html+='<div class="streams-empty-tags"><p class="streams-empty-label">'+esc(t("filter.emptyActive"))+"</p>"+
tags.map(function(tag){return'<span class="streams-empty-tag">'+esc(tag.label)+"</span>";}).join("")+"</div>";
html+='<div class="empty-actions">';
var undo=listUndoStack(route,cond.tab);
if(undo.length)html+='<button type="button" class="btn btn-primary" data-act="streamsfilter-undo">'+esc(t("filter.removeRecent"))+"</button>";
html+='<button type="button" class="btn '+(undo.length?"btn-ghost":"btn-primary")+'" data-act="clear">'+esc(t("filter.clearFilters"))+"</button>";
if(hasQ)html+='<button type="button" class="btn btn-ghost" data-act="clearall">'+esc(t("filter.resetAll"))+"</button>";
html+="</div>";
}else if(hasQ){
html+='<div class="empty-actions"><button type="button" class="btn btn-primary" data-act="clearq">'+esc(t("filter.clearKeyword"))+"</button></div>";
}
return html+"</div>";
}
function listFilterFocusSelector(route){
if((route==="collabs"&&state.p)||(route==="games"&&state.g))return'.chip[data-act="year"][data-v=""]';
if(window.matchMedia&&window.matchMedia("(max-width: 767px)").matches&&isListDraftRoute(route))return"#filter-open";
if(!isListDraftRoute(route))return"#list-year-"+route;
return"#list-filter-bar .filter-btn";
}
function listSetFilter(patch,opts,focusSel){
if(state.route==="streams"||!LIST_ROUTES[state.route])return false;
var route=state.route;
var keys=listFilterKeys(route,state);
var prev={},next={},changed=false;
keys.forEach(function(k){
prev[k]=String(state[k]||"");
if(Object.prototype.hasOwnProperty.call(patch||{},k)){
var v=patch[k]==null?"":String(patch[k]);
next[k]=v;
if(prev[k]!==v)changed=true;
}
});
if(!changed)return false;
listPushUndo(route,state.tab,prev);
if(focusSel)pendingFocusSel=focusSel;
setState(Object.assign({limit:60},next),Object.assign({push:false,scroll:false},opts||{}));
return true;
}
function listRemoveFilterTag(k,v){
if(!k)return;
var route=state.route;
var patch={};
patch[k]="";
var nextTags=listActiveTags(Object.assign({},state,patch),route);
var sel=nextTags.length?'#list-selected .filter-tag':listFilterFocusSelector(route);
listSetFilter(patch,{},sel);
}
function listClearFilters(){
if(state.route==="streams"||!LIST_ROUTES[state.route])return;
if(searchDirty)commitListSearchInput();
cancelPendingSearch();
var route=state.route;
if(!listHasAnyFilter(state,route)){
pendingFocusSel=listFilterFocusSelector(route);
restorePendingFocus();
return;
}
var keys=listFilterKeys(route,state);
listFilterUndo[listUndoKey(route,state.tab)]=[];
var patch={};
keys.forEach(function(k){patch[k]="";});
pendingFocusSel=listFilterFocusSelector(route);
setState(Object.assign({limit:60},patch),{push:false,scroll:false});
}
function listClearAll(){
if(state.route==="streams"||!LIST_ROUTES[state.route])return;
cancelPendingSearch();
var route=state.route;
var keys=listFilterKeys(route,state);
listFilterUndo[listUndoKey(route,state.tab)]=[];
var patch={q:""};
keys.forEach(function(k){patch[k]="";});
pendingFocusSel=((route==="collabs"&&state.p)||(route==="games"&&state.g))?listFilterFocusSelector(route):"#search-input";
setState(Object.assign({limit:60},patch),{push:false,scroll:false});
}
function listClearKeyword(){
if(state.route==="streams"||!LIST_ROUTES[state.route])return;
cancelPendingSearch();
if(!state.q)return;
pendingFocusSel="#search-input";
setState({q:"",limit:60},{push:false,scroll:false});
}
function listUndoCommitted(){
if(state.route==="streams"||!LIST_ROUTES[state.route])return;
var route=state.route;
var stack=listUndoStack(route,state.tab);
if(!stack.length)return;
var prev=stack.pop();
var keys=listFilterKeys(route,state);
var patch={};
keys.forEach(function(k){patch[k]=prev[k]||"";});
pendingFocusSel="#list-results-summary";
setState(Object.assign({limit:60},patch),{push:false,scroll:false});
}
function songKindChipsHtml(cond){
var base=Object.assign({},cond);
base.c="";
var counts=listGroupCandidateCounts("songs",{key:"c",candidateKind:"songKind"},base,["オリジナル","カバー"]);
var items=[
{v:"",label:t("filter.all")},
{v:"オリジナル",label:t("song.original")},
{v:"カバー",label:t("song.cover")},
];
return'<div class="chips song-kind-chips" role="group" aria-label="'+esc(t("filter.category"))+'">'+items.map(function(item){
var on=String(cond.c||"")===String(item.v);
return'<button type="button" class="chip" data-act="songkind" data-v="'+esc(item.v)+'" aria-pressed="'+on+'">'+esc(item.label)+'<span class="n">'+num(counts[item.v]||0)+"</span></button>";
}).join("")+"</div>";
}
function syncSongKindChips(view,cond){
var holder=view&&view.querySelector?view.querySelector("#songs-list"):null;
if(!holder)return;
var html=songKindChipsHtml(cond||state);
if(holder.innerHTML!==html)holder.innerHTML=html;
}
function syncListTagOverflow(){
var wrap=document.getElementById("list-selected");
var items=document.getElementById("list-tag-items");
var more=document.getElementById("list-tag-more");
if(!wrap||!items||!more||wrap.hidden)return;
function measure(){
if(!items.isConnected||!more.isConnected)return;
if(!window.matchMedia||!window.matchMedia("(max-width: 767px)").matches){
items.style.maxHeight="";
items.classList.remove("is-collapsed","is-expanded");
more.hidden=true;
return;
}
items.style.maxHeight="";
items.classList.remove("is-collapsed");
items.classList.add("is-expanded");
var kids=Array.prototype.slice.call(items.children);
if(!kids.length){more.hidden=true;return;}
var rows=[],tops=[];
var itemsRect=items.getBoundingClientRect();
kids.forEach(function(el){
var top=Math.round(el.getBoundingClientRect().top-itemsRect.top);
if(tops.indexOf(top)<0)tops.push(top);
});
tops.sort(function(a,b){return a-b;});
var hasOverflow=tops.length>2;
var hiddenCount=0;
if(hasOverflow){
var thirdTop=tops[2];
kids.forEach(function(el){
var top=Math.round(el.getBoundingClientRect().top-itemsRect.top);
if(top>=thirdTop)hiddenCount++;
});
}
if(!hasOverflow){
more.hidden=true;
items.classList.remove("is-expanded");
return;
}
more.hidden=false;
more.setAttribute("aria-expanded",String(!!listTagsExpanded));
more.textContent=listTagsExpanded?t("filter.showLess"):t("filter.moreTags",{n:num(hiddenCount)});
if(listTagsExpanded){
items.classList.remove("is-collapsed");
items.classList.add("is-expanded");
}else{
items.style.maxHeight=Math.max(0,thirdTop)+"px";
items.classList.add("is-collapsed");
items.classList.remove("is-expanded");
}
}
measure();
if(typeof requestAnimationFrame==="function")requestAnimationFrame(measure);
}
function syncListFilterChrome(view){
if(!view||state.route==="streams"||!LIST_ROUTES[state.route])return;
var route=state.route;
var cond=state;
var bar=view.querySelector("#list-filter-bar");
if(bar){
var html=listDesktopFilterBarHtml(route,cond);
if(bar.innerHTML!==html)bar.innerHTML=html;
var row=bar.parentNode;
var trigger=row&&row.querySelector("#filter-open");
if(trigger){
var tHtml=listMobileTriggerHtml(route,cond);
if(trigger.outerHTML!==tHtml)trigger.outerHTML=tHtml;
}
}
var direct=view.querySelector("#list-direct-filters");
if(direct){
var dHtml=listDirectFiltersHtml(route,cond);
if(direct.innerHTML!==dHtml)direct.innerHTML=dHtml;
}
var selWrap=view.querySelector("#list-selected");
if(selWrap){
var selHtml=listSelectedHtml(route,cond);
if(selWrap.outerHTML!==selHtml)selWrap.outerHTML=selHtml;
}
syncListTagOverflow();
}
function ensureListAliasesForGroup(key,mode,route){
if(searchAliases||KZ.searchAliases){
if(!searchAliases&&KZ.searchAliases)searchAliases=KZ.searchAliases;
return;
}
if(!listAliasesWait){
listAliasesWait=loadData("search-aliases").catch(function(){}).then(function(){listAliasesWait=null;});
}
listAliasesWait.then(function(){
refreshOpenListGroup(key,mode,route);
});
}
function refreshOpenListGroup(key,mode,route){
route=route||state.route;
var cond=mode==="sheet"?(listDraft?Object.assign({},state,listDraft):null):state;
if(mode==="sheet"&&!cond)return;
var defs=listFilterGroupDefs(route,cond);
var def=null;
for(var i=0;i<defs.length;i++)if(defs[i].key===key){def=defs[i];break;}
if(!def||def.kind!=="long")return;
var nodes=document.querySelectorAll('.lfgroup-options[data-lfgroup-options="'+key+'"][data-lfgroup-mode="'+mode+'"]');
for(var j=0;j<nodes.length;j++){
var node=nodes[j];
var html=listLongOptionsHtml(route,cond,def,mode);
if(node.innerHTML!==html)node.innerHTML=html;
}
}
function applyListGroupSearchInput(input){
var key=input.getAttribute("data-lfgroup-search")||"";
var mode=input.getAttribute("data-lfgroup-mode")||"desktop";
var route=input.getAttribute("data-lfgroup-route")||state.route;
var cond=mode==="sheet"?(listDraft?Object.assign({},state,listDraft):null):state;
if(mode==="sheet"&&!cond)return;
var defs=listFilterGroupDefs(route,cond);
var def=null;
for(var i=0;i<defs.length;i++)if(defs[i].key===key){def=defs[i];break;}
if(!def||def.kind!=="long")return;
var ui=listGroupUi(route,cond,key,mode);
ui.q=input.value;
ui.limit=LIST_GROUP_BATCH;
if(def.searchKey==="partner"||def.searchKey==="content"||def.searchKey==="member")ensureListAliasesForGroup(key,mode,route);
var wrap=input.closest?input.closest(".fgroup"):null;
var holder=wrap?wrap.querySelector(".lfgroup-options"):null;
if(holder){
var html=listLongOptionsHtml(route,cond,def,mode);
if(holder.innerHTML!==html)holder.innerHTML=html;
}
}
function handleListGroupUiAction(act,el){
var key=el.getAttribute("data-kind")||"";
var mode=el.getAttribute("data-mode")||"desktop";
var route=el.getAttribute("data-route")||state.route;
var cond=mode==="sheet"?(listDraft?Object.assign({},state,listDraft):null):state;
if(mode==="sheet"&&!cond)return;
var defs=listFilterGroupDefs(route,cond);
var def=null;
for(var i=0;i<defs.length;i++)if(defs[i].key===key){def=defs[i];break;}
if(!def)return;
var ui=listGroupUi(route,cond,key,mode);
var wrap=el.closest?el.closest(".fgroup"):null;
var holder=wrap?wrap.querySelector(".lfgroup-options"):null;
var input=wrap?wrap.querySelector(".lfgroup-search"):null;
if(act==="lfgroup-expand"){
ui.expanded=true;
ui.limit=LIST_GROUP_BATCH;
}else if(act==="lfgroup-more"){
ui.limit=(ui.limit||LIST_GROUP_BATCH)+LIST_GROUP_BATCH;
}else if(act==="lfgroup-clear"){
ui.q="";
ui.limit=LIST_GROUP_BATCH;
if(input)input.value="";
}else if(act==="lfgroup-retry"){
if(def.searchKey==="partner"||def.searchKey==="content"||def.searchKey==="member")ensureListAliasesForGroup(key,mode,route);
}
if(holder){
var html=listLongOptionsHtml(route,cond,def,mode);
if(holder.innerHTML!==html)holder.innerHTML=html;
}
if(act==="lfgroup-clear"&&input&&input.focus){
input.focus({preventScroll:true});
}else if(act==="lfgroup-expand"||act==="lfgroup-more"){
var more=holder&&holder.querySelector('[data-act="lfgroup-more"]');
if(more&&more.focus)more.focus({preventScroll:true});
else{
var opt=holder&&holder.querySelector('.fopt:not([data-act="lfgroup-expand"]):not([data-act="lfgroup-more"])');
if(opt&&opt.focus)opt.focus({preventScroll:true});
}
}
}
function bindListFilterEvents(){
if(listFilterEventsBound)return;
listFilterEventsBound=true;
document.addEventListener("click",function(ev){
var target=ev.target;
if(!target||!target.closest)return;
var bar=target.closest("#list-filter-bar");
if(!bar)return;
var btn=target.closest(".filter-btn");
if(btn){
ev.preventDefault();
var el=btn.closest(".filter");
if(menu.el===el){
closeMenu();
return;
}
var groupKey=el.getAttribute("data-lg")||"";
var openUi=listGroupUi(state.route,state,groupKey,"desktop");
if(openUi){
openUi.q="";
openUi.expanded=false;
openUi.limit=LIST_GROUP_BATCH;
}
var panel=el.querySelector(".filter-panel");
if(panel&&el.getAttribute("data-kind")==="long"){
var cond=state;
var defs=listFilterGroupDefs(state.route,cond);
var def=null;
for(var i=0;i<defs.length;i++)if(defs[i].key===groupKey){def=defs[i];break;}
if(def)panel.innerHTML=listLongPanelHtml(state.route,cond,def,"desktop");
}
openMenu(el,{x:ev.clientX,y:ev.clientY});
if(panel&&typeof positionStreamsPanel==="function")positionStreamsPanel(el);
if(el.getAttribute("data-kind")==="long"){
var defs2=listFilterGroupDefs(state.route,state);
var def2=null;
for(var j=0;j<defs2.length;j++)if(defs2[j].key===groupKey){def2=defs2[j];break;}
if(def2&&(def2.searchKey==="partner"||def2.searchKey==="content"||def2.searchKey==="member"))ensureListAliasesForGroup(groupKey,"desktop",state.route);
}
if(ev.detail===0&&panel){
var first=panel.querySelector("input,.fopt");
if(first&&first.focus)first.focus();
}
return;
}
var opt=target.closest(".fopt");
if(opt&&menu.el){
var optAct=opt.getAttribute("data-act")||"";
if(optAct==="lfgroup-expand"||optAct==="lfgroup-more"||optAct==="lfgroup-clear"||optAct==="lfgroup-retry")return;
var lg=menu.el.getAttribute("data-lg")||"";
if(lg)pendingFocusSel='#list-filter-bar .filter[data-lg="'+lg+'"] .filter-btn';
}
},true);
document.addEventListener("compositionstart",function(ev){
var inp=ev.target;
if(inp&&inp.classList&&inp.classList.contains("lfgroup-search"))listGroupComposing=inp;
},true);
document.addEventListener("compositionend",function(ev){
var inp=ev.target;
if(inp&&inp.classList&&inp.classList.contains("lfgroup-search")&&listGroupComposing===inp){
listGroupComposing=null;
applyListGroupSearchInput(inp);
}
},true);
document.addEventListener("input",function(ev){
var inp=ev.target;
if(!inp||!inp.classList||!inp.classList.contains("lfgroup-search"))return;
if(listGroupComposing===inp||ev.isComposing)return;
applyListGroupSearchInput(inp);
});
window.addEventListener("resize",function(){
if(state.route!=="streams"&&LIST_ROUTES[state.route])syncListTagOverflow();
if(menu.el&&menu.el.closest("#list-filter-bar")){
if(window.innerWidth<768)closeMenu();
else positionStreamsPanel(menu.el);
}
});
}
function openListDraft(){
listDraft={};
var keys=listFilterKeys(state.route,state);
keys.forEach(function(k){listDraft[k]=String(state[k]||"");});
listDraftRoute=state.route;
listSheetUi=newListSheetUi();
listDraftUndo=[];
listDraftSeq++;
listDraftStatus={busy:true,error:false,count:null};
var body=document.getElementById("filter-sheet-body");
if(body)body.scrollTop=0;
renderListSheetBody();
renderListSheetFoot();
requestListDraftPreview();
}
function discardListDraft(){
listDraft=null;
listDraftRoute="";
listSheetUi=null;
listDraftUndo=[];
listDraftSeq++;
listDraftStatus={busy:false,error:false,count:null};
}
function listDraftCond(){
return listDraft?Object.assign({},state,listDraft):state;
}
function listEnsureDataForPreview(route,cond){
var names=(DATA_ROUTES[route]||[]).slice();
var jobs=[];
names.forEach(function(name){
if(!loaded.has(name))jobs.push(loadData(name));
});
if(hasActiveSearchQuery(cond&&cond.q)&&!loaded.has("search-aliases"))jobs.push(loadData("search-aliases").catch(function(){}));
return Promise.all(jobs);
}
function requestListDraftPreview(){
if(!listDraft||!filterSheetOpen||!isListDraftRoute(state.route))return;
var seq=++listDraftSeq;
var route=state.route;
var ref=listDraft;
listDraftStatus={busy:true,error:false,count:null};
renderListSheetFoot();
var cond=Object.assign({},state,listDraft);
listEnsureDataForPreview(route,cond).then(function(){
if(seq!==listDraftSeq||!filterSheetOpen||state.route!==route||listDraft!==ref)return;
var count=listCountForCond(route,Object.assign({},state,listDraft));
listDraftStatus={busy:false,error:false,count:count};
renderListSheetFoot();
},function(){
if(seq!==listDraftSeq||!filterSheetOpen||state.route!==route||listDraft!==ref)return;
listDraftStatus={busy:false,error:true,count:null};
renderListSheetFoot();
});
}
function listApplyLabel(route,n){
if(route==="songs")return t("filter.applySongs",{n:num(n)});
if(route==="events")return t(state.tab==="goods"?"filter.applyGoods":"filter.applyEvents",{n:num(n)});
if(route==="collabs")return t("filter.applyCollabs",{n:num(n)});
if(route==="games")return t("filter.applyGames",{n:num(n)});
return t("filter.applyResults",{n:num(n)});
}
function listSheetBodyHtml(){
if(!listDraft||!listSheetUi)return"";
var cond=listDraftCond();
var route=listDraftRoute||state.route;
var defs=listFilterGroupDefs(route,cond);
var expanded=listSheetUi.expanded;
var keys=defs.map(function(d){return d.key;});
if(expanded&&keys.indexOf(expanded)<0){
listSheetUi.expanded=null;
expanded=null;
}
return defs.map(function(def){
var isOpen=expanded===def.key;
var panelId="lf-sheet-panel-"+def.key;
var panel="";
if(isOpen){
panel=def.kind==="long"?listLongPanelHtml(route,cond,def,"sheet"):listShortPanelHtml(route,cond,def,"sheet");
}
var val=listGroupValueLabel(route,def,listDraft[def.key]||"");
return'<section class="filter-sheet-group streams-sheet-group" data-sheet-group="'+esc(def.key)+'">'+
'<button type="button" class="filter-sheet-row" data-act="lfsheet-group" data-k="'+esc(def.key)+'" aria-expanded="'+isOpen+'" aria-controls="'+panelId+'">'+
'<span class="filter-sheet-row-label">'+esc(def.label)+"</span>"+
'<span class="filter-sheet-row-value">'+esc(val||t("filter.all"))+"</span>"+
'<span class="chev" aria-hidden="true">'+ICON("chevron-down")+"</span></button>"+
'<div class="filter-sheet-group-panel" id="'+panelId+'"'+(isOpen?"":" hidden")+">"+(isOpen?panel:"")+"</div></section>";
}).join("");
}
function findListSheetAction(root,act,k,v){
var nodes=root.querySelectorAll("[data-act]"),fallback=null;
for(var i=0;i<nodes.length;i++){
var n=nodes[i];
if(n.getAttribute("data-act")!==act)continue;
if(k!=null&&n.getAttribute("data-k")!==k)continue;
if(v!=null&&n.getAttribute("data-v")!==v)continue;
if(!fallback)fallback=n;
if(n.offsetParent!==null||n===document.activeElement)return n;
}
return fallback;
}
function captureListSheetBodyFocus(body){
var active=document.activeElement;
if(!active||!body||!body.contains(active))return null;
if(active.classList&&active.classList.contains("lfgroup-search")){
return{type:"search",kind:active.getAttribute("data-lfgroup-search")||"",mode:active.getAttribute("data-lfgroup-mode")||"sheet"};
}
if(active.classList&&active.classList.contains("filter-sheet-row")){
return{type:"row",k:active.getAttribute("data-k")};
}
if(active.hasAttribute&&active.hasAttribute("data-act")){
return{type:"act",act:active.getAttribute("data-act"),k:active.getAttribute("data-k"),v:active.getAttribute("data-v")};
}
return null;
}
function restoreListSheetBodyFocus(spec){
if(!spec)return;
var root=document.getElementById("filter-sheet-body");
if(!root)return;
var target=null;
if(spec.type==="search"){
var inputs=root.querySelectorAll(".lfgroup-search");
for(var i=0;i<inputs.length;i++){
if(inputs[i].getAttribute("data-lfgroup-search")===spec.kind&&inputs[i].getAttribute("data-lfgroup-mode")===spec.mode){target=inputs[i];break;}
}
}else if(spec.type==="row"){
var rows=root.querySelectorAll(".filter-sheet-row");
for(var j=0;j<rows.length;j++)if(rows[j].getAttribute("data-k")===spec.k){target=rows[j];break;}
}else if(spec.type==="act"){
target=findListSheetAction(root,spec.act,spec.k,spec.v);
}
if(!target)target=root.querySelector(".filter-sheet-row")||document.querySelector('#filter-sheet [data-act="filtersheet-cancel"]');
if(target&&target.focus)target.focus({preventScroll:true});
}
function renderListSheetBody(){
var body=document.getElementById("filter-sheet-body");
if(!body||!listDraft||!listSheetUi)return;
var scroll=body.scrollTop;
var spec=captureListSheetBodyFocus(body);
var html=listSheetBodyHtml();
if(body.innerHTML!==html){
body.innerHTML=html;
body.scrollTop=scroll;
restoreListSheetBodyFocus(spec);
}
}
function updateListSheetLive(){
var live=document.getElementById("filter-sheet-live");
if(!live)return;
var text="";
if(listDraftStatus.busy)text=t("filter.counting");
else if(listDraftStatus.error)text=t("filter.previewError");
else if(listDraftStatus.count===0)text=t("filter.noResults");
else if(listDraftStatus.count>0)text=listApplyLabel(listDraftRoute||state.route,listDraftStatus.count);
if(live.textContent!==text)live.textContent=text;
}
function listSheetFootHtml(){
var st=listDraftStatus;
if(!listDraft)return"";
var route=listDraftRoute||state.route;
if(st.busy||(st.count==null&&!st.error)){
return'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-apply" disabled>'+esc(t("filter.counting"))+"</button>";
}
if(st.error){
return'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-retry">'+esc(t("filter.retry"))+"</button>";
}
if(st.count===0){
var undo=listDraftUndo.length
?'<button type="button" class="btn btn-ghost filter-sheet-undo" data-act="filtersheet-undo">'+esc(t("filter.undoLast"))+"</button>"
:"";
return undo+'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-apply" disabled>'+esc(t("filter.noResults"))+"</button>";
}
return'<button type="button" class="btn btn-primary filter-sheet-apply" data-act="filtersheet-apply">'+esc(listApplyLabel(route,st.count))+"</button>";
}
function renderListSheetFoot(){
var foot=document.querySelector("#filter-sheet .filter-sheet-foot");
if(!foot)return;
var active=document.activeElement;
var wasInFoot=active&&foot.contains(active);
var focusAct=wasInFoot?active.getAttribute("data-act"):null;
var html=listSheetFootHtml();
if(foot.innerHTML!==html){
foot.innerHTML=html;
if(focusAct){
var btn=findListSheetAction(foot,focusAct,null,null);
if(btn&&btn.focus)btn.focus({preventScroll:true});
}
}
updateListSheetLive();
}
function listDraftMutation(mutator){
if(!listDraft)return;
var before={};
listFilterKeys(listDraftRoute||state.route,Object.assign({},state,listDraft)).forEach(function(k){before[k]=listDraft[k]||"";});
mutator(listDraft);
var changed=false;
Object.keys(before).forEach(function(k){if(String(before[k]||"")!==String(listDraft[k]||""))changed=true;});
if(!changed)return;
listDraftUndo.push(before);
if(listDraftUndo.length>20)listDraftUndo.shift();
renderListSheetBody();
requestListDraftPreview();
}
function updateListDraftField(k,v){
if(!k)return;
listDraftMutation(function(d){d[k]=v==null?"":String(v);});
}
function resetListDraft(){
if(!listDraft)return;
var route=listDraftRoute||state.route;
var keys=listFilterKeys(route,Object.assign({},state,listDraft));
var before={};
var empty={};
keys.forEach(function(k){before[k]=listDraft[k]||"";empty[k]="";});
if(keys.every(function(k){return String(before[k]||"")==="";}))return;
listDraftUndo.push(before);
if(listDraftUndo.length>20)listDraftUndo.shift();
listDraft=empty;
renderListSheetBody();
requestListDraftPreview();
}
function undoListDraft(){
if(!listDraft||!listDraftUndo.length)return;
var prev=listDraftUndo.pop();
var next={};
Object.keys(prev).forEach(function(k){next[k]=prev[k]||"";});
listDraft=next;
renderListSheetBody();
requestListDraftPreview();
var body=document.getElementById("filter-sheet-body");
var target=body&&(body.querySelector('.filter-sheet-row[aria-expanded="true"]')||body.querySelector(".filter-sheet-row"));
if(target&&target.focus)target.focus({preventScroll:true});
}
function setListSheetGroupExpanded(key){
if(!listSheetUi)return;
listSheetUi.expanded=listSheetUi.expanded===key?null:key;
renderListSheetBody();
var cond=listDraftCond();
var route=listDraftRoute||state.route;
var defs=listFilterGroupDefs(route,cond);
var def=null;
for(var i=0;i<defs.length;i++)if(defs[i].key===key){def=defs[i];break;}
if(def&&def.kind==="long"&&(def.searchKey==="partner"||def.searchKey==="content"||def.searchKey==="member")){
ensureListAliasesForGroup(key,"sheet",route);
}
}
function focusListResults(){
var run=function(){
if(state.route==="streams"||filterSheetOpen)return;
var el=document.getElementById("list-results-summary");
if(!el)return;
try{el.scrollIntoView({block:"start",behavior:"auto"});}catch(e){}
if(el.focus)el.focus({preventScroll:true});
};
if(typeof requestAnimationFrame==="function")requestAnimationFrame(run);
else run();
}
function applyListDraft(){
if(!listDraft)return;
var route=listDraftRoute||state.route;
var keys=listFilterKeys(route,Object.assign({},state,listDraft));
var patch={};
var changed=false;
keys.forEach(function(k){
patch[k]=listDraft[k]||"";
if(String(state[k]||"")!==String(patch[k]||""))changed=true;
});
if(!changed){
setFilterSheet(false,{restore:true});
return;
}
if(listDraftStatus.busy||listDraftStatus.error||listDraftStatus.count==null||listDraftStatus.count<=0)return;
setFilterSheet(false,{restore:false});
listSetFilter(patch,{scroll:false});
focusListResults();
}
function handleListSheetAction(act,el){
if(act==="filtersheet-cancel"||act==="filtersheet-close"){
setFilterSheet(false,{restore:true});
return true;
}
if(act==="filtersheet-reset"){
resetListDraft();
return true;
}
if(act==="filtersheet-apply"){
applyListDraft();
return true;
}
if(act==="filtersheet-retry"){
requestListDraftPreview();
return true;
}
if(act==="filtersheet-undo"){
undoListDraft();
return true;
}
if(act==="lfsheet-group"){
setListSheetGroupExpanded(el.getAttribute("data-k")||"");
return true;
}
if(act==="lfset"){
var k=el.getAttribute("data-k")||"";
if(k)updateListDraftField(k,el.getAttribute("data-v")||"");
return true;
}
return false;
}
function commitListSearchInput(){
const input=document.getElementById("search-input");
if(!input||!searchDirty)return;
cancelPendingSearch();
state.q=input.value;
state.limit=60;
syncUrl();
refreshListRoute();
}
function switchEventsTab(nextTab){
var cur=state.tab==="goods"?"goods":"events";
var next=nextTab==="goods"?"goods":"events";
if(cur===next)return;
const input=document.getElementById("search-input");
const query=searchDirty&&input?input.value:state.q;
cancelPendingSearch();
eventsTabSnapshots[cur]={q:query||"",c:state.c||"",r:state.r||"",p:state.p||"",y:state.y,sort:state.sort};
var snap=eventsTabSnapshots[next];
if(!snap)snap={q:"",c:"",r:"",p:"",y:state.y,sort:state.sort};
listTagsExpanded=false;
pendingFocusSel='.tab[data-act="tab"][data-v="'+next+'"]';
setState({...snap,tab:next,limit:60},{push:false,scroll:false});
}
function buildListSearch(route,opts){
opts=opts||{};
var parts=[];
if(route==="collabs"&&opts.p)parts.push("p="+encodeURIComponent(opts.p));
if(route==="games"&&opts.g)parts.push("g="+encodeURIComponent(opts.g));
if(opts.y)parts.push("y="+encodeURIComponent(opts.y));
if(opts.q)parts.push("q="+encodeURIComponent(opts.q));
if(route==="events"&&opts.tab==="goods")parts.push("tab=goods");
if(opts.sort&&opts.sort!==defaultSort(route))parts.push("sort="+encodeURIComponent(opts.sort));
return(parts.length?"?"+parts.join("&"):"");
}
function listRememberOrigin(route,search){
if(state.route!==route)return;
if(route==="collabs"&&state.p)return;
if(route==="games"&&state.g)return;
var detail=false;
if(route==="collabs")detail=/(?:^\?|&)p=/.test(search||"");
if(route==="games")detail=/(?:^\?|&)g=/.test(search||"");
if(!detail)return;
listReturnMemo[route]={
q:state.q||"",y:state.y||"",sort:state.sort||defaultSort(route),
limit:state.limit||60,scrollY:window.pageYOffset||document.documentElement.scrollTop||0,
};
}
function backToList(route,el){
var memo=listReturnMemo[route];
if(!memo){
var href=el&&el.getAttribute?el.getAttribute("href"):"";
if(!href)href=(ROUTE_PATHS[route]||"/")+(route==="collabs"?buildListSearch(route,{y:state.y,q:state.q,sort:state.sort}):buildListSearch(route,{y:state.y,q:state.q,sort:state.sort}));
var url;
try{url=new URL(href,location.href);}catch(e){url=null;}
if(url)navigateTo(route,url.search);
else navigateTo(route,"");
return;
}
cancelPendingSearch();
closeMenu();
setNav(false);
setFilterSheet(false,{restore:false});
setDataModal(false);
invalidateExport();
var search=buildListSearch(route,{y:memo.y,q:memo.q,sort:memo.sort});
Object.assign(state,parseQuery(search.replace(/^\?/,""),route));
if(memo.limit>0)state.limit=memo.limit;
restorePoint={y:memo.scrollY||0};
syncUrl(true);
renderRoute();
}
function boot(){
archiveEvents();
if(I18N)I18N.applyStatic();
if(ICON.sprite)document.body.insertAdjacentHTML("afterbegin",ICON.sprite());
applyYearRangeText();
applyDataNotes();
setStaticIcons();
if(Charts&&Charts.installTooltips)Charts.installTooltips();
Object.assign(state,parseUrl());
if(!state.heatYear)state.heatYear=latestYear();
var prerenderedView=document.getElementById("view");
var prerenderedLimit=prerenderedView&&prerenderedView.getAttribute("data-prerender-limit");
if(streamsListStable()&&state.route==="streams"&&prerenderedLimit&&Number(prerenderedLimit)>0)state.limit=Number(prerenderedLimit);
var bd=document.getElementById("build-date");
if(bd)bd.textContent=fdate(meta.generated);
var dbd=document.querySelector("[data-drawer-build-date]");
if(dbd)dbd.textContent=fdate(meta.generated);
bindEvents();
syncUrl();
renderChrome();
renderRoute();
schedulePrefetch();
}
if(window.__KZ_SEARCH_TEST__){
window.__KZ_SEARCH_TEST__={
 normalizeSearchText:normalizeSearchText,
 normalizeSearchKey:normalizeSearchKey,
 setSearchAliases:function(d){searchAliases=d;searchContextQ=null;searchContextIndex=null;searchContextValue=null;},
 searchContext:searchContext,
 searchAliasCanonicalSet:searchAliasCanonicalSet,
 streamMatches:streamMatches,
 streamContentValues:streamContentValues,
 streamHasContent:streamHasContent,
 streamContentHtml:streamContentHtml,
 streamContentSeconds:streamContentSeconds,
 streamContentPartnerSeconds:streamContentPartnerSeconds,
 state:state,
 setStreams:function(rows){streams=rows;},
 streamsFiltered:streamsFiltered,
 streamListMinutes:streamListMinutes,
 streamsMinutesForView:streamsMinutesForView,
 songMatches:songMatches,
 eventMatches:eventMatches,
 partnerMatches:partnerMatches,
 gameMatches:gameMatches,
 goodsMatches:goodsMatches
};
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
else boot();
})();
