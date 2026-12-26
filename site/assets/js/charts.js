window.KZCharts=(function(){
"use strict";
var W=820;
function accent(){
try{
var v=getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
if(v)return v;
}catch(e){}
return"#c93150";
}
var ACCENT=accent();
function viewW(min){
var cw=W;
try{
cw=document.documentElement.clientWidth||window.innerWidth||W;
}catch(e){}
return Math.max(min||320,Math.min(W,cw-48));
}
function containerW(el,min,max){
var cw=0;
try{
if(el){
cw=el.clientWidth||0;
if(!cw&&el.parentElement)cw=el.parentElement.clientWidth||0;
}
}catch(e){}
if(!cw)cw=viewW(min||320);
if(min&&cw<min)cw=min;
if(max&&cw>max)cw=max;
return Math.round(cw);
}
function esc(s){
return String(s==null?"":s)
.replace(/&/g,"&amp;")
.replace(/</g,"&lt;")
.replace(/>/g,"&gt;")
.replace(/"/g,"&quot;");
}
function T(key,vars){
return window.KZI18N?window.KZI18N.t(key,vars):key;
}
const numberFormats=new Map();
function num(n,digits){
if(n==null||isNaN(n))return"—";
var d=digits==null?0:digits;
if(!numberFormats.has(d))numberFormats.set(d,new Intl.NumberFormat("ja-JP",{minimumFractionDigits:d,maximumFractionDigits:d}));
return numberFormats.get(d).format(Number(n));
}
function hours(h){
if(h==null||isNaN(h))return"—";
var s=h>=1000?num(Math.round(h)):num(h,h<10?1:0);
return s.replace(/\.0$/,"");
}
function monthKey(y,m){
return y+"-"+(m<10?"0"+m:""+m);
}
function yoyText(cur,prev){
if(prev==null||!isFinite(prev)||prev<=0)return"";
var p=((cur-prev)/prev)*100;
if(!isFinite(p)||Math.abs(p)>999)return"";
var s=(p>=0?"+":"-")+Math.abs(p).toFixed(1).replace(/\.0$/,"");
return s;
}
function svgHead(id,ariaKey,descKey,w,h,vars){
return('<svg viewBox="0 0 '+w+" "+h+'" role="img" aria-labelledby="'+id+'-title '+id+'-desc">'+'<title id="'+id+'-title">'+esc(T(ariaKey,vars))+"</title>"+
'<desc id="'+id+'-desc">'+esc(T(descKey,vars))+"</desc>"
);
}
function trend(el,monthly,animate){
if(!el)return;
if(animate&&el.classList)el.classList.add("is-draw");
else if(el.classList)el.classList.remove("is-draw");
var rows=(monthly||[]).slice().sort(function(a,b){
return a.y*12+a.m-(b.y*12+b.m);
});
if(!rows.length)return;
var first=rows[0];
var last=rows[rows.length-1];
var start=first.y*12+first.m;
var end=last.y*12+last.m;
var span=Math.max(1,end-start);
var byKey={};
rows.forEach(function(r){
byKey[monthKey(r.y,r.m)]=r;
});
var maxH=0;
rows.forEach(function(r){
if(r.lh>maxH)maxH=r.lh;
});
maxH=Math.max(40,Math.ceil(maxH/50)*50);
var CW=viewW(320);
var padL=CW<560?64:48;
var padR=16;
var padT=16;
var padB=32;
var height=280;
var iw=CW-padL-padR;
var ih=height-padT-padB;
function x(i){
return padL+(iw*i)/span;
}
function y(v){
return padT+ih-(ih*v)/maxH;
}
var pts=[];
for(var i=0;i<=span;i++){
var absM=start+i;
var yy=Math.floor((absM-1)/12);
var mm=absM-yy*12;
var rec=byKey[monthKey(yy,mm)];
pts.push({x:x(i),y:y(rec?rec.lh:0),rec:rec,yy:yy,mm:mm});
}
var line=pts
.map(function(p,idx){
return(idx?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1);
})
.join(" ");
var area=line+" L"+x(span).toFixed(1)+" "+y(0)+" L"+x(0).toFixed(1)+" "+y(0)+" Z";
var ticks=[];
var tickStep=maxH/4;
for(var t=0;t<=4;t++)ticks.push(Math.round(tickStep*t));
var years={};
rows.forEach(function(r){
years[r.y]=true;
});
var gridSvg=ticks
.map(function(v){
return('<line class="grid-line" x1="'+padL+'" x2="'+(CW-padR)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'"/>'+
'<text x="'+(padL-8)+'" y="'+(y(v)+4).toFixed(1)+'" text-anchor="end">'+num(v)+"</text>"
);
})
.join("")+'<text class="axis-unit" x="'+padL+'" y="'+(padT-4)+'">'+esc(T("chart.hoursUnit"))+"</text>";
var yearKeys=Object.keys(years).sort();
var yearLabelIndexes={};
if(CW<560&&yearKeys.length>4){
for(var li=0;li<4;li++){
yearLabelIndexes[Math.round((li*(yearKeys.length-1))/3)]=true;
}
}else{
yearKeys.forEach(function(yy,i){
yearLabelIndexes[i]=true;
});
}
var yearMarks=yearKeys
.map(function(yy,yearIndex){
if(!yearLabelIndexes[yearIndex])return"";
var idx=parseInt(yy,10)*12+1-start;
if(idx<0){
if(parseInt(yy,10)!==first.y)return"";
idx=0;
}
var px=x(Math.min(idx,span));
var nearRight=px>CW-44;
return('<line class="grid-line" x1="'+px.toFixed(1)+'" x2="'+px.toFixed(1)+'" y1="'+padT+'" y2="'+(padT+ih)+'"/>'+'<text x="'+(nearRight?px-4:px+4).toFixed(1)+'" y="'+(height-10)+'"'+
(nearRight?' text-anchor="end"':"")+">"+yy+"</text>"
);
})
.join("");
var dots=pts
.map(function(p){
if(!p.rec)return"";
var lastMonth=monthKey(last.y,last.m);
var thisMonth=monthKey(p.yy,p.mm);
var prevRec=byKey[monthKey(p.yy-1,p.mm)];
var yoy=thisMonth===lastMonth?"":yoyText(p.rec.lh,prevRec?prevRec.lh:null);
var tip=T("chart.monthTip",{y:p.yy,m:p.mm,h:num(p.rec.lh,1),n:num(p.rec.live??p.rec.n)});
if(yoy)tip+=" ／ "+T("chart.yoyMonth",{p:yoy});
return('<a href="#/streams?y='+p.yy+"&m="+p.mm+'" data-act="month" data-y="'+p.yy+'" data-m="'+p.mm+'" tabindex="-1" aria-hidden="true">'+
'<circle class="hit" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="9"/>'+'<circle class="dot" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="3" '+
'data-tip="'+esc(tip)+'"><title>'+esc(tip)+"</title></circle></a>"
);
})
.join("");
var quarterTicks="";
for(var qi=0;qi<=span;qi+=3){
var qpx=x(qi);
quarterTicks+='<line class="axis-tick" x1="'+qpx.toFixed(1)+'" x2="'+qpx.toFixed(1)+'" y1="'+(height-10)+'" y2="'+(height-6)+'"/>';
}
var peak=null;
pts.forEach(function(p){
if(p.rec&&(!peak||p.rec.lh>peak.rec.lh))peak=p;
});
var peakNote="";
if(peak){
var ptx=peak.x;
var anchor=ptx>CW-70?"end":"start";
var pdx=anchor==="end"?-6:6;
if(ptx<40){
anchor="start";
pdx=6;
}
peakNote='<text class="callout" x="'+(ptx+pdx).toFixed(1)+'" y="'+Math.max(padT+12,peak.y-10).toFixed(1)+'" text-anchor="'+anchor+'">'+esc(T("chart.peak",{h:num(peak.rec.lh,1)}))+"</text>";
}
el.innerHTML=svgHead("chart-trend","chart.trend.aria","chart.trend.desc",CW,height)+gridSvg+yearMarks+quarterTicks+'<path class="series-area" d="'+area+'"/>'+
'<path class="series-line" pathLength="1" d="'+line+'"/>'+peakNote+dots+"</svg>";
}
function yearlyBars(el,yearly,currentYear){
if(!el||!yearly||!yearly.length)return;
var rows=yearly.filter(function(r){
return r.n;
});
if(!rows.length)return;
var max=Math.max.apply(null,rows.map(function(r){return r.h;}));
max=Math.max(100,Math.ceil(max/100)*100);
var CW=containerW(el,260,1200);
var latestIndex=rows.length-1;
var latestTagText=T("chart.latest");
var hoursUnit=T("chart.hoursUnit");
function tipFor(i){
var r=rows[i];
var prev=i>0?rows[i-1]:null;
var isLatest=i===rows.length-1;
var tip=T("chart.yearTip",{y:r.y,h:num(r.h,0),lh:num(r.lh,0),n:num(r.live??r.n)});
if(!isLatest){
var yoy=yoyText(r.h,prev?prev.h:null);
if(yoy)tip+=" ／ "+T("chart.yoy",{p:yoy});
}
return tip;
}
var latestTip=tipFor(latestIndex);
var readout='<div class="chart-readout" role="status" aria-live="polite">'+esc(latestTip)+"</div>";
var svg="";
if(CW<440){
var rowH=44;
var padT=4;
var padB=4;
var padL=46;
var padR=10;
var valueW=86;
var trackW=Math.max(40,CW-padL-padR-valueW);
var height=padT+rows.length*rowH+padB;
var rowSvg="";
rows.forEach(function(r,i){
var top=padT+i*rowH;
var trackY=top+17;
var baseline=top+26;
var isLatest=i===rows.length-1;
var tip=tipFor(i);
var bw=Math.max(1,(trackW*r.h)/max);
var cls="bar"+(isLatest?" is-on is-latest":"");
var valueText=num(r.h)+" "+hoursUnit;
var tag=isLatest?'<text class="bar-latest-tag" x="0" y="'+(top+39)+'">'+esc(latestTagText)+"</text>":"";
rowSvg+='<a href="/streams/?y='+encodeURIComponent(r.y)+'" data-act="year" data-y="'+esc(r.y)+'" data-year-index="'+i+'" aria-label="'+esc(tip)+'">'+
'<rect class="year-hit" x="0" y="'+top+'" width="'+CW+'" height="'+rowH+'"/>'+
'<text class="year-label" x="0" y="'+baseline+'">'+esc(r.y)+"</text>"+tag+
'<rect class="hbar-track" x="'+padL+'" y="'+trackY+'" width="'+trackW.toFixed(1)+'" height="10"/>'+
'<rect class="hbar-fill '+cls+'" x="'+padL+'" y="'+trackY+'" width="'+bw.toFixed(1)+'" height="10"/>'+
'<text class="hbar-value" x="'+(CW-padR)+'" y="'+baseline+'" text-anchor="end">'+esc(valueText)+"</text></a>";
});
svg=svgHead("chart-yearly","chart.yearly.aria","chart.yearly.desc",CW,height)+rowSvg+"</svg>";
}else{
var padT=28;
var padB=48;
var padL=48;
var padR=10;
var height=230;
var ih=height-padT-padB;
var baseY=padT+ih;
var n=rows.length;
var gap=n>8?12:18;
var w=(CW-padL-padR)/n-gap;
var width=CW;
var fracs=CW<520?[0,0.5,1]:[0,0.25,0.5,0.75,1];
var ticks=fracs
.map(function(f){
var v=Math.round(max*f);
var yy=baseY-ih*f;
return('<line class="grid-line" x1="'+padL+'" x2="'+(width-padR)+'" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'"/>'+
'<text x="'+(padL-8)+'" y="'+(yy+4).toFixed(1)+'" text-anchor="end">'+num(v)+"</text>"
);
})
.join("")+'<text class="axis-unit" x="'+padL+'" y="'+(padT-16)+'">'+esc(hoursUnit)+"</text>";
var showValue=w>=30;
var bars=rows
.map(function(r,i){
var h=(ih*r.h)/max;
var bx=padL+i*(w+gap)+gap/2;
var by=baseY-h;
var isLatest=i===rows.length-1;
var tip=tipFor(i);
var cls="bar"+(isLatest?" is-on is-latest":"");
var label='<text class="year-label" x="'+(bx+w/2).toFixed(1)+'" y="'+(baseY+20)+'" text-anchor="middle">'+esc(r.y)+"</text>";
var latestTag=isLatest?'<text class="bar-latest-tag" x="'+(bx+w/2).toFixed(1)+'" y="'+(baseY+34)+'" text-anchor="middle">'+esc(latestTagText)+"</text>":"";
var value=showValue
?'<text class="bar-label" x="'+(bx+w/2).toFixed(1)+'" y="'+(by-6).toFixed(1)+'" text-anchor="middle">'+num(r.h)+"</text>"
:"";
return('<a href="/streams/?y='+encodeURIComponent(r.y)+'" data-act="year" data-y="'+esc(r.y)+'" data-year-index="'+i+'" aria-label="'+esc(tip)+'">'+
'<rect class="year-hit" x="'+(bx-gap/2)+'" y="'+padT+'" width="'+(w+gap)+'" height="'+(baseY-padT+36)+'"/>'+
'<rect class="'+cls+'" x="'+bx.toFixed(1)+'" y="'+by.toFixed(1)+'" width="'+w+
'" height="'+Math.max(1,h).toFixed(1)+'"/>'+value+label+latestTag+"</a>"
);
})
.join("");
svg=svgHead("chart-yearly","chart.yearly.aria","chart.yearly.desc",width,height)+ticks+'<line class="axis-line" x1="'+padL+'" x2="'+(width-padR)+'" y1="'+baseY+'" y2="'+baseY+'"/>'+bars+"</svg>";
}
el.innerHTML=readout+svg;
el.__kzYearlyData={rows:rows,tipFor:tipFor,latest:latestIndex,active:latestIndex};
function setYearlyReadout(rawIndex,force){
var data=el.__kzYearlyData;
if(!data)return;
var idx=parseInt(rawIndex,10);
if(isNaN(idx)||!data.rows[idx])idx=data.latest;
if(!force&&data.active===idx)return;
data.active=idx;
var box=el.querySelector(".chart-readout");
if(box){
var text=data.tipFor(idx);
if(box.textContent!==text)box.textContent=text;
}
}
function yearlyAnchor(target){
return target&&target.closest?target.closest("a[data-year-index]"):null;
}
if(!el.__kzYearlyBound){
el.__kzYearlyBound=true;
el.addEventListener("pointerover",function(ev){
var a=yearlyAnchor(ev.target);
if(a)setYearlyReadout(a.getAttribute("data-year-index"));
});
el.addEventListener("mouseover",function(ev){
var a=yearlyAnchor(ev.target);
if(a)setYearlyReadout(a.getAttribute("data-year-index"));
});
el.addEventListener("pointerout",function(ev){
var from=yearlyAnchor(ev.target);
if(!from)return;
var to=yearlyAnchor(ev.relatedTarget);
if(to)return;
setYearlyReadout(el.__kzYearlyData?el.__kzYearlyData.latest:rows.length-1);
});
el.addEventListener("mouseout",function(ev){
var from=yearlyAnchor(ev.target);
if(!from)return;
var to=yearlyAnchor(ev.relatedTarget);
if(to)return;
setYearlyReadout(el.__kzYearlyData?el.__kzYearlyData.latest:rows.length-1);
});
el.addEventListener("pointerleave",function(){
setYearlyReadout(el.__kzYearlyData?el.__kzYearlyData.latest:rows.length-1);
});
el.addEventListener("mouseleave",function(){
setYearlyReadout(el.__kzYearlyData?el.__kzYearlyData.latest:rows.length-1);
});
el.addEventListener("focusin",function(ev){
var a=yearlyAnchor(ev.target);
if(a)setYearlyReadout(a.getAttribute("data-year-index"));
});
el.addEventListener("focusout",function(ev){
var from=yearlyAnchor(ev.target);
if(!from)return;
var to=yearlyAnchor(ev.relatedTarget);
if(to)return;
setYearlyReadout(el.__kzYearlyData?el.__kzYearlyData.latest:rows.length-1);
});
}
}
function heatLevel(h){
if(!h)return 0;
if(h<1)return 1;
if(h<2.5)return 2;
if(h<4.5)return 3;
if(h<7)return 4;
return 5;
}
function heatCell(iso,rec){
var h=rec?rec[0]:0;
var label=rec?T("chart.dayTip",{
 y:iso.slice(0,4),m:Number(iso.slice(5,7)),d:Number(iso.slice(8)),h:num(h,1),n:num(rec[1])
}):"";
return '<span class="heat-cell" aria-hidden="true" data-l="'+heatLevel(h)+'"'+
 (rec?' data-tip="'+esc(label)+'" data-date="'+iso+'"':"")+'><span class="sr-only">'+Number(iso.slice(8))+"</span></span>";
}
function heatmap(el,calendar,year){
if(!el)return;
var start=new Date(Date.UTC(year,0,1));
var end=new Date(Date.UTC(year,11,31));
var startDow=start.getUTCDay();
var dayMs=86400000;
var totalDays=Math.round((end-start)/dayMs)+1;
var totalCells=startDow+totalDays;
var weeks=Math.ceil(totalCells/7);
var cells="";
var cols="";
var colList=[];
var maxH=0,lastUsedWk=-1;
for(var wkol=0;wkol<weeks;wkol++){
var col="";
for(var d=0;d<7;d++){
var idx=wkol*7+d;
if(idx<startDow||idx>=startDow+totalDays){
col+='<span class="heat-cell is-empty"></span>';
continue;
}
var dayNo=idx-startDow+1;
var dt=new Date(start.getTime()+(dayNo-1)*dayMs);
var iso=dt.toISOString().slice(0,10);
var rec=calendar[iso];
if(rec){lastUsedWk=wkol;maxH=Math.max(maxH,rec[0]);}
col+=heatCell(iso,rec);
}
colList.push('<div class="heat-col">'+col+"</div>");
}
if(lastUsedWk>=0)weeks=Math.min(weeks,lastUsedWk+1);
cols=colList.slice(0,weeks).join("");
var monthLabels="";
for(var mi=0;mi<12;mi++){
var firstOfMonth=new Date(Date.UTC(year,mi,1));
var dayIdx=Math.round((firstOfMonth-start)/dayMs)+startDow;
var wk=Math.floor(dayIdx/7);
if(wk+1>weeks)continue;
monthLabels+='<span style="grid-column:'+(wk+1)+'">'+(mi+1)+"</span>";
}
var dayNames=(T("weekday.list")||"").split(",");
var dayLabels=["",dayNames[0]||"","",dayNames[2]||"","",dayNames[4]||"",""];
el.innerHTML='<p class="sr-only" id="chart-heat-title">'+esc(T("heat.aria",{y:year}))+"</p>"+'<p class="sr-only" id="chart-heat-desc">'+esc(T("chart.heat.desc"))+"</p>"+'<div class="heat-body">'+
'<div class="heat-days" aria-hidden="true">'+dayLabels
.map(function(x){
return"<span>"+esc(x)+"</span>";
})
.join("")+"</div>"+'<div class="heat-cols">'+'<div class="heat-months" aria-hidden="true" style="grid-template-columns:repeat('+weeks+',15px)">'+monthLabels+"</div>"+
'<div class="heat-grid" role="img" aria-labelledby="chart-heat-title chart-heat-desc" style="grid-template-columns:repeat('+weeks+',15px)">'+cols+"</div>"+"</div></div>"+
'<div class="heat-legend"><span>'+esc(T("heat.less"))+"</span>"+[0,1,2,3,4,5]
.map(function(l){
return('<span class="sw'+(l===0?" is-zero":"")+'" style="'+(l===0?"background:transparent":"background:var(--heat-"+l+")")+'"></span>'
);
})
.join("")+"<span>"+esc(T("heat.more",{h:num(maxH,1)}))+"</span></div>";
}
function subscribers(el,subs,animate){
if(!el)return;
if(animate&&el.classList)el.classList.add("is-draw");
else if(el.classList)el.classList.remove("is-draw");
if(!subs||subs.length<2){
el.innerHTML='<p class="skeleton">'+esc(T("chart.subsEmpty"))+"</p>";
return;
}
var rows=subs.slice().sort(function(a,b){
return a.d<b.d?-1:1;
});
var peakN=0;
rows.forEach(function(r){
var v=Number(r.n)||0;
if(v>peakN)peakN=v;
});
var axisMax=Math.max(100000,Math.ceil(peakN/100000)*100000);
var CW=viewW(320);
var padL=CW<560?62:48;
var padR=16;
var padT=22;
var padB=28;
var height=220;
var iw=CW-padL-padR;
var ih=height-padT-padB;
var t0=new Date(rows[0].d).getTime();
var t1=new Date(rows[rows.length-1].d).getTime();
var span=Math.max(1,t1-t0);
var pts=rows.map(function(r){
var t=new Date(r.d).getTime();
return{
x:padL+(iw*(t-t0))/span,y:padT+ih-(ih*r.n)/axisMax,r:r,};
});
var line=pts
.map(function(p,i){
return(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1);
})
.join(" ");
function subTickText(v){
if(v>=1000000)return(v/1000000).toFixed(1).replace(/\.0$/,"")+"M";
if(v>=1000)return Math.round(v/1000)+"k";
return String(Math.round(v));
}
var subSteps=[100000,200000,500000];
var subMag=1000000;
while(subMag<=axisMax*10){
subSteps.push(subMag,subMag*2,subMag*5);
subMag*=10;
}
var subStep=subSteps[subSteps.length-1];
for(var ssi=0;ssi<subSteps.length;ssi++){
if(axisMax/subSteps[ssi]<=5){subStep=subSteps[ssi];break;}
}
var tickVals=[0];
for(var tv=subStep;tv<axisMax-0.5;tv+=subStep)tickVals.push(tv);
tickVals.push(axisMax);
var minTickGap=CW<560?18:15;
while(tickVals.length>2&&((axisMax-tickVals[tickVals.length-2])/axisMax)*ih<minTickGap){
tickVals.splice(tickVals.length-2,1);
}
var ticks=tickVals
.map(function(v){
var ty=padT+ih-(ih*v)/axisMax;
return('<text x="'+(padL-8)+'" y="'+(ty+4).toFixed(1)+'" text-anchor="end">'+subTickText(v)+"</text>"+'<line class="grid-line" x1="'+padL+'" x2="'+(CW-padR)+'" y1="'+ty.toFixed(1)+
'" y2="'+ty.toFixed(1)+'"/>'
);
})
.join("");
var MARKS=[500000,1000000,1500000,2000000];
var marks="";
MARKS.forEach(function(M){
var hit=null;
for(var i=0;i<pts.length;i++){
if(pts[i].r.n>=M){
hit=pts[i];
break;
}
}
if(!hit)return;
var label=M/10000+"万";
var date=String(hit.r.d).slice(0,7);
marks+='<g class="milestone" aria-hidden="true">'+'<line class="milestone-line" x1="'+hit.x.toFixed(1)+'" x2="'+hit.x.toFixed(1)+'" y1="'+(padT+ih)+'" y2="'+hit.y.toFixed(1)+'"/>'+
'<circle class="milestone-dot" cx="'+hit.x.toFixed(1)+'" cy="'+hit.y.toFixed(1)+'" r="3"/>'+'<text class="milestone-value" x="'+hit.x.toFixed(1)+'" y="'+
Math.max(padT-6,hit.y-10).toFixed(1)+'" text-anchor="middle">'+label+"</text>"+'<text class="milestone-date" x="'+hit.x.toFixed(1)+'" y="'+
Math.min(padT+ih-4,hit.y+18).toFixed(1)+'" text-anchor="middle">'+date+"</text>"+"</g>";
});
var xLabels="";
var xIdx=[0,Math.floor((pts.length-1)/2),pts.length-1];
xIdx.forEach(function(idx,k){
var p=pts[idx];
if(!p)return;
var anchor=k===0?"start":k===2?"end":"middle";
xLabels+='<text x="'+p.x.toFixed(1)+'" y="'+(height-8)+'" text-anchor="'+anchor+'">'+esc(String(p.r.d).slice(0,4))+"</text>";
});
el.innerHTML=svgHead("chart-subs","chart.subs.aria","chart.subs.desc",CW,height)+'<text class="axis-unit" x="8" y="12">'+esc(T("unit.people"))+"</text>"+ticks+xLabels+
'<path class="series-line" pathLength="1" d="'+line+'" style="stroke-width:1.5"/>'+marks+'<g class="sub-hover" aria-hidden="true">'+'<line class="hover-line" x1="0" x2="0" y1="'+padT+'" y2="'+(padT+ih)+'"/>'+
'<circle class="hover-dot" r="4" cx="0" cy="0"/>'+"</g>"+'<rect class="hover-layer" x="'+padL+'" y="'+padT+'" width="'+iw+'" height="'+ih+'" fill="transparent" pointer-events="all"/>'+"</svg>";
var svg=el.querySelector?el.querySelector("svg"):null;
var layer=svg&&svg.querySelector(".hover-layer");
var hl=svg&&svg.querySelector(".hover-line");
var hd=svg&&svg.querySelector(".hover-dot");
var movePending=null,moveFrame=0,lastBest=null,lastX=NaN,lastY=NaN;
function cancelMove(){
if(moveFrame&&window.cancelAnimationFrame)window.cancelAnimationFrame(moveFrame);
moveFrame=0;
movePending=null;
}
function applyMove(){
moveFrame=0;
var p=movePending;
movePending=null;
if(!p||!svg||!svg.isConnected||!hl||!hd)return;
var box=svg.getBoundingClientRect();
if(!box.width)return;
var x=(p.x-box.left)*(CW/box.width);
var best=pts[0];
var bd=Infinity;
pts.forEach(function(pt){
var d=Math.abs(pt.x-x);
if(d<bd){
bd=d;
best=pt;
}
});
var changed=best!==lastBest;
if(changed||p.x!==lastX||p.y!==lastY){
showText(T("chart.subsTip",{d:best.r.d,n:num(best.r.n)}),p.x,p.y);
lastX=p.x;
lastY=p.y;
}
if(changed){
hl.setAttribute("x1",best.x.toFixed(1));
hl.setAttribute("x2",best.x.toFixed(1));
hl.style.opacity=1;
hd.setAttribute("cx",best.x.toFixed(1));
hd.setAttribute("cy",best.y.toFixed(1));
hd.style.opacity=1;
lastBest=best;
}
}
function scheduleMove(ev,x,y){
if(ev&&ev.stopPropagation)ev.stopPropagation();
activeHoverCancel=cancelMove;
movePending={x:x,y:y};
if(moveFrame)return;
if(window.requestAnimationFrame){
moveFrame=window.requestAnimationFrame(applyMove);
}else{
applyMove();
}
}
function move(ev){
if(!svg||!hl||!hd)return;
if(ev&&ev.clientX==null)return;
if(ev&&ev.stopPropagation)ev.stopPropagation();
scheduleMove(null,ev.clientX,ev.clientY);
}
function leave(){
cancelMove();
lastBest=null;
lastX=NaN;
lastY=NaN;
if(hl)hl.style.opacity=0;
if(hd)hd.style.opacity=0;
activeHoverCancel=null;
hideTip();
}
if(layer){
if(activeHoverCancel)activeHoverCancel();
activeHoverCancel=cancelMove;
layer.addEventListener("mousemove",move);
layer.addEventListener("mouseleave",leave);
layer.addEventListener("touchstart",function(ev){
var t=ev.touches&&ev.touches[0];
if(t)scheduleMove(ev,t.clientX,t.clientY);
},{passive:true}
);
layer.addEventListener("touchend",leave);
}
}
function songYearBars(el,rows){
if(!el||!rows||!rows.length)return;
var CW=viewW(320);
var narrow=CW<560;
var padT=30;
var padB=34;
var padL=44;
var padR=8;
var height=220;
var ih=height-padT-padB;
var baseY=padT+ih;
var totals=rows.map(function(r){
return r.cover+r.original;
});
var max=Math.max.apply(null,totals);
max=Math.max(10,Math.ceil(max/10)*10);
var n=rows.length;
var gap=narrow?8:20;
var w=narrow?Math.max(18,Math.floor((CW-padL-padR-gap*(n-1))/n)):56;
var width=Math.max(CW,padL+n*(w+gap)+padR);
var ticks=[0,0.5,1]
.map(function(f){
var v=Math.round(max*f);
var yy=baseY-ih*f;
return('<line class="grid-line" x1="'+padL+'" x2="'+(width-padR)+'" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'"/>'+
'<text x="'+(padL-8)+'" y="'+(yy+4).toFixed(1)+'" text-anchor="end">'+num(v)+"</text>"
);
})
.join("")+'<text class="axis-unit" x="'+padL+'" y="'+(padT-16)+'">'+esc(T("unit.times"))+"</text>";
var bars=rows
.map(function(r,i){
var coverH=(ih*r.cover)/max;
var origH=(ih*r.original)/max;
var bx=padL+i*(w+gap)+gap/2;
var coverY=baseY-coverH;
var origY=coverY-origH;
var tip=T("chart.songYearsTip",{y:r.y,o:num(r.original),c:num(r.cover)});
var label=!narrow||r.y%2===0
?'<text x="'+(bx+w/2).toFixed(1)+'" y="'+(baseY+20)+'" text-anchor="middle">'+r.y+"</text>"
:"";
var value=!narrow
?'<text class="bar-label" x="'+(bx+w/2).toFixed(1)+'" y="'+(Math.min(coverY,origY)-6).toFixed(1)+'" text-anchor="middle">'+num(totals[i])+"</text>"
:"";
return('<g class="bar-hit" tabindex="0" role="img" aria-label="'+esc(tip)+'" data-tip="'+esc(tip)+'">'+'<rect class="bar bar-cover" x="'+bx.toFixed(1)+'" y="'+coverY.toFixed(1)+'" width="'+w+
'" height="'+Math.max(0,coverH).toFixed(1)+'"/>'+'<rect class="bar bar-original" x="'+bx.toFixed(1)+'" y="'+origY.toFixed(1)+'" width="'+w+'" height="'+Math.max(0,origH).toFixed(1)+'"/>'+value+label+"</g>"
);
})
.join("");
el.innerHTML=svgHead("chart-song-years","chart.songYears.aria","chart.songYears.desc",width,height)+ticks+'<line class="axis-line" x1="'+padL+'" x2="'+(width-padR)+'" y1="'+baseY+'" y2="'+baseY+'"/>'+bars+
"</svg>"+'<div class="chart-legend">'+'<span class="sw sw-cover"></span><span>'+esc(T("song.cover"))+"</span>"+'<span class="sw sw-original"></span><span>'+esc(T("song.original"))+"</span></div>";
}
function simpleBars(el,cfg){
if(!el)return;
var rows=cfg.rows||[];
var CW=viewW(320);
var narrow=CW<560;
var padT=30;
var padB=34;
var padL=44;
var padR=8;
var height=220;
var ih=height-padT-padB;
var max=1;
rows.forEach(function(r){
if(r.value>max)max=r.value;
});
var step=cfg.step||100;
max=Math.max(step,Math.ceil(max/step)*step);
var n=rows.length;
var gap=narrow?6:16;
var w=Math.max(14,Math.floor((CW-padL-padR-gap*(n-1))/n));
var width=Math.max(CW,padL+n*(w+gap)+padR);
var baseY=padT+ih;
var ticks=[0,0.5,1]
.map(function(f){
var v=Math.round(max*f);
var yy=baseY-ih*f;
return('<line class="grid-line" x1="'+padL+'" x2="'+(width-padR)+'" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'"/>'+
'<text x="'+(padL-8)+'" y="'+(yy+4).toFixed(1)+'" text-anchor="end">'+num(v)+"</text>"
);
})
.join("");
var bars=rows
.map(function(r,i){
var h=(ih*r.value)/max;
var bx=padL+i*(w+gap)+gap/2;
var by=baseY-h;
var label=!narrow||!cfg.labelEvery||i%cfg.labelEvery===0
?'<text x="'+(bx+w/2).toFixed(1)+'" y="'+(baseY+20)+'" text-anchor="middle">'+esc(r.label)+"</text>"
:"";
var value=!narrow
?'<text class="bar-label" x="'+(bx+w/2).toFixed(1)+'" y="'+(by-6).toFixed(1)+'" text-anchor="middle">'+num(r.value)+"</text>"
:"";
return('<g class="bar-hit" tabindex="0" role="img" aria-label="'+esc(r.tip)+'" data-tip="'+esc(r.tip)+'">'+'<rect class="bar" x="'+bx.toFixed(1)+'" y="'+by.toFixed(1)+'" width="'+w+
'" height="'+Math.max(1,h).toFixed(1)+'"/>'+value+label+"</g>"
);
})
.join("");
el.innerHTML=svgHead(cfg.id,cfg.ariaKey,cfg.descKey,width,height)+ticks+'<text class="axis-unit" x="'+padL+'" y="'+(padT-16)+'">'+esc(cfg.unit)+"</text>"+
'<line class="axis-line" x1="'+padL+'" x2="'+(width-padR)+'" y1="'+baseY+'" y2="'+baseY+'"/>'+bars+"</svg>";
}
function durationBars(el,durations){
if(!el||!durations||!durations.length)return;
var labels=(T("duration.bins")||"").split(",");
var rows=durations.map(function(d,i){
var label=labels[i]||d.b;
return{
label:label,value:d.n,tip:T("chart.durationTip",{b:label,n:num(d.n),h:num(d.h,1)}),};
});
simpleBars(el,{
id:"chart-duration",ariaKey:"chart.duration.aria",descKey:"chart.duration.desc",rows:rows,unit:T("unit.streams"),step:100,labelEvery:2,});
}
function yearLine(el,year,months,opts){
if(!el)return;
if(!months||!months.length){
el.innerHTML="";
return;
}
var opt=opts||{};
var rows=months.slice().sort(function(a,b){return a.m-b.m;});
var firstM=rows[0].m;
var lastM=rows[rows.length-1].m;
var byM={};
rows.forEach(function(r){byM[r.m]=r;});
var maxH=0;
rows.forEach(function(r){if((r.lh||0)>maxH)maxH=r.lh||0;});
maxH=Math.max(100,Math.ceil(maxH/100)*100);
var CW=opt.width||viewW(320);
var narrow=CW<560;
var padL=narrow?52:48;
var padR=16;
var padB=opt.padB||34;
var height=opt.height||280;
var padT=opt.padT||24;
var unitY=opt.unitY!=null?opt.unitY:padT-6;
var idPrefix=opt.idPrefix||"";
var isStatic=!!opt.static;
var iw=CW-padL-padR;
var ih=height-padT-padB;
function x(m){return padL+(iw*(m-1))/11;}
function y(v){return padT+ih-(ih*v)/maxH;}
var pts=[];
for(var m=firstM;m<=lastM;m++){
var rec=byM[m]||null;
var v=rec?rec.lh||0:0;
pts.push({m:m,v:v,rec:rec,x:x(m),y:y(v)});
}
var line=pts
.map(function(p,i){
return(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1);
})
.join(" ");
var area=line+" L"+x(lastM).toFixed(1)+" "+y(0).toFixed(1)+" L"+x(firstM).toFixed(1)+" "+y(0).toFixed(1)+" Z";
var ticks=[];
for(var t=0;t<=4;t++){
var tv=Math.round((maxH*t)/4);
var ty=y(tv);
ticks.push('<line class="grid-line" x1="'+padL+'" x2="'+(CW-padR)+'" y1="'+ty.toFixed(1)+'" y2="'+ty.toFixed(1)+'"/>'+
'<text x="'+(padL-8)+'" y="'+(ty+4).toFixed(1)+'" text-anchor="end">'+num(tv)+"</text>"
);
}
var monthLabels="";
for(var mm=1;mm<=12;mm++){
if(narrow&&!opt.width&&mm%2===0)continue;
monthLabels+='<text x="'+x(mm).toFixed(1)+'" y="'+(height-10)+'" text-anchor="middle">'+esc(T("filter.monthValue",{m:mm}))+"</text>";
}
var peak=rows.slice().sort(function(a,b){return(b.lh||0)-(a.lh||0);})[0];
var dots=pts
.map(function(p){
if(!p.rec)return"";
if(isStatic)return'<circle class="dot" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="3"/>';
var tip=T("chart.annual.monthTip",{
y:year,m:p.m,h:num(p.rec.lh,1),n:num(p.rec.live??p.rec.n),});
return('<a href="#/streams?y='+encodeURIComponent(year)+"&m="+p.m+'" data-act="month" data-y="'+esc(year)+'" data-m="'+p.m+'" tabindex="-1" aria-hidden="true">'+
'<circle class="hit" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="9"/>'+'<circle class="dot" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="3" data-tip="'+
esc(tip)+'"><title>'+esc(tip)+"</title></circle></a>"
);
})
.join("");
var peakNote="";
if(peak){
var px=x(peak.m);
var py=y(peak.lh||0);
var anchor=px>CW-80?"end":"start";
var dx=anchor==="end"?-6:6;
var peakTip=T("chart.yearPeak",{m:peak.m,h:num(peak.lh,1)});
if(isStatic){
peakNote='<circle class="year-peak-dot" cx="'+px.toFixed(1)+'" cy="'+py.toFixed(1)+'" r="4"/>';
}else{
peakNote='<text class="callout" x="'+(px+dx).toFixed(1)+'" y="'+Math.max(padT+12,py-10).toFixed(1)+'" text-anchor="'+anchor+'">'+esc(peakTip)+"</text>"+
'<circle class="year-peak-dot" cx="'+px.toFixed(1)+'" cy="'+py.toFixed(1)+'" r="4" data-tip="'+esc(peakTip)+'"><title>'+esc(peakTip)+"</title></circle>";
}
}
el.innerHTML=svgHead(idPrefix+"chart-annual","chart.annual.aria","chart.annual.desc",CW,height,{
y:year,m:peak?peak.m:"—",h:peak?num(peak.lh,1):"0",max:num(maxH),})+ticks+'<text class="axis-unit" x="'+padL+'" y="'+unitY+'">'+esc(T("chart.hoursUnit"))+"</text>"+
'<line class="axis-line" x1="'+padL+'" x2="'+(CW-padR)+'" y1="'+y(0).toFixed(1)+'" y2="'+y(0).toFixed(1)+'"/>'+monthLabels+'<path class="series-area" d="'+area+'"/>'+
'<path class="series-line" pathLength="1" d="'+line+'"/>'+peakNote+dots+"</svg>";}
function treemapWorst(row,side,scale){
var sum=0;
var max=0;
var min=Infinity;
row.forEach(function(it){
var a=it.value*scale;
sum+=a;
if(a>max)max=a;
if(a<min)min=a;
});
if(!sum||!min)return Infinity;
var s2=sum*sum;
var side2=side*side;
return Math.max((side2*max)/s2,s2/(side2*min));
}
function treemapRow(row,rect,scale){
var cells=[];
var sum=0;
row.forEach(function(it){sum+=it.value;});
var side=Math.min(rect.w,rect.h);
if(!side||!sum)return{cells:cells,rect:rect};
var thick=(sum*scale)/side;
if(rect.w>=rect.h){
var yy=rect.y;
row.forEach(function(it){
var h=(it.value*scale)/thick;
cells.push({item:it,x:rect.x,y:yy,w:thick,h:h});
yy+=h;
});
return{
cells:cells,rect:{x:rect.x+thick,y:rect.y,w:rect.w-thick,h:rect.h},};
}
var xx=rect.x;
row.forEach(function(it){
var w=(it.value*scale)/thick;
cells.push({item:it,x:xx,y:rect.y,w:w,h:thick});
xx+=w;
});
return{
cells:cells,rect:{x:rect.x,y:rect.y+thick,w:rect.w,h:rect.h-thick},};
}
function treemapLayout(items,x,y,w,h){
var total=0;
items.forEach(function(it){total+=it.value;});
if(!total)return[];
var scale=(w*h)/total;
var rect={x:x,y:y,w:w,h:h};
var out=[];
var row=[];
var i=0;
while(i<items.length){
var side=Math.min(rect.w,rect.h);
var candidate=row.concat([items[i]]);
if(!row.length||treemapWorst(candidate,side,scale)<=treemapWorst(row,side,scale)){
row=candidate;
i+=1;
}else{
var laid=treemapRow(row,rect,scale);
out=out.concat(laid.cells);
rect=laid.rect;
row=[];
}
}
if(row.length){
var last=treemapRow(row,rect,scale);
out=out.concat(last.cells);
}
return out;
}
function isWideChar(ch){
var c=ch.charCodeAt(0);
return c>=0x2e80&&c<=0xffef;
}
function textWidthOf(text,size){
var width=0;
for(var i=0;i<text.length;i++)width+=isWideChar(text.charAt(i))?size:size*0.6;
return width;
}
function niceStep(v){
var steps=[5,10,15,20,25,30,40,50,100];
for(var i=0;i<steps.length;i++)if(steps[i]>=v)return steps[i];
return 100;
}
function wrapText(text,maxWidth,fontSize,maxLines){
var s=String(text==null?"":text).replace(/\s+/g," ").trim();
var tokens=s.match(/[A-Za-z0-9'’&+./:_-]+|\s+|[\s\S]/g)||[];
var lines=[];
var line="";
var width=0;
function tokenWidth(tok){
var w=0;
for(var j=0;j<tok.length;j++){
w+=isWideChar(tok.charAt(j))?fontSize:fontSize*0.6;
}
return w;
}
function pushLine(){
if(!line)return;
lines.push(line.replace(/\s+$/,""));
line="";
width=0;
}
for(var i=0;i<tokens.length;i++){
var tok=tokens[i];
if(/^\s+$/.test(tok)){
if(line&&width+fontSize*0.3<=maxWidth){
line+=" ";
width+=fontSize*0.3;
}
continue;
}
var tw=tokenWidth(tok);
if(line&&width+tw>maxWidth){
pushLine();
if(lines.length>=maxLines)break;
}
if(tw>maxWidth){
for(var j=0;j<tok.length;j++){
var ch=tok.charAt(j);
var cw=isWideChar(ch)?fontSize:fontSize*0.6;
if(line&&width+cw>maxWidth){
pushLine();
if(lines.length>=maxLines)break;
}
line+=ch;
width+=cw;
}
if(lines.length>=maxLines)break;
}else{
line+=tok;
width+=tw;
}
if(lines.length>=maxLines)break;
}
if(line&&lines.length<maxLines)pushLine();
var totalChars=s.replace(/\s/g,"").length;
var usedChars=lines.join("").replace(/\s/g,"").length;
if(usedChars<totalChars&&lines.length){
var last=lines[lines.length-1];
lines[lines.length-1]=(last.length>1?last.slice(0,-1):"")+"…";
}
return lines;
}
function fitSegLabels(el){
var segs=el.querySelectorAll(".gm-seg");
for(var i=0;i<segs.length;i++){
var seg=segs[i];
var span=seg.querySelector("span");
if(!span)continue;
var h=seg.clientHeight;
if(h<16){
seg.removeChild(span);
continue;
}
var fs=9;
span.style.fontSize=fs+"px";
while(fs>8&&span.scrollHeight>h-2){
fs-=1;
span.style.fontSize=fs+"px";
}
if(span.scrollHeight>h-2)seg.removeChild(span);
}
}
function gameMonths(el,model,year){
if(!el||!model)return;
var a=model.a||[];
var b=model.b||[];
var o=model.o||[];
var max=0;
for(var i=0;i<12;i++){
var t=(a[i]?a[i][1]:0)+(b[i]?b[i][1]:0)+(o[i]||0);
if(t>max)max=t;
}
if(max<=0){
el.innerHTML='<p class="skeleton">'+esc(T("annual.gamesEmpty"))+"</p>";
return;
}
var top=max*1.06;
var step=max>320?100:(max>120?50:25);
var ticks=[];
for(var v=0;v<=max+0.001;v+=step)ticks.push(v);
if(ticks.length<2)ticks.push(step);
var lines="";
var axis="";
for(var ti=0;ti<ticks.length;ti++){
var pct=ticks[ti]/top*100;
lines+='<span class="gm-line" style="bottom:'+pct.toFixed(2)+'%"></span>';
axis+='<span class="gm-tick" style="bottom:'+pct.toFixed(2)+'%">'+num(ticks[ti])+"</span>";
}
function unit(){
return T("chart.hoursUnit");
}
function seg(item,cls,m){
if(!item||!item[0]||!item[1])return"";
var pct=item[1]/top*100;
var tip=year+"."+(m<9?"0":"")+(m+1)+" "+item[0]+" "+num(item[1],1)+" "+unit();
var href="/streams/?y="+year+"&m="+(m+1)+"&c="+encodeURIComponent(item[0]);
return '<a class="gm-seg '+cls+'" href="'+href+'" style="height:'+pct.toFixed(2)+'%" data-tip="'+esc(tip)+'"><span>'+esc(item[0])+"</span></a>";
}
var bars="";
for(var m=0;m<12;m++){
var other=o[m]||0;
var op=other>0?other/top*100:0;
bars+='<div class="gm-bar">'+seg(a[m],"is-a",m)+seg(b[m],"is-b",m)+(op>0
?'<span class="gm-seg is-o" style="height:'+op.toFixed(2)+'%" data-tip="'+esc(T("annual.others")+" "+num(other,1)+" "+unit())+'"></span>'
:"")+'<span class="gm-m">'+esc(T("filter.monthValue",{m:m+1}))+"</span></div>";
}
el.innerHTML='<p class="sr-only" id="chart-gm-title">'+esc(T("annual.gamesMonth")+" "+year)+'</p>'+
'<p class="sr-only" id="chart-gm-desc">'+esc(T("annual.gamesMonthDesc"))+'</p>'+
'<div class="gm-wrap"><div class="gm" role="img" aria-labelledby="chart-gm-title chart-gm-desc">'+
'<span class="gm-unit">'+esc(T("chart.hoursUnit"))+"</span>"+
'<div class="gm-axis">'+axis+"</div>"+
'<div class="gm-plot"><div class="gm-grid">'+lines+'</div><div class="gm-bars">'+bars+"</div></div>"+
"</div></div>";
fitSegLabels(el);
}
function gameTreemap(el,cells,opts){
if(!el)return;
var opt=opts||{};
var fs=opt.fontScale||1;
var idPrefix=opt.idPrefix||"";
var list=(cells||[])
.filter(function(c){return c&&c.hours>0;})
.map(function(c){return{cell:c,value:c.hours};})
.sort(function(a,b){return b.value-a.value;});
if(list.length<4){
el.innerHTML="";
return;
}
var total=0;
list.forEach(function(it){total+=it.value;});
var games=[];
var other=null;
list.forEach(function(it){
if(it.cell.type==="other")other=it;
else games.push(it);
});
var focus=games.length?games[0].cell:null;
var CW=opt.width||Math.min(640,viewW(320));
var narrow=CW<560;
var W=CW;
var H=opt.height||(narrow?(CW<340?480:440):320);
var laid=[];
if(other){
var otherW=(other.value/total)*W;
var leftW=W-otherW;
laid=treemapLayout(games,0,0,leftW,H);
laid.push({item:other,x:leftW,y:0,w:otherW,h:H});
}else{
laid=treemapLayout(games,0,0,W,H);
}
var topGame=games.length?games[0].cell:other?other.cell:list[0].cell;
var topShare=games.length?(games[0].value/total)*100:other?(other.value/total)*100:0;
var otherShare=other?(other.value/total)*100:0;
var rects="";
var labels="";
laid.forEach(function(item,idx){
var c=item.item.cell;
var x=item.x+0.5;
var y=item.y+0.5;
var w=Math.max(1,item.w-1);
var h=Math.max(1,item.h-1);
var share=(item.item.value/total)*100;
var tipName=c.sub?c.fullName+"（"+c.sub+"）":c.fullName;
var tip=T("chart.gamesTip",{
name:tipName,h:num(item.item.value,1),share:share.toFixed(1),});
var cls="tm-cell";
if(c===focus)cls+=" tm-focal";
else if(c.type==="other")cls+=" tm-other";
else cls+=" tm-r"+Math.min(idx,6);
rects+='<rect class="'+cls+'" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" data-share="'+share.toFixed(2)+
'" data-tip="'+esc(tip)+'"><title>'+esc(tip)+"</title></rect>";
var nameSize=w>=180&&h>=120?14:w>=110&&h>=76?13:w>=72&&h>=64?12:w>=72&&h>=58?11:w>=52&&h>=34?10:w>=40&&h>=34?9:0;
nameSize=Math.round(nameSize*fs);
if(nameSize>22)nameSize=22;
var valueSize=Math.round(9*fs);
var nameForWrap=String(c.name);
if(fs>1&&nameSize){
nameForWrap=nameForWrap.replace(/([A-Za-z])(?=\d)/g,"$1\u200B");
var maxTextW=w-16;
var fullW=textWidthOf(nameForWrap.replace(/\u200B/g,""),nameSize);
if(fullW>maxTextW){
var fitAll=Math.floor((nameSize*maxTextW)/fullW);
if(fitAll>=13){
nameSize=fitAll;
}else{
var latinWords=nameForWrap.match(/[A-Za-z0-9'’&+./:_-]+/g)||[];
var longestWord=0;
latinWords.forEach(function(word){if(word.length>longestWord)longestWord=word.length;});
if(longestWord){
var fitWord=Math.floor(maxTextW/(longestWord*0.6));
if(fitWord>=10)nameSize=Math.min(nameSize,fitWord);
}
}
}
}
if(nameSize){
var lineH=Math.round(nameSize*1.3);
var maxLines=Math.max(1,Math.min(4,Math.floor((h-18)/lineH)));
var lines=wrapText(nameForWrap,w-16,nameSize,maxLines);
var startY=y+8+nameSize;
var li;
for(li=0;li<lines.length;li++){
labels+='<text class="tm-name" x="'+(x+8)+'" y="'+(startY+li*lineH)+'" style="font-size:'+nameSize+'px">'+esc(lines[li])+"</text>";
}
var valY=startY+(lines.length-1)*lineH+lineH;
if(valY+valueSize+1<=y+h){
var valueText=num(item.item.value,1)+" "+T("unit.hours");
if(w>=90)valueText+=" · "+share.toFixed(1)+"%";
if(fs>1&&textWidthOf(valueText,valueSize)>w-16){
valueText=num(item.item.value,1)+" "+T("unit.hours");
}
if(fs>1&&textWidthOf(valueText,valueSize)>w-16){
var fitValue=Math.floor((valueSize*(w-16))/textWidthOf(valueText,valueSize));
valueSize=Math.max(10,fitValue);
}
labels+='<text class="tm-val" x="'+(x+8)+'" y="'+valY+'" style="font-size:'+valueSize+'px">'+esc(valueText)+"</text>";
if(c.type==="other"&&c.sub){
var subLines=wrapText(c.sub,w-16,valueSize,fs>1?4:2);
var subH=Math.round(11*fs);
var subFits=fs>1
?valY+Math.round(12*fs)+subLines.length*subH<=y+h
:valY+24<=y+h;
if(subFits){
var si;
for(si=0;si<subLines.length;si++){
labels+='<text class="tm-sub" x="'+(x+8)+'" y="'+(valY+Math.round(12*fs)+si*subH)+'" style="font-size:'+valueSize+'px">'+esc(subLines[si])+"</text>";
}
}
}
}
}
});
el.innerHTML=svgHead(idPrefix+"chart-games","chart.games.aria","chart.games.desc",W,H,{
y:(opts&&opts.year)||"",name:topGame.fullName,share:topShare.toFixed(1),otherShare:otherShare.toFixed(1),})+rects+labels+"</svg>";
}
function partnerScatter(el,items,opts){
if(!el)return;
var opt=opts||{};
var fs=opt.fontScale||1;
var idPrefix=opt.idPrefix||"";
var tickFont=opt.tickFont||0;
var axisFont=opt.axisFont||0;
var tickStyle=tickFont?' style="font-size:'+tickFont+'px"':"";
var axisStyle=axisFont?' style="font-size:'+axisFont+'px"':"";
var rows=items||[];
if(!rows.length){el.innerHTML="";return;}
var maxStreams=0;
var minStreams=Infinity;
var maxHours=0;
rows.forEach(function(p){
if(p.streams>maxStreams)maxStreams=p.streams;
if(p.streams<minStreams)minStreams=p.streams;
if(p.hours>maxHours)maxHours=p.hours;
});
var minX=Math.max(0,Math.floor(minStreams/10)*10);
var rawStep=Math.max(10,(maxStreams-minX)/5);
var stepX=niceStep(rawStep);
var maxX=minX+Math.ceil((maxStreams-minX)/stepX)*stepX;
if(maxX<=minX)maxX=minX+stepX;
var spanX=maxX-minX;
var tickCount=Math.round(spanX/stepX);
var maxY=Math.max(100,Math.ceil(maxHours/100)*100);
var CW=opt.width||Math.min(640,viewW(320));
var narrow=CW<560;
var W=CW;
var H=opt.height||(narrow?360:320);
var padL=opt.padL||44;
var padR=16;
var padT=opt.padT||24;
var padB=opt.padB||(narrow?40:44);
var iw=W-padL-padR;
var ih=H-padT-padB;
var base=padT+ih;
var PLOT={x:padL,y:padT,w:iw,h:ih};
var MIN_GAP=Math.round(21*fs);
var FONT=8*fs;
var LINE_H=11*fs;
var PAD=5*fs;
function sx(v){return padL+((v-minX)/spanX)*iw;}
function sy(v){return padT+ih-(v/maxY)*ih;}
function textWidth(text,size){
var width=0;
for(var i=0;i<text.length;i++){
width+=isWideChar(text.charAt(i))?size:size*0.6;
}
return width;
}
function rectsHit(a,b,infl){
var i=infl||0;
return(a.x<b.x+b.w+i&&b.x<a.x+a.w+i&&a.y<b.y+b.h+i&&b.y<a.y+a.h+i
);
}
function segSeg(x1,y1,x2,y2,x3,y3,x4,y4){
function side(ax,ay,bx,by,cx,cy){return(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);}
var d1=side(x3,y3,x4,y4,x1,y1),d2=side(x3,y3,x4,y4,x2,y2);
var d3=side(x1,y1,x2,y2,x3,y3),d4=side(x1,y1,x2,y2,x4,y4);
return((d1>0&&d2<0)||(d1<0&&d2>0))&&((d3>0&&d4<0)||(d3<0&&d4>0)
);
}
function segRect(x1,y1,x2,y2,rect,infl){
var i=infl||0;
var box={x:rect.x-i,y:rect.y-i,w:rect.w+i*2,h:rect.h+i*2};
if(x1>=box.x&&x1<=box.x+box.w&&y1>=box.y&&y1<=box.y+box.h)return true;
if(x2>=box.x&&x2<=box.x+box.w&&y2>=box.y&&y2<=box.y+box.h)return true;
return(segSeg(x1,y1,x2,y2,box.x,box.y,box.x+box.w,box.y)||
segSeg(x1,y1,x2,y2,box.x+box.w,box.y,box.x+box.w,box.y+box.h)||
segSeg(x1,y1,x2,y2,box.x+box.w,box.y+box.h,box.x,box.y+box.h)||
segSeg(x1,y1,x2,y2,box.x,box.y+box.h,box.x,box.y)
);
}
function circleRect(cx,cy,r,rect,infl){
var i=infl||0;
var nx=Math.max(rect.x-i,Math.min(cx,rect.x+rect.w+i));
var ny=Math.max(rect.y-i,Math.min(cy,rect.y+rect.h+i));
var dx=cx-nx,dy=cy-ny;
return dx*dx+dy*dy<r*r;
}
var tickBoxes=[];
var grid="";
var tickW=tickFont?(36*tickFont)/12:36;
var tickH=tickFont?(14*tickFont)/12:14;
for(var tx=0;tx<=tickCount;tx++){
var xv=minX+tx*stepX;
var xp=sx(xv);
grid+='<line class="grid-line" x1="'+xp.toFixed(1)+'" x2="'+xp.toFixed(1)+'" y1="'+padT+'" y2="'+base+'"/>'+'<text x="'+xp.toFixed(1)+'" y="'+(base+18)+'" text-anchor="middle"'+tickStyle+">"+num(xv)+"</text>";
tickBoxes.push({x:xp-tickW/2,y:base+8,w:tickW,h:tickH});
}
for(var ty=0;ty<=4;ty++){
var yv=Math.round((maxY*ty)/4);
var yp=sy(yv);
grid+='<line class="grid-line" x1="'+padL+'" x2="'+(W-padR)+'" y1="'+yp.toFixed(1)+'" y2="'+yp.toFixed(1)+'"/>'+'<text x="'+(padL-8)+'" y="'+(yp+4).toFixed(1)+'" text-anchor="end"'+tickStyle+">"+num(yv)+"</text>";
tickBoxes.push({x:padL-38,y:yp-7,w:30,h:tickH});
}
var anchors=rows.map(function(p,i){
var r=i===0?6:5;
return{p:p,cx:sx(p.streams),cy:sy(p.hours),r:r,focal:i===0,rank:i,label:p.name};
});
var gx=0;
var gy=0;
anchors.forEach(function(a){gx+=a.cx;gy+=a.cy;});
gx/=anchors.length;
gy/=anchors.length;
anchors.forEach(function(a){
var dx=a.cx-gx,dy=a.cy-gy;
var len=Math.sqrt(dx*dx+dy*dy)||1;
a.ox=dx/len;
a.oy=dy/len;
});
var ANGLES=[];
for(var ang=0;ang<360;ang+=22.5)ANGLES.push((ang*Math.PI)/180);
var SIZES=[9*fs,8*fs];
function gapList(list){return list.map(function(v){return v*fs;});}
function leaderFor(a,rect){
var nx=Math.max(rect.x,Math.min(a.cx,rect.x+rect.w));
var ny=Math.max(rect.y,Math.min(a.cy,rect.y+rect.h));
var dx=nx-a.cx,dy=ny-a.cy;
var len=Math.sqrt(dx*dx+dy*dy)||1;
var ux=dx/len,uy=dy/len;
var x1=a.cx+ux*(a.r+2),y1=a.cy+uy*(a.r+2);
var x2=nx-ux,y2=ny-uy;
return{x1:x1,y1:y1,x2:x2,y2:y2,len:Math.sqrt((x2-x1)*(x2-x1)+(y2-y1)*(y2-y1))};
}
function anglePenalty(dir,a){
var dot=dir[0]*a.ox+dir[1]*a.oy;
var deg=(Math.acos(Math.max(-1,Math.min(1,dot)))*180)/Math.PI;
return(3*deg)/30;
}
function candidatesFor(a,wide){
var out=[];
for(var si=0;si<SIZES.length;si++){
var size=SIZES[si];
var tw=textWidth(a.label,size)+PAD;
var th=size>=9*fs?LINE_H:LINE_H-1;
var gaps=size>=9*fs?(wide?gapList([21,30,40,56,72,88]):gapList([21,30,40,56])):(wide?gapList([21,24,30,40,56]):gapList([21,24,30]));
for(var ai=0;ai<ANGLES.length;ai++){
var ux=Math.cos(ANGLES[ai]);
var uy=Math.sin(ANGLES[ai]);
var support=(tw/2)*Math.abs(ux)+(th/2)*Math.abs(uy);
for(var gi=0;gi<gaps.length;gi++){
var gap=gaps[gi];
var d=a.r+gap+support;
var ccx=a.cx+ux*d;
var ccy=a.cy+uy*d;
var rect={x:ccx-tw/2,y:ccy-th/2,w:tw,h:th};
if(rect.x<PLOT.x+2||rect.y<PLOT.y+2||rect.x+rect.w>PLOT.x+PLOT.w-2||rect.y+rect.h>PLOT.y+PLOT.h-2)continue;
var blocked=false;
for(var i=0;i<anchors.length&&!blocked;i++){
var b=anchors[i];
if(circleRect(b.cx,b.cy,b.r+2,rect,0))blocked=true;
}
if(blocked)continue;
for(var ti=0;ti<tickBoxes.length;ti++){
if(rectsHit(rect,tickBoxes[ti],1)){blocked=true;break;}
}
if(blocked)continue;
var lead=leaderFor(a,rect);
for(var i2=0;i2<anchors.length;i2++){
var bb=anchors[i2];
if(bb===a)continue;
if(segRect(lead.x1,lead.y1,lead.x2,lead.y2,{x:bb.cx-bb.r,y:bb.cy-bb.r,w:bb.r*2,h:bb.r*2},1)){blocked=true;break;}
}
if(blocked)continue;
out.push({rect:rect,gap:gap,size:size,dir:[ux,uy],lead:lead});
}
}
}
return out;
}
function fitFor(a,c,placed,cap){
if(c.gap>cap)return null;
var rect=c.rect;
var lead=c.lead;
for(var k=0;k<placed.length;k++){
if(rectsHit(rect,placed[k].rect,1))return null;
var pl0=placed[k].leader;
if(pl0&&segRect(pl0.x1,pl0.y1,pl0.x2,pl0.y2,rect,2))return null;
if(segRect(lead.x1,lead.y1,lead.x2,lead.y2,placed[k].rect,2))return null;
var pl=placed[k].leader;
if(pl&&segSeg(lead.x1,lead.y1,lead.x2,lead.y2,pl.x1,pl.y1,pl.x2,pl.y2))return null;
}
return{
score:c.gap+(c.size<9*fs?3:0)+0.35*lead.len+anglePenalty(c.dir,a)+0.5*a.rank,
leader:lead,};
}
function solve(list,base,cap,skip,wide){
var BEAM=48,KEEP=5;
var states=[{placed:base,score:0}];
list.forEach(function(a){
var cands=candidatesFor(a,wide);
var next=[];
states.forEach(function(st){
var fits=[];
cands.forEach(function(c){
var res=fitFor(a,c,st.placed,cap);
if(res)fits.push({res:res,c:c});
});
fits.sort(function(p,q){return p.res.score-q.res.score;});
fits.slice(0,KEEP).forEach(function(f){
next.push({
placed:st.placed.concat([{a:a,rect:f.c.rect,leader:f.res.leader,gap:f.c.gap,size:f.c.size}]),
score:st.score+f.res.score,});
});
next.push({placed:st.placed,score:st.score+skip});
});
next.sort(function(p,q){return p.score-q.score;});
states=next.slice(0,BEAM);
});
return states[0].placed;
}
anchors.forEach(function(a){
var nearest=1e9;
anchors.forEach(function(b){
if(b===a)return;
var dx=a.cx-b.cx,dy=a.cy-b.cy;
var d=Math.sqrt(dx*dx+dy*dy);
if(d<nearest)nearest=d;
});
a.nearest=nearest;
});
var order=anchors.slice().sort(function(a,b){return a.nearest-b.nearest||a.rank-b.rank;});
var bestPlaced=solve(order,[],56*fs,200,false);
var placedAnchors=bestPlaced.map(function(it){return it.a;});
var restAnchors=order.filter(function(a){return placedAnchors.indexOf(a)<0;});
if(restAnchors.length)bestPlaced=solve(restAnchors,bestPlaced,96*fs,1000,true);
var bestState={placed:bestPlaced};
var points="";
var labelParts="";
var leaderParts="";
anchors.forEach(function(a){
if(opt.static){
points+='<circle class="scatter-mask" cx="'+a.cx.toFixed(1)+'" cy="'+a.cy.toFixed(1)+'" r="'+(a.r+1)+'"/>'+
'<circle class="scatter-point'+(a.focal?" is-focal":"")+'" cx="'+a.cx.toFixed(1)+'" cy="'+a.cy.toFixed(1)+'" r="'+a.r+'"/>';
return;
}
var tip=T("chart.partnersTip",{
name:a.p.name,streams:num(a.p.streams),hours:num(a.p.hours,1),});
points+='<g class="scatter-hit" tabindex="0" role="img" aria-label="'+esc(tip)+'" data-tip="'+esc(tip)+'">'+
'<circle class="scatter-hit-area" cx="'+a.cx.toFixed(1)+'" cy="'+a.cy.toFixed(1)+'" r="11"/>'+
'<circle class="scatter-mask" cx="'+a.cx.toFixed(1)+'" cy="'+a.cy.toFixed(1)+'" r="'+(a.r+1)+'"/>'+
'<circle class="scatter-point'+(a.focal?" is-focal":"")+'" cx="'+a.cx.toFixed(1)+'" cy="'+
a.cy.toFixed(1)+'" r="'+a.r+'"/>'+
"<title>"+esc(tip)+"</title></g>";
});
bestState.placed.forEach(function(item){
var r=item.rect;
labelParts+='<rect class="scatter-label-mask" x="'+r.x.toFixed(1)+'" y="'+r.y.toFixed(1)+'" width="'+r.w.toFixed(1)+'" height="'+r.h+'"/>'+
'<text class="scatter-label" x="'+(r.x+2.5).toFixed(1)+'" y="'+(r.y+(item.size||FONT)).toFixed(1)+'" style="font-size:'+(item.size||FONT)+'px">'+esc(item.a.label)+"</text>";
if(item.leader&&item.leader.len>5){
leaderParts+='<line class="scatter-leader" x1="'+item.leader.x1.toFixed(1)+'" y1="'+item.leader.y1.toFixed(1)+'" x2="'+item.leader.x2.toFixed(1)+'" y2="'+item.leader.y2.toFixed(1)+'"/>';
}
});
el.innerHTML=svgHead(idPrefix+"chart-partners","chart.partners.aria","chart.partners.desc",W,H,{
y:(opts&&opts.year)||"",name:rows[0].name,hours:num(rows[0].hours,1),})+grid+'<line class="axis-line" x1="'+padL+'" x2="'+padL+'" y1="'+padT+'" y2="'+base+'"/>'+
'<line class="axis-line" x1="'+padL+'" x2="'+(W-padR)+'" y1="'+base+'" y2="'+base+'"/>'+'<text class="axis-unit" x="'+padL+'" y="'+(padT-10)+'"'+axisStyle+">"+esc(T("chart.partners.y"))+"</text>"+
'<text class="axis-unit" x="'+(padL+iw/2)+'" y="'+(H-6)+'" text-anchor="middle"'+axisStyle+">"+esc(T("chart.partners.x"))+"</text>"+leaderParts+points+labelParts+"</svg>";
if(!opt.static&&!el.__kzScatterHover){
el.__kzScatterHover=true;
var setActive=function(node){
var svg=el.querySelector("svg");
if(!svg)return;
var prev=svg.querySelector(".scatter-hit.is-active");
if(prev===node)return;
if(prev)prev.classList.remove("is-active");
if(node){
node.classList.add("is-active");
svg.classList.add("is-hover");
}else{
svg.classList.remove("is-hover");
}
};
var pick=function(target){
return target&&target.closest?target.closest(".scatter-hit"):null;
};
el.addEventListener("pointerover",function(ev){setActive(pick(ev.target));});
el.addEventListener("pointerout",function(ev){
var from=pick(ev.target);
if(!from)return;
var to=pick(ev.relatedTarget);
if(to===from)return;
setActive(to||null);
});
el.addEventListener("focusin",function(ev){setActive(pick(ev.target));});
el.addEventListener("focusout",function(){setActive(null);});
}
}
var activeHoverCancel=null;
var tipTargetCache=null,tipTextCache="",tipWCache=0,tipHCache=0;
var tipFrame=0,tipPending=null;
function tipEl(){
return document.getElementById("tooltip");
}
function tipText(target){
var text=target.getAttribute("data-tip");
if(text!=null)return text;
if(target.classList&&target.classList.contains("card-title")&&window.KZTitleTip){
text=window.KZTitleTip(target)||"";
target.setAttribute("data-tip",text);
return text;
}
return"";
}
function tipMetrics(box,textChanged){
if(textChanged||!tipWCache||!tipHCache){
tipWCache=box.offsetWidth;
tipHCache=box.offsetHeight;
}
var vw=window.innerWidth||document.documentElement.clientWidth||0;
var vh=window.innerHeight||document.documentElement.clientHeight||0;
var minTop=8;
var header=document.getElementById("site-header");
if(header){
var hr=header.getBoundingClientRect();
if(hr.bottom>0&&hr.bottom<vh*0.65)minTop=Math.max(minTop,hr.bottom+8);
}
return{w:tipWCache,h:tipHCache,vw:vw,vh:vh,minTop:minTop};
}
function writeTipPosition(box,left,top,m){
if(!m.vw||!m.vh){
box.style.left=Math.round(left)+"px";
box.style.top=Math.round(top)+"px";
return;
}
left=Math.max(8,Math.min(left,Math.max(8,m.vw-m.w-8)));
top=Math.max(m.minTop,Math.min(top,Math.max(m.minTop,m.vh-m.h-8)));
box.style.left=Math.round(left)+"px";
box.style.top=Math.round(top)+"px";
}
function showText(text,clientX,clientY){
var box=tipEl();
if(!box||!text)return;
var changed=box.textContent!==text;
if(changed){
box.textContent=text;
tipTargetCache=null;
}
box.classList.add("is-on");
var m=tipMetrics(box,changed);
var left=clientX-m.w/2;
var top=clientY-m.h-12;
if(top<m.minTop)top=clientY+18;
if(clientX>m.vw/2)left=clientX-m.w-14;
else left=clientX+14;
writeTipPosition(box,left,top,m);
}
function showTip(target,clientX,clientY){
var box=tipEl();
if(!box)return;
var text;
if(target===tipTargetCache){
text=tipTextCache;
}else{
text=tipText(target);
tipTargetCache=target;
tipTextCache=text;
}
if(!text)return;
var changed=box.textContent!==text;
if(changed)box.textContent=text;
box.classList.add("is-on");
var m=tipMetrics(box,changed);
if(clientX==null){
var r=target.getBoundingClientRect();
var left=r.left+r.width/2-m.w/2;
var top=r.top-m.h-8;
if(top<m.minTop)top=r.bottom+8;
writeTipPosition(box,left,top,m);
return;
}
var pxLeft=clientX+14;
var pxTop=clientY-m.h-12;
if(pxLeft+m.w>m.vw-8){
pxLeft=clientX-m.w-14;
}
if(pxTop<m.minTop)pxTop=clientY+18;
writeTipPosition(box,pxLeft,pxTop,m);
}
function hideTip(){
var box=tipEl();
if(box)box.classList.remove("is-on");
tipTargetCache=null;
tipTextCache="";
if(tipFrame&&window.cancelAnimationFrame){
window.cancelAnimationFrame(tipFrame);
}
tipFrame=0;
tipPending=null;
if(activeHoverCancel){
var cancel=activeHoverCancel;
activeHoverCancel=null;
cancel();
}
}
function installTooltips(){
function hitTarget(target){
return target&&target.closest?target.closest("[data-tip],.card-title"):null;
}
function hit(ev){
return hitTarget(ev&&ev.target);
}
function scheduleTip(target,x,y,immediate){
if(immediate){
tipPending=null;
if(tipFrame&&window.cancelAnimationFrame)window.cancelAnimationFrame(tipFrame);
tipFrame=0;
var t=hitTarget(target);
if(t)showTip(t,x,y);
return;
}
tipPending={target:target,x:x,y:y};
if(tipFrame)return;
if(window.requestAnimationFrame){
tipFrame=window.requestAnimationFrame(function(){
tipFrame=0;
var p=tipPending;
tipPending=null;
if(!p)return;
var t=hitTarget(p.target);
if(!t)return hideTip();
showTip(t,p.x,p.y);
});
}else{
tipFrame=0;
var f=tipPending;
tipPending=null;
if(f){
var ff=hitTarget(f.target);
if(ff)showTip(ff,f.x,f.y);
}
}
}
document.addEventListener("mouseover",function(ev){
var t=hit(ev);
if(!t)return;
scheduleTip(ev.target,ev.clientX,ev.clientY,true);
});
document.addEventListener("mousemove",function(ev){
var t=hit(ev);
if(!t)return hideTip();
scheduleTip(ev.target,ev.clientX,ev.clientY,false);
});
document.addEventListener("mouseout",function(ev){
if(hit(ev))hideTip();
});
document.addEventListener("focusin",function(ev){
var t=hit(ev);
if(t)showTip(t,null,null);
});
document.addEventListener("focusout",hideTip);
document.addEventListener("keydown",function(ev){
if(ev.key==="Escape")hideTip();
});
window.addEventListener("scroll",hideTip,{passive:true});
}
return{
trend:trend,yearlyBars:yearlyBars,heatmap:heatmap,heatCell:heatCell,subscribers:subscribers,durationBars:durationBars,songYearBars:songYearBars,yearLine:yearLine,gameMonths:gameMonths,gameTreemap:gameTreemap,partnerScatter:partnerScatter,
installTooltips:installTooltips,hideTip:hideTip,num:num,hours:hours,esc:esc,ACCENT:ACCENT,};
})();
