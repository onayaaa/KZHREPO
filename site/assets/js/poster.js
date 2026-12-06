window.KZPoster = (function () {
"use strict";
var Charts = window.KZCharts;
var esc = Charts.esc;
function T(key, vars) {
return window.KZI18N ? window.KZI18N.t(key, vars) : key;
}
function section(title, meta, body) {
return '<section class="kz-poster-sec"><div class="kz-poster-sec-head"><h2>' + esc(title) + "</h2>" + (meta ? "<span>" + esc(meta) + "</span>" : "") + "</div>" + body + "</section>";
}
function factsHtml(items) {
return '<div class="kz-poster-facts">' + items.map(function (it) {
return '<div class="kz-poster-fact"><div class="kz-poster-fact-label">' + esc(it.label) + '</div><div class="kz-poster-fact-value">' + esc(it.value) + '</div><div class="kz-poster-fact-sub">' + esc(it.sub) + "</div></div>";
}).join("") + "</div>";
}
function resultsHtml(r) {
var bar = r.rows.map(function (x) {
return '<i class="kz-poster-seg-' + esc(x.key) + '" style="width:' + Number(x.pct).toFixed(2) + '%"></i>';
}).join("");
var legend = r.rows.map(function (x) {
return '<li><span class="kz-poster-swatch kz-poster-swatch--' + esc(x.key) + '"></span><span class="kz-poster-legend-label">' + esc(x.label) + '</span><span class="kz-poster-legend-count">' + esc(String(x.count)) + "</span></li>";
}).join("");
return '<div class="kz-poster-results-bar">' + bar + '</div><ul class="kz-poster-legend">' + legend + "</ul>" + (r.note ? '<p class="kz-poster-note">' + esc(r.note) + "</p>" : "");
}
function recordsHtml(r) {
return '<div class="kz-poster-records">' + r.rows.map(function (x) {
return '<div class="kz-poster-record"><span class="kz-poster-record-label">' + esc(x.label) + '</span><span class="kz-poster-record-value">' + esc(x.value) + '</span><span class="kz-poster-record-sub">' + esc(x.sub) + "</span></div>";
}).join("") + "</div>";
}
function timelineHtml(t) {
return '<ol class="kz-poster-timeline">' + t.rows.map(function (ev) {
return '<li class="kz-poster-timeline-item"><span class="kz-poster-timeline-date">' + esc(String(ev.date)).replace(/–/g, "–<wbr>") + '</span><div class="kz-poster-timeline-body"><span class="kz-poster-tag is-' + esc(ev.kind) + '">' + esc(ev.kindLabel) + '</span><span class="kz-poster-timeline-name" lang="ja">' + esc(ev.name) + "</span></div></li>";
}).join("") + "</ol>";
}
function footerHtml(lines) {
return '<footer class="kz-poster-foot">' + lines.map(function (line, idx) {
return "<p" + (idx === lines.length - 1 ? ' class="kz-poster-domain"' : "") + ">" + esc(line) + "</p>";
}).join("") + "</footer>";
}
function build(model) {
var root = document.createElement("section");
root.className = "kz-poster";
root.setAttribute("lang", model.lang === "zh" ? "zh-CN" : "ja");
root.setAttribute("aria-hidden", "true");
var html = '<header class="kz-poster-head"><div class="kz-poster-year-row"><h1 class="kz-poster-year">' + esc(model.year) +
'</h1>' + (model.period ? '<p class="kz-poster-period">' + esc(model.period) + (model.partial ? ' <span class="kz-poster-partial">' + esc(model.partial) + "</span>" : "") + "</p>" : "") +
'</div><p class="kz-poster-summary">' + esc(model.summary) + '</p><span class="kz-poster-rule" aria-hidden="true"></span></header>';
html += section(model.numbers.title, "", factsHtml(model.numbers.items));
if (model.months.rows.length) {
html += section(model.months.title, model.months.meta, '<div class="kz-poster-chart chart" id="poster-chart-months"></div>');
}
if (model.games.rows.length >= 4) {
html += section(model.games.title, model.games.meta, '<div class="kz-poster-chart kz-poster-chart--games chart" id="poster-chart-games"></div><p class="kz-poster-note">' + esc(model.games.note) + "</p>");
}
if (model.partners.rows.length >= 4) {
html += section(model.partners.title, model.partners.meta, '<div class="kz-poster-chart kz-poster-chart--scatter chart" id="poster-chart-partners"></div>' +
(model.partners.other ? '<p class="kz-poster-other">' + esc(model.partners.other) + "</p>" : "") +
'<p class="kz-poster-note">' + esc(model.partners.read) + '</p><p class="kz-poster-note">' + esc(model.partners.note) + "</p>");
}
if (model.results.rows.length) {
html += section(model.results.title, model.results.meta, resultsHtml(model.results));
}
if (model.records.rows.length) {
html += section(model.records.title, "", recordsHtml(model.records));
}
if (model.timeline.rows.length) {
html += section(model.timeline.title, model.timeline.meta, timelineHtml(model.timeline));
}
html += footerHtml(model.footer);
root.innerHTML = html;
return root;
}
function mountCharts(poster, model) {
if (!Charts) throw new Error("charts");
var monthsEl = poster.querySelector("#poster-chart-months");
if (monthsEl) {
Charts.yearLine(monthsEl, model.year, model.months.rows, { width: 476, height: 300, padB: 40, idPrefix: "poster-", static: true });
}
var gamesEl = poster.querySelector("#poster-chart-games");
if (gamesEl) {
Charts.gameTreemap(gamesEl, model.games.rows, { year: model.year, total: model.games.total, width: 476, height: 500, fontScale: 1.6, idPrefix: "poster-" });
}
var partnersEl = poster.querySelector("#poster-chart-partners");
if (partnersEl) {
Charts.partnerScatter(partnersEl, model.partners.rows, { year: model.year, width: 476, height: 540, fontScale: 2, idPrefix: "poster-", static: true, tickFont: 14, axisFont: 14, padL: 44, padT: 32, padB: 48 });
}
}
function fitHeight(poster, model) {
var max = 6800;
if (poster.offsetHeight <= max) return;
var list = poster.querySelector(".kz-poster-timeline");
if (!list) return;
var items = Array.prototype.slice.call(list.querySelectorAll(".kz-poster-timeline-item"));
var removed = 0;
while (items.length && poster.offsetHeight > max) {
items[items.length - 1].remove();
items.pop();
removed += 1;
}
if (removed) {
var note = document.createElement("p");
note.className = "kz-poster-note";
note.textContent = T("annual.exportCut", { n: removed });
list.parentNode.appendChild(note);
}
}
function render(model) {
return new Promise(function (resolve, reject) {
var stage = document.createElement("div");
stage.id = "kz-poster-stage";
stage.setAttribute("aria-hidden", "true");
stage.style.cssText = "position:fixed;left:-10000px;top:0;width:540px;pointer-events:none;z-index:-1;background:var(--bg)";
document.body.appendChild(stage);
var poster = build(model);
stage.appendChild(poster);
function cleanup() {
if (stage.parentNode) stage.parentNode.removeChild(stage);
}
try {
mountCharts(poster, model);
} catch (err) {
cleanup();
reject(err);
return;
}
var fontReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
var timeout = new Promise(function (res) { setTimeout(res, 3000); });
Promise.race([fontReady, timeout])
.then(function () {
fitHeight(poster, model);
if (!window.snapdom) throw new Error("snapdom");
return window.snapdom(poster, { scale: 2, dpr: 1, backgroundColor: model.bg, embedFonts: "auto" });
})
.then(function (result) {
return result.toBlob({ format: "png" }).then(function (blob) {
if (!blob) throw new Error("blob");
var width = poster.offsetWidth;
var height = poster.offsetHeight;
cleanup();
resolve({ blob: blob, width: width * 2, height: height * 2, warnings: result.warnings || [] });
});
})
.catch(function (err) {
cleanup();
reject(err);
});
});
}
function makeStage() {
var stage = document.createElement("div");
stage.id = "kz-poster-stage";
stage.setAttribute("aria-hidden", "true");
stage.style.cssText = "position:fixed;left:-10000px;top:0;width:540px;pointer-events:none;z-index:-1;background:var(--bg)";
document.body.appendChild(stage);
return stage;
}
function waitFonts() {
var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
var timeout = new Promise(function (res) { setTimeout(res, 3000); });
return Promise.race([ready, timeout]);
}
function snapElement(el, model) {
if (!window.snapdom) return Promise.reject(new Error("snapdom"));
return window.snapdom(el, { scale: 2, dpr: 1, backgroundColor: model.bg, embedFonts: "auto" }).then(function (result) {
return result.toBlob({ format: "png" }).then(function (blob) {
if (!blob) throw new Error("blob");
return { blob: blob, width: el.offsetWidth * 2, height: el.offsetHeight * 2, warnings: result.warnings || [] };
});
});
}
function xDomain(model) {
return '<div class="x-domain">' + esc(model.footer[model.footer.length - 1] || "kzhrepo.vercel.app") + "</div>";
}
function xFact(item) {
return '<div class="x-fact"><div class="x-fact-label">' + esc(item.label) + '</div><div class="x-fact-value">' + esc(item.value) + '</div><div class="x-fact-sub">' + esc(item.sub) + "</div></div>";
}
function xResults(model) {
var rows = model.results.rows;
var bar = rows.map(function (r) { return '<i class="x-seg-' + esc(r.key) + '" style="width:' + Number(r.pct).toFixed(2) + '%"></i>'; }).join("");
var legend = rows.map(function (r) {
return '<li><i class="x-seg-' + esc(r.key) + '"></i><span>' + esc(r.label) + '</span><b>' + esc(String(r.count)) + "</b></li>";
}).join("");
return '<div class="x-result-bar">' + bar + '</div><ul class="x-result-legend">' + legend + "</ul>";
}
function xCoverStats(model) {
var items = model.numbers.items;
var champion = model.results.rows.filter(function (r) { return r.key === "champion"; })[0];
var picks = [0, 1, 2, 4, 3];
var cells = picks.map(function (i) {
var v = String(items[i].value).replace(/[\s　]*(時間|小时)$/, "");
return '<div class="x-cover-stat"><b>' + esc(v) + '</b><span>' + esc(items[i].label) + "</span></div>";
});
if (champion) cells.push('<div class="x-cover-stat"><b>' + esc(String(champion.count)) + '</b><span>' + esc(T("annual.timeline.champion")) + "</span></div>");
return '<div class="x-cover-stats">' + cells.join("") + "</div>";
}
function xHeader(model, big) {
return '<header class="x-head"><h1 class="x-year">' + esc(model.year) + (model.partial ? ' <span>' + esc(model.partial) + "</span>" : "") + '</h1><p class="x-summary' + (big ? " x-summary--cover" : "") + '">' + esc(model.summary) + '</p><span class="x-rule"></span></header>';
}
function xCardA(model) {
var el = document.createElement("section");
el.className = "kz-xcard";
el.innerHTML = xHeader(model, false) + xCoverStats(model) + xDomain(model);
return el;
}
function xCardB(model) {
var el = document.createElement("section");
el.className = "kz-xcard";
el.innerHTML = '<h2 class="x-sec">' + esc(model.numbers.title) + '<span>' + esc(model.months.meta) + '</span></h2><div class="x-facts x-kpi6">' + model.numbers.items.map(xFact).join("") + '</div><div class="x-chart x-chart--line chart" id="kz-x-chart-line"></div>' + xDomain(model);
return el;
}
function xCardC(model) {
var el = document.createElement("section");
el.className = "kz-xcard";
el.innerHTML = '<h2 class="x-sec">' + esc(model.games.title) + '<span>' + esc(model.games.meta) + '</span></h2><div class="x-chart x-chart--tree chart" id="kz-x-chart-tree"></div>' + xResults(model) + xDomain(model);
return el;
}
function xCardD(model) {
var el = document.createElement("section");
el.className = "kz-xcard";
el.innerHTML = '<h2 class="x-sec">' + esc(model.partners.title) + '<span>' + esc(model.partners.meta) + '</span></h2><div class="x-chart x-chart--scatter chart" id="kz-x-chart-scatter"></div>' +
(model.partners.other ? '<p class="x-note">' + esc(model.partners.other) + "</p>" : "") +
'<p class="x-note">' + esc(model.partners.note) + "</p>" + xDomain(model);
return el;
}
function mountXCharts(card, model) {
var line = card.querySelector("#kz-x-chart-line");
if (line) Charts.yearLine(line, model.year, model.months.rows, { width: 476, height: 250, padB: 34, idPrefix: "kx2-", static: true });
var tree = card.querySelector("#kz-x-chart-tree");
if (tree) Charts.gameTreemap(tree, model.games.rows, { year: model.year, total: model.games.total, width: 476, height: 340, fontScale: 1.4, idPrefix: "kx3-" });
var scatter = card.querySelector("#kz-x-chart-scatter");
if (scatter) Charts.partnerScatter(scatter, model.partners.rows, { year: model.year, width: 476, height: 360, fontScale: 1.6, idPrefix: "kx4-", static: true, tickFont: 13, axisFont: 13, padL: 44, padT: 26, padB: 42 });
}
function renderX(model) {
var cards = [xCardA, xCardB, xCardC, xCardD];
var blobs = [];
var stage = makeStage();
function cleanup() {
if (stage.parentNode) stage.parentNode.removeChild(stage);
}
return waitFonts()
.then(function () {
var chain = Promise.resolve();
cards.forEach(function (buildCard, index) {
chain = chain.then(function () {
var card = buildCard(model);
stage.appendChild(card);
mountXCharts(card, model);
return snapElement(card, model).then(function (res) {
blobs.push({ blob: res.blob, index: index + 1 });
card.remove();
});
});
});
return chain;
})
.then(function () {
cleanup();
return { blobs: blobs.map(function (x) { return x.blob; }), width: 1080, height: 1350 };
})
.catch(function (err) {
cleanup();
throw err;
});
}
function buildTimelinePoster(model) {
var root = document.createElement("section");
root.className = "kz-poster kz-timeline-poster";
var meta = model.timeline.meta ? '<p class="kz-timeline-meta">' + esc(model.timeline.meta) + "</p>" : "";
root.innerHTML = '<div class="kz-timeline-head"><h1 class="kz-timeline-year">' + esc(model.year) + '</h1><div class="kz-timeline-title"><h2>' + esc(model.timeline.title) + "</h2>" + meta + "</div></div>" + timelineHtml(model.timeline) +
'<footer class="kz-poster-foot"><p>' + esc(model.footer[model.footer.length - 1] || "kzhrepo.vercel.app") + "</p></footer>";
return root;
}
function renderTimeline(model) {
var stage = makeStage();
var poster = buildTimelinePoster(model);
stage.appendChild(poster);
function cleanup() {
if (stage.parentNode) stage.parentNode.removeChild(stage);
}
return waitFonts()
.then(function () { return snapElement(poster, model); })
.then(function (res) {
cleanup();
return { blob: res.blob, width: res.width, height: res.height };
})
.catch(function (err) {
cleanup();
throw err;
});
}
function renderSet(model) {
return renderX(model).then(function (x) {
return renderTimeline(model).then(function (t) {
return { blobs: x.blobs.concat([t.blob]) };
});
});
}
return { build: build, render: render, renderX: renderX, renderTimeline: renderTimeline, renderSet: renderSet };
})();
