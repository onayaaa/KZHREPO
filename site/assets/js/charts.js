/* ==========================================================================
   葛葉 データアーカイブ — charts.js
   SVG 手描きのチャート群（外部ライブラリなし）。
   配色: DESIGN.md に合わせ、灰階 + 単一の強調色のみ（グラデーションなし）。
   ========================================================================== */
window.KZCharts = (function () {
  "use strict";

  var W = 820;

  /* 強調色は CSS のトークンから読む（site.css の :root が唯一の定義元）。 */
  function accent() {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
      if (v) return v;
    } catch (e) {}
    return "#c93150";
  }
  var ACCENT = accent();

  /* モバイルでは viewBox を画面幅に寄せて、文字が縮みすぎないようにする。 */
  function viewW(min) {
    var cw = W;
    try {
      cw = document.documentElement.clientWidth || window.innerWidth || W;
    } catch (e) {}
    return Math.max(min || 320, Math.min(W, cw - 48));
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function T(key, vars) {
    return window.KZI18N ? window.KZI18N.t(key, vars) : key;
  }

  function num(n, digits) {
    if (n == null || isNaN(n)) return "—";
    var d = digits == null ? 0 : digits;
    return Number(n).toLocaleString("ja-JP", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  }

  function hours(h) {
    if (h == null || isNaN(h)) return "—";
    var s = h >= 1000 ? num(Math.round(h)) : num(h, h < 10 ? 1 : 0);
    return s.replace(/\.0$/, "");
  }

  function monthKey(y, m) {
    return y + "-" + (m < 10 ? "0" + m : "" + m);
  }

  /* 前年比（前年が 0 / なしなら空文字）。 */
  function yoyText(cur, prev) {
    if (prev == null || !isFinite(prev) || prev <= 0) return "";
    var p = ((cur - prev) / prev) * 100;
    if (!isFinite(p) || Math.abs(p) > 999) return "";
    var s = (p >= 0 ? "+" : "-") + Math.abs(p).toFixed(1).replace(/\.0$/, "");
    return s;
  }

  /* SVG の見出し（title/desc）を aria-labelledby で関連づける。 */
  function svgHead(id, ariaKey, descKey, w, h, vars) {
    return (
      '<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-labelledby="' + id + '-title ' + id + '-desc">' +
      '<title id="' + id + '-title">' + esc(T(ariaKey, vars)) + "</title>" +
      '<desc id="' + id + '-desc">' + esc(T(descKey, vars)) + "</desc>"
    );
  }

  /* ------------------------------------------------------- 月別推移ライン */
  function trend(el, monthly, animate) {
    if (!el) return;
    if (animate && el.classList) el.classList.add("is-draw");
    else if (el.classList) el.classList.remove("is-draw");
    var rows = (monthly || []).slice().sort(function (a, b) {
      return a.y * 12 + a.m - (b.y * 12 + b.m);
    });
    if (!rows.length) return;

    var first = rows[0];
    var last = rows[rows.length - 1];
    var start = first.y * 12 + first.m;
    var end = last.y * 12 + last.m;
    var span = Math.max(1, end - start);
    var byKey = {};
    rows.forEach(function (r) {
      byKey[monthKey(r.y, r.m)] = r;
    });

    var maxH = 0;
    rows.forEach(function (r) {
      if (r.lh > maxH) maxH = r.lh;
    });
    maxH = Math.max(40, Math.ceil(maxH / 50) * 50);

    var CW = viewW(320);
    var padL = CW < 560 ? 64 : 48;
    var padR = 16;
    var padT = 16;
    var padB = 32;
    var height = 280;
    var iw = CW - padL - padR;
    var ih = height - padT - padB;

    function x(i) {
      return padL + (iw * i) / span;
    }
    function y(v) {
      return padT + ih - (ih * v) / maxH;
    }

    var pts = [];
    for (var i = 0; i <= span; i++) {
      var absM = start + i;
      var yy = Math.floor((absM - 1) / 12);
      var mm = absM - yy * 12;
      var rec = byKey[monthKey(yy, mm)];
      pts.push({ x: x(i), y: y(rec ? rec.lh : 0), rec: rec, yy: yy, mm: mm });
    }

    var line = pts
      .map(function (p, idx) {
        return (idx ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1);
      })
      .join(" ");
    var area =
      line + " L" + x(span).toFixed(1) + " " + y(0) + " L" + x(0).toFixed(1) + " " + y(0) + " Z";

    var ticks = [];
    var tickStep = maxH / 4;
    for (var t = 0; t <= 4; t++) ticks.push(Math.round(tickStep * t));

    var years = {};
    rows.forEach(function (r) {
      years[r.y] = true;
    });

    var gridSvg = ticks
      .map(function (v) {
        return (
          '<line class="grid-line" x1="' + padL + '" x2="' + (CW - padR) + '" y1="' + y(v).toFixed(1) +
          '" y2="' + y(v).toFixed(1) + '"/>' +
          '<text x="' + (padL - 8) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + num(v) + "</text>"
        );
      })
      .join("") +
      '<text class="axis-unit" x="' + padL + '" y="' + (padT - 4) + '">' + esc(T("chart.hoursUnit")) + "</text>";

    var yearKeys = Object.keys(years).sort();
    /* 手机宽度下 9 个年份标签会互相压住，只保留 4 个均匀分布的年份。 */
    var yearLabelIndexes = {};
    if (CW < 560 && yearKeys.length > 4) {
      for (var li = 0; li < 4; li++) {
        yearLabelIndexes[Math.round((li * (yearKeys.length - 1)) / 3)] = true;
      }
    } else {
      yearKeys.forEach(function (yy, i) {
        yearLabelIndexes[i] = true;
      });
    }

    var yearMarks = yearKeys
      .map(function (yy, yearIndex) {
        if (!yearLabelIndexes[yearIndex]) return "";
        var idx = parseInt(yy, 10) * 12 + 1 - start;
        if (idx < 0) {
          if (parseInt(yy, 10) !== first.y) return "";
          idx = 0;
        }
        var px = x(Math.min(idx, span));
        var nearRight = px > CW - 44;
        return (
          '<line class="grid-line" x1="' + px.toFixed(1) + '" x2="' + px.toFixed(1) + '" y1="' + padT +
          '" y2="' + (padT + ih) + '"/>' +
          '<text x="' + (nearRight ? px - 4 : px + 4).toFixed(1) + '" y="' + (height - 10) + '"' +
          (nearRight ? ' text-anchor="end"' : "") + ">" + yy + "</text>"
        );
      })
      .join("");

    var dots = pts
      .map(function (p) {
        if (!p.rec) return "";
        var lastMonth = monthKey(last.y, last.m);
        var thisMonth = monthKey(p.yy, p.mm);
        var prevRec = byKey[monthKey(p.yy - 1, p.mm)];
        var yoy = thisMonth === lastMonth ? "" : yoyText(p.rec.lh, prevRec ? prevRec.lh : null);
        var tip = T("chart.monthTip", { y: p.yy, m: p.mm, h: num(p.rec.lh, 1), n: num(p.rec.n) });
        if (yoy) tip += " ／ " + T("chart.yoyMonth", { p: yoy });
        return (
          '<a href="#/streams?y=' + p.yy + "&m=" + p.mm + '" data-act="month" data-y="' + p.yy +
          '" data-m="' + p.mm + '" tabindex="-1" aria-hidden="true">' +
          '<circle class="hit" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="9"/>' +
          '<circle class="dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3" ' +
          'data-tip="' + esc(tip) + '"><title>' + esc(tip) + "</title></circle></a>"
        );
      })
      .join("");

    /* 四半期の目盛り（ラベルは年だけにして、細い刻みで月の位置を読めるようにする）。 */
    var quarterTicks = "";
    for (var qi = 0; qi <= span; qi += 3) {
      var qpx = x(qi);
      quarterTicks +=
        '<line class="axis-tick" x1="' + qpx.toFixed(1) + '" x2="' + qpx.toFixed(1) +
        '" y1="' + (height - 10) + '" y2="' + (height - 6) + '"/>';
    }

    /* 最多月の注記（1 か所だけ）。 */
    var peak = null;
    pts.forEach(function (p) {
      if (p.rec && (!peak || p.rec.lh > peak.rec.lh)) peak = p;
    });
    var peakNote = "";
    if (peak) {
      var ptx = peak.x;
      var anchor = ptx > CW - 70 ? "end" : "start";
      var pdx = anchor === "end" ? -6 : 6;
      if (ptx < 40) {
        anchor = "start";
        pdx = 6;
      }
      peakNote =
        '<text class="callout" x="' + (ptx + pdx).toFixed(1) + '" y="' +
        Math.max(padT + 12, peak.y - 10).toFixed(1) + '" text-anchor="' + anchor + '">' +
        esc(T("chart.peak", { h: num(peak.rec.lh, 1) })) + "</text>";
    }

    el.innerHTML =
      svgHead("chart-trend", "chart.trend.aria", "chart.trend.desc", CW, height) +
      gridSvg +
      yearMarks +
      quarterTicks +
      '<path class="series-area" d="' + area + '"/>' +
      '<path class="series-line" pathLength="1" d="' + line + '"/>' +
      peakNote +
      dots +
      "</svg>";
  }

  /* --------------------------------------------------------- 年別バー */
  function yearlyBars(el, yearly, currentYear) {
    if (!el || !yearly || !yearly.length) return;
    var rows = yearly.filter(function (r) {
      return r.n;
    });
    if (!rows.length) return;
    var max = Math.max.apply(null, rows.map(function (r) { return r.h; }));
    max = Math.max(100, Math.ceil(max / 100) * 100);
    var CW = viewW(320);
    var narrow = CW < 560;
    var padT = 30;
    var padB = 34;
    var padL = 44;
    var padR = 8;
    var height = 220;
    var ih = height - padT - padB;
    var gap = narrow ? 8 : 20;
    var n = rows.length;
    /* 狭幅では viewBox を容器に合わせ、棒幅を割り付ける（年ラベルが 12px を割らないように） */
    var w = narrow ? Math.max(18, Math.floor((CW - padL - padR - gap * (n - 1)) / n)) : 64;
    var width = Math.max(CW, padL + n * (w + gap) + padR);
    var baseY = padT + ih;

    var ticks = [0, 0.25, 0.5, 0.75, 1]
      .map(function (f) {
        var v = Math.round(max * f);
        var yy = baseY - ih * f;
        return (
          '<line class="grid-line" x1="' + padL + '" x2="' + (width - padR) + '" y1="' + yy.toFixed(1) +
          '" y2="' + yy.toFixed(1) + '"/>' +
          '<text x="' + (padL - 8) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + num(v) + "</text>"
        );
      })
      .join("") +
      '<text class="axis-unit" x="' + padL + '" y="' + (padT - 16) + '">' + esc(T("chart.hoursUnit")) + "</text>";

    var bars = rows
      .map(function (r, i) {
        var h = (ih * r.h) / max;
        var bx = padL + i * (w + gap) + gap / 2;
        var by = baseY - h;
        var prev = i > 0 ? rows[i - 1] : null;
        var isLatest = i === rows.length - 1;
        var yoy = isLatest ? "" : yoyText(r.h, prev ? prev.h : null);
        var tip = T("chart.yearTip", { y: r.y, h: num(r.h, 0), lh: num(r.lh, 0), n: num(r.n) });
        if (yoy) tip += " ／ " + T("chart.yoy", { p: yoy });
        var cls = "bar" + (String(r.y) === String(currentYear) ? " is-on" : "");
        /* 狭幅では年ラベルを 1 年おきにし、12px を割らないようにする */
        var label = !narrow || r.y % 2 === 0
          ? '<text x="' + (bx + w / 2).toFixed(1) + '" y="' + (baseY + 20) + '" text-anchor="middle">' + r.y + "</text>"
          : "";
        var value = !narrow
          ? '<text class="bar-label" x="' + (bx + w / 2).toFixed(1) + '" y="' + (by - 6).toFixed(1) +
            '" text-anchor="middle">' + num(r.h) + "</text>"
          : "";
        return (
          '<a href="#/streams?y=' + r.y + '" data-act="year" data-y="' + r.y + '" aria-label="' + esc(tip) + '">' +
          '<rect class="' + cls + '" x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + w +
          '" height="' + Math.max(1, h).toFixed(1) + '" data-tip="' + esc(tip) + '"/>' +
          value +
          label +
          "</a>"
        );
      })
      .join("");

    el.innerHTML =
      svgHead("chart-yearly", "chart.yearly.aria", "chart.yearly.desc", width, height) +
      ticks +
      '<line class="axis-line" x1="' + padL + '" x2="' + (width - padR) + '" y1="' + baseY + '" y2="' + baseY + '"/>' +
      bars +
      "</svg>";
  }

  /* ------------------------------------------------------------ カレンダー */
  function heatLevel(h) {
    if (!h) return 0;
    if (h < 1) return 1;
    if (h < 2.5) return 2;
    if (h < 4.5) return 3;
    if (h < 7) return 4;
    return 5;
  }

  function heatmap(el, calendar, year) {
    if (!el) return;
    var start = new Date(Date.UTC(year, 0, 1));
    var end = new Date(Date.UTC(year, 11, 31));
    var startDow = start.getUTCDay();
    var dayMs = 86400000;
    var totalDays = Math.round((end - start) / dayMs) + 1;
    var totalCells = startDow + totalDays;
    var weeks = Math.ceil(totalCells / 7);

    var cells = "";
    var cols = "";
    var colList = [];
    var maxH = 0;
    var lastUsedWk = -1;

    for (var wkol = 0; wkol < weeks; wkol++) {
      var col = "";
      for (var d = 0; d < 7; d++) {
        var idx = wkol * 7 + d;
        if (idx < startDow || idx >= startDow + totalDays) {
          col += '<span class="heat-cell is-empty"></span>';
          continue;
        }
        var dayNo = idx - startDow + 1;
        var dt = new Date(start.getTime() + (dayNo - 1) * dayMs);
        var iso = dt.toISOString().slice(0, 10);
        var rec = calendar[iso];
        var h = rec ? rec[0] : 0;
        var n = rec ? rec[1] : 0;
        if (rec) lastUsedWk = wkol;
        if (h > maxH) maxH = h;
        var label = T("chart.dayTip", {
          y: year,
          m: dt.getUTCMonth() + 1,
          d: dt.getUTCDate(),
          h: num(h, 1),
          n: num(n),
        });
        var dayLabel = dt.getUTCDate();
        col +=
          '<span class="heat-cell" aria-hidden="true" data-l="' + heatLevel(h) + '"' +
          (rec ? ' data-tip="' + esc(label) + '" data-date="' + iso + '"' : "") +
          '><span class="sr-only">' + esc(dayLabel) + "</span></span>";
      }
      colList.push('<div class="heat-col">' + col + "</div>");
    }

    // 記録が終わる週より後ろは空列になるので落とす（月末で止まっている年の右側が
    // 空白のまま横スクロールできてしまうのを防ぐ）。
    if (lastUsedWk >= 0) weeks = Math.min(weeks, lastUsedWk + 1);
    cols = colList.slice(0, weeks).join("");

    var monthLabels = "";
    for (var mi = 0; mi < 12; mi++) {
      var firstOfMonth = new Date(Date.UTC(year, mi, 1));
      var dayIdx = Math.round((firstOfMonth - start) / dayMs) + startDow;
      var wk = Math.floor(dayIdx / 7);
      if (wk + 1 > weeks) continue;
      monthLabels += '<span style="grid-column:' + (wk + 1) + '">' + (mi + 1) + "</span>";
    }

    var dayNames = (T("weekday.list") || "").split(",");
    /* 週の行は日曜始まり。GitHub と同じく月・水・金だけラベルを置く。 */
    var dayLabels = ["", dayNames[0] || "", "", dayNames[2] || "", "", dayNames[4] || "", ""];

    el.innerHTML =
      '<p class="sr-only" id="chart-heat-title">' + esc(T("heat.aria", { y: year })) + "</p>" +
      '<p class="sr-only" id="chart-heat-desc">' + esc(T("chart.heat.desc")) + "</p>" +
      '<div class="heat-body">' +
      '<div class="heat-days" aria-hidden="true">' +
      dayLabels
        .map(function (x) {
          return "<span>" + esc(x) + "</span>";
        })
        .join("") +
      "</div>" +
      '<div class="heat-cols">' +
      '<div class="heat-months" aria-hidden="true" style="grid-template-columns:repeat(' + weeks +
      ',15px)">' + monthLabels + "</div>" +
      '<div class="heat-grid" role="img" aria-labelledby="chart-heat-title chart-heat-desc" style="grid-template-columns:repeat(' +
      weeks + ',15px)">' + cols + "</div>" +
      "</div></div>" +
      '<div class="heat-legend"><span>' + esc(T("heat.less")) + "</span>" +
      [0, 1, 2, 3, 4, 5]
        .map(function (l) {
          return (
            '<span class="sw' + (l === 0 ? " is-zero" : "") + '" style="' +
            (l === 0 ? "background:transparent" : "background:var(--heat-" + l + ")") +
            '"></span>'
          );
        })
        .join("") +
      "<span>" + esc(T("heat.more", { h: num(maxH, 1) })) + "</span></div>";
  }

  /* ------------------------------------------------- 登録者数の推移ライン */
  function subscribers(el, subs, animate) {
    if (!el) return;
    if (animate && el.classList) el.classList.add("is-draw");
    else if (el.classList) el.classList.remove("is-draw");
    if (!subs || subs.length < 2) {
      el.innerHTML = '<p class="skeleton">' + esc(T("chart.subsEmpty")) + "</p>";
      return;
    }
    var rows = subs.slice().sort(function (a, b) {
      return a.d < b.d ? -1 : 1;
    });
    var maxN = rows[rows.length - 1].n;
    var CW = viewW(320);
    var padL = CW < 560 ? 62 : 48;
    var padR = 16;
    var padT = 22;
    var padB = 28;
    var height = 220;
    var iw = CW - padL - padR;
    var ih = height - padT - padB;
    var t0 = new Date(rows[0].d).getTime();
    var t1 = new Date(rows[rows.length - 1].d).getTime();
    var span = Math.max(1, t1 - t0);

    var pts = rows.map(function (r) {
      var t = new Date(r.d).getTime();
      return {
        x: padL + (iw * (t - t0)) / span,
        y: padT + ih - (ih * r.n) / maxN,
        r: r,
      };
    });

    var line = pts
      .map(function (p, i) {
        return (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1);
      })
      .join(" ");

    var ticks = [0, 0.25, 0.5, 0.75, 1]
      .map(function (f) {
        var v = maxN * f;
        var txt =
          v >= 1000000 ? (v / 1000000).toFixed(2) + "M" : v >= 1000 ? Math.round(v / 1000) + "k" : Math.round(v);
        return (
          '<text x="' + (padL - 8) + '" y="' + (padT + ih - ih * f + 4).toFixed(1) + '" text-anchor="end">' + txt + "</text>" +
          '<line class="grid-line" x1="' + padL + '" x2="' + (CW - padR) + '" y1="' + (padT + ih - ih * f).toFixed(1) +
          '" y2="' + (padT + ih - ih * f).toFixed(1) + '"/>'
        );
      })
      .join("");

    var MARKS = [500000, 1000000, 1500000, 2000000];
    var marks = "";
    MARKS.forEach(function (M) {
      var hit = null;
      for (var i = 0; i < pts.length; i++) {
        if (pts[i].r.n >= M) {
          hit = pts[i];
          break;
        }
      }
      if (!hit) return;
      var label = M / 10000 + "万";
      var date = String(hit.r.d).slice(0, 7);
      marks +=
        '<g class="milestone" aria-hidden="true">' +
        '<line class="milestone-line" x1="' + hit.x.toFixed(1) + '" x2="' + hit.x.toFixed(1) +
        '" y1="' + (padT + ih) + '" y2="' + hit.y.toFixed(1) + '"/>' +
        '<circle class="milestone-dot" cx="' + hit.x.toFixed(1) + '" cy="' + hit.y.toFixed(1) + '" r="3"/>' +
        '<text class="milestone-value" x="' + hit.x.toFixed(1) + '" y="' +
        Math.max(padT - 6, hit.y - 10).toFixed(1) + '" text-anchor="middle">' + label + "</text>" +
        '<text class="milestone-date" x="' + hit.x.toFixed(1) + '" y="' +
        Math.min(padT + ih - 4, hit.y + 18).toFixed(1) + '" text-anchor="middle">' + date + "</text>" +
        "</g>";
    });

    var xLabels = "";
    var xIdx = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
    xIdx.forEach(function (idx, k) {
      var p = pts[idx];
      if (!p) return;
      var anchor = k === 0 ? "start" : k === 2 ? "end" : "middle";
      xLabels +=
        '<text x="' + p.x.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="' + anchor + '">' +
        esc(String(p.r.d).slice(0, 4)) + "</text>";
    });

    el.innerHTML =
      svgHead("chart-subs", "chart.subs.aria", "chart.subs.desc", CW, height) +
      '<text class="axis-unit" x="8" y="12">' + esc(T("unit.people")) + "</text>" +
      ticks +
      xLabels +
      '<path class="series-line" pathLength="1" d="' + line + '" style="stroke-width:1.5"/>' +
      marks +
      '<g class="sub-hover" aria-hidden="true">' +
      '<line class="hover-line" x1="0" x2="0" y1="' + padT + '" y2="' + (padT + ih) + '"/>' +
      '<circle class="hover-dot" r="4" cx="0" cy="0"/>' +
      "</g>" +
      '<rect class="hover-layer" x="' + padL + '" y="' + padT + '" width="' + iw + '" height="' + ih +
      '" fill="transparent" pointer-events="all"/>' +
      "</svg>";

    var svg = el.querySelector ? el.querySelector("svg") : null;
    var layer = svg && svg.querySelector(".hover-layer");
    var hl = svg && svg.querySelector(".hover-line");
    var hd = svg && svg.querySelector(".hover-dot");

    function move(ev) {
      if (!svg || !hl || !hd) return;
      // 文書レベルのツールチップ監視に潰されないよう、ここで止める
      if (ev.stopPropagation) ev.stopPropagation();
      var box = svg.getBoundingClientRect();
      if (!box.width) return;
      var x = (ev.clientX - box.left) * (CW / box.width);
      var best = pts[0];
      var bd = Infinity;
      pts.forEach(function (p) {
        var d = Math.abs(p.x - x);
        if (d < bd) {
          bd = d;
          best = p;
        }
      });
      hl.setAttribute("x1", best.x.toFixed(1));
      hl.setAttribute("x2", best.x.toFixed(1));
      hl.style.opacity = 1;
      hd.setAttribute("cx", best.x.toFixed(1));
      hd.setAttribute("cy", best.y.toFixed(1));
      hd.style.opacity = 1;
      showText(T("chart.subsTip", { d: best.r.d, n: num(best.r.n) }), ev.clientX, ev.clientY);
    }

    function leave() {
      if (hl) hl.style.opacity = 0;
      if (hd) hd.style.opacity = 0;
      hideTip();
    }

    if (layer) {
      layer.addEventListener("mousemove", move);
      layer.addEventListener("mouseleave", leave);
      layer.addEventListener(
        "touchstart",
        function (ev) {
          var t = ev.touches && ev.touches[0];
          if (t) move({ clientX: t.clientX, clientY: t.clientY });
        },
        { passive: true }
      );
      layer.addEventListener("touchend", leave);
    }
  }

  /* 歌の年別歌唱数（カバー＝下、オリジナル＝上の積み上げ） */
  function songYearBars(el, rows) {
    if (!el || !rows || !rows.length) return;
    var CW = viewW(320);
    var narrow = CW < 560;
    var padT = 30;
    var padB = 34;
    var padL = 44;
    var padR = 8;
    var height = 220;
    var ih = height - padT - padB;
    var baseY = padT + ih;
    var totals = rows.map(function (r) {
      return r.cover + r.original;
    });
    var max = Math.max.apply(null, totals);
    max = Math.max(10, Math.ceil(max / 10) * 10);
    var n = rows.length;
    var gap = narrow ? 8 : 20;
    var w = narrow ? Math.max(18, Math.floor((CW - padL - padR - gap * (n - 1)) / n)) : 56;
    var width = Math.max(CW, padL + n * (w + gap) + padR);

    var ticks = [0, 0.5, 1]
      .map(function (f) {
        var v = Math.round(max * f);
        var yy = baseY - ih * f;
        return (
          '<line class="grid-line" x1="' + padL + '" x2="' + (width - padR) + '" y1="' + yy.toFixed(1) +
          '" y2="' + yy.toFixed(1) + '"/>' +
          '<text x="' + (padL - 8) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + num(v) + "</text>"
        );
      })
      .join("") +
      '<text class="axis-unit" x="' + padL + '" y="' + (padT - 16) + '">' + esc(T("unit.times")) + "</text>";

    var bars = rows
      .map(function (r, i) {
        var coverH = (ih * r.cover) / max;
        var origH = (ih * r.original) / max;
        var bx = padL + i * (w + gap) + gap / 2;
        var coverY = baseY - coverH;
        var origY = coverY - origH;
        var tip = T("chart.songYearsTip", { y: r.y, o: num(r.original), c: num(r.cover) });
        var label =
          !narrow || r.y % 2 === 0
            ? '<text x="' + (bx + w / 2).toFixed(1) + '" y="' + (baseY + 20) + '" text-anchor="middle">' +
              r.y + "</text>"
            : "";
        var value = !narrow
          ? '<text class="bar-label" x="' + (bx + w / 2).toFixed(1) + '" y="' + (Math.min(coverY, origY) - 6).toFixed(1) +
            '" text-anchor="middle">' + num(totals[i]) + "</text>"
          : "";
        return (
          '<g class="bar-hit" tabindex="0" role="img" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '">' +
          '<rect class="bar bar-cover" x="' + bx.toFixed(1) + '" y="' + coverY.toFixed(1) + '" width="' + w +
          '" height="' + Math.max(0, coverH).toFixed(1) + '"/>' +
          '<rect class="bar bar-original" x="' + bx.toFixed(1) + '" y="' + origY.toFixed(1) + '" width="' + w +
          '" height="' + Math.max(0, origH).toFixed(1) + '"/>' +
          value +
          label +
          "</g>"
        );
      })
      .join("");

    el.innerHTML =
      svgHead("chart-song-years", "chart.songYears.aria", "chart.songYears.desc", width, height) +
      ticks +
      '<line class="axis-line" x1="' + padL + '" x2="' + (width - padR) + '" y1="' + baseY + '" y2="' + baseY + '"/>' +
      bars +
      "</svg>" +
      '<div class="chart-legend">' +
      '<span class="sw sw-cover"></span><span>' + esc(T("song.cover")) + "</span>" +
      '<span class="sw sw-original"></span><span>' + esc(T("song.original")) + "</span></div>";
  }

  /* ------------------------------------------------- 単純な棒グラフ（共通） */
  function simpleBars(el, cfg) {
    if (!el) return;
    var rows = cfg.rows || [];
    var CW = viewW(320);
    var narrow = CW < 560;
    var padT = 30;
    var padB = 34;
    var padL = 44;
    var padR = 8;
    var height = 220;
    var ih = height - padT - padB;
    var max = 1;
    rows.forEach(function (r) {
      if (r.value > max) max = r.value;
    });
    var step = cfg.step || 100;
    max = Math.max(step, Math.ceil(max / step) * step);
    var n = rows.length;
    var gap = narrow ? 6 : 16;
    var w = Math.max(14, Math.floor((CW - padL - padR - gap * (n - 1)) / n));
    var width = Math.max(CW, padL + n * (w + gap) + padR);
    var baseY = padT + ih;

    var ticks = [0, 0.5, 1]
      .map(function (f) {
        var v = Math.round(max * f);
        var yy = baseY - ih * f;
        return (
          '<line class="grid-line" x1="' + padL + '" x2="' + (width - padR) + '" y1="' + yy.toFixed(1) +
          '" y2="' + yy.toFixed(1) + '"/>' +
          '<text x="' + (padL - 8) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + num(v) + "</text>"
        );
      })
      .join("");

    var bars = rows
      .map(function (r, i) {
        var h = (ih * r.value) / max;
        var bx = padL + i * (w + gap) + gap / 2;
        var by = baseY - h;
        var label =
          !narrow || !cfg.labelEvery || i % cfg.labelEvery === 0
            ? '<text x="' + (bx + w / 2).toFixed(1) + '" y="' + (baseY + 20) + '" text-anchor="middle">' +
              esc(r.label) + "</text>"
            : "";
        var value = !narrow
          ? '<text class="bar-label" x="' + (bx + w / 2).toFixed(1) + '" y="' + (by - 6).toFixed(1) +
            '" text-anchor="middle">' + num(r.value) + "</text>"
          : "";
        return (
          '<g class="bar-hit" tabindex="0" role="img" aria-label="' + esc(r.tip) + '" data-tip="' + esc(r.tip) + '">' +
          '<rect class="bar" x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + w +
          '" height="' + Math.max(1, h).toFixed(1) + '"/>' +
          value +
          label +
          "</g>"
        );
      })
      .join("");

    el.innerHTML =
      svgHead(cfg.id, cfg.ariaKey, cfg.descKey, width, height) +
      ticks +
      '<text class="axis-unit" x="' + padL + '" y="' + (padT - 16) + '">' + esc(cfg.unit) + "</text>" +
      '<line class="axis-line" x1="' + padL + '" x2="' + (width - padR) + '" y1="' + baseY + '" y2="' + baseY + '"/>' +
      bars +
      "</svg>";
  }

  /* 配信の長さ（8 区分のヒストグラム）。 */
  function durationBars(el, durations) {
    if (!el || !durations || !durations.length) return;
    var labels = (T("duration.bins") || "").split(",");
    var rows = durations.map(function (d, i) {
      var label = labels[i] || d.b;
      return {
        label: label,
        value: d.n,
        tip: T("chart.durationTip", { b: label, n: num(d.n), h: num(d.h, 1) }),
      };
    });
    simpleBars(el, {
      id: "chart-duration",
      ariaKey: "chart.duration.aria",
      descKey: "chart.duration.desc",
      rows: rows,
      unit: T("unit.streams"),
      step: 100,
      labelEvery: 2,
    });
  }

  /* ------------------------------------------------------- 年別の月次折れ線 */
  function yearLine(el, year, months) {
    if (!el) return;
    if (!months || !months.length) {
      el.innerHTML = "";
      return;
    }
    var rows = months.slice().sort(function (a, b) { return a.m - b.m; });
    var firstM = rows[0].m;
    var lastM = rows[rows.length - 1].m;
    var byM = {};
    rows.forEach(function (r) { byM[r.m] = r; });
    var maxH = 0;
    rows.forEach(function (r) { if ((r.lh || 0) > maxH) maxH = r.lh || 0; });
    maxH = Math.max(100, Math.ceil(maxH / 100) * 100);

    var CW = viewW(320);
    var narrow = CW < 560;
    var padL = narrow ? 52 : 48;
    var padR = 16;
    var padT = 24;
    var padB = 34;
    var height = 280;
    var iw = CW - padL - padR;
    var ih = height - padT - padB;
    function x(m) { return padL + (iw * (m - 1)) / 11; }
    function y(v) { return padT + ih - (ih * v) / maxH; }

    var pts = [];
    for (var m = firstM; m <= lastM; m++) {
      var rec = byM[m] || null;
      var v = rec ? rec.lh || 0 : 0;
      pts.push({ m: m, v: v, rec: rec, x: x(m), y: y(v) });
    }
    var line = pts
      .map(function (p, i) {
        return (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1);
      })
      .join(" ");
    var area =
      line + " L" + x(lastM).toFixed(1) + " " + y(0).toFixed(1) +
      " L" + x(firstM).toFixed(1) + " " + y(0).toFixed(1) + " Z";

    var ticks = [];
    for (var t = 0; t <= 4; t++) {
      var tv = Math.round((maxH * t) / 4);
      var ty = y(tv);
      ticks.push(
        '<line class="grid-line" x1="' + padL + '" x2="' + (CW - padR) + '" y1="' + ty.toFixed(1) +
        '" y2="' + ty.toFixed(1) + '"/>' +
        '<text x="' + (padL - 8) + '" y="' + (ty + 4).toFixed(1) + '" text-anchor="end">' + num(tv) + "</text>"
      );
    }
    var monthLabels = "";
    for (var mm = 1; mm <= 12; mm++) {
      if (narrow && mm % 2 === 0) continue;
      monthLabels +=
        '<text x="' + x(mm).toFixed(1) + '" y="' + (height - 10) + '" text-anchor="middle">' +
        esc(T("filter.monthValue", { m: mm })) + "</text>";
    }

    var peak = rows.slice().sort(function (a, b) { return (b.lh || 0) - (a.lh || 0); })[0];
    var dots = pts
      .map(function (p) {
        if (!p.rec) return "";
        var tip = T("chart.annual.monthTip", {
          y: year,
          m: p.m,
          h: num(p.rec.lh, 1),
          n: num(p.rec.n),
        });
        return (
          '<a href="#/streams?y=' + encodeURIComponent(year) + "&m=" + p.m + '" data-act="month" data-y="' +
          esc(year) + '" data-m="' + p.m + '" tabindex="-1" aria-hidden="true">' +
          '<circle class="hit" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="9"/>' +
          '<circle class="dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3" data-tip="' +
          esc(tip) + '"><title>' + esc(tip) + "</title></circle></a>"
        );
      })
      .join("");

    var peakNote = "";
    if (peak) {
      var px = x(peak.m);
      var py = y(peak.lh || 0);
      var anchor = px > CW - 80 ? "end" : "start";
      var dx = anchor === "end" ? -6 : 6;
      var peakTip = T("chart.yearPeak", { m: peak.m, h: num(peak.lh, 1) });
      peakNote =
        '<text class="callout" x="' + (px + dx).toFixed(1) + '" y="' +
        Math.max(padT + 12, py - 10).toFixed(1) + '" text-anchor="' + anchor + '">' + esc(peakTip) + "</text>" +
        '<circle class="year-peak-dot" cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4" data-tip="' +
        esc(peakTip) + '"><title>' + esc(peakTip) + "</title></circle>";
    }

    el.innerHTML =
      svgHead("chart-annual", "chart.annual.aria", "chart.annual.desc", CW, height, {
        y: year,
        m: peak ? peak.m : "—",
        h: peak ? num(peak.lh, 1) : "0",
        max: num(maxH),
      }) +
      ticks +
      '<text class="axis-unit" x="' + padL + '" y="' + (padT - 16) + '">' + esc(T("chart.hoursUnit")) + "</text>" +
      '<line class="axis-line" x1="' + padL + '" x2="' + (CW - padR) + '" y1="' + y(0).toFixed(1) +
      '" y2="' + y(0).toFixed(1) + '"/>' +
      monthLabels +
      '<path class="series-area" d="' + area + '"/>' +
      '<path class="series-line" pathLength="1" d="' + line + '"/>' +
      peakNote +
      dots +
      "</svg>";
  }

  /* ------------------------------------------------------- ゲーム別ツリーマップ */
  function treemapWorst(row, side, scale) {
    var sum = 0;
    var max = 0;
    var min = Infinity;
    row.forEach(function (it) {
      var a = it.value * scale;
      sum += a;
      if (a > max) max = a;
      if (a < min) min = a;
    });
    if (!sum || !min) return Infinity;
    var s2 = sum * sum;
    var side2 = side * side;
    return Math.max((side2 * max) / s2, s2 / (side2 * min));
  }

  function treemapRow(row, rect, scale) {
    var cells = [];
    var sum = 0;
    row.forEach(function (it) { sum += it.value; });
    var side = Math.min(rect.w, rect.h);
    if (!side || !sum) return { cells: cells, rect: rect };
    var thick = (sum * scale) / side;
    if (rect.w >= rect.h) {
      var yy = rect.y;
      row.forEach(function (it) {
        var h = (it.value * scale) / thick;
        cells.push({ item: it, x: rect.x, y: yy, w: thick, h: h });
        yy += h;
      });
      return {
        cells: cells,
        rect: { x: rect.x + thick, y: rect.y, w: rect.w - thick, h: rect.h },
      };
    }
    var xx = rect.x;
    row.forEach(function (it) {
      var w = (it.value * scale) / thick;
      cells.push({ item: it, x: xx, y: rect.y, w: w, h: thick });
      xx += w;
    });
    return {
      cells: cells,
      rect: { x: rect.x, y: rect.y + thick, w: rect.w, h: rect.h - thick },
    };
  }

  function treemapLayout(items, x, y, w, h) {
    var total = 0;
    items.forEach(function (it) { total += it.value; });
    if (!total) return [];
    var scale = (w * h) / total;
    var rect = { x: x, y: y, w: w, h: h };
    var out = [];
    var row = [];
    var i = 0;
    while (i < items.length) {
      var side = Math.min(rect.w, rect.h);
      var candidate = row.concat([items[i]]);
      if (!row.length || treemapWorst(candidate, side, scale) <= treemapWorst(row, side, scale)) {
        row = candidate;
        i += 1;
      } else {
        var laid = treemapRow(row, rect, scale);
        out = out.concat(laid.cells);
        rect = laid.rect;
        row = [];
      }
    }
    if (row.length) {
      var last = treemapRow(row, rect, scale);
      out = out.concat(last.cells);
    }
    return out;
  }

  function isWideChar(ch) {
    var c = ch.charCodeAt(0);
    return c >= 0x2e80 && c <= 0xffef;
  }

  function wrapText(text, maxWidth, fontSize, maxLines) {
    var s = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
    var tokens = s.match(/[A-Za-z0-9'’&+./:_-]+|\s+|[\s\S]/g) || [];
    var lines = [];
    var line = "";
    var width = 0;
    function tokenWidth(tok) {
      var w = 0;
      for (var j = 0; j < tok.length; j++) {
        w += isWideChar(tok.charAt(j)) ? fontSize : fontSize * 0.6;
      }
      return w;
    }
    function pushLine() {
      if (!line) return;
      lines.push(line.replace(/\s+$/, ""));
      line = "";
      width = 0;
    }
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (/^\s+$/.test(tok)) {
        if (line && width + fontSize * 0.3 <= maxWidth) {
          line += " ";
          width += fontSize * 0.3;
        }
        continue;
      }
      var tw = tokenWidth(tok);
      if (line && width + tw > maxWidth) {
        pushLine();
        if (lines.length >= maxLines) break;
      }
      if (tw > maxWidth) {
        for (var j = 0; j < tok.length; j++) {
          var ch = tok.charAt(j);
          var cw = isWideChar(ch) ? fontSize : fontSize * 0.6;
          if (line && width + cw > maxWidth) {
            pushLine();
            if (lines.length >= maxLines) break;
          }
          line += ch;
          width += cw;
        }
        if (lines.length >= maxLines) break;
      } else {
        line += tok;
        width += tw;
      }
      if (lines.length >= maxLines) break;
    }
    if (line && lines.length < maxLines) pushLine();
    var totalChars = s.replace(/\s/g, "").length;
    var usedChars = lines.join("").replace(/\s/g, "").length;
    if (usedChars < totalChars && lines.length) {
      var last = lines[lines.length - 1];
      lines[lines.length - 1] = (last.length > 1 ? last.slice(0, -1) : "") + "…";
    }
    return lines;
  }

  function gameTreemap(el, cells, opts) {
    if (!el) return;
    var list = (cells || [])
      .filter(function (c) { return c && c.hours > 0; })
      .map(function (c) { return { cell: c, value: c.hours }; })
      .sort(function (a, b) { return b.value - a.value; });
    if (list.length < 4) {
      el.innerHTML = "";
      return;
    }
    var total = 0;
    list.forEach(function (it) { total += it.value; });
    var games = [];
    var other = null;
    list.forEach(function (it) {
      if (it.cell.type === "other") other = it;
      else games.push(it);
    });
    var focus = games.length ? games[0].cell : null;

    var W = 640;
    var H = 360;
    var laid = [];
    if (other) {
      var otherW = (other.value / total) * W;
      var leftW = W - otherW;
      laid = treemapLayout(games, 0, 0, leftW, H);
      laid.push({ item: other, x: leftW, y: 0, w: otherW, h: H });
    } else {
      laid = treemapLayout(games, 0, 0, W, H);
    }

    var topGame = games.length ? games[0].cell : other ? other.cell : list[0].cell;
    var topShare = games.length ? (games[0].value / total) * 100 : other ? (other.value / total) * 100 : 0;
    var otherShare = other ? (other.value / total) * 100 : 0;
    var rects = "";
    var labels = "";
    laid.forEach(function (item, idx) {
      var c = item.item.cell;
      var x = item.x + 0.5;
      var y = item.y + 0.5;
      var w = Math.max(1, item.w - 1);
      var h = Math.max(1, item.h - 1);
      var share = (item.item.value / total) * 100;
      var tipName = c.sub ? c.fullName + "（" + c.sub + "）" : c.fullName;
      var tip = T("chart.gamesTip", {
        name: tipName,
        h: num(item.item.value, 1),
        share: share.toFixed(1),
      });
      var cls = "tm-cell";
      if (c === focus) cls += " tm-focal";
      else if (c.type === "other") cls += " tm-other";
      else cls += " tm-r" + Math.min(idx, 6);
      rects +=
        '<rect class="' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' +
        w.toFixed(1) + '" height="' + h.toFixed(1) + '" data-share="' + share.toFixed(2) +
        '" data-tip="' + esc(tip) + '"><title>' + esc(tip) + "</title></rect>";

      var nameSize = w >= 180 && h >= 120 ? 14 : w >= 110 && h >= 76 ? 13 : w >= 72 && h >= 64 ? 12 : w >= 72 && h >= 58 ? 11 : w >= 52 && h >= 34 ? 10 : 0;
      if (nameSize) {
        var lineH = Math.round(nameSize * 1.3);
        var maxLines = Math.max(1, Math.min(4, Math.floor((h - 18) / lineH)));
        var lines = wrapText(c.name, w - 16, nameSize, maxLines);
        var startY = y + 8 + nameSize;
        var li;
        for (li = 0; li < lines.length; li++) {
          labels +=
            '<text class="tm-name" x="' + (x + 8) + '" y="' + (startY + li * lineH) +
            '" style="font-size:' + nameSize + 'px">' + esc(lines[li]) + "</text>";
        }
        var valY = startY + (lines.length - 1) * lineH + lineH;
        if (valY + 10 <= y + h) {
          labels +=
            '<text class="tm-val" x="' + (x + 8) + '" y="' + valY + '" style="font-size:9px">' +
            esc(num(item.item.value, 1) + " " + T("unit.hours")) + " · " + share.toFixed(1) + "%</text>";
          if (c.type === "other" && c.sub && valY + 24 <= y + h) {
            var subLines = wrapText(c.sub, w - 16, 9, 2);
            var si;
            for (si = 0; si < subLines.length; si++) {
              labels +=
                '<text class="tm-sub" x="' + (x + 8) + '" y="' + (valY + 12 + si * 11) +
                '" style="font-size:9px">' + esc(subLines[si]) + "</text>";
            }
          }
        }
      }
    });

    el.innerHTML =
      svgHead("chart-games", "chart.games.aria", "chart.games.desc", W, H, {
        y: (opts && opts.year) || "",
        name: topGame.fullName,
        share: topShare.toFixed(1),
        otherShare: otherShare.toFixed(1),
      }) +
      rects +
      labels +
      "</svg>";
  }

  /* ------------------------------------------------ コラボ相手の散布図 */
  function partnerScatter(el, items, opts) {
    if (!el) return;
    var rows = (items || [])
      .filter(function (p) { return p && p.name; })
      .slice()
      .sort(function (a, b) {
        return b.hours - a.hours || b.streams - a.streams || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      })
      .slice(0, 10);
    if (rows.length < 4) {
      el.innerHTML = "";
      return;
    }

    var maxStreams = 0;
    var maxHours = 0;
    rows.forEach(function (p) {
      if (p.streams > maxStreams) maxStreams = p.streams;
      if (p.hours > maxHours) maxHours = p.hours;
    });
    var maxX = Math.max(20, Math.ceil(maxStreams / 20) * 20);
    var maxY = Math.max(100, Math.ceil(maxHours / 100) * 100);

    var W = 640;
    var H = 360;
    var padL = 56;
    var padR = 16;
    var padT = 24;
    var padB = 44;
    var iw = W - padL - padR;
    var ih = H - padT - padB;
    var base = padT + ih;
    function sx(v) { return padL + (v / maxX) * iw; }
    function sy(v) { return padT + ih - (v / maxY) * ih; }
    function textWidth(text, size) {
      var width = 0;
      for (var i = 0; i < text.length; i++) {
        width += isWideChar(text.charAt(i)) ? size : size * 0.6;
      }
      return width;
    }
    function overlaps(a, b) {
      return (
        a.x < b.x + b.w &&
        b.x < a.x + a.w &&
        a.y < b.y + b.h &&
        b.y < a.y + a.h
      );
    }
    function segCircleHit(x1, y1, x2, y2, cx, cy, radius) {
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len2 = dx * dx + dy * dy;
      var t = len2 ? ((cx - x1) * dx + (cy - y1) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      var px = x1 + t * dx - cx;
      var py = y1 + t * dy - cy;
      return px * px + py * py <= radius * radius;
    }
    function segRectHit(x1, y1, x2, y2, rect) {
      var minX = rect.x - 1;
      var maxX = rect.x + rect.w + 1;
      var minY = rect.y - 1;
      var maxY = rect.y + rect.h + 1;
      var dx = x2 - x1;
      var dy = y2 - y1;
      var p = [-dx, dx, -dy, dy];
      var q = [x1 - minX, maxX - x1, y1 - minY, maxY - y1];
      var u1 = 0;
      var u2 = 1;
      for (var i = 0; i < 4; i++) {
        if (p[i] === 0) {
          if (q[i] < 0) return false;
        } else {
          var r = q[i] / p[i];
          if (p[i] < 0) {
            if (r > u2) return false;
            if (r > u1) u1 = r;
          } else {
            if (r < u1) return false;
            if (r < u2) u2 = r;
          }
        }
      }
      return true;
    }

    var grid = "";
    for (var t = 0; t <= 4; t++) {
      var xv = Math.round((maxX * t) / 4);
      var xp = sx(xv);
      grid +=
        '<line class="grid-line" x1="' + xp.toFixed(1) + '" x2="' + xp.toFixed(1) + '" y1="' + padT +
        '" y2="' + base + '"/>' +
        '<text x="' + xp.toFixed(1) + '" y="' + (base + 18) + '" text-anchor="middle">' + num(xv) + "</text>";
      var yv = Math.round((maxY * t) / 4);
      var yp = sy(yv);
      grid +=
        '<line class="grid-line" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yp.toFixed(1) +
        '" y2="' + yp.toFixed(1) + '"/>' +
        '<text x="' + (padL - 8) + '" y="' + (yp + 4).toFixed(1) + '" text-anchor="end">' + num(yv) + "</text>";
    }

    var points = "";
    var occupied = [];
    var anchors = [];
    rows.forEach(function (p, i) {
      var cx = sx(p.streams);
      var cy = sy(p.hours);
      var focal = i === 0;
      var r = focal ? 6 : 5;
      anchors.push({ p: p, cx: cx, cy: cy, r: r, focal: focal });
      var tip = T("chart.partnersTip", {
        name: p.name,
        streams: num(p.streams),
        hours: num(p.hours, 1),
      });
      points +=
        '<circle class="scatter-mask" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (r + 1) + '"/>' +
        '<circle class="scatter-point' + (focal ? " is-focal" : "") + '" cx="' + cx.toFixed(1) + '" cy="' +
        cy.toFixed(1) + '" r="' + r + '" data-x="' + p.streams + '" data-y="' + p.hours +
        '" data-tip="' + esc(tip) + '"><title>' + esc(tip) + "</title></circle>";
      occupied.push({ x: cx - r - 2, y: cy - r - 2, w: (r + 2) * 2, h: (r + 2) * 2 });
    });

    var labelParts = "";
    var leaderParts = "";
    var labelRects = [];
    var placedLabels = [];
    anchors
      .slice()
      .sort(function (a, b) { return a.cy - b.cy || a.cx - b.cx; })
      .forEach(function (a) {
        var chosen = null;
        for (var attempt = 0; attempt < 2 && !chosen; attempt++) {
          var size = attempt === 0 ? 9 : 8;
          var tw = textWidth(a.p.name, size) + 6;
          var th = 12;
          var cands = [];
          var dirs = [
            [1, 0], [-1, 0], [0, -1], [0, 1],
            [1, -1], [-1, -1], [1, 1], [-1, 1],
          ];
          var radii = [6, 18, 30, 44, 58, 72];
          dirs.forEach(function (dir) {
            radii.forEach(function (rad) {
              var px = a.cx + dir[0] * (a.r + rad);
              var py = a.cy + dir[1] * (a.r + rad);
              if (dir[0] > 0) px -= 0;
              else if (dir[0] < 0) px -= tw;
              else px -= tw / 2;
              if (dir[1] > 0) py -= 0;
              else if (dir[1] < 0) py -= th;
              else py -= th / 2;
              cands.push({ x: px, y: py });
            });
          });
          for (var ci = 0; ci < cands.length; ci++) {
            var c = { x: cands[ci].x, y: cands[ci].y, w: tw, h: th };
            if (
              c.x < padL || c.x + c.w > W - padR ||
              c.y < padT || c.y + c.h > base
            ) continue;
            var hit = false;
            for (var oi = 0; oi < occupied.length; oi++) {
              if (overlaps(c, occupied[oi])) { hit = true; break; }
            }
            if (!hit) {
              chosen = { x: c.x, y: c.y, w: c.w, h: c.h, size: size };
              break;
            }
          }
        }
        if (!chosen) {
          var fw = textWidth(a.p.name, 8) + 6;
          chosen = {
            x: Math.max(padL, Math.min(W - padR - fw, a.cx + a.r + 6)),
            y: Math.max(padT, Math.min(base - 12, a.cy - 6)),
            w: fw,
            h: 12,
            size: 8,
          };
        }
        occupied.push({ x: chosen.x, y: chosen.y, w: chosen.w, h: chosen.h });
        labelRects.push({ x: chosen.x, y: chosen.y, w: chosen.w, h: chosen.h });
        placedLabels.push({ a: a, chosen: chosen, index: labelRects.length - 1 });
        labelParts +=
          '<rect class="scatter-label-mask" x="' + chosen.x.toFixed(1) + '" y="' + chosen.y.toFixed(1) +
          '" width="' + chosen.w.toFixed(1) + '" height="' + chosen.h + '"/>' +
          '<text class="scatter-label" x="' + (chosen.x + 3).toFixed(1) + '" y="' +
          (chosen.y + chosen.size + 1).toFixed(1) + '" style="font-size:' + chosen.size + 'px">' +
          esc(a.p.name) + "</text>";
      });

    placedLabels.forEach(function (item) {
      var a = item.a;
      var chosen = item.chosen;
      var nx = Math.max(chosen.x, Math.min(a.cx, chosen.x + chosen.w));
      var ny = Math.max(chosen.y, Math.min(a.cy, chosen.y + chosen.h));
      var dx = nx - a.cx;
      var dy = ny - a.cy;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var sx = a.cx + (dx / len) * (a.r + 1);
      var sy = a.cy + (dy / len) * (a.r + 1);
      var lineHit = false;
      for (var ai = 0; ai < anchors.length; ai++) {
        var other = anchors[ai];
        if (other === a) continue;
        if (segCircleHit(sx, sy, nx, ny, other.cx, other.cy, other.r + 2)) {
          lineHit = true;
          break;
        }
      }
      if (!lineHit) {
        for (var li = 0; li < labelRects.length; li++) {
          if (li === item.index) continue;
          if (segRectHit(sx, sy, nx, ny, labelRects[li])) {
            lineHit = true;
            break;
          }
        }
      }
      if (!lineHit) {
        leaderParts +=
          '<line class="scatter-leader" x1="' + sx.toFixed(1) + '" y1="' + sy.toFixed(1) +
          '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '"/>';
      }
    });

    el.innerHTML =
      svgHead("chart-partners", "chart.partners.aria", "chart.partners.desc", W, H, {
        y: (opts && opts.year) || "",
        name: rows[0].name,
        hours: num(rows[0].hours, 1),
      }) +
      grid +
      '<line class="axis-line" x1="' + padL + '" x2="' + padL + '" y1="' + padT + '" y2="' + base + '"/>' +
      '<line class="axis-line" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + base + '" y2="' + base + '"/>' +
      '<text class="axis-unit" x="' + padL + '" y="' + (padT - 10) + '">' + esc(T("chart.partners.y")) + "</text>" +
      '<text class="axis-unit" x="' + (padL + iw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' +
      esc(T("chart.partners.x")) + "</text>" +
      points +
      leaderParts +
      labelParts +
      "</svg>";
  }

  /* ------------------------------------------------------------ tooltip */
  function tipEl() {
    return document.getElementById("tooltip");
  }

  function showText(text, clientX, clientY) {
    var box = tipEl();
    if (!box || !text) return;
    box.textContent = text;
    box.classList.add("is-on");
    box.style.left = Math.round(clientX) + "px";
    box.style.top = Math.round(clientY) + "px";
  }

  function showTip(target, clientX, clientY) {
    var box = tipEl();
    var text = target.getAttribute("data-tip");
    if (!box || !text) return;
    box.textContent = text;
    box.classList.add("is-on");
    var x = clientX;
    var y = clientY;
    if (x == null) {
      var r = target.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top - 6;
    }
    box.style.left = Math.round(x) + "px";
    box.style.top = Math.round(y) + "px";
  }

  function hideTip() {
    var box = tipEl();
    if (box) box.classList.remove("is-on");
  }

  function installTooltips() {
    document.addEventListener("mouseover", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-tip]");
      if (!t) return;
      showTip(t, ev.clientX, ev.clientY);
    });
    document.addEventListener("mousemove", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-tip]");
      if (!t) return hideTip();
      showTip(t, ev.clientX, ev.clientY);
    });
    document.addEventListener("mouseout", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-tip]");
      if (t) hideTip();
    });
    document.addEventListener("focusin", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-tip]");
      if (t) showTip(t, null, null);
    });
    document.addEventListener("focusout", hideTip);
    window.addEventListener("scroll", hideTip, { passive: true });
  }

  return {
    trend: trend,
    yearlyBars: yearlyBars,
    heatmap: heatmap,
    subscribers: subscribers,
    durationBars: durationBars,
    songYearBars: songYearBars,
    yearLine: yearLine,
    gameTreemap: gameTreemap,
    partnerScatter: partnerScatter,
    installTooltips: installTooltips,
    hideTip: hideTip,
    num: num,
    hours: hours,
    esc: esc,
    ACCENT: ACCENT,
  };
})();
