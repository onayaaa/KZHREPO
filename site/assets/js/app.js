/* ==========================================================================
   葛葉 データアーカイブ — app.js
   古典スクリプト（バンドル不要・file:// でも動く）。hash ルーティング、
   絞り込み、描画、言語切替を担当する。
   ========================================================================== */
(function () {
  "use strict";

  var KZ = window.KZ || {};
  var Charts = window.KZCharts;
  var I18N = window.KZI18N;
  var ICON = window.KZIcon || function () { return ""; };
  var esc = Charts.esc;

  /* 静的資産のキャッシュ版数（index.html の ?v= と揃える。
     前端ファイルを変更したら index.html とここを同時に +1 する） */
  var ASSET_V = "59";

  function t(key, vars) {
    return I18N ? I18N.t(key, vars) : key;
  }

  var meta = KZ.meta || {};
  var stats = KZ.stats || {};
  var partners = KZ.partners || [];
  var songs = KZ.songs || [];
  var events = KZ.events || [];
  var goods = KZ.goods || [];
  var games = KZ.games || [];
  var streams = KZ.streams || null;

  var state = {
    route: "summary",
    p: "",
    y: "",
    m: "",
    c: "",
    t: "",
    q: "",
    sort: "new",
    tab: "events",
    limit: 60,
    heatYear: "",
    r: "",
    n: "",
    g: "",
    dy: "",
    ry: "",
  };

  /* カード上で「ほか N 人」を押した配信（配信ID → 1） */
  var expandedTags = Object.create(null);

  /* ルート遷移時だけ page-head を入場させる。同一ルートの再描画では再生しない。 */
  var lastRenderedRoute = null;
  var enterTimer = null;
  var summaryMotionDone = false;
  /* フォント読み込み後に題名の折返しが変わるので、一度だけ測り直す */
  var remarkTitlesAfterFonts = false;

  var routes = ["summary", "annual", "streams", "songs", "events", "collabs", "games"];

  var RESULT_ORDER = ["champion", "runnerup", "third", "top10", "out", "host", "other", "unknown"];

  /* 大会の成績を分類する。「準優勝」は「優勝」を含むので先に判定する。 */
  function resultRank(result) {
    var r = String(result == null ? "" : result).trim();
    if (!r || r === "-" || r === "？" || r === "?") return "unknown";
    /* 主催は順位ではなく役割なので、順位判定より先に見る（「主催、8位」など）。 */
    if (/主催/.test(r)) return "host";
    if (/準優勝/.test(r)) return "runnerup";
    /* MVP・勝利 も優勝として扱う。 */
    if (/優勝|チャンピオン|MVP|勝利/.test(r) || /^1\s*位/.test(r)) return "champion";
    if (/^2\s*位/.test(r)) return "runnerup";
    if (/^3\s*位/.test(r)) return "third";
    if (/^[4-9]\s*位/.test(r) || /^10\s*位/.test(r)) return "top10";
    if (/敗退|負け|予選/.test(r)) return "out";
    return "other";
  }

  /* ------------------------------------------------------------- utilities */
  function pad2(n) {
    n = String(n);
    return n.length < 2 ? "0" + n : n;
  }

  function num(n, digits) {
    if (n == null || isNaN(n)) return "—";
    return Number(n).toLocaleString("ja-JP", {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits || 0,
    });
  }

  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      return false;
    }
  }

  function fdate(iso) {
    if (!iso) return "—";
    return iso.slice(0, 4) + "." + iso.slice(5, 7) + "." + iso.slice(8, 10);
  }

  function dur(min) {
    if (!min) return "";
    if (min > 0 && min < 1) return "<1 " + t("unit.minutes");
    var total = Math.round(min);
    var h = Math.floor(total / 60);
    var m = total % 60;
    if (!h) return m + " " + t("unit.minutes");
    return h + " " + t("unit.hours") + (m ? " " + m + " " + t("unit.minutes") : "");
  }

  function hoursText(h, digits) {
    if (h == null || isNaN(h)) return "—";
    var d = digits == null ? (h >= 1000 ? 0 : 1) : digits;
    var s = num(h, d);
    if (d > 0) s = s.replace(/\.0$/, "");
    return s + " " + t("unit.hours");
  }

  /* 播放量：1万以上は「1.2万回再生」、未満は「9,999 回再生」。数値は原値で並べ替える。 */
  function viewsText(n) {
    var v = Number(n);
    if (n == null || !isFinite(v) || v < 0) return "";
    var unit = t("unit.views");
    if (v < 10000) return num(v) + " " + unit;
    return (v / 10000).toFixed(1).replace(/\.0$/, "") + "万" + unit;
  }

  function thumbFor(s) {
    if (s.p === "youtube" && s.v) return "https://i.ytimg.com/vi/" + s.v + "/maxresdefault.jpg";
    return "";
  }

  function typeLabelOf(s) {
    if (s.k === "clip") return t("type.clip");
    if (s.k === "short") return t("type.short");
    if (s.c === "歌" || s.c === "歌ってみた") return t("type.song");
    if (s.c === "ライブ") return t("type.liveshow");
    if (s.c === "案件") return t("type.anken");
    if (s.c === "公式番組" || s.c === "番組") return t("type.bangumi");
    if (s.k === "live") return t("type.live");
    return s.c || t("type.live");
  }

  function partnerLink(name) {
    return "#/streams?p=" + encodeURIComponent(name);
  }

  function emptyState(message, showClear) {
    return (
      '<div class="empty">' +
      "<p>" + esc(message) + "</p>" +
      (showClear ? '<button type="button" class="btn-text" data-act="clear">' + esc(t("empty.clear")) + "</button>" : "") +
      "</div>"
    );
  }

  function hasFilters() {
    if (state.p && !(state.route === "events" && state.tab === "goods")) return true;
    return !!(state.y || state.m || state.c || state.t || state.r || state.u || state.n || state.q || state.g);
  }

  /* -------------------------------------------------------------- url/state */
  function defaultSort(route) {
    return route === "collabs" || route === "games" ? "h" : "new";
  }

  var SORT_OPTIONS = {
    streams: ["new", "old", "dur", "views"],
    songs: ["new", "title"],
    events: ["new", "old"],
    collabs: ["h", "s", "so", "recent"],
    games: ["h", "last", "name"],
  };

  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, "");
    var qi = raw.indexOf("?");
    var path = qi < 0 ? raw : raw.slice(0, qi);
    var query = qi < 0 ? "" : raw.slice(qi + 1);
    var out = {
      route: path && routes.indexOf(path) < 0 ? "notfound" : routes.indexOf(path) >= 0 ? path : "summary",
      p: "", y: "", m: "", c: "", t: "", u: "", q: "", r: "", n: "", g: "",
      sort: defaultSort(path),
      tab: "events",
      limit: 60,
      heatYear: "",
      dy: "",
      ry: "",
    };
    query.split("&").forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf("=");
      var k = decodeURIComponent(i < 0 ? pair : pair.slice(0, i));
      var v = i < 0 ? "" : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
      if (k === "hy") k = "heatYear";
      if (k in out) out[k] = v;
    });
    if (out.heatYear === "") out.heatYear = latestYear();
    if (out.route === "annual") {
      var annualList = annualYears();
      out.y = annualList.indexOf(out.y) >= 0 ? out.y : annualList.length ? annualList[annualList.length - 1] : "";
    }
    var byYear = stats.durationsByYear || {};
    if (out.dy && !Object.prototype.hasOwnProperty.call(byYear, out.dy)) out.dy = "";
    if (out.ry && !Object.prototype.hasOwnProperty.call(byYear, out.ry)) out.ry = "";
    if (out.tab === "goods") out.p = "";
    if (SORT_OPTIONS[out.route] && SORT_OPTIONS[out.route].indexOf(out.sort) < 0) {
      out.sort = defaultSort(out.route);
    }
    return out;
  }

  function sameState(a, b) {
    return (
      a.route === b.route && a.p === b.p && a.y === b.y && a.m === b.m &&
      a.c === b.c && a.t === b.t && a.q === b.q && a.tab === b.tab && a.r === b.r &&
      a.u === b.u && a.n === b.n && a.g === b.g &&
      a.sort === b.sort && a.heatYear === b.heatYear &&
      a.dy === b.dy && a.ry === b.ry
    );
  }

  function currentHash() {
    var parts = [];
    if (state.p) parts.push("p=" + encodeURIComponent(state.p));
    if (state.y) parts.push("y=" + encodeURIComponent(state.y));
    if (state.m) parts.push("m=" + encodeURIComponent(state.m));
    if (state.c) parts.push("c=" + encodeURIComponent(state.c));
    if (state.t) parts.push("t=" + encodeURIComponent(state.t));
    if (state.q) parts.push("q=" + encodeURIComponent(state.q));
    if (state.route === "songs" && state.u) parts.push("u=" + encodeURIComponent(state.u));
    if (state.route === "songs" && state.n) parts.push("n=" + encodeURIComponent(state.n));
    if (state.route === "events" && state.tab !== "events") parts.push("tab=" + state.tab);
    if (state.route === "events" && state.r) parts.push("r=" + encodeURIComponent(state.r));
    if (state.sort && state.sort !== defaultSort(state.route)) parts.push("sort=" + encodeURIComponent(state.sort));
    if (state.route === "games" && state.g) parts.push("g=" + encodeURIComponent(state.g));
    if (state.route === "summary" && state.heatYear) parts.push("hy=" + state.heatYear);
    if (state.route === "summary" && state.dy) parts.push("dy=" + encodeURIComponent(state.dy));
    if (state.route === "summary" && state.ry) parts.push("ry=" + encodeURIComponent(state.ry));
    return "#/" + state.route + (parts.length ? "?" + parts.join("&") : "");
  }

  function latestYear() {
    var years = (stats.yearly || [])
      .filter(function (r) { return r.n; })
      .map(function (r) { return r.y; });
    return String(years.length ? years[years.length - 1] : 2026);
  }

  function yearRangeText() {
    var ys = (meta.years || []).slice().sort(function (a, b) { return a - b; });
    return ys.length ? ys[0] + "-" + ys[ys.length - 1] : "";
  }

  /* 页脚年份区间跟随数据年份，换册/跨年时无需手改文案 */
  function applyYearRangeText() {
    var el = document.querySelector('[data-i18n="footer.note"]');
    var range = yearRangeText();
    if (!el || !range) return;
    el.textContent = el.textContent.replace(/20\d{2}\s*[–—-]\s*20\d{2}/, range);
  }

  function applyDataNotes() {
    var c = meta.counts || {};
    var range = meta.range || [];
    var songCount = songs && songs.length ? songGroups(songs).length : c.songs;
    var values = {
      scope: {
        from: range.length === 2 ? fdate(range[0]) : "—",
        to: range.length === 2 ? fdate(range[1]) : "—",
        updated: meta.generated ? fdate(meta.generated) : "—",
      },
      streams: { streams: num(c.streams), hours: num(c.hours) },
      songs: { singing: num(c.songs), songs: num(songCount) },
    };
    Object.keys(values).forEach(function (key) {
      var el = document.querySelector('[data-note="' + key + '"]');
      if (el) el.textContent = t("notes." + key, values[key]);
    });
  }

  function syncUrl() {
    var target = currentHash();
    if (location.hash !== target) {
      try {
        history.replaceState(null, "", target);
      } catch (e) {
        location.hash = target;
      }
    }
  }

  function setState(patch, opts) {
    var keys = patch ? Object.keys(patch) : [];
    var onlyMore = keys.length === 1 && keys[0] === "limit";
    Object.assign(state, patch || {});
    syncUrl();
    render();
    if (opts && opts.scroll !== false && !onlyMore) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  function navigate(route, patch) {
    var next = Object.assign({}, patch || {});
    if (route !== state.route && !("sort" in next)) next.sort = defaultSort(route);
    next.route = route;
    if (!("limit" in next)) next.limit = 60;
    Object.assign(state, next);
    syncUrl();
    render();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  /* -------------------------------------------------------- data lazyload */
  function ensureStreams() {
    if (streams) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "assets/data/streams.js?v=" + ASSET_V;
      s.onload = function () {
        streams = KZ.streams || [];
        resolve();
      };
      s.onerror = function () {
        reject(new Error("streams"));
      };
      document.body.appendChild(s);
    });
  }

  /* -------------------------------------------------------------- chrome */
  function renderChrome() {
    if (document.querySelectorAll) {
      document.querySelectorAll("[data-nav]").forEach(function (a) {
        if (a.getAttribute("data-nav") === state.route) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
    }
    document.title = t("doc.title", { page: t("page." + state.route) });
  }

  /* ------------------------------------------------------ mobile nav drawer */
  var navState = { open: false, lastFocus: null };
  var filterSheetOpen = false;
  var dataModalOpen = false;
  var dataModalLastFocus = null;

  function setNav(open) {
    var nav = document.getElementById("site-nav");
    var toggle = document.getElementById("nav-toggle");
    var scrim = document.getElementById("nav-scrim");
    if (!nav || !toggle) return;
    var next = !!open;
    if (next === navState.open) return;
    navState.open = next;
    if (next) {
      navState.lastFocus = document.activeElement;
      setFilterSheet(false);
      setDataModal(false);
    }
    if (nav.classList) nav.classList.toggle("is-open", next);
    if (scrim && scrim.classList) scrim.classList.toggle("is-open", next);
    if (document.body && document.body.classList) {
      document.body.classList.toggle("is-nav-open", next);
    }
    toggle.innerHTML = ICON(next ? "x" : "menu");
    toggle.setAttribute("aria-expanded", String(next));
    // data-i18n-aria も切り替えておくと、言語切替後の applyStatic でも文言が揃う。
    toggle.setAttribute("data-i18n-aria", next ? "nav.close" : "nav.open");
    toggle.setAttribute("aria-label", t(next ? "nav.close" : "nav.open"));
    if (next) {
      var first = nav.querySelector ? nav.querySelector("a") : null;
      if (first && first.focus) first.focus();
    } else {
      var back = navState.lastFocus;
      navState.lastFocus = null;
      if (back && back.focus && back !== document.body) back.focus();
    }
  }

  /* ----------------------------------------------------------- filter bar */
  function hoverable() {
    try {
      return !!(window.matchMedia && window.matchMedia("(hover: hover) and (min-width: 1024px)").matches);
    } catch (e) {
      return false;
    }
  }

  function monthsForYear(y) {
    var h = {};
    (stats.monthly || []).forEach(function (r) {
      if (y && r.y !== Number(y)) return;
      h[r.m] = (h[r.m] || 0) + r.n;
    });
    var out = [];
    for (var i = 1; i <= 12; i++) {
      var n = h[i] || 0;
      if (!n) continue;
      out.push({ v: pad2(i), n: n });
    }
    return out;
  }

  function filterGroups() {
    var groups = [];
    if (state.route === "streams") {
      var years = (meta.years || []).map(function (y) {
        var h = 0;
        (stats.monthly || []).forEach(function (r) {
          if (r.y === Number(y)) h += r.n;
        });
        return { v: String(y), n: h };
      });
      groups.push({ act: "year", key: "y", label: t("filter.year"), items: years, sub: true });

      groups.push({ act: "month", key: "m", label: t("filter.month"), items: monthsForYear(state.y), pad: true });

      var partnerItems = partners.slice(0, 14).map(function (p) {
        return { v: p.n, n: p.s };
      });
      if (state.p && !partnerItems.some(function (x) { return x.v === state.p; })) {
        partnerItems.unshift({ v: state.p, n: 0 });
      }
      groups.push({ act: "partner", key: "p", label: t("filter.partner"), items: partnerItems });

      var contents = (stats.games || []).slice(0, 12).map(function (g) {
        return { v: g.name, n: g.count };
      });
      if (state.c && !contents.some(function (x) { return x.v === state.c; })) {
        contents.unshift({ v: state.c, n: 0 });
      }
      groups.push({ act: "content", key: "c", label: t("filter.content"), items: contents });

      var types = (stats.types || []).map(function (x) {
        return { v: x.k, n: x.n, label: t("type." + x.k) };
      });
      groups.push({ act: "type", key: "t", label: t("filter.type"), items: types });
      return groups;
    }

    if (state.route === "songs") {
      var songYearCount = {};
      songs.forEach(function (s) {
        var y = String(s.d || "").slice(0, 4);
        if (/^\d{4}$/.test(y)) songYearCount[y] = (songYearCount[y] || 0) + 1;
      });
      var songYears = Object.keys(songYearCount)
        .sort()
        .reverse()
        .map(function (k) { return { v: k, n: songYearCount[k] }; });
      groups.push({ act: "year", key: "y", label: t("filter.year"), items: songYears });

      var kindCount = {};
      songs.forEach(function (s) {
        kindCount[s.k] = (kindCount[s.k] || 0) + 1;
      });
      var kinds = Object.keys(kindCount).map(function (k) {
        return { v: k, n: kindCount[k] };
      });
      groups.push({ act: "kind", key: "c", label: t("filter.category"), items: kinds });

      var unitCount = {};
      songs.forEach(function (s) {
        if (!s.e) return;
        unitCount[s.e] = (unitCount[s.e] || 0) + 1;
      });
      var units = Object.keys(unitCount)
        .sort(function (a, b) { return unitCount[b] - unitCount[a]; })
        .slice(0, 8)
        .map(function (u) { return { v: u, n: unitCount[u] }; });
      if (state.u && !units.some(function (x) { return x.v === state.u; })) units.unshift({ v: state.u, n: 0 });
      groups.push({ act: "unit", key: "u", label: t("filter.unit"), items: units });

      // 備考（＝歌ったイベント）で絞り込む。空欄の行は「イベントなし」なので一覧に出さない。
      var noteCount = {};
      songs.forEach(function (s) {
        var note = s.n || "";
        if (!note) return;
        noteCount[note] = (noteCount[note] || 0) + 1;
      });
      var notes = Object.keys(noteCount)
        .sort(function (a, b) { return noteCount[b] - noteCount[a] || (a < b ? -1 : 1); })
        .map(function (k) { return { v: k, n: noteCount[k] }; });
      if (state.n && !notes.some(function (x) { return x.v === state.n; })) {
        notes.unshift({ v: state.n, n: 0 });
      }
      groups.push({ act: "event", key: "n", label: t("filter.event"), items: notes });

      var top = partners
        .filter(function (p) { return p.so > 0; })
        .sort(function (a, b) { return b.so - a.so || b.s - a.s; })
        .slice(0, 10)
        .map(function (p) {
          return { v: p.n, n: p.so };
        });
      if (state.p && !top.some(function (x) { return x.v === state.p; })) top.unshift({ v: state.p, n: 0 });
      groups.push({ act: "partner", key: "p", label: t("filter.partner"), items: top });
      return groups;
    }

    if (state.route === "events") {
      if (state.tab !== "goods") {
        var eventYearCount = {};
        events.forEach(function (e) {
          var y = String(e.date || e.dateText || "").slice(0, 4);
          if (/^\d{4}$/.test(y)) eventYearCount[y] = (eventYearCount[y] || 0) + 1;
        });
        var eventYears = Object.keys(eventYearCount)
          .sort()
          .reverse()
          .map(function (k) { return { v: k, n: eventYearCount[k] }; });
        groups.push({ act: "year", key: "y", label: t("filter.year"), items: eventYears });

        var rc = {};
        events.forEach(function (e) {
          var rk = resultRank(e.result);
          rc[rk] = (rc[rk] || 0) + 1;
        });
        var resultItems = RESULT_ORDER.filter(function (k) { return rc[k]; }).map(function (k) {
          return { v: k, n: rc[k], label: t("result." + k) };
        });
        groups.push({ act: "result", key: "r", label: t("filter.result"), items: resultItems });

        var cc = {};
        events.forEach(function (e) {
          if (!e.content) return;
          cc[e.content] = (cc[e.content] || 0) + 1;
        });
        var contentItems = Object.keys(cc)
          .sort(function (a, b) { return cc[b] - cc[a] || (a < b ? -1 : 1); })
          .slice(0, 14)
          .map(function (k) { return { v: k, n: cc[k] }; });
        if (state.c && !contentItems.some(function (x) { return x.v === state.c; })) {
          contentItems.unshift({ v: state.c, n: 0 });
        }
        groups.push({ act: "content", key: "c", label: t("filter.content"), items: contentItems });

        var members = partners.slice(0, 12).map(function (p) {
          return { v: p.n, n: p.ev || 0 };
        });
        if (state.p && !members.some(function (x) { return x.v === state.p; })) members.unshift({ v: state.p, n: 0 });
        groups.push({ act: "partner", key: "p", label: t("filter.member"), items: members });
      } else {
        var goodsYearCount = {};
        goods.forEach(function (g) {
          var y = String(g.d || "").slice(0, 4);
          if (/^\d{4}$/.test(y)) goodsYearCount[y] = (goodsYearCount[y] || 0) + 1;
        });
        var goodsYears = Object.keys(goodsYearCount)
          .sort()
          .reverse()
          .map(function (k) { return { v: k, n: goodsYearCount[k] }; });
        groups.push({ act: "year", key: "y", label: t("filter.year"), items: goodsYears });

        var gk = {};
        goods.forEach(function (g) {
          gk[g.k] = (gk[g.k] || 0) + 1;
        });
        var gItems = Object.keys(gk)
          .sort(function (a, b) { return gk[b] - gk[a]; })
          .map(function (k) { return { v: k, n: gk[k] }; });
        groups.push({ act: "kind", key: "c", label: t("filter.kind"), items: gItems });
      }
      return groups;
    }

    if (state.route === "collabs") {
      var yc = {};
      partners.forEach(function (p) {
        Object.keys(p.y || {}).forEach(function (k) {
          if (p.y[k] && p.y[k][0]) yc[k] = (yc[k] || 0) + 1;
        });
      });
      var ys = Object.keys(yc)
        .sort()
        .reverse()
        .map(function (k) { return { v: k, n: yc[k] }; });
      groups.push({ act: "year", key: "y", label: t("filter.year"), items: ys });

      var recent;
      if (state.y) {
        recent = partners
          .filter(function (p) { return p.y && p.y[state.y] && p.y[state.y][0]; })
          .sort(function (a, b) { return b.y[state.y][0] - a.y[state.y][0]; })
          .slice(0, 12)
          .map(function (p) { return { v: p.n, n: p.y[state.y][0] }; });
      } else {
        recent = partners
          .filter(function (p) { return p.f && p.f >= "2025-01-01"; })
          .slice(0, 12)
          .map(function (p) { return { v: p.n, n: p.s }; });
      }
      groups.push({ act: "partner", key: "p", label: t("filter.partner"), items: recent });
      return groups;
    }

    if (state.route === "games") {
      var gy = {};
      games.forEach(function (g) {
        Object.keys(g.y || {}).forEach(function (k) {
          if (g.y[k] && g.y[k][0]) gy[k] = (gy[k] || 0) + 1;
        });
      });
      var gys = Object.keys(gy)
        .sort()
        .reverse()
        .map(function (k) { return { v: k, n: gy[k] }; });
      groups.push({ act: "year", key: "y", label: t("filter.year"), items: gys });
      return groups;
    }

    return groups;
  }

  function filterValueLabel(group) {
    var v = state[group.key] || "";
    if (!v) return "";
    if (group.act === "year") return String(v);
    if (group.act === "month") return t("filter.monthValue", { m: Number(v) });
    if (group.act === "type") return t("type." + v);
    if (group.act === "result") return t("result." + v);
    return v;
  }

  function optionHtml(group, item) {
    var selected = String(state[group.key] || "") === String(item.v);
    var label = item.label != null ? item.label : item.v;
    if (group.pad && item.v) label = String(Number(item.v));
    var hasSub = !!(group.sub && item.v);
    return (
      '<button type="button" class="fopt" data-act="' + group.act + '" data-k="' + group.key +
      '" data-v="' + esc(item.v) + '"' +
      (group.act === "year" ? ' data-y="' + esc(item.v) + '"' : "") +
      (group.act === "month" ? ' data-m="' + esc(item.v) + '" data-y="' + esc(state.y) + '"' : "") +
      (hasSub ? ' data-sub="1"' : "") +
      ' aria-pressed="' + selected + '">' +
      '<span class="fopt-label">' + esc(String(label)) + "</span>" +
      (hasSub ? '<span class="chev is-right">' + ICON("chevron-down") + "</span>" : "") +
      (item.n ? '<span class="n" aria-hidden="true">' + num(item.n) + "</span>" : "") +
      "</button>"
    );
  }

  function groupHtml(group, idx) {
    var id = "fp-" + group.key + "-" + idx;
    var val = filterValueLabel(group);
    var items = [{ v: "", label: t("filter.all"), n: 0 }].concat(group.items);
    return (
      '<div class="filter" data-fg="' + idx + '" data-key="' + group.key + '">' +
      '<button type="button" class="filter-btn" aria-expanded="false" aria-controls="' + id + '">' +
      '<span class="f-label">' + esc(group.label) + "</span>" +
      (val ? '<span class="filter-val">' + esc(val) + "</span>" : "") +
      '<span class="chev">' + ICON("chevron-down") + "</span></button>" +
      '<div class="filter-panel" id="' + id + '" role="group" aria-label="' + esc(group.label) + '" hidden>' +
      items.map(function (item) { return optionHtml(group, item); }).join("") +
      "</div>" +
      '<div class="filter-sub" role="group" aria-label="' + esc(t("filter.month")) + '" hidden></div>' +
      "</div>"
    );
  }

  function activeFilterCount() {
    return ["y", "m", "p", "c", "t", "r", "u", "n"].filter(function (key) {
      return !!state[key];
    }).length;
  }

  function sheetOptionHtml(group, item) {
    var selected = String(state[group.key] || "") === String(item.v);
    var label = item.label != null ? item.label : item.v;
    if (group.pad && item.v) label = String(Number(item.v));
    return (
      '<button type="button" class="fopt" data-act="' + group.act + '" data-k="' + group.key +
      '" data-v="' + esc(item.v) + '"' +
      (group.act === "year" ? ' data-y="' + esc(item.v) + '"' : "") +
      (group.act === "month" ? ' data-m="' + esc(item.v) + '" data-y="' + esc(state.y) + '"' : "") +
      ' aria-pressed="' + selected + '">' +
      '<span class="fopt-label">' + esc(String(label)) + "</span>" +
      (item.n ? '<span class="n" aria-hidden="true">' + num(item.n) + "</span>" : "") +
      "</button>"
    );
  }

  function sheetGroupHtml(group) {
    var items = [{ v: "", label: t("filter.all"), n: 0 }].concat(group.items);
    return (
      '<section class="filter-sheet-group" data-key="' + group.key + '">' +
      '<h3 class="filter-sheet-label">' + esc(group.label) + "</h3>" +
      '<div class="filter-sheet-opts">' +
      items.map(function (item) { return sheetOptionHtml(group, item); }).join("") +
      "</div></section>"
    );
  }

  function setFilterSheet(open) {
    var sheet = document.getElementById("filter-sheet");
    var trigger = document.getElementById("filter-open");
    if (!sheet) return;
    var next = !!open;
    if (next === filterSheetOpen) return;
    if (next) {
      setNav(false);
      setDataModal(false);
    }
    filterSheetOpen = next;
    sheet.hidden = !next;
    if (document.body && document.body.classList) {
      document.body.classList.toggle("is-filter-open", next);
    }
    if (trigger) trigger.setAttribute("aria-expanded", String(next));
    if (next) {
      var close = document.getElementById("filter-close");
      if (close && close.focus) close.focus();
    } else if (trigger && trigger.focus && trigger.offsetParent !== null) {
      trigger.focus();
    }
  }

  function dataTableMarkup(kind) {
    if (kind === "trend") return trendTableHtml();
    if (kind === "daily") return dailyTableHtml(state.heatYear || latestYear());
    if (kind === "subs") return subsTableHtml();
    return "";
  }

  function dataTableTitle(kind) {
    if (kind === "trend") return t("table.trend");
    if (kind === "daily") return t("table.daily");
    if (kind === "subs") return t("table.subs");
    return "";
  }

  function setDataModal(open, kind, trigger) {
    var modal = document.getElementById("data-modal");
    var body = document.getElementById("data-modal-body");
    var title = document.getElementById("data-modal-title");
    var close = document.getElementById("data-modal-close");
    if (!modal || !body || !title) return;
    var next = !!open;
    if (!next && !dataModalOpen) return;
    if (next) {
      dataModalLastFocus = trigger || document.activeElement;
      setNav(false);
      setFilterSheet(false);
      body.innerHTML = dataTableMarkup(kind);
      title.textContent = dataTableTitle(kind);
      modal.hidden = false;
      dataModalOpen = true;
      if (document.body && document.body.classList) document.body.classList.add("is-data-open");
      if (close && close.focus) close.focus();
    } else {
      modal.hidden = true;
      dataModalOpen = false;
      body.innerHTML = "";
      body.scrollTop = 0;
      if (document.body && document.body.classList) document.body.classList.remove("is-data-open");
      if (
        dataModalLastFocus &&
        dataModalLastFocus.focus &&
        dataModalLastFocus !== document.body &&
        document.contains(dataModalLastFocus)
      ) {
        dataModalLastFocus.focus();
      }
      dataModalLastFocus = null;
    }
  }

  function renderFilters() {
    var bar = document.getElementById("filter-bar");
    if (!bar) return;
    closeMenu();
    if (state.route === "summary" || state.route === "annual" || state.route === "notfound") {
      bar.hidden = true;
      bar.innerHTML = "";
      setFilterSheet(false);
      return;
    }
    bar.hidden = false;
    var groups = filterGroups();
    var count = activeFilterCount();
    bar.innerHTML =
      '<button type="button" class="filter-open" id="filter-open" data-act="filtersheet" aria-expanded="' +
      filterSheetOpen + '" aria-controls="filter-sheet">' +
      '<span class="f-label">' + esc(t("filter.open")) + "</span>" +
      (count ? '<span class="filter-count">' + count + "</span>" : "") +
      "</button>" +
      groups.map(groupHtml).join("") +
      (hasFilters()
        ? '<button type="button" class="filter-clear" data-act="clear">' + esc(t("filter.clear")) + "</button>"
        : "");
    var sheetBody = document.getElementById("filter-sheet-body");
    if (sheetBody) {
      var sheetScroll = sheetBody.scrollTop;
      sheetBody.innerHTML = groups.map(sheetGroupHtml).join("");
      sheetBody.scrollTop = sheetScroll || 0;
    }
  }

  /* ------------------------------------------------------------ menu logic */
  var menu = { el: null, sub: null, subItem: null, anchor: null, openT: 0, closeT: 0, subT: 0 };

  function clearTimers() {
    clearTimeout(menu.openT);
    clearTimeout(menu.closeT);
    clearTimeout(menu.subT);
    menu.openT = 0;
    menu.closeT = 0;
    menu.subT = 0;
  }

  function closeMenu() {
    clearTimers();
    if (menu.el) {
      var btn = menu.el.querySelector(".filter-btn");
      var panel = menu.el.querySelector(".filter-panel");
      var sub = menu.el.querySelector(".filter-sub");
      if (btn) btn.setAttribute("aria-expanded", "false");
      if (panel) panel.hidden = true;
      if (sub) {
        sub.hidden = true;
        sub.innerHTML = "";
      }
      menu.el.classList.remove("is-open");
    }
    menu.el = null;
    menu.sub = null;
    menu.subItem = null;
    menu.anchor = null;
  }

  function openMenu(el, anchor) {
    if (menu.el && menu.el !== el) closeMenu();
    clearTimers();
    var btn = el.querySelector(".filter-btn");
    var panel = el.querySelector(".filter-panel");
    if (!btn || !panel) return;
    menu.el = el;
    btn.setAttribute("aria-expanded", "true");
    panel.hidden = false;
    el.classList.add("is-open");
    if (anchor) menu.anchor = { x: anchor.x, y: anchor.y };
  }

  function positionSub(sub, panel) {
    var left = 248;
    sub.style.left = left + "px";
    sub.style.top = "8px";
    try {
      if (panel && panel.getBoundingClientRect) {
        var pr = panel.getBoundingClientRect();
        if (pr.width) left = pr.width + 8;
      }
      sub.style.left = left + "px";
      if (sub.getBoundingClientRect && window.innerWidth) {
        var sr = sub.getBoundingClientRect();
        if (sr.width && sr.right > window.innerWidth - 16) sub.style.left = -sr.width - 8 + "px";
      }
    } catch (e) {}
  }

  function openSub(item, anchor) {
    if (!menu.el || !item) return;
    var sub = menu.el.querySelector(".filter-sub");
    if (!sub) return;
    var y = item.getAttribute("data-y") || state.y || "";
    var months = monthsForYear(y);
    sub.innerHTML =
      '<button type="button" class="fopt" data-act="month" data-y="' + esc(y) + '" data-m="" aria-pressed="false">' +
      '<span class="fopt-label">' + esc(t("filter.all")) + "</span></button>" +
      months
        .map(function (m) {
          var selected = state.y === y && state.m === m.v;
          return (
            '<button type="button" class="fopt" data-act="month" data-y="' + esc(y) + '" data-m="' + m.v +
            '" aria-pressed="' + selected + '"><span class="fopt-label">' + Number(m.v) + "月" +
            '</span><span class="n">' + num(m.n) + "</span></button>"
          );
        })
        .join("");
    sub.hidden = false;
    positionSub(sub, menu.el.querySelector(".filter-panel"));
    menu.sub = sub;
    menu.subItem = item;
    if (anchor) menu.anchor = { x: anchor.x, y: anchor.y };
  }

  function closeSub() {
    if (!menu.el) return;
    var sub = menu.el.querySelector(".filter-sub");
    if (sub) {
      sub.hidden = true;
      sub.innerHTML = "";
    }
    menu.sub = null;
    menu.subItem = null;
  }

  function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
    function sign(x1, y1, x2, y2, x3, y3) {
      return (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
    }
    var d1 = sign(px, py, ax, ay, bx, by);
    var d2 = sign(px, py, bx, by, cx, cy);
    var d3 = sign(px, py, cx, cy, ax, ay);
    var hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    var hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  }

  function inSafeTriangle(px, py) {
    if (!menu.sub || !menu.anchor || menu.sub.hidden) return false;
    var r;
    try {
      r = menu.sub.getBoundingClientRect();
    } catch (e) {
      return false;
    }
    if (!r || !r.width) return false;
    return pointInTriangle(px, py, menu.anchor.x, menu.anchor.y, r.left, r.top, r.left, r.bottom);
  }

  window.KZMenu = { pointInTriangle: pointInTriangle, inSafeTriangle: inSafeTriangle };

  function scheduleClose() {
    clearTimeout(menu.closeT);
    menu.closeT = setTimeout(function () {
      menu.closeT = 0;
      closeMenu();
    }, 250);
  }

  function cancelClose() {
    clearTimeout(menu.closeT);
    menu.closeT = 0;
  }

  function bindFilterMenus() {
    var bar = document.getElementById("filter-bar");
    if (!bar) return;

    bar.addEventListener("click", function (ev) {
      var btn = ev.target.closest(".filter-btn");
      if (!btn) return;
      ev.preventDefault();
      var el = btn.closest(".filter");
      if (menu.el === el) closeMenu();
      else openMenu(el, { x: ev.clientX, y: ev.clientY });
    });

    bar.addEventListener("pointerover", function (ev) {
      if (!hoverable() || !menu.el) return;
      var item = ev.target.closest(".fopt[data-sub]");
      if (!item || item === menu.subItem) return;
      var x = ev.clientX;
      var y = ev.clientY;
      clearTimeout(menu.subT);
      menu.subT = setTimeout(function () {
        if (!menu.el) return;
        openSub(item, { x: x, y: y });
      }, 120);
    });

    bar.addEventListener("pointermove", function (ev) {
      if (!menu.sub || !menu.anchor || !hoverable()) return;
      if (ev.target.closest && ev.target.closest(".filter-sub")) cancelClose();
      var item = ev.target.closest(".fopt[data-sub]");
      if (item && menu.el) menu.anchor = { x: ev.clientX, y: ev.clientY };
    });

    bar.addEventListener("pointerout", function (ev) {
      if (!hoverable() || !menu.el) return;
      var el = menu.el;
      var to = ev.relatedTarget;
      if (to && el.contains(to)) return;
      if (to && to.closest && to.closest(".filter") === el) return;
      scheduleClose();
    });

    document.addEventListener("pointermove", function (ev) {
      if (!menu.closeT) return;
      if (inSafeTriangle(ev.clientX, ev.clientY)) {
        cancelClose();
        return;
      }
      var target = ev.target;
      var inside =
        (target.closest && target.closest(".filter") === menu.el) ||
        (target.closest && target.closest(".filter-sub"));
      if (inside) cancelClose();
    });

    document.addEventListener("click", function (ev) {
      if (!menu.el) return;
      if (ev.target.closest && ev.target.closest("#filter-bar")) return;
      closeMenu();
    });

    document.addEventListener("keydown", function (ev) {
      if (!menu.el) return;
      var active = document.activeElement;
      if (!active || !menu.el.contains(active)) return;
      var panel = menu.el.querySelector(".filter-panel");
      var sub = menu.el.querySelector(".filter-sub");
      var options = panel ? Array.prototype.slice.call(panel.querySelectorAll(".fopt")) : [];
      var subOptions = sub && !sub.hidden ? Array.prototype.slice.call(sub.querySelectorAll(".fopt")) : [];

      if (ev.key === "Escape") {
        ev.preventDefault();
        var btn = menu.el.querySelector(".filter-btn");
        closeMenu();
        if (btn && btn.focus) btn.focus();
        return;
      }
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        var pool = subOptions.length && sub.contains(active) ? subOptions : options;
        if (!pool.length) return;
        ev.preventDefault();
        var i = pool.indexOf(active);
        var next = ev.key === "ArrowDown" ? (i + 1) % pool.length : i <= 0 ? pool.length - 1 : i - 1;
        pool[next].focus();
        return;
      }
      if (ev.key === "ArrowRight") {
        var cur = active.closest ? active.closest(".fopt[data-sub]") : null;
        if (!cur) return;
        ev.preventDefault();
        openSub(cur, { x: 0, y: 0 });
        var first = menu.el.querySelector(".filter-sub .fopt");
        if (first && first.focus) first.focus();
        return;
      }
      if (ev.key === "ArrowLeft") {
        if (!sub || sub.hidden) return;
        ev.preventDefault();
        var item = menu.subItem;
        closeSub();
        if (item && item.focus) item.focus();
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (!filterSheetOpen) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        setFilterSheet(false);
        return;
      }
      if (ev.key !== "Tab") return;
      var sheet = document.getElementById("filter-sheet");
      if (!sheet) return;
      var focusables = sheet.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (filterSheetOpen && window.innerWidth >= 768) setFilterSheet(false);
    });

    document.addEventListener("keydown", function (ev) {
      if (!dataModalOpen) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        setDataModal(false);
        return;
      }
      if (ev.key !== "Tab") return;
      var modal = document.getElementById("data-modal");
      if (!modal) return;
      var focusables = modal.querySelectorAll(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    });
  }

  /* ------------------------------------------------------------- helpers */
  function sortStreams(list) {
    var out = list.slice();
    if (state.sort === "old") out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    else if (state.sort === "dur") out.sort(function (a, b) { return (b.m || 0) - (a.m || 0); });
    else if (state.sort === "views") {
      out.sort(function (a, b) {
        var av = typeof a.vw === "number" ? a.vw : -1;
        var bv = typeof b.vw === "number" ? b.vw : -1;
        if (av !== bv) return bv - av;
        if (a.d !== b.d) return a.d > b.d ? -1 : 1;
        return a.i < b.i ? -1 : a.i > b.i ? 1 : 0;
      });
    } else out.sort(function (a, b) { return a.d > b.d ? -1 : a.d < b.d ? 1 : 0; });
    return out;
  }

  /* 再生数があるか（無ければページ注記を出さない）。streams は読み込み後に不変。 */
  var viewCountsFlag = null;
  function hasViewCounts() {
    if (viewCountsFlag !== null) return viewCountsFlag;
    viewCountsFlag = false;
    for (var i = 0; i < (streams || []).length; i++) {
      if (typeof streams[i].vw === "number") {
        viewCountsFlag = true;
        break;
      }
    }
    return viewCountsFlag;
  }

  function streamsFiltered() {
    var list = streams || [];
    var q = state.q.toLowerCase();
    return list.filter(function (s) {
      if (state.p && s.r.indexOf(state.p) < 0) return false;
      if (state.y && s.d.slice(0, 4) !== state.y) return false;
      if (state.m && s.d.slice(5, 7) !== pad2(state.m)) return false;
      if (state.c && s.c !== state.c) return false;
      if (state.t) {
        if (state.t === "song") {
          if (!(s.k === "live" && (s.c === "歌" || s.c === "歌ってみた"))) return false;
        } else if (state.t === "liveshow") {
          if (!(s.k === "live" && s.c === "ライブ")) return false;
        } else if (state.t === "anken") {
          if (!s.a) return false;
        } else if (state.t === "bangumi") {
          if (!(s.k === "live" && (s.c === "公式番組" || s.c === "番組"))) return false;
        } else if (state.t === "live") {
          if (!(s.k === "live" && s.c !== "公式番組" && s.c !== "番組" && s.c !== "歌" && s.c !== "歌ってみた")) return false;
        } else if (s.k !== state.t) {
          return false;
        }
      }
      if (q && (s.t + " " + s.c + " " + s.r.join(" ") + " " + s.e).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  function songsFiltered() {
    var q = state.q.toLowerCase();
    return songs
      .filter(function (s) {
        if (state.p && s.r.indexOf(state.p) < 0) return false;
        if (state.y && s.d.slice(0, 4) !== state.y) return false;
        if (state.c && s.k !== state.c) return false;
        if (state.u && s.e !== state.u) return false;
        if (state.n && (s.n || "") !== state.n) return false;
        if (q && (s.t + " " + s.e + " " + (s.n || "") + " " + s.r.join(" ")).toLowerCase().indexOf(q) < 0) return false;
        return true;
      })
      .sort(function (a, b) { return a.d > b.d ? -1 : a.d < b.d ? 1 : 0; });
  }

  /* 同じ曲名の歌唱を 1 件にまとめる（歌ページ用） */
  function songGroups(list) {
    var map = Object.create(null);
    var order = [];
    list.forEach(function (s) {
      var key = String(s.t || "").replace(/\s+/g, " ").trim();
      if (!key) key = "(無題)";
      var g = map[key];
      if (!g) {
        g = map[key] = { title: key, rows: [], first: s.d, last: s.d, kinds: [] };
        order.push(key);
      }
      g.rows.push(s);
      if (s.d < g.first) g.first = s.d;
      if (s.d > g.last) g.last = s.d;
      if (s.k && g.kinds.indexOf(s.k) < 0) g.kinds.push(s.k);
    });
    return order
      .map(function (k) {
        var g = map[k];
        g.rows.sort(function (a, b) { return a.d > b.d ? -1 : a.d < b.d ? 1 : 0; });
        return g;
      })
      .sort(function (a, b) { return a.last > b.last ? -1 : a.last < b.last ? 1 : 0; });
  }

  function eventsFiltered() {
    var q = state.q.toLowerCase();
    return events
      .filter(function (e) {
        if (state.p && e.members.indexOf(state.p) < 0) return false;
        if (state.y && e.date.slice(0, 4) !== state.y) return false;
        if (state.r && resultRank(e.result) !== state.r) return false;
        if (state.c && e.content !== state.c) return false;
        if (q && (e.name + " " + e.content + " " + e.team + " " + e.members.join(" ")).toLowerCase().indexOf(q) < 0) return false;
        return true;
      })
      .sort(function (a, b) {
        var da = a.date || "0000";
        var db = b.date || "0000";
        if (state.sort === "old") return da < db ? -1 : da > db ? 1 : 0;
        return da > db ? -1 : da < db ? 1 : 0;
      });
  }

  function goodsFiltered() {
    var q = state.q.toLowerCase();
    return goods
      .filter(function (g) {
        if (state.y && g.d.slice(0, 4) !== state.y) return false;
        if (state.c && g.k !== state.c) return false;
        if (q && (g.t + " " + g.k + " " + g.n).toLowerCase().indexOf(q) < 0) return false;
        return true;
      })
      .sort(function (a, b) {
        if (state.sort === "old") return a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
        return a.d > b.d ? -1 : a.d < b.d ? 1 : 0;
      });
  }

  var yearIndex = { ready: false, songs: {}, events: {} };
  function ensureYearIndex() {
    if (yearIndex.ready) return;
    yearIndex.ready = true;
    songs.forEach(function (s) {
      var y = String(s.d || "").slice(0, 4);
      if (!y) return;
      s.r.forEach(function (n) {
        var m = yearIndex.songs[n] || (yearIndex.songs[n] = {});
        m[y] = (m[y] || 0) + 1;
      });
    });
    events.forEach(function (e) {
      var y = String(e.date || "").slice(0, 4);
      if (!y) return;
      e.members.forEach(function (n) {
        var m = yearIndex.events[n] || (yearIndex.events[n] = {});
        m[y] = (m[y] || 0) + 1;
      });
    });
  }

  function partnerYearStat(p, y) {
    ensureYearIndex();
    var v = (p.y || {})[y];
    return {
      s: v ? v[0] : 0,
      h: v ? v[1] : 0,
      so: (yearIndex.songs[p.n] || {})[y] || 0,
      ev: (yearIndex.events[p.n] || {})[y] || 0,
    };
  }

  function partnersFiltered() {
    var q = state.q.toLowerCase();
    var y = state.y;
    var list = partners.filter(function (p) {
      if (q && p.n.toLowerCase().indexOf(q) < 0) return false;
      if (y && !partnerYearStat(p, y).s) return false;
      return true;
    });
    function metric(p, key) {
      if (y) {
        if (key === "so" || key === "ev") return partnerYearStat(p, y)[key];
        return partnerYearStat(p, y)[key === "h" ? "h" : "s"];
      }
      if (key === "so") return p.so;
      if (key === "ev") return p.ev;
      return key === "h" ? p.h : p.s;
    }
    return list.sort(function (a, b) {
      if (state.sort === "s") return metric(b, "s") - metric(a, "s");
      if (state.sort === "so") return metric(b, "so") - metric(a, "so");
      if (state.sort === "recent") return a.f > b.f ? -1 : 1;
      return metric(b, "h") - metric(a, "h");
    });
  }

  /* --------------------------------------------------------- markup helpers */
  function pageNote(extraKey) {
    var extra = extraKey == null ? [] : Array.isArray(extraKey) ? extraKey : [extraKey];
    return (
      '<p class="page-note">' +
      "<span>" + esc(t("notes.page")) + "</span>" +
      extra
        .map(function (key) {
          return "<span>" + esc(t(key)) + "</span>";
        })
        .join("") +
      "</p>"
    );
  }

  function pageHead(titleKey, metaText, noteExtra) {
    return (
      '<div class="page-head">' +
      '<div class="page-head-main">' +
      "<h1>" + esc(t(titleKey)) + "</h1>" + pageNote(noteExtra) +
      "</div>" +
      (metaText ? '<span class="page-meta">' + esc(metaText) + "</span>" : "") +
      "</div>"
    );
  }

  function searchField(placeholder) {
    return (
      '<label class="search-field">' +
      ICON("search") +
      '<input id="search-input" type="search" value="' + esc(state.q) + '" placeholder="' + esc(placeholder) +
      '" aria-label="' + esc(placeholder) + '" autocomplete="off" spellcheck="false">' +
      "</label>"
    );
  }

  function searchPlaceholder() {
    if (state.route === "streams") return t("search.placeholder.streams");
    if (state.route === "songs") return t("search.placeholder.songs");
    if (state.route === "events") {
      return t(state.tab === "goods" ? "search.placeholder.goods" : "search.placeholder.events");
    }
    if (state.route === "collabs") return t("search.placeholder.collabs");
    if (state.route === "games") return t("search.placeholder.games");
    return t("search.placeholder");
  }

  function selectHtml(id, act, options, value) {
    return (
      '<span class="select-wrap"><select class="select" id="' + id + '" data-act="' + act + '">' +
      options
        .map(function (o) {
          return '<option value="' + o.v + '"' + (o.v === value ? " selected" : "") + ">" + esc(o.label) + "</option>";
        })
        .join("") +
      "</select>" +
      ICON("chevron-down", "chev") +
      "</span>"
    );
  }

  function chipsHtml(items, act, current) {
    return (
      '<div class="chips">' +
      items
        .map(function (it) {
          return (
            '<button type="button" class="chip" data-act="' + act + '" data-v="' + esc(it.v) +
            '" aria-pressed="' + (String(current || "") === String(it.v)) + '">' + esc(it.label) +
            (it.n != null ? '<span class="n">' + esc(it.n) + "</span>" : "") + "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function partnerHead(kind) {
    var labels = kind === "games"
      ? [t("col.game"), t("col.gameMetrics"), t("col.gameLast"), t("col.gameBar")]
      : [t("col.name"), t("col.partnerMetrics"), t("col.partnerDetail"), t("col.bar")];
    return (
      '<div class="list-head partner-head" aria-hidden="true">' +
      labels.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") +
      "</div>"
    );
  }

  function takesHead() {
    return (
      '<div class="list-head takes-head" aria-hidden="true">' +
      [t("col.songDate"), t("col.songUnit"), t("col.songMembers"), t("col.songNote"), ""]
        .map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") +
      "</div>"
    );
  }

  /* ---------------------------------------------------------------- cards */
  function streamTagsHtml(s) {
    var names = expandedTags[s.i] ? s.r : s.r.slice(0, 3);
    var parts = names.map(function (n) {
      return '<button type="button" class="p-link" lang="ja" data-act="partner" data-v="' + esc(n) + '">' + esc(n) + "</button>";
    });
    if (s.r.length > 3) {
      var open = !!expandedTags[s.i];
      parts.push(
        '<button type="button" class="more-tags" data-act="tags" data-v="' + esc(s.i) +
        '" aria-expanded="' + open + '">' +
        esc(open ? t("more.tagsClose") : t("more.tags", { n: num(s.r.length - 3) })) + "</button>"
      );
    }
    return parts.join("");
  }

  function streamCard(s) {
    var url = s.u || "";
    var thumb = thumbFor(s);
    var typeLabel = typeLabelOf(s);
    var media;
    if (thumb) {
      media =
        '<a class="card-media" href="' + esc(url || "#") + '" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">' +
        '<span class="card-placeholder">' + ICON("play") + "<span>" + esc(typeLabel) + "</span></span>" +
        '<img src="' + thumb + '" width="640" height="360" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt=""' +
        ' onerror="this.onerror=null;this.src=this.src.replace(\'/maxresdefault.jpg\',\'/hqdefault.jpg\');this.onerror=function(){this.remove();};"' +
        ">" + '<span class="card-touch-play" aria-hidden="true">' + ICON("play") + "</span></a>";
    } else {
      media =
        '<span class="card-media"><span class="card-placeholder">' + ICON("play") + "<span>" +
        esc(typeLabel) + "</span></span></span>";
    }

    var meta = [esc(fdate(s.d))];
    if (s.m) meta.push(esc(dur(s.m)));
    meta.push(esc(typeLabel));
    var views = viewsText(s.vw);
    if (views) meta.push(esc(views));

    return (
      '<article class="card' + (url ? " is-linked" : "") + '">' + media +
      '<div class="card-body">' +
      "<h2 class=\"card-title\" lang=\"ja\">" +
      (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.t) + "</a>" : esc(s.t)) +
      "</h2>" +
      '<p class="card-meta">' + meta.map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</p>" +
      (s.r && s.r.length ? '<p class="card-partners">' + streamTagsHtml(s) + "</p>" : "") +
      (url
        ? '<div class="card-actions"><a class="card-watch" href="' + esc(url) +
          '" target="_blank" rel="noopener noreferrer">' + esc(t("video.watch")) + "</a></div>"
        : "") +
      "</div></article>"
    );
  }

  /* 2 行クランプに収まらない題名だけ、ホバー／フォーカスで全文をツールチップ表示する。
     クランプを一時解除して実測し、はみ出すものにだけ data-tip を付ける
     （収まる題名にまでツールチップを出さないため）。 */
  function markClampedTitles(root) {
    if (!root) return;
    var titles = root.querySelectorAll(".card-title");
    var i;
    if (!titles.length) return;
    for (i = 0; i < titles.length; i++) {
      titles[i].style.display = "block";
      titles[i].style.webkitLineClamp = "unset";
    }
    var full = [];
    for (i = 0; i < titles.length; i++) full.push(titles[i].scrollHeight);
    for (i = 0; i < titles.length; i++) {
      titles[i].style.display = "";
      titles[i].style.webkitLineClamp = "";
    }
    for (i = 0; i < titles.length; i++) {
      var h = titles[i];
      var text = (h.textContent || "").replace(/\s+/g, " ").trim();
      if (text && full[i] - h.clientHeight > 1) h.setAttribute("data-tip", text);
      else h.removeAttribute("data-tip");
    }
    if (!remarkTitlesAfterFonts && document.fonts && document.fonts.ready && document.fonts.ready.then) {
      remarkTitlesAfterFonts = true;
      document.fonts.ready.then(function () {
        markClampedTitles(document.getElementById("view"));
      });
    }
  }

  function songRow(s, withTitle) {
    var parts = [];
    if (s.f && s.f.movie) parts.push(t("flag.movie"));
    if (s.f && s.f.offline) parts.push(t("flag.offline"));
    if (s.f && s.f.online) parts.push(t("flag.online"));
    if (s.f && s.f.cd) parts.push(t("flag.cd"));
    var notes = parts.join(" / ");
    if (s.n) notes = notes ? notes + " ／ " + s.n : s.n;
    return (
      '<li class="take">' +
      (withTitle ? '<span class="take-song" lang="ja">' + esc(s.t) + "</span>" : "") +
      '<span class="take-date">' + esc(fdate(s.d)) + "</span>" +
      '<span class="take-unit" lang="ja">' + esc(s.e && s.e !== "ソロ" ? s.e : "") + "</span>" +
      '<span class="take-members" lang="ja">' + esc(s.r.length ? s.r.join("、") : "") + "</span>" +
      '<span class="take-meta">' + esc(notes) + "</span>" +
      (s.u
        ? '<a class="take-play" href="' + esc(s.u) + '" target="_blank" rel="noopener noreferrer" aria-label="' +
          esc(s.t) + " " + esc(t("video.watch")) + '">' + ICON("play") + "</a>"
        : '<span class="take-play is-none" aria-hidden="true"></span>') +
      "</li>"
    );
  }

  function songGroupCard(g) {
    var facts = [];
    if (g.kinds.length) facts.push(g.kinds.join(" / "));
    var span =
      g.first.slice(0, 4) === g.last.slice(0, 4)
        ? g.first.slice(0, 4)
        : g.first.slice(0, 4) + "-" + g.last.slice(0, 4);
    facts.push(span);
    facts.push(num(g.rows.length) + " " + t("unit.times"));
    return (
      '<li class="song">' +
      '<div class="song-head"><h2 class="song-title" lang="ja">' + esc(g.title) + "</h2>" +
      '<span class="song-facts">' + esc(facts.join(" ／ ")) + "</span></div>" +
      '<ol class="takes">' + g.rows.map(function (s) { return songRow(s); }).join("") + "</ol></li>"
    );
  }

  function thumbHtml(src, fallback) {
    var fb = ' data-fallback="' + esc(fallback || "") + '"';
    return src
      ? '<span class="record-thumb"' + fb + '><img src="' + esc(src) + '" width="112" height="63" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" onerror="this.parentNode.classList.add(\'is-empty\');this.remove();"></span>'
      : '<span class="record-thumb is-empty" aria-hidden="true"' + fb + "></span>";
  }

  function eventRow(e) {
    var rk = resultRank(e.result);
    var resultHtml = "";
    if (e.result) {
      resultHtml =
        '<span class="record-result' + (rk === "champion" ? " is-champion" : rk === "host" ? " is-host" : "") + '" lang="ja">' +
        esc(String(e.result).trim()) + "</span>";
    }
    return (
      '<li class="record has-thumb' + (rk === "champion" ? " is-champion" : rk === "host" ? " is-host" : "") + '">' +
      '<span class="record-date">' + esc(e.dateText || fdate(e.date)) + "</span>" +
      thumbHtml(e.m, e.content || e.result) +
      '<div class="record-main">' +
      '<h3 class="record-title" lang="ja">' +
      (e.announce ? '<a href="' + esc(e.announce) + '" target="_blank" rel="noopener noreferrer">' + esc(e.name) + "</a>" : esc(e.name)) +
      "</h3>" +
      '<span class="record-side">' + resultHtml +
      (e.playlist
        ? '<a class="record-link" href="' + esc(e.playlist) + '" target="_blank" rel="noopener noreferrer">' +
          esc(t("section.collections")) + "</a>"
        : "") +
      "</span></div>" +
      '<p class="record-sub">' +
      (e.content ? '<span><span class="k">' + esc(t("filter.content")) + '</span><span class="v">' + esc(e.content) + "</span></span>" : "") +
      (e.team ? '<span><span class="k">' + esc(t("field.team")) + '</span><span class="v">' + esc(e.team) + "</span></span>" : "") +
      (e.members.length ? '<span><span class="k">' + esc(t("filter.member")) + '</span><span class="v">' + esc(e.members.join("、")) + "</span></span>" : "") +
      (e.note ? '<span><span class="k">' + esc(t("field.note")) + '</span><span class="v">' + esc(e.note) + "</span></span>" : "") +
      "</p></li>"
    );
  }

  function goodsRow(g) {
    return (
      '<li class="record has-thumb">' +
      '<span class="record-date">' + esc(fdate(g.d)) + "</span>" +
      thumbHtml(g.m, g.k) +
      '<div class="record-main"><h3 class="record-title" lang="ja">' +
      (g.u
        ? '<a href="' + esc(g.u) + '" target="_blank" rel="noopener noreferrer">' + esc(g.t) + "</a>"
        : esc(g.t)) +
      "</h3></div>" +
      '<p class="record-sub">' +
      (g.k ? '<span><span class="k">' + esc(t("filter.kind")) + '</span><span class="v' +
        (g.k === "ライブ" ? " is-kind-live" : "") + '" lang="ja">' + esc(g.k) + "</span></span>" : "") +
      (g.n ? '<span><span class="k">' + esc(t("field.note")) + '</span><span class="v" lang="ja">' + esc(g.n) + "</span></span>" : "") +
      "</p></li>"
    );
  }

  /* --------------------------------------------------------------- views */
  function trendTableHtml() {
    var rows = (stats.monthly || []).slice().sort(function (a, b) {
      return a.y * 12 + a.m - (b.y * 12 + b.m);
    });
    if (!rows.length) return "";
    return (
      '<div class="table-wrap"><table class="table"><thead><tr>' +
      "<th>" + esc(t("table.ym")) + '</th><th class="num">' + esc(t("table.hours")) +
      '</th><th class="num">' + esc(t("table.live")) + '</th><th class="num">' + esc(t("table.clip")) +
      '</th><th class="num">' + esc(t("table.short")) + "</th></tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr><td>" + r.y + "." + pad2(r.m) + '</td><td class="num">' + num(r.lh, 1) +
          '</td><td class="num">' + num(r.n) + '</td><td class="num">' + num(r.cn) +
          '</td><td class="num">' + num(r.sn) + "</td></tr>";
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function dailyTableHtml(year) {
    var cal = stats.calendar || {};
    var keys = Object.keys(cal).filter(function (k) { return k.slice(0, 4) === String(year); }).sort();
    if (!keys.length) return "";
    return (
      '<div class="table-wrap"><table class="table">' +
      "<caption>" + esc(t("table.dailyOfYear", { y: year })) + "</caption>" +
      "<thead><tr><th>" + esc(t("table.date")) + '</th><th class="num">' + esc(t("table.hours")) +
      '</th><th class="num">' + esc(t("table.live")) + "</th></tr></thead><tbody>" +
      keys.map(function (k) {
        var rec = cal[k] || [0, 0];
        return "<tr><td>" + esc(fdate(k)) + '</td><td class="num">' + num(rec[0], 1) +
          '</td><td class="num">' + num(rec[1]) + "</td></tr>";
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function subsTableHtml() {
    var rows = (meta.subscribers || []).slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    if (!rows.length) return "";
    var byYear = {};
    rows.forEach(function (r) { byYear[r.d.slice(0, 4)] = r; });
    var keys = Object.keys(byYear).sort();
    return (
      '<div class="table-wrap"><table class="table">' +
      "<thead><tr><th>" + esc(t("table.year")) + '</th><th class="num">' + esc(t("kpi.subscribers")) +
      "</th></tr></thead><tbody>" +
      keys.map(function (k) {
        var r = byYear[k];
        return "<tr><td>" + k + '</td><td class="num">' + num(r.n) + "</td></tr>";
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function recentHtml() {
    var rows = stats.recent || [];
    if (!rows.length) return "";
    return (
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.recent")) + "</h2>" +
      '<a class="section-link" href="#/streams?sort=new">' + esc(t("section.allStreams")) + "</a></div>" +
      '<ul class="recent-list">' +
      rows
        .map(function (s) {
          return (
            '<li class="recent-row">' +
            '<span class="recent-date">' + esc(fdate(s.d)) + "</span>" +
            (s.u
              ? '<a class="recent-title" lang="ja" href="' + esc(s.u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.t) + "</a>"
              : '<span class="recent-title" lang="ja">' + esc(s.t) + "</span>") +
            '<span class="recent-dur">' + esc(dur(s.m)) + "</span>" +
            "</li>"
          );
        })
        .join("") +
      "</ul></section>"
    );
  }

  /* 全期間 + データのある年（配信の長さ／記録で共用） */
  function yearChips(act, current) {
    var years = Object.keys(stats.durationsByYear || {}).sort();
    if (!years.length) return "";
    return chipsHtml(
      [{ v: "", label: t("filter.all") }].concat(
        years.map(function (y) {
          return { v: y, label: y };
        })
      ),
      act,
      current
    );
  }

  function recordCell(label, value, sub) {
    return (
      '<div class="fact">' +
      '<span class="fact-label">' + esc(label) + "</span>" +
      '<span class="fact-value">' + value + "</span>" +
      '<span class="fact-sub">' + sub + "</span></div>"
    );
  }

  function recordsHtml() {
    var year = state.ry;
    var r = (year && stats.recordsByYear && stats.recordsByYear[year]) || stats.records;
    if (!r) return "";
    var cells = [];
    if (r.longest) {
      cells.push(
        recordCell(
          t("record.longest"),
          esc(dur(r.longest.m)),
          (r.longest.u
            ? '<a href="' + esc(r.longest.u) + '" target="_blank" rel="noopener noreferrer" lang="ja">' + esc(r.longest.t) + "</a>"
            : esc(r.longest.t)) + " ／ " + esc(fdate(r.longest.d))
        )
      );
    }
    if (r.dayMax) {
      cells.push(recordCell(t("record.dayMax"), esc(hoursText(r.dayMax.h)), esc(fdate(r.dayMax.d)) + " ／ " + num(r.dayMax.n) + " " + esc(t("unit.streams"))));
    }
    if (r.dayCount) {
      cells.push(recordCell(t("record.dayCount"), num(r.dayCount.n) + " " + esc(t("unit.streams")), esc(fdate(r.dayCount.d)) + " ／ " + esc(hoursText(r.dayCount.h))));
    }
    if (r.monthMax) {
      cells.push(recordCell(t("record.monthMax"), num(r.monthMax.n) + " " + esc(t("unit.streams")), r.monthMax.y + "." + (r.monthMax.m < 10 ? "0" + r.monthMax.m : r.monthMax.m) + " ／ " + esc(hoursText(r.monthMax.h))));
    }
    if (r.streak) {
      cells.push(recordCell(t("record.streak"), num(r.streak.days) + " " + esc(t("record.days")), esc(fdate(r.streak.from)) + " – " + esc(fdate(r.streak.to))));
    }
    if (!cells.length) return "";
    return (
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.records")) + "</h2>" +
      '<a class="section-link" href="#/streams?sort=dur' + (year ? "&y=" + encodeURIComponent(year) : "") + '">' +
      esc(t("section.longStreams")) + "</a></div>" +
      '<div style="margin-bottom:var(--s5)">' + yearChips("recyear", year) + "</div>" +
      '<div class="facts-grid">' + cells.join("") + "</div></section>"
    );
  }

  function viewSummary() {
    var c = meta.counts || {};
    var peak = (meta.subscribers || []).slice().sort(function (a, b) { return b.n - a.n; })[0] || { n: 0 };
    var range = meta.range && meta.range.length === 2
      ? fdate(meta.range[0]) + "〜" + fdate(meta.range[1])
      : meta.years && meta.years.length
        ? meta.years[0] + "〜" + meta.years[meta.years.length - 1]
        : "";

    var songCount = songs && songs.length ? songGroups(songs).length : 0;
    var youtube = (meta.links || []).filter(function (l) { return l.label === "YouTube"; })[0];
    var kpi = [
      { label: t("kpi.subscribers"), value: num(peak.n), unit: t("unit.people"), href: youtube && youtube.url, external: true },
      { label: t("kpi.streams"), value: num(c.streams), unit: t("unit.streams"), href: "#/streams" },
      { label: t("kpi.hours"), value: num(c.hours), unit: t("unit.hours"), href: "#/streams" },
      {
        label: t("kpi.songs") + " ／ " + num(c.songs) + " " + t("unit.singing"),
        value: num(songCount || c.songs),
        unit: t("unit.songs"),
        href: "#/songs",
      },
      { label: t("kpi.events"), value: num(c.events), unit: t("unit.events"), href: "#/events" },
      { label: t("kpi.partners"), value: num(c.partners), unit: t("unit.people"), href: "#/collabs" },
    ];

    var kpiHtml = kpi
      .map(function (k) {
        var inner =
          '<div class="kpi-value">' + k.value + "<small>" + esc(k.unit) +
          '</small></div><div class="kpi-label">' + esc(k.label) + "</div>";
        if (!k.href) return '<div class="kpi">' + inner + "</div>";
        return (
          '<a class="kpi" href="' + esc(k.href) + '" aria-label="' +
          esc(k.label + " " + k.value + " " + k.unit) + '"' +
          (k.external ? ' target="_blank" rel="noopener noreferrer"' : "") +
          ">" + inner + "</a>"
        );
      })
      .join("");

    var timeline = (meta.milestones || [])
      .map(function (m) {
        return '<li><span class="t-date">' + esc(fdate(m.d)) + '</span><span class="t-label">' + esc(m.label) + "</span></li>";
      })
      .join("");

    var topPartners = (partners || []).slice(0, 12).map(function (p) {
      return { name: p.n, value: p.h, href: partnerLink(p.n) };
    });
    var maxP = topPartners.length ? topPartners[0].value : 1;
    var partnerBars = topPartners
      .map(function (it) {
        var pct = Math.max(2, (it.value / (maxP || 1)) * 100);
        return (
          '<div class="bar-row">' +
          '<a class="b-name" lang="ja" href="' + esc(it.href) + '" title="' + esc(it.name) + '">' + esc(it.name) + "</a>" +
          '<span class="b-track"><span class="b-fill" style="width:' + pct.toFixed(1) + '%"></span></span>' +
          '<span class="b-value">' + esc(hoursText(it.value)) + "</span></div>"
        );
      })
      .join("");

    var games = (stats.games || []).slice(0, 10);
    var maxG = games.length ? games[0].h : 1;
    var gameBars = games
      .map(function (g) {
        var pct = Math.max(2, (g.h / (maxG || 1)) * 100);
        return (
          '<div class="bar-row">' +
          '<button type="button" class="b-name" lang="ja" data-act="content" data-v="' + esc(g.name) + '">' + esc(g.name) + "</button>" +
          '<span class="b-track"><span class="b-fill" style="width:' + pct.toFixed(1) + '%"></span></span>' +
          '<span class="b-value">' + esc(hoursText(g.h)) + "</span></div>"
        );
      })
      .join("");

    var links = (meta.links || [])
      .map(function (l) {
        return (
          '<a class="link-row" href="' + esc(l.url || "#") + '" target="_blank" rel="noopener noreferrer">' +
          '<span class="link-name">' + esc(l.text || l.label) + "</span>" + ICON("arrow-up-right") + "</a>"
        );
      })
      .join("");

    var collections = meta.collections || [];
    var colHtml = "";
    var listHtml = "";

    var heatYear = Number(state.heatYear || latestYear());
    var heatRows = (stats.monthly || []).filter(function (r) { return r.y === heatYear; });
    var heatSum = heatRows.reduce(
      function (acc, r) {
        acc.lh += r.lh;
        acc.n += r.n;
        acc.cn += r.cn;
        acc.sn += r.sn;
        return acc;
      },
      { lh: 0, n: 0, cn: 0, sn: 0 }
    );
    var tableHead =
      '<thead><tr><th scope="col">' + esc(t("table.month")) + '</th><th scope="col" class="num">' + esc(t("table.hours")) +
      '</th><th scope="col" class="num">' + esc(t("table.live")) + '</th><th scope="col" class="num">' + esc(t("table.clip")) +
      '</th><th scope="col" class="num">' + esc(t("table.short")) + "</th></tr></thead>";

    var heatTable =
      '<details class="disclosure"><summary>' + ICON("chevron-down", "chev") + esc(t("table.show")) + "</summary>" +
      '<div class="disc-body"><div class="table-wrap"><table class="table">' +
      "<caption>" + esc(t("table.monthOfYear", { y: heatYear })) + "</caption>" + tableHead + "<tbody>" +
      heatRows
        .map(function (r) {
          return (
            "<tr><td>" + r.m + '</td><td class="num">' + num(r.lh, 1) + '</td><td class="num">' + num(r.n) +
            '</td><td class="num">' + num(r.cn) + '</td><td class="num">' + num(r.sn) + "</td></tr>"
          );
        })
        .join("") +
      '<tr><td><b>' + esc(t("table.total")) + '</b></td><td class="num"><b>' + num(heatSum.lh, 1) +
      '</b></td><td class="num"><b>' + num(heatSum.n) + '</b></td><td class="num"><b>' + num(heatSum.cn) +
      '</b></td><td class="num"><b>' + num(heatSum.sn) + "</b></td></tr>" +
      "</tbody></table></div></div></details>";

    var monthlyTable = "";

    return (
      '<div class="page-head page-head--masthead">' +
      '<div class="page-head-main">' +
      '<h1 class="masthead-title"><span class="masthead-name" lang="ja">葛葉</span>' +
      '<span class="masthead-archive">' + esc(t("site.archive")) + "</span></h1>" +
      pageNote() +
      "</div>" +
      (range ? '<p class="page-meta masthead-range">' + esc(range) + "</p>" : "") +
      "</div>" +
      '<section class="kpis" aria-label="' + esc(t("page.summary")) + '">' + kpiHtml + "</section>" +
      recentHtml() +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.yearly")) + "</h2></div>" +
      '<div class="chart" id="chart-yearly"></div></section>' +
      recordsHtml() +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.timeline")) + "</h2></div>" +
      '<ol class="timeline">' + timeline + "</ol></section>" +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.trend")) + "</h2>" +
      '<button type="button" class="section-action" data-act="datatable" data-table="trend">' +
      esc(t("action.dataView")) + "</button></div>" +
      '<div class="chart" id="chart-trend"></div></section>' +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.duration")) + "</h2></div>" +
      '<div style="margin-bottom:var(--s5)">' + yearChips("duryear", state.dy) + "</div>" +
      '<div class="chart" id="chart-duration"></div></section>' +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.calendar")) + "</h2>" +
      '<button type="button" class="section-action" data-act="datatable" data-table="daily">' +
      esc(t("action.dataView")) + "</button></div>" +
      '<div class="chips" id="heat-years" style="margin-bottom:var(--s5)"></div>' +
      '<div class="heat-wrap" id="chart-heat"></div>' + heatTable + "</section>" +
      '<div class="two-col">' +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.partners")) + "</h2>" +
      '<a class="section-link" href="#/collabs">' + esc(t("section.allPartners")) + "</a></div>" +
      '<div class="bar-list">' + partnerBars + "</div></section>" +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.games")) + "</h2></div>" +
      '<div class="bar-list">' + gameBars + "</div></section></div>" +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.subs")) + "</h2>" +
      '<button type="button" class="section-action" data-act="datatable" data-table="subs">' +
      esc(t("action.dataView")) + "</button></div>" +
      '<div class="chart" id="chart-subs"></div></section>' +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.links")) + "</h2></div>" +
      '<div class="links">' + links + "</div></section>"
    );
  }

  /* -------------------------------------------------------------- annual */
  /* 年度まとめは、その年が半年過ぎた 7 月 1 日から公開する。 */
  function annualYears() {
    var now = new Date();
    return (stats.yearly || [])
      .filter(function (r) {
        return r.n;
      })
      .map(function (r) {
        return r.y;
      })
      .filter(function (y) {
        return new Date(Number(y), 6, 1) <= now;
      })
      .sort(function (a, b) {
        return a - b;
      })
      .map(function (y) {
        return String(y);
      });
  }

  function annualRangeText() {
    var years = annualYears();
    return years.length ? years[0] + "–" + years[years.length - 1] : "";
  }

  function annualSelectedYear() {
    var years = annualYears();
    if (!years.length) return "";
    return years.indexOf(String(state.y)) >= 0 ? String(state.y) : years[years.length - 1];
  }

  function annualYoyText(p) {
    return (p >= 0 ? "+" : "-") + Math.abs(p).toFixed(1).replace(/\.0$/, "");
  }

  function annualData(year) {
    var y = String(year);
    var yearly = (stats.yearly || []).filter(function (r) {
      return String(r.y) === y;
    })[0];
    if (!yearly) return null;

    var months = (stats.monthly || [])
      .filter(function (r) {
        return String(r.y) === y;
      })
      .slice()
      .sort(function (a, b) {
        return a.m - b.m;
      });

    var songsInYear = (songs || []).filter(function (s) {
      return String(s.d || "").slice(0, 4) === y;
    });
    var originals = 0;
    var covers = 0;
    songsInYear.forEach(function (s) {
      if (s.k === "オリジナル") originals += 1;
      else if (s.k === "カバー") covers += 1;
    });

    var eventsInYear = (events || []).filter(function (e) {
      return String(e.date || "").slice(0, 4) === y;
    });
    var championEvents = eventsInYear
      .filter(function (e) {
        return resultRank(e.result) === "champion";
      })
      .slice()
      .sort(function (a, b) {
        return (a.date || "") < (b.date || "") ? -1 : (a.date || "") > (b.date || "") ? 1 : 0;
      });
    var hostEvents = eventsInYear
      .filter(function (e) {
        return resultRank(e.result) === "host";
      })
      .slice()
      .sort(function (a, b) {
        return (a.date || "") < (b.date || "") ? -1 : (a.date || "") > (b.date || "") ? 1 : 0;
      });

    var partnerRows = (partners || [])
      .filter(function (p) {
        return p.y && p.y[y] && p.y[y][0];
      })
      .map(function (p) {
        var collabCount =
          p.yc && p.yc[y] != null ? Number(p.yc[y]) : Number(p.y[y][0]) || 0;
        return { name: p.n, streams: collabCount, hours: p.y[y][1] || 0 };
      })
      .sort(function (a, b) {
        return (
          b.hours - a.hours ||
          b.streams - a.streams ||
          (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
        );
      });

    var gameRows = (games || [])
      .filter(function (g) {
        return g.y && g.y[y] && g.y[y][1] > 0;
      })
      .map(function (g) {
        return { name: g.n, streams: g.y[y][0] || 0, hours: g.y[y][1] || 0 };
      })
      .sort(function (a, b) {
        return (
          b.hours - a.hours ||
          b.streams - a.streams ||
          (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
        );
      });

    var start = y + "-01-01";
    var end = y + "-12-31";
    if (meta.range && meta.range[0] && meta.range[0] > start) start = meta.range[0];
    if (meta.range && meta.range[1] && meta.range[1] < end) end = meta.range[1];
    var partial = end < y + "-12-31";

    var liveEvents = (goods || [])
      .filter(function (g) {
        return (
          String(g.d || "").slice(0, 4) === y &&
          g.k === "ライブ" &&
          g.d &&
          g.d <= end &&
          !/キャンセル/.test(g.n || "")
        );
      })
      .slice()
      .sort(function (a, b) {
        return a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
      });

    var timeline = [];
    championEvents.forEach(function (e) {
      timeline.push({
        kind: "champion",
        date: e.date,
        dateText: e.dateText || fdate(e.date),
        name: e.name,
        url: e.announce || "",
      });
    });
    hostEvents.forEach(function (e) {
      timeline.push({
        kind: "host",
        date: e.date,
        dateText: e.dateText || fdate(e.date),
        name: e.name,
        url: e.announce || "",
      });
    });
    liveEvents.forEach(function (g) {
      timeline.push({
        kind: "live",
        date: g.d,
        dateText: fdate(g.d),
        name: g.t,
        url: g.u || "",
      });
    });
    var kindOrder = { champion: 0, host: 1, live: 2 };
    timeline.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return kindOrder[a.kind] - kindOrder[b.kind] || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });
    var timelineCounts = {
      champion: championEvents.length,
      host: hostEvents.length,
      live: liveEvents.length,
    };

    var subsAll = (meta.subscribers || []).slice().sort(function (a, b) {
      return a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
    });
    var lastSub = null;
    var prevSub = null;
    subsAll.forEach(function (s) {
      if (s.d < y + "-01-01") prevSub = s;
      if (String(s.d || "").slice(0, 4) === y) lastSub = s;
    });
    var subGain = lastSub ? lastSub.n - (prevSub ? prevSub.n : 0) : null;

    var prevYearly = (stats.yearly || []).filter(function (r) {
      return Number(r.y) === Number(y) - 1;
    })[0];
    var yoy =
      prevYearly && prevYearly.lh > 0
        ? ((Number(yearly.lh) - Number(prevYearly.lh)) / Number(prevYearly.lh)) * 100
        : null;

    var peak = null;
    months.forEach(function (m) {
      if (!peak || (m.lh || 0) > (peak.lh || 0)) peak = m;
    });

    var allGamesHours = 0;
    gameRows.forEach(function (g) {
      allGamesHours += g.hours;
    });
    var gameTotal = Math.max(Number(yearly.lh) || 0, allGamesHours);
    function gameShare(h) {
      return gameTotal ? (h / gameTotal) * 100 : 0;
    }
    var topGames = gameRows.slice(0, 5);
    var otherGames = gameRows.slice(5);
    var otherGamesHours = 0;
    otherGames.forEach(function (g) {
      otherGamesHours += g.hours;
    });
    var nonGameHours = Math.max(0, (Number(yearly.lh) || 0) - allGamesHours);
    var otherHours = otherGamesHours + nonGameHours;
    var gameCells = topGames.map(function (g) {
      return {
        name: g.name,
        fullName: g.name,
        hours: g.hours,
        count: g.streams,
        share: gameShare(g.hours),
        type: "game",
      };
    });
    if (otherHours > 0.01) {
      gameCells.push({
        name: t("annual.other"),
        fullName: t("annual.other"),
        hours: otherHours,
        count: otherGames.length,
        share: gameShare(otherHours),
        type: "other",
        sub: t("annual.otherBreakdown", {
          n: num(otherGames.length),
          h: hoursText(nonGameHours),
        }),
      });
    }

    var topPartners = partnerRows.slice(0, 10);
    var restPartners = partnerRows.slice(10);
    var otherPartnerHours = 0;
    restPartners.forEach(function (p) {
      otherPartnerHours += p.hours;
    });

    var resultCounts = { champion: 0, runnerup: 0, third: 0, top10: 0, out: 0, host: 0, other: 0 };
    eventsInYear.forEach(function (e) {
      var k = resultRank(e.result);
      if (k === "unknown" || k === "other") k = "other";
      if (resultCounts[k] == null) k = "other";
      resultCounts[k] += 1;
    });
    var resultOrder = ["champion", "runnerup", "third", "top10", "out", "host", "other"];
    var results = [];
    resultOrder.forEach(function (k) {
      if (!resultCounts[k]) return;
      results.push({
        key: k,
        label: t("result." + k),
        count: resultCounts[k],
      });
    });
    var resultTotal = eventsInYear.length;
    var acc = 0;
    results.forEach(function (s, i) {
      var pct =
        i === results.length - 1
          ? 100 - acc
          : Math.round((s.count / (resultTotal || 1)) * 10000) / 100;
      s.pct = pct;
      acc += pct;
    });

    return {
      year: y,
      yearly: yearly,
      months: months,
      hours: Number(yearly.lh) || 0,
      streams: Number(yearly.live) || 0,
      records: Number(yearly.n) || 0,
      songs: songsInYear.length,
      originals: originals,
      covers: covers,
      events: eventsInYear.length,
      champions: championEvents.length,
      championEvents: championEvents,
      hostEvents: hostEvents,
      liveEvents: liveEvents,
      timeline: timeline,
      timelineCounts: timelineCounts,
      partners: partnerRows.length,
      topPartners: topPartners,
      otherPartners: { count: restPartners.length, hours: otherPartnerHours },
      games: gameRows,
      topGames: topGames,
      gameCells: gameCells,
      gameTotal: gameTotal,
      nonGameHours: nonGameHours,
      recordsByYear: (stats.recordsByYear || {})[y] || null,
      peak: peak,
      dates: { start: start, end: end, partial: partial },
      lastSub: lastSub,
      subGain: subGain,
      yoy: yoy,
      results: results,
      resultTotal: resultTotal,
    };
  }

  function annualSummary(d) {
    var parts = [];
    parts.push(
      t("annual.summary.s1", {
        year: d.year,
        streams: num(d.streams),
        hours: hoursText(d.hours),
      })
    );
    var topGame = d.topGames[0];
    var topPartner = d.topPartners[0];
    if (topGame && topPartner) {
      parts.push(t("annual.summary.s2", { game: topGame.name, partner: topPartner.name }));
    } else if (topGame) {
      parts.push(t("annual.summary.s2Game", { game: topGame.name }));
    } else if (topPartner) {
      parts.push(t("annual.summary.s2Partner", { partner: topPartner.name }));
    }
    if (d.champions) {
      parts.push(
        t("annual.summary.s3", {
          songs: num(d.songs),
          events: num(d.events),
          wins: num(d.champions),
        })
      );
    } else {
      parts.push(
        t("annual.summary.s3NoWin", {
          songs: num(d.songs),
          events: num(d.events),
        })
      );
    }
    return parts.join("");
  }

  function annualYearsChipsHtml(selected) {
    return (
      '<div class="annual-years" role="group" aria-label="' + esc(t("annual.yearGroup")) + '">' +
      chipsHtml(
        annualYears().map(function (y) {
          return { v: y, label: y };
        }),
        "annualyear",
        selected
      ) +
      "</div>"
    );
  }

  function annualResultsHtml(d) {
    if (!d.results.length) return "";
    var total = d.resultTotal;
    var head =
      '<div class="annual-subhead"><h3>' + esc(t("annual.results")) + "</h3>" +
      '<span class="annual-subhead-meta">' + esc(t("annual.resultsTotal", { n: num(total) })) + "</span></div>";
    if (d.results.length < 2) {
      return (
        '<div class="annual-results">' + head +
        '<p class="annual-results-single">' +
        esc(d.results[0].label + " " + num(d.results[0].count) + " " + t("unit.events")) +
        "</p>" +
        '<p class="annual-note">' + esc(t("annual.resultsNote")) + "</p></div>"
      );
    }
    var bar = d.results
      .map(function (s) {
        return (
          '<span class="results-seg results-seg--' + s.key + '" style="width:' + s.pct.toFixed(2) +
          '%" title="' + esc(s.label + " " + num(s.count)) + '"></span>'
        );
      })
      .join("");
    var legend = d.results
      .map(function (s) {
        return (
          '<li><span class="results-swatch results-swatch--' + s.key + '"></span>' +
          '<span class="results-label">' + esc(s.label) + "</span>" +
          '<span class="results-count">' + num(s.count) + "</span></li>"
        );
      })
      .join("");
    return (
      '<div class="annual-results">' + head +
      '<div class="results-bar" aria-hidden="true">' + bar + "</div>" +
      '<ul class="results-legend">' + legend + "</ul>" +
      '<p class="annual-note">' + esc(t("annual.resultsNote")) + "</p></div>"
    );
  }

  function annualTimelineHtml(d) {
    if (!d.timeline.length) {
      return '<p class="annual-note">' + esc(t("annual.timelineEmpty")) + "</p>";
    }
    var rows = d.timeline
      .map(function (ev) {
        var name = ev.url
          ? '<a class="annual-timeline-name" lang="ja" href="' + esc(ev.url) +
            '" target="_blank" rel="noopener noreferrer">' + esc(ev.name) + "</a>"
          : '<span class="annual-timeline-name" lang="ja">' + esc(ev.name) + "</span>";
        return (
          '<li class="annual-timeline-item is-' + ev.kind + '">' +
          '<span class="annual-timeline-date">' + esc(ev.dateText) + "</span>" +
          '<span class="annual-timeline-dot" aria-hidden="true"></span>' +
          '<div class="annual-timeline-body">' +
          '<span class="annual-timeline-kind is-' + ev.kind + '">' +
          esc(t("annual.timeline." + ev.kind)) + "</span>" +
          name +
          "</div></li>"
        );
      })
      .join("");
    return '<ol class="annual-timeline">' + rows + "</ol>";
  }

  function annualRecordsHtml(d) {
    var r = d.recordsByYear;
    if (!r) return "";
    var cells = [];
    if (r.longest) {
      cells.push(
        recordCell(
          t("record.longest"),
          esc(dur(r.longest.m)),
          (r.longest.u
            ? '<a href="' + esc(r.longest.u) + '" target="_blank" rel="noopener noreferrer" lang="ja" title="' +
              esc(r.longest.t) + '">' + esc(r.longest.t) + "</a>"
            : '<span lang="ja">' + esc(r.longest.t) + "</span>") +
            " ／ " + esc(fdate(r.longest.d))
        )
      );
    }
    if (r.dayMax) {
      cells.push(
        recordCell(
          t("record.dayMax"),
          esc(hoursText(r.dayMax.h)),
          esc(fdate(r.dayMax.d)) + " ／ " + num(r.dayMax.n) + " " + esc(t("unit.streams"))
        )
      );
    }
    if (r.streak) {
      cells.push(
        recordCell(
          t("record.streak"),
          num(r.streak.days) + " " + esc(t("record.days")),
          esc(fdate(r.streak.from)) + " – " + esc(fdate(r.streak.to))
        )
      );
    }
    return cells.length ? '<div class="facts-grid annual-records">' + cells.join("") + "</div>" : "";
  }

  function viewAnnual() {
    var years = annualYears();
    if (!years.length) {
      return (
        pageHead("page.annual", "", "notes.annualRule") +
        emptyState(t("annual.empty"), false)
      );
    }
    var year = annualSelectedYear();
    var d = annualData(year);
    if (!d) {
      return (
        pageHead("page.annual", "", "notes.annualRule") +
        emptyState(t("annual.empty"), false)
      );
    }

    var hoursSub;
    if (d.dates.partial) {
      hoursSub = esc(t("annual.partial", { d: fdate(d.dates.end) }));
    } else if (d.yoy == null) {
      hoursSub = esc(t("annual.f.hoursNoPrev"));
    } else {
      hoursSub = esc(t("chart.yoy", { p: annualYoyText(d.yoy) }));
    }

    var topPartner = d.topPartners[0];
    var facts = [
      recordCell(t("annual.f.hours"), esc(hoursText(d.hours)), hoursSub),
      recordCell(
        t("annual.f.streams"),
        num(d.streams),
        esc(t("annual.f.streamsSub", { n: num(d.records) }))
      ),
      recordCell(
        t("annual.f.songs"),
        num(d.songs),
        esc(t("annual.f.songsSub", { o: num(d.originals), c: num(d.covers) }))
      ),
      recordCell(
        t("annual.f.events"),
        num(d.events),
        esc(
          d.champions
            ? t("annual.f.eventsSub", { w: num(d.champions) })
            : t("annual.f.eventsSubNone")
        )
      ),
      recordCell(
        t("annual.f.partners"),
        num(d.partners),
        topPartner
          ? '<a href="' + esc(partnerLink(topPartner.name)) + '" lang="ja">' + esc(topPartner.name) +
            "</a>（" + esc(hoursText(topPartner.hours)) + "）"
          : "—"
      ),
      recordCell(
        t("annual.f.subs"),
        d.subGain == null ? "—" : (d.subGain > 0 ? "+" : "") + num(d.subGain),
        d.lastSub
          ? esc(t("annual.f.subsSub", { n: num(d.lastSub.n), d: fdate(d.lastSub.d) }))
          : "—"
      ),
    ];

    var gameBlock;
    if (d.gameCells.length >= 4) {
      gameBlock =
        '<div class="annual-games-block">' +
        '<div class="annual-subhead"><h3>' + esc(t("annual.games")) + "</h3>" +
        '<span class="annual-subhead-meta">' + esc(hoursText(d.gameTotal)) + "</span></div>" +
        '<div class="annual-wide annual-treemap"><div class="chart" id="chart-games"></div></div>' +
        '<p class="annual-note">' + esc(t("annual.gamesNote")) + "</p></div>";
    } else {
      gameBlock = '<p class="annual-note">' + esc(t("annual.gamesEmpty")) + "</p>";
    }

    var otherPartners =
      d.otherPartners.count > 0
        ? '<p class="annual-other-row">' +
          esc(t("annual.otherPartners", { n: num(d.otherPartners.count), h: hoursText(d.otherPartners.hours) })) +
          "</p>"
        : "";

    var records = annualRecordsHtml(d);
    var results = annualResultsHtml(d);
    var timelineHtml = annualTimelineHtml(d);
    var partnersMeta = t("annual.partnersMeta");
    var timelineMeta = [
      { key: "champion", count: d.timelineCounts.champion },
      { key: "host", count: d.timelineCounts.host },
      { key: "live", count: d.timelineCounts.live },
    ]
      .filter(function (x) { return x.count > 0; })
      .map(function (x) {
        return t("annual.timeline." + x.key) + " " + num(x.count);
      })
      .join(t("annual.metaSep"));

    return (
      pageHead("page.annual", annualRangeText(), ["notes.annualRule", "notes.partnersOld"]) +
      annualYearsChipsHtml(year) +
      '<article class="annual" aria-labelledby="annual-year">' +
      '<div class="annual-head">' +
      '<h2 class="annual-year" id="annual-year">' + esc(d.year) + "</h2>" +
      '<div class="annual-head-body">' +
      '<p class="annual-period">' + esc(fdate(d.dates.start) + "–" + fdate(d.dates.end)) +
      (d.dates.partial
        ? ' <span class="annual-partial">' + esc(t("annual.inProgress")) + "</span>"
        : "") +
      "</p>" +
      '<p class="annual-summary">' + esc(annualSummary(d)) + "</p>" +
      "</div></div>" +
      '<section class="section">' +
      '<div class="section-head"><h2>' + esc(t("annual.section.numbers")) + "</h2></div>" +
      '<div class="facts-grid annual-facts">' + facts.join("") + "</div></section>" +
      '<section class="section">' +
      '<div class="section-head"><h2>' + esc(t("annual.section.shape")) + "</h2>" +
      '<a class="section-link" href="#/streams?y=' + encodeURIComponent(d.year) + '">' +
      esc(t("section.allStreams")) + "</a></div>" +
      '<div class="chart" id="chart-annual"></div></section>' +
      '<section class="section">' +
      '<div class="section-head"><h2>' + esc(t("annual.section.breakdown")) + "</h2></div>" +
      gameBlock + "</section>" +
      '<section class="section">' +
      '<div class="section-head annual-section-head"><h2>' + esc(t("annual.partners")) + "</h2>" +
      '<span class="annual-subhead-meta">' + esc(partnersMeta) + "</span></div>" +
      '<div class="annual-wide annual-scatter"><div class="chart" id="chart-partners"></div></div>' +
      otherPartners +
      '<p class="annual-note">' + esc(t("annual.partnersRead")) + "</p>" +
      '<p class="annual-note">' + esc(t("annual.partnersNote")) + "</p></section>" +
      '<section class="section">' +
      '<div class="section-head"><h2>' + esc(t("annual.timeline")) + "</h2>" +
      '<span class="annual-subhead-meta">' + esc(timelineMeta) + "</span></div>" +
      timelineHtml + "</section>" +
      '<section class="section">' +
      '<div class="section-head"><h2>' + esc(t("annual.section.records")) + "</h2>" +
      '<a class="section-link" href="#/streams?sort=dur&y=' + encodeURIComponent(d.year) + '">' +
      esc(t("section.longStreams")) + "</a></div>" +
      records + results +
      "</section></article>"
    );
  }

  function viewStreamsSkeleton() {
    return pageHead("page.streams") + '<div class="skeleton">' + esc(t("skeleton.streams")) + "</div>";
  }

  function viewNotFound() {
    return (
      '<div class="page-head">' +
      '<div class="page-head-main">' +
      "<h1>" + esc(t("page.notfound")) + "</h1></div></div>" +
      '<div class="empty"><p>' + esc(t("error.notfound")) + "</p>" +
      '<a class="btn btn-primary" href="#/summary">' + esc(t("error.home")) + "</a></div>"
    );
  }

  function viewStreams() {
    var list = sortStreams(streamsFiltered());
    var shown = list.slice(0, state.limit);
    var sorts = [
      { v: "new", label: t("sort.new") },
      { v: "old", label: t("sort.old") },
      { v: "dur", label: t("sort.dur") },
      { v: "views", label: t("sort.views") },
    ];

    return (
      pageHead("page.streams", "", hasViewCounts() ? "notes.views" : "") +
      '<div class="toolbar">' + searchField(searchPlaceholder()) +
      '<span class="count-line" aria-live="polite">' +
      esc(t("count.streams", { total: num(list.length), shown: num(shown.length) })) + "</span>" +
      '<span class="spacer"></span>' +
      '<span class="sort"><span class="sr-only">' + esc(t("sort.label")) + "</span>" +
      selectHtml("sort-streams", "sortsel", sorts, state.sort) + "</span></div>" +
      (list.length
        ? '<div class="card-grid">' + shown.map(streamCard).join("") + "</div>" +
          (list.length > shown.length
            ? '<button type="button" class="load-more" data-act="more">' +
              esc(t("loadmore", { n: num(list.length - shown.length) })) + "</button>"
            : "")
        : emptyState(t("empty.streams"), hasFilters()))
    );
  }

  /* 歌の年別歌唱数（歌ページの積み上げ棒） */
  function songYearRows() {
    var byYear = Object.create(null);
    (songs || []).forEach(function (s) {
      var y = (s.d || "").slice(0, 4);
      if (!y) return;
      var r = byYear[y] || (byYear[y] = { y: y, cover: 0, original: 0 });
      if (s.k === "オリジナル") r.original += 1;
      else if (s.k === "カバー") r.cover += 1;
    });
    return Object.keys(byYear)
      .sort()
      .map(function (y) {
        return byYear[y];
      });
  }

  function viewSongs() {
    var list = songsFiltered();
    var groups = songGroups(list);
    if (state.sort === "title") {
      groups.sort(function (a, b) { return a.title.localeCompare(b.title, "ja"); });
    }
    var shown = groups.slice(0, state.limit);
    var sorts = [
      { v: "new", label: t("sort.new") },
      { v: "title", label: t("sort.title") },
    ];

    var kinds = { "": (songs || []).length, "オリジナル": 0, "カバー": 0 };
    (songs || []).forEach(function (s) {
      if (kinds[s.k] != null) kinds[s.k] += 1;
    });
    var kindChips = chipsHtml(
      [
        { v: "", label: t("filter.all"), n: num(kinds[""]) },
        { v: "オリジナル", label: t("song.original"), n: num(kinds["オリジナル"]) },
        { v: "カバー", label: t("song.cover"), n: num(kinds["カバー"]) },
      ],
      "songkind",
      state.c
    );

    var topSongs = songGroups(songs || [])
      .slice()
      .sort(function (a, b) {
        return b.rows.length - a.rows.length || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
      })
      .slice(0, 8);
    var maxSing = topSongs.length ? topSongs[0].rows.length : 1;
    var topBars = topSongs
      .map(function (g) {
        return (
          '<div class="bar-row">' +
          '<a class="b-name" lang="ja" href="#/songs?q=' + encodeURIComponent(g.title) + '" title="' + esc(g.title) + '">' +
          esc(g.title) + "</a>" +
          '<span class="b-track"><span class="b-fill" style="width:' +
          Math.max(2, (g.rows.length / maxSing) * 100).toFixed(1) + '%"></span></span>' +
          '<span class="b-value">' + num(g.rows.length) + " " + esc(t("unit.times")) + "</span></div>"
        );
      })
      .join("");

    return (
      pageHead("page.songs") +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.songStats")) + "</h2></div>" +
      '<div class="chart" id="chart-song-years"></div></section>' +
      '<section class="section"><div class="section-head"><h2>' + esc(t("section.topSongs")) + "</h2>" +
      '<a class="section-link" href="#/songs">' + esc(t("section.allSongs")) + "</a></div>" +
      '<div class="bar-list">' + topBars + "</div></section>" +
      '<div style="margin-bottom:var(--s4)">' + kindChips + "</div>" +
      '<div class="toolbar">' + searchField(searchPlaceholder()) +
      '<span class="count-line" aria-live="polite">' +
      esc(t("count.songs", { groups: num(groups.length), list: num(list.length), shown: num(shown.length) })) +
      '</span><span class="spacer"></span>' +
      '<span class="sort"><span class="sr-only">' + esc(t("sort.label")) + "</span>" +
      selectHtml("sort-songs", "sortsel", sorts, state.sort) + "</span></div>" +
      (list.length
        ? takesHead() + '<ol class="records">' + shown.map(songGroupCard).join("") + "</ol>" +
          (groups.length > shown.length
            ? '<button type="button" class="load-more" data-act="more">' +
              esc(t("loadmore", { n: num(groups.length - shown.length) })) + "</button>"
            : "")
        : emptyState(t("empty.songs"), hasFilters()))
    );
  }

  function viewEvents() {
    var isGoods = state.tab === "goods";
    var list = isGoods ? goodsFiltered() : eventsFiltered();
    var shown = list.slice(0, state.limit);
    var champions = isGoods ? 0 : list.filter(function (e) { return resultRank(e.result) === "champion"; }).length;
    var sorts = [
      { v: "new", label: t("sort.new") },
      { v: "old", label: t("sort.old") },
    ];

    return (
      pageHead("page.events") +
      '<div class="tabs" role="group" aria-label="' + esc(t("page.events")) + '">' +
      '<button type="button" class="tab" data-act="tab" data-v="events" aria-pressed="' + (!isGoods) + '">' +
      esc(t("tab.events")) + "</button>" +
      '<button type="button" class="tab" data-act="tab" data-v="goods" aria-pressed="' + isGoods + '">' +
      esc(t("tab.goods")) + "</button></div>" +
      '<div class="toolbar">' + searchField(searchPlaceholder()) +
      '<span class="count-line" aria-live="polite">' +
      esc(t(isGoods ? "count.goods" : "count.events", { total: num(list.length), shown: num(shown.length) })) +
      (isGoods || !champions
        ? ""
        : '<span class="sep" aria-hidden="true">／</span><span class="count-accent">' +
          esc(t("count.champions", { n: num(champions) })) + "</span>") +
      '</span><span class="spacer"></span>' +
      '<span class="sort"><span class="sr-only">' + esc(t("sort.label")) + "</span>" +
      selectHtml("sort-events", "sortsel", sorts, state.sort) + "</span></div>" +
      (list.length
        ? '<ol class="records">' + shown.map(isGoods ? goodsRow : eventRow).join("") + "</ol>" +
          (list.length > shown.length
            ? '<button type="button" class="load-more" data-act="more">' +
              esc(t("loadmore", { n: num(list.length - shown.length) })) + "</button>"
            : "")
        : emptyState(t("empty.events"), hasFilters()))
    );
  }

  function partnerDetail(p) {
    var y = state.y;
    var inYear = function (d) { return !y || String(d || "").slice(0, 4) === y; };
    var allList = (streams || [])
      .filter(function (s) { return s.r.indexOf(p.n) >= 0; })
      .sort(function (a, b) { return a.d > b.d ? -1 : 1; });
    var list = y ? allList.filter(function (s) { return inYear(s.d); }) : allList;
    var recent = list.slice(0, 6);
    var songsWithAll = songs
      .filter(function (s) { return s.r.indexOf(p.n) >= 0 && inYear(s.d); })
      .sort(function (a, b) { return a.d > b.d ? -1 : 1; });
    var eventsWithAll = events
      .filter(function (e) { return e.members.indexOf(p.n) >= 0 && inYear(e.date); })
      .sort(function (a, b) { return (a.date || "") > (b.date || "") ? -1 : 1; });
    var songsWith = songsWithAll.slice(0, 6);
    var eventsWith = eventsWithAll.slice(0, 6);
    var st = y ? partnerYearStat(p, y) : { s: p.s, h: p.h, so: p.so, ev: p.ev };
    var firstDate = list.length ? list[list.length - 1].d : y ? "" : p.l;
    var lastDate = list.length ? list[0].d : y ? "" : p.f;

    // 分年时长直接用构建时算好的 p.y（2023 年以后是「联动20XX」表的值）
    var yearly = {};
    Object.keys(p.y || {}).forEach(function (k) { yearly[k] = p.y[k][1]; });
    var yKeys = Object.keys(yearly).sort();
    var maxY = Math.max.apply(null, yKeys.map(function (k) { return yearly[k]; }).concat([1]));
    var miniBars = yKeys
      .map(function (k) {
        return (
          '<div class="bar-row' + (String(y) === String(k) ? " is-on" : "") + '">' +
          '<span class="b-name">' + k + "</span>" +
          '<span class="b-track"><span class="b-fill" style="width:' +
          Math.max(2, (yearly[k] / maxY) * 100).toFixed(1) + '%"></span></span>' +
          '<span class="b-value">' + esc(hoursText(yearly[k])) + "</span></div>"
        );
      })
      .join("");

    var yearItems = [{ v: "", label: t("partner.allYears") }].concat(
      yKeys.slice().reverse().map(function (k) {
        return { v: k, label: t("partner.yearOption", { y: k }) };
      })
    );

    return (
      '<div class="page-head page-head--detail">' +
      '<div class="page-head-main">' +
      "<h1>" + esc(t("partner.title", { name: p.n })) + "</h1>" + pageNote("notes.partnersOld") + "</div>" +
      (y ? '<span class="page-meta">' + esc(t("partner.yearOption", { y: y })) + "</span>" : "") + "</div>" +
      '<div class="stat-line">' +
      "<span>" + esc(t("partner.liveCount")) + " <b>" + num(st.s) + "</b></span>" +
      "<span>" + esc(t("partner.hours")) + " <b>" + esc(hoursText(st.h)) + "</b></span>" +
      "<span>" + esc(t("partner.songs")) + " <b>" + num(st.so) + "</b></span>" +
      "<span>" + esc(t("partner.events")) + " <b>" + num(st.ev) + "</b></span>" +
      (firstDate ? "<span>" + esc(t("partner.first")) + " <b>" + esc(fdate(firstDate)) + "</b></span>" : "") +
      (lastDate ? "<span>" + esc(t("partner.last")) + " <b>" + esc(fdate(lastDate)) + "</b></span>" : "") +
      "</div>" +
      chipsHtml(yearItems, "year", state.y) +
      '<div class="bar-list bar-list--detail" style="margin-top:var(--s6)">' + miniBars + "</div>" +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn-primary" data-act="partner" data-v="' + esc(p.n) + '">' +
      esc(t("partner.filter")) + "</button>" +
      '<a class="btn-text" href="#/collabs">' + esc(t("partner.back")) + "</a></div>" +
      '<section class="section"><div class="section-head"><h2>' + esc(t("partner.recent")) + "</h2>" +
      '<span class="section-link">' + esc(t("partner.recentCount", { total: num(list.length), shown: num(recent.length) })) +
      "</span></div>" + '<div class="card-grid">' + recent.map(streamCard).join("") + "</div></section>" +
      (songsWith.length
        ? '<section class="section"><div class="section-head"><h2>' + esc(t("partner.songsTitle")) +
          '</h2><span class="section-link">' +
          esc(t("partner.newest", { total: num(songsWithAll.length), shown: num(songsWith.length) })) +
          '</span></div><ol class="takes takes--titled">' +
          songsWith.map(function (s) { return songRow(s, true); }).join("") + "</ol></section>"
        : "") +
      (eventsWith.length
        ? '<section class="section"><div class="section-head"><h2>' + esc(t("partner.eventsTitle")) +
          '</h2><span class="section-link">' +
          esc(t("partner.newest", { total: num(eventsWithAll.length), shown: num(eventsWith.length) })) +
          '</span></div><ol class="records">' + eventsWith.map(eventRow).join("") + "</ol></section>"
        : "")
    );
  }

  function viewCollabs() {
    if (state.p && !streams) {
      return pageHead("page.collabs") + '<div class="skeleton">' + esc(t("skeleton.partners")) + "</div>";
    }
    var selected = null;
    if (state.p) selected = partners.filter(function (p) { return p.n === state.p; })[0] || null;
    if (selected) return partnerDetail(selected);

    var list = partnersFiltered();
    var shown = list.slice(0, state.limit);
    var y = state.y;
    var maxH = 1;
    list.forEach(function (p) {
      var h = y ? partnerYearStat(p, y).h : p.h;
      if (h > maxH) maxH = h;
    });
    var rows = shown
      .map(function (p) {
        var st = y ? partnerYearStat(p, y) : { s: p.s, h: p.h, so: p.so, ev: p.ev };
        return (
          '<a class="partner-row" href="#/collabs?p=' + encodeURIComponent(p.n) + (y ? "&y=" + y : "") + '">' +
          '<span class="p-name" lang="ja">' + esc(p.n) + "</span>" +
          '<span class="p-metrics">' + esc(hoursText(st.h)) + " ／ " + num(st.s) + " " + esc(t("unit.times")) + "</span>" +
          '<span class="p-more"><span class="k">' + esc(t("partner.songs")) + "</span> " + num(st.so) +
          ' ／ <span class="k">' + esc(t("partner.events")) + "</span> " + num(st.ev) + " ／ " + esc(fdate(p.f)) + "</span>" +
          '<span class="p-bar"><i style="width:' + Math.max(2, (st.h / maxH) * 100).toFixed(1) + '%"></i></span></a>'
        );
      })
      .join("");

    var sorts = [
      { v: "h", label: t("sort.h") },
      { v: "s", label: t("sort.s") },
      { v: "so", label: t("sort.so") },
      { v: "recent", label: t("sort.recent") },
    ];

    return (
      pageHead("page.collabs", "", "notes.partnersOld") +
      '<div class="toolbar">' + searchField(searchPlaceholder()) +
      '<span class="count-line" aria-live="polite">' +
      esc(y ? t("count.yearPartners", { y: y, total: num(list.length), shown: num(shown.length) })
            : t("count.partners", { total: num(list.length), shown: num(shown.length) })) +
      '</span><span class="spacer"></span>' +
      '<span class="sort"><span class="sr-only">' + esc(t("sort.label")) + "</span>" +
      selectHtml("sort-collabs", "sortsel", sorts, state.sort) + "</span></div>" +
      (list.length
        ? '<div class="partners">' + partnerHead("collabs") + rows + "</div>" +
          (list.length > shown.length
            ? '<button type="button" class="load-more" data-act="more">' +
              esc(t("loadmore", { n: num(list.length - shown.length) })) + "</button>"
            : "")
        : emptyState(y ? t("empty.partnersYear", { y: y }) : t("empty.partners"), hasFilters()))
    );
  }

  /* --------------------------------------------------------------- games */
  function gamesFiltered() {
    var q = state.q.toLowerCase();
    return games
      .filter(function (g) {
        if (q && g.n.toLowerCase().indexOf(q) < 0) return false;
        if (state.y && !(g.y && g.y[state.y] && g.y[state.y][0])) return false;
        return true;
      })
      .sort(function (a, b) {
        if (state.sort === "last") return a.f > b.f ? -1 : a.f < b.f ? 1 : 0;
        if (state.sort === "name") return a.n.localeCompare(b.n, "ja");
        var ha = state.y ? (a.y[state.y] || [0, 0])[1] : a.h;
        var hb = state.y ? (b.y[state.y] || [0, 0])[1] : b.h;
        return hb - ha;
      });
  }

  function gameDetail(g) {
    var y = state.y;
    var stat = y ? g.y[y] || [0, 0] : [g.s, g.h];
    var yKeys = Object.keys(g.y || {}).sort();
    var maxY = 1;
    yKeys.forEach(function (k) {
      if (g.y[k][1] > maxY) maxY = g.y[k][1];
    });
    var miniBars = yKeys
      .map(function (k) {
        return (
          '<div class="bar-row' + (String(y) === String(k) ? " is-on" : "") + '"><span class="b-name">' + k + "</span>" +
          '<span class="b-track"><span class="b-fill" style="width:' +
          Math.max(2, (g.y[k][1] / maxY) * 100).toFixed(1) + '%"></span></span>' +
          '<span class="b-value">' + esc(hoursText(g.y[k][1])) + "</span></div>"
        );
      })
      .join("");

    var yearItems = [{ v: "", label: t("partner.allYears") }].concat(
      yKeys.slice().reverse().map(function (k) {
        return { v: k, label: t("partner.yearOption", { y: k }) };
      })
    );

    var recent = [];
    if (streams) {
      recent = streams
        .filter(function (s) {
          return s.k === "live" && s.c === g.n && (!y || s.d.slice(0, 4) === y);
        })
        .sort(function (a, b) { return a.d > b.d ? -1 : 1; })
        .slice(0, 6);
    }
    var maxP = g.p && g.p.length ? g.p[0].h : 1;

    return (
      '<div class="page-head page-head--detail">' +
      '<div class="page-head-main">' +
      '<h1 lang="ja">' + esc(g.n) + "</h1>" + pageNote() + "</div>" +
      (y ? '<span class="page-meta">' + esc(t("partner.yearOption", { y: y })) + "</span>" : "") + "</div>" +
      '<div class="stat-line">' +
      "<span>" + esc(t("game.liveCount")) + " <b>" + num(stat[0]) + "</b></span>" +
      "<span>" + esc(t("game.hours")) + " <b>" + esc(hoursText(stat[1])) + "</b></span>" +
      "<span>" + esc(t("game.first")) + " <b>" + esc(fdate(g.l)) + "</b></span>" +
      "<span>" + esc(t("game.last")) + " <b>" + esc(fdate(g.f)) + "</b></span>" +
      "</div>" +
      chipsHtml(yearItems, "year", state.y) +
      '<div class="bar-list bar-list--detail" style="margin-top:var(--s6)">' + miniBars + "</div>" +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn-primary" data-act="gamefilter" data-v="' + esc(g.n) + '">' +
      esc(t("game.filter")) + "</button>" +
      '<a class="btn-text" href="#/games">' + esc(t("game.back")) + "</a></div>" +
      (g.p && g.p.length
        ? '<section class="section"><div class="section-head"><h2>' + esc(t("game.topPartners")) + "</h2></div>" +
          '<div class="partners">' +
          g.p
            .map(function (p) {
              return (
                '<a class="partner-row" href="' + partnerLink(p.n) + '">' +
                '<span class="p-name" lang="ja">' + esc(p.n) + "</span>" +
                '<span class="p-metrics">' + esc(hoursText(p.h)) + " ／ " + num(p.s) + " " +
                esc(t("unit.times")) + "</span>" +
                '<span class="p-more"></span><span class="p-bar"><i style="width:' +
                Math.max(2, (p.h / (maxP || 1)) * 100).toFixed(1) + '%"></i></span></a>'
              );
            })
            .join("") +
          "</div></section>"
        : "") +
      '<section class="section"><div class="section-head"><h2>' + esc(t("game.recent")) + "</h2>" +
      '<span class="section-link">' +
      esc(t("partner.recentCount", { total: num(stat[0]), shown: num(recent.length) })) +
      "</span></div>" +
      (recent.length
        ? '<div class="card-grid">' + recent.map(streamCard).join("") + "</div>"
        : '<p class="empty">' + esc(t("skeleton.streams")) + "</p>") +
      "</section>"
    );
  }

  function viewGames() {
    var selected = null;
    if (state.g) selected = games.filter(function (g) { return g.n === state.g; })[0] || null;
    if (selected) return gameDetail(selected);

    var list = gamesFiltered();
    var shown = list.slice(0, state.limit);
    var maxH = 1;
    list.forEach(function (g) {
      var h = state.y ? (g.y[state.y] || [0, 0])[1] : g.h;
      if (h > maxH) maxH = h;
    });
    var rows = shown
      .map(function (g) {
        var s = state.y ? (g.y[state.y] || [0, 0])[0] : g.s;
        var h = state.y ? (g.y[state.y] || [0, 0])[1] : g.h;
        return (
          '<a class="partner-row" href="#/games?g=' + encodeURIComponent(g.n) + (state.y ? "&y=" + state.y : "") + '">' +
          '<span class="p-name" lang="ja">' + esc(g.n) + "</span>" +
          '<span class="p-metrics">' + esc(hoursText(h)) + " ／ " + num(s) + " " + esc(t("unit.times")) + "</span>" +
          '<span class="p-more"><span class="k">' + esc(t("game.last")) + "</span> " + esc(fdate(g.f)) + "</span>" +
          '<span class="p-bar"><i style="width:' + Math.max(2, (h / maxH) * 100).toFixed(1) + '%"></i></span></a>'
        );
      })
      .join("");

    return (
      pageHead("page.games") +
      '<div class="toolbar">' + searchField(searchPlaceholder()) +
      '<span class="count-line" aria-live="polite">' +
      esc(
        state.y
          ? t("game.countYear", { y: state.y, total: num(list.length), shown: num(shown.length) })
          : list.length === shown.length
            ? t("game.countTotal", { total: num(list.length) })
            : t("game.count", { total: num(list.length), shown: num(shown.length) })
      ) +
      '</span><span class="spacer"></span>' +
      '<span class="sort"><span class="sr-only">' + esc(t("sort.label")) + "</span>" +
      selectHtml("sort-games", "sortsel", [
        { v: "h", label: t("sort.gameHours") },
        { v: "last", label: t("sort.gameRecent") },
        { v: "name", label: t("sort.gameName") },
      ], state.sort) + "</span></div>" +
      (list.length
        ? '<div class="partners">' + partnerHead("games") + rows + "</div>" +
          (list.length > shown.length
            ? '<button type="button" class="load-more" data-act="more">' +
              esc(t("loadmore", { n: num(list.length - shown.length) })) + "</button>"
            : "")
        : emptyState(t("game.empty"), hasFilters()))
    );
  }

  /* --------------------------------------------------------------- render */
  function renderContent() {
    var view = document.getElementById("view");
    if (!view) return;
    var routeChanged = state.route !== lastRenderedRoute;
    lastRenderedRoute = state.route;
    var html = "";
    if (state.route === "summary") html = viewSummary();
    else if (state.route === "annual") html = viewAnnual();
    else if (state.route === "streams") html = streams ? viewStreams() : viewStreamsSkeleton();
    else if (state.route === "songs") html = viewSongs();
    else if (state.route === "events") html = viewEvents();
    else if (state.route === "collabs") html = viewCollabs();
    else if (state.route === "games") html = viewGames();
    else if (state.route === "notfound") html = viewNotFound();
    view.innerHTML = html;
    if (Charts && Charts.hideTip) Charts.hideTip();
    markClampedTitles(view);

    if (view.classList) {
      if (routeChanged && !prefersReducedMotion()) {
        view.classList.remove("is-enter");
        // 連続遷移でもアニメーションを最初からやり直すためのリフロー
        if (typeof view.offsetWidth === "number") void view.offsetWidth;
        view.classList.add("is-enter");
        if (enterTimer) clearTimeout(enterTimer);
        enterTimer = setTimeout(function () {
          view.classList.remove("is-enter");
        }, 800);
      } else {
        view.classList.remove("is-enter");
      }
    }

    if (state.route === "summary") mountSummaryCharts();
    if (state.route === "annual") mountAnnualCharts();
    if (state.route === "songs" && Charts && Charts.songYearBars) {
      Charts.songYearBars(document.getElementById("chart-song-years"), songYearRows());
    }
    if (
      (state.route === "streams" && !streams) ||
      (state.route === "collabs" && state.p && !streams) ||
      (state.route === "games" && state.g && !streams)
    ) {
      ensureStreams()
        .then(render)
        .catch(function () {
          view.innerHTML =
            '<div class="empty"><p>' + esc(t("error.streams")) + "</p>" +
            '<button type="button" class="btn btn-ghost" data-act="retry">' +
            esc(t("error.retry")) + "</button></div>";
        });
    }
  }

  function fitAnnualTimeline() {
    var list = document.querySelector(".annual-timeline");
    if (!list) return;
    var dates = list.querySelectorAll(".annual-timeline-date");
    if (!dates.length) return;
    var cs = window.getComputedStyle(dates[0]);
    var probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.position = "absolute";
    probe.style.left = "-9999px";
    probe.style.top = "0";
    probe.style.visibility = "hidden";
    probe.style.whiteSpace = "nowrap";
    probe.style.fontFamily = cs.fontFamily;
    probe.style.fontSize = cs.fontSize;
    probe.style.fontWeight = cs.fontWeight;
    probe.style.letterSpacing = cs.letterSpacing;
    probe.style.fontVariantNumeric = cs.fontVariantNumeric;
    document.body.appendChild(probe);
    var width = 0;
    for (var i = 0; i < dates.length; i++) {
      probe.textContent = dates[i].textContent;
      width = Math.max(width, probe.getBoundingClientRect().width);
    }
    probe.remove();
    list.style.setProperty("--timeline-date-w", Math.max(120, Math.ceil(width + 4)) + "px");
  }

  function mountAnnualCharts() {
    var year = annualSelectedYear();
    var d = year ? annualData(year) : null;
    if (!d || !Charts) return;
    if (Charts.yearLine) {
      Charts.yearLine(document.getElementById("chart-annual"), d.year, d.months, {
        total: d.hours,
      });
    }
    if (Charts.gameTreemap && d.gameCells.length >= 4) {
      Charts.gameTreemap(
        document.getElementById("chart-games"),
        d.gameCells,
        { year: d.year, total: d.gameTotal }
      );
    }
    if (Charts.partnerScatter && d.topPartners.length >= 4) {
      Charts.partnerScatter(
        document.getElementById("chart-partners"),
        d.topPartners,
        { year: d.year }
      );
    }
    fitAnnualTimeline();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitAnnualTimeline);
    }
  }

  function mountSummaryCharts() {
    var animate = false;
    if (!summaryMotionDone) {
      summaryMotionDone = true;
      animate = !prefersReducedMotion();
    }
    if (Charts) {
      Charts.yearlyBars(document.getElementById("chart-yearly"), stats.yearly || [], latestYear());
      Charts.trend(document.getElementById("chart-trend"), stats.monthly || [], animate);
      var durEl = document.getElementById("chart-duration");
      var durBins =
        (state.dy && stats.durationsByYear && stats.durationsByYear[state.dy]) || stats.durations || [];
      if (Charts.durationBars) Charts.durationBars(durEl, durBins);
      else if (durEl) durEl.innerHTML = "";
      Charts.subscribers(document.getElementById("chart-subs"), meta.subscribers || [], animate);
    }
    var hy = Number(state.heatYear || latestYear());
    var heat = document.getElementById("chart-heat");
    var yearsEl = document.getElementById("heat-years");
    if (yearsEl) {
      var years = (stats.yearly || []).filter(function (r) { return r.n; }).map(function (r) { return r.y; });
      yearsEl.innerHTML = years
        .map(function (y) {
          return (
            '<button type="button" class="chip" data-act="heatyear" data-v="' + y + '" aria-pressed="' +
            (hy === y) + '">' + y + "</button>"
          );
        })
        .join("");
    }
    if (heat && Charts) Charts.heatmap(heat, stats.calendar || {}, hy);
  }

  function render() {
    renderChrome();
    renderFilters();
    renderContent();
  }

  /* --------------------------------------------------------------- events */
  function setPartner(name) {
    var next = { p: name };
    if (state.route === "summary") next.route = "streams";
    setState(next);
  }

  function restoreSheetFocus(spec) {
    if (!spec) return;
    var nodes = document.querySelectorAll("#filter-sheet .fopt");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (
        n.getAttribute("data-act") === spec.act &&
        n.getAttribute("data-k") === spec.k &&
        n.getAttribute("data-v") === spec.v
      ) {
        if (n.focus) n.focus();
        return;
      }
    }
  }

  function handleAction(el) {
    var act = el.getAttribute("data-act");
    var v = el.getAttribute("data-v");
    if (act === "filtersheet") {
      setFilterSheet(!filterSheetOpen);
      return;
    }
    if (act === "filtersheet-close" || act === "filtersheet-apply") {
      setFilterSheet(false);
      return;
    }
    if (act === "datatable") {
      setDataModal(true, el.getAttribute("data-table"), el);
      return;
    }
    if (act === "datamodal-close") {
      setDataModal(false);
      return;
    }
    if (act === "retry") {
      ensureStreams()
        .then(render)
        .catch(function () { renderContent(); });
      return;
    }
    if (act === "year") {
      var y = el.getAttribute("data-y");
      if (y == null) y = el.getAttribute("data-v") || "";
      if (state.route === "summary") navigate("streams", { y: y, m: "" });
      else setState({ y: y === state.y ? "" : y, m: "" });
    } else if (act === "partner") {
      var name = v || "";
      if (state.route === "collabs" && name && state.p === name) {
        navigate("streams", { p: name, y: "", m: "", c: "", t: "", q: "", u: "", r: "" });
      } else {
        setPartner(name === state.p ? "" : name);
      }
    } else if (act === "month") {
      var yy = el.getAttribute("data-y") || "";
      var mm = el.getAttribute("data-m") || "";
      if (state.route !== "streams") navigate("streams", { y: yy, m: mm });
      else setState({ y: yy, m: mm });
    } else if (act === "content") {
      if (state.route === "events") setState({ c: v === state.c ? "" : v, limit: 60 });
      else if (state.route !== "streams") navigate("streams", { c: v === state.c ? "" : v, p: "", y: "", m: "", t: "" });
      else setState({ c: v === state.c ? "" : v });
    } else if (act === "type") {
      setState({ t: v === state.t ? "" : v });
    } else if (act === "kind") {
      setState({ c: v === state.c ? "" : v });
    } else if (act === "unit") {
      setState({ u: v === state.u ? "" : v });
    } else if (act === "event") {
      setState({ n: v === state.n ? "" : v, limit: 60 });
    } else if (act === "tags") {
      if (expandedTags[v]) delete expandedTags[v];
      else expandedTags[v] = 1;
      var foot = el.closest ? el.closest(".card-partners") : null;
      var target = null;
      for (var si = 0; si < (streams || []).length; si++) {
        if (streams[si].i === v) { target = streams[si]; break; }
      }
      if (foot && target) foot.innerHTML = streamTagsHtml(target);
    } else if (act === "result") {
      setState({ r: v === state.r ? "" : v });
    } else if (act === "tab") {
      setState(v === "goods" ? { tab: v, p: "", limit: 60 } : { tab: v, limit: 60 });
    } else if (act === "heatyear") {
      state.heatYear = v;
      syncUrl();
      renderContent();
    } else if (act === "annualyear") {
      if (!v || v === state.y) return;
      state.y = v;
      syncUrl();
      renderContent();
      var chip = document.querySelector('.chip[data-act="annualyear"][data-v="' + v + '"]');
      if (chip && chip.focus) chip.focus();
      return;
    } else if (act === "duryear") {
      state.dy = v;
      syncUrl();
      renderContent();
    } else if (act === "recyear") {
      state.ry = v;
      syncUrl();
      renderContent();
    } else if (act === "songkind") {
      setState({ c: v, limit: 60 });
    } else if (act === "gamefilter") {
      navigate("streams", { c: v, y: "", m: "", p: "", t: "", q: "", r: "", g: "" });
    } else if (act === "clear") {
      Object.assign(state, { p: "", y: "", m: "", c: "", t: "", q: "", u: "", r: "", n: "", g: "", limit: 60 });
      syncUrl();
      render();
    } else if (act === "more") {
      state.limit += 60;
      renderContent();
    }
    if (act !== "more" && act !== "tags" && act !== "heatyear") closeMenu();
  }

  function bindNav() {
    var toggle = document.getElementById("nav-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        setNav(!navState.open);
      });
    }
    var scrim = document.getElementById("nav-scrim");
    if (scrim) {
      scrim.addEventListener("click", function () {
        setNav(false);
      });
    }
    var nav = document.getElementById("site-nav");
    if (nav) {
      nav.addEventListener("click", function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest("a") : null;
        if (a) setNav(false);
      });
    }
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && navState.open) setNav(false);
    });
    window.addEventListener("resize", function () {
      if (navState.open && window.innerWidth >= 768) setNav(false);
    });
  }

  function bindEvents() {
    document.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest("[data-act]") : null;
      if (!el) return;
      var act = el.getAttribute("data-act");
      if (act === "sortsel") return;
      ev.preventDefault();
      var sheetFocus =
        filterSheetOpen && el.closest && el.closest("#filter-sheet")
          ? { act: act, k: el.getAttribute("data-k"), v: el.getAttribute("data-v") }
          : null;
      handleAction(el);
      if (sheetFocus && filterSheetOpen) restoreSheetFocus(sheetFocus);
    });

    document.addEventListener("change", function (ev) {
      var sel = ev.target;
      if (!sel || !sel.getAttribute) return;
      if (sel.getAttribute("data-act") === "sortsel") setState({ sort: sel.value, limit: 60 });
    });

    var searchTimer = null;
    var composing = false;

    function restoreSearchFocus() {
      var el = document.getElementById("search-input");
      if (!el || !el.focus) return;
      el.focus();
      var end = el.value.length;
      if (el.setSelectionRange) el.setSelectionRange(end, end);
    }

    function applyPageSearch(v) {
      clearTimeout(searchTimer);
      if (v === state.q) return;
      var hadFocus = document.activeElement && document.activeElement.id === "search-input";
      state.q = v;
      state.limit = 60;
      syncUrl();
      renderContent();
      if (hadFocus) restoreSearchFocus();
    }

    // 日本語入力の変換中は描き直さない（入力欄が作り直されて変換が途切れるため）。
    document.addEventListener(
      "compositionstart",
      function (ev) {
        if (ev.target && ev.target.id === "search-input") composing = true;
      },
      true
    );

    document.addEventListener(
      "compositionend",
      function (ev) {
        if (ev.target && ev.target.id === "search-input") {
          composing = false;
          applyPageSearch(ev.target.value);
        }
      },
      true
    );

    document.addEventListener("input", function (ev) {
      if (ev.target.id !== "search-input") return;
      if (composing || ev.isComposing) return;
      clearTimeout(searchTimer);
      var v = ev.target.value;
      searchTimer = setTimeout(function () {
        applyPageSearch(v);
      }, 260);
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.target.id !== "search-input") return;
      if (ev.key !== "Enter" || ev.isComposing) return;
      ev.preventDefault();
      applyPageSearch(ev.target.value);
    });

    bindFilterMenus();
    bindNav();

    /* ページ上部へ戻る（1 画面スクロールしたら出す。演出は付けない） */
    var toTop = document.getElementById("to-top");
    if (toTop) {
      var toTopTick = false;
      var syncToTop = function () {
        var y = window.pageYOffset || document.documentElement.scrollTop || 0;
        var vh = window.innerHeight || 0;
        var on = y > Math.max(600, vh);
        if (on === toTop.hidden) toTop.hidden = !on;
      };
      var onScroll = function () {
        if (toTopTick) return;
        toTopTick = true;
        if (window.requestAnimationFrame) {
          window.requestAnimationFrame(function () {
            toTopTick = false;
            syncToTop();
          });
        } else {
          toTopTick = false;
          syncToTop();
        }
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", syncToTop, { passive: true });
      toTop.addEventListener("click", function () {
        window.scrollTo({ top: 0 });
        var mainEl = document.getElementById("main");
        if (mainEl && mainEl.focus) mainEl.focus({ preventScroll: true });
        syncToTop();
      });
      syncToTop();
    }

    window.addEventListener("hashchange", function () {
      closeMenu();
      setNav(false);
      setFilterSheet(false);
      setDataModal(false);
      var parsed = parseHash();
      if (sameState(parsed, state) && location.hash === currentHash()) return;
      Object.assign(state, parsed);
      render();
      if (state.route === "annual") syncUrl();
      window.scrollTo({ top: 0, behavior: "auto" });
    });

    window.KZ_onLangChange = function () {
      I18N.applyStatic();
      applyYearRangeText();
      applyDataNotes();
      closeMenu();
      setNav(false);
      setFilterSheet(false);
      setDataModal(false);
      render();
    };

    var toggleEl = document.getElementById("lang-toggle");
    if (toggleEl) {
      toggleEl.addEventListener("click", function () {
        if (I18N) I18N.set(I18N.lang === "zh" ? "ja" : "zh");
      });
    }
  }

  /* ----------------------------------------------------------------- boot */
  function setStaticIcons() {
    var nt = document.getElementById("nav-toggle");
    if (nt) nt.innerHTML = ICON("menu");
    var fc = document.getElementById("filter-close");
    if (fc) fc.innerHTML = ICON("x");
    var dmc = document.getElementById("data-modal-close");
    if (dmc) dmc.innerHTML = ICON("x");
  }

  function boot() {
    if (I18N) I18N.applyStatic();
    applyYearRangeText();
    applyDataNotes();
    setStaticIcons();
    if (Charts && Charts.installTooltips) Charts.installTooltips();
    Object.assign(state, parseHash());
    if (!state.heatYear) state.heatYear = latestYear();
    var bd = document.getElementById("build-date");
    if (bd) bd.textContent = fdate(meta.generated);
    var dbd = document.querySelector("[data-drawer-build-date]");
    if (dbd) dbd.textContent = fdate(meta.generated);
    bindEvents();
    if (location.hash !== currentHash()) {
      try {
        history.replaceState(null, "", currentHash());
      } catch (e) {}
    }
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
