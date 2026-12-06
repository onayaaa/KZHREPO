# 维护者说明（中文）

面向维护者：数据来源、重建、发布。读者版见 [README.md](README.md)（日文）与 [README.zh.md](README.zh.md)。

## 1. 目录结构

```
kzhdata/                 数据源（只读）
site/                    Vercel 发布的目录
  index.html / 404.html  单页外壳（ja 默认，可切 zh）
  assets/css|fonts|js    样式、Geist woff2、app/i18n/icons/charts
  assets/js/vendor       SnapDOM 3.9.0（MIT，年度长图导出，按需加载）
  assets/data/*.js       生成数据（window.KZ.*）+ build-report.txt。app.js がルートごとに遅延読み込み
tools/build_site.py      xlsx → 站点数据（openpyxl）
tools/build_icons.mjs    reicon → icons.js
tools/serve.cmd|ps1|mjs  本地预览启动器（双击 serve.cmd；Node 静态服务器）
tools/prerender_pages.mjs 6 个子页的预渲染快照（需 puppeteer-core + 本机 Edge）
tools/make_og.py         生成 site/assets/og/og.png（需 Pillow）
.github/workflows/pages.yml  push / 每 12 小时构建并部署 Vercel
vercel.json / .vercelignore  只发布 site/
design-system/           ui-ux-pro-max 产物（MASTER.md / tokens）
```

本地预览（**必须用 http，不能双击 `file://`**）：

**双击 `tools\serve.cmd`** 就行——会自动找空闲端口、起服务器、打开浏览器；关窗口或 Ctrl+C 结束。也可以：

```powershell
tools\serve.cmd                 # 默认 8000
tools\serve.cmd -Port 9000      # 指定端口
tools\serve.cmd -NoBrowser      # 不自动开浏览器
```

它优先用 `tools/serve.mjs`（Node，自带 MIME 表：`woff2` 是 `font/woff2`，未知路径回 `404.html`）；找不到 Node 才退回 `python -m http.server`（字体 content-type 会不标准，但不影响显示）。

不想用启动器时的等价命令：

```powershell
python -m http.server 8000 --directory site
```

然后打开 <http://127.0.0.1:8000/>；各页直接访问真实路径 `/streams/` `/annual/` `/songs/` `/events/` `/collabs/` `/games/`。

- 双击打开只会看到纯文字：资源引用是**绝对路径**（`/assets/...`），`file://` 下会落到盘符根目录 404；路由也靠 `location.pathname`，`file://` 下没有可用的路径。
- `/_vercel/insights/script.js` 在本地必然 404，是 Vercel 自己的路由，忽略即可。
- 改完 css/js 跑 `python tools/stamp_version.py`：它会按内容哈希自动改写 `ASSET_V` 和所有 HTML 里的 `?v=`（含 6 个预渲染页）。忘了跑也没关系，CI 会红。

## 2. 重新生成数据

```powershell
python tools/build_site.py   # 约 10 秒，读 kzhdata/ 9 个 xlsx，写 site/assets/data/
```

- 需要 `openpyxl`；失败写 `build-error.txt`（含 traceback）。
- 每次重写 `build-report.txt`（解析、年度校验、共演者校对、数据质量、里程碑、输出）与两份 README 中 `<!-- kz:stats:start/end -->` 之间的件数表（只动标记区间）。

### 从 Google 表格构建

线上当年册以 [Google 表格](https://docs.google.com/spreadsheets/d/1pWLb5vEkgbNesi2qKxTSWMYunSdbv8x41NNeivHFZ9k) 为准；`kzhdata/葛葉仓库2026.xlsx` 只是离线备份。

```powershell
python tools/build_site.py --google-sheet
```

- 下载到 `.cache/sheet.xlsx`（gitignore），按月份表名（如 `202701`）识别年份，只替换该年，其余年份读 `kzhdata/`；`KZ_SHEET_URL` 可覆盖地址。
- 年份不写死：缺年会在报告里报错。校验失败直接 `exit 1`，不静默回退：xlsx 文件头/体积、必需工作表（概要 / 歌 / 大会企画 / グッズ&イベント / 直播合集 / 订阅推移 / 直播时间）、至少一个月份表、月份表必须同年。
- 换年（如 2027）：表格换成 2027 版（月表 `202701…`、累计表齐全、去掉 2026 月表），`kzhdata/葛葉仓库2026.xlsx` 留在仓库；不改代码、不 push，下一次定时构建自动变成 2018–2027。
- 不加 `--google-sheet` 时只读本地 xlsx。

### 播放量（YouTube Data API v3）

- 构建时取 `streams[].vw`：`videos.list`、`part=statistics`，每批 50 个 ID。约 4,960 个唯一 ID，全量约 100 次请求、约 200 单位/天（配额 10,000）。
- key 读 `KZ_YT_API_KEY`；CI 用同名 secret。本地：`$env:KZ_YT_API_KEY="<key>"; python tools/build_site.py --refresh-views`。
- 缓存 `.cache/yt-views.json`（gitignore，CI 用 actions/cache），结构 `{"ts":epoch,"v":{id:views}}`；TTL 6 小时，未过期只补新 ID，`--refresh-views` 强制全量。
- 取不到时保留旧值/留空，前端不显示；失败不影响构建，报告第九节记录对象数、缓存、请求、成功/缺失（key 不入日志）。
- 首次配置：Google Cloud 启用 YouTube Data API v3 → 建 key（只限该 API）→ 仓库 Secrets 新增 `KZ_YT_API_KEY`。

## 3. 数据口径（改脚本前必读）

1. 月表 D 列单位是**分**，解析按分钟累加，最后 ÷60。
2. 月表末尾有页脚行（`总时间` / `総時間`），遇到必须停止，否则时长翻倍。
3. 日期列 A 只在该日首行有值；B 有值＝新配信，B 空但 C/D/F 有值＝上一条的分段，合并到上一条。
4. 2018 年有合并 sheet `201803~06`（正则 `^\d{6}~\d{2}$`），内部还有 `3月/4月…` 段头。
5. **歌 / 大会企画 / グッズ&イベント / 直播合集 / 概要 / 订阅推移是累计表**：后写覆盖前写，取最晚（2026）册；取第一个非空会得到旧值。
6. 直播合集 sheet 双区块：A/B/C＝游戏合集，E 列＝公式播放列表（`t:"game"|"list"`）。
7. 直播20XX 网格只含本配信且可能排除切り抜き，站内时长一律**按 type=live 行自算**。
8. **共演時間**（`partners[].h` / `y[年][1]`）2023 年起直接用「联动20XX」表（`parse_renzoku` 按年读；表里没有的相手记 0），本数 `s` 仍按配信记录数；2022 年以前按配信全尺自算。
9. `meta.counts.songTitles` 是「曲名でまとめた曲数」（`songs` の `t` を空白正規化して重複除去した数、現在 242）。概要の KPI とフッターの注記は `songs.js` を読まずにこれを使うので、**曲名の正規化を変えたら `build_site.py` と `app.js` の `songGroups()` を両方直す**。

### 年度校验（build-report 第三节，差异突变＝解析错）

| 年 | 站内 vs「直播时间」 | 年 | 站内 vs「直播时间」 |
| --- | --- | --- | --- |
| 2018 | +8.1%（官方未计 3–5 月） | 2023 | +0.2% |
| 2019 | +1.3% | 2024 | +0.0% |
| 2020 | +0.5% | 2025 | +0.8% |
| 2021 | +0.0% | 2026 | 1394.0 h vs 1393.9 h（+0.0%） |
| 2022 | −0.0% | | |

比的是 `yearly[y].lh`（配信のみ，不含番組・歌・切り抜き）。共演者校对只比 2023–2026（「联动」表只有 2023+），第四节把自算值与表值并列作对照。

### 数据更新

数据源统一在 `kzhdata/`（`DATA_DIR`，见 `tools/build_site.py`）；放回仓库根目录不会被读取。

- 线上年册：CI 从 Google 表格下载，改本地 2026 xlsx 只影响本地预览；要上线请改表格。
- 新增配信：改对应年册月度 sheet，追加行，日期只写当日首行，保留「总时间」页脚。
- 歌/大会/グッズ/合集/概要/订阅推移：只能改最新一册，旧册会被覆盖。
- 新增一年：把线上表格换成新年册，保留旧年 xlsx；脚本按月份表名自动识别，无需改代码。
- 同一月份不要同时出现在两本年册（跨文件不去重，会双份）。
- 更新后看三处：命令行计数、报告第三节（差异突变）、第五节（无时长/无链接/ID 唯一=否）。

当前结果：**5472 streams（3783 配信 / 480 番組 / 122 歌 / 985 切り抜き / 102 Shorts）、13687 h（配信のみ）、368 歌（242 曲）、216 大会、120 合集、221 グッズ（193 件 og:image）、826 コラボ相手**；区间 2018-03-08〜2026-12-02。

## 4. 里程碑修正

源表 4 处年份疑似笔误，脚本按证据修正并在报告保留原值：初ツイート 2018-03-06（表 2024）、VTuberデビュー 2018-03-08（2023）、ド葛本社結成 2018-11-07（2023）、誕生日 2018-11-10（2023）。`葛葉の日` 已按要求移除。

## 5. 前端结构

- `app.js`：**真实路径路由**。`ROUTE_PATHS` 把 route 映射到 URL（`summary=/`、`annual=/annual/`、`streams=/streams/`、`songs=/songs/`、`events=/events/`、`collabs=/collabs/`、`games=/games/`），`routeFromPath()` 从 `location.pathname` 反推 route，`parseUrl()` 读 `location.search`；未知路径→`notfound`。URL 状态仍是 `?p=&y=&m=&c=&t=&r=&q=&u=&n=&g=&sort=`。旧 hash 链接（`#/annual?y=2026`）仍能打开：`parseUrl()` 会读它，`boot()` 里的 `syncUrl()` 再换成真实路径。同站链接由 `onDocumentClick()` 拦截 → `navigateTo()`（pushState，不整页刷新）；前进/后退走 `popstate`。**资源 URL 一律绝对路径（`/assets/...`）**，否则 pushState 到子路径后相对路径会解析错。点击仍走 document 级 `[data-act]` 委托。
- **数据懒加载**：`index.html` 只同步加载 `i18n/icons/meta/stats/charts/app`（全部 `defer`）；`DATA_ROUTES` 里按路由列出所需数据（summary=partners、streams=partners、annual=全部…），`renderRoute()` 只等这些文件，缺数据时先显示骨架/旧页再渲染。**配信データは年別分割**：`streams.js` は年一覧（`KZ.streamsMeta`）だけの 195 字节索引で、実データは `streams-YYYY.js` の 9 本。`ensureStreams()` は索引 → 最新年だけ読んで即描画。**残りの年は自動では読まない**：絞り込み・並べ替え・検索・もっと見るのいずれかが起きた時点で `ensureAllStreams()` が全 9 年を並列で読む（初回転送 1.2 MB → 自動読み込み時 2.7 MB、実測 LCP 9.7 s → 5.1 s / TTI 10.7 s → 5.3 s）。件数表示は索引の `streamsMeta.total` を使うので、部分読み込み中でも「5,472 本中 60 本」と正しく出る。`schedulePrefetch()` 在首屏 2 秒后（配信页 4 秒，且尊重 saveData/2g）空闲时补读其余数据，导航链接 hover/focus 会延迟 150 ms 预取，所以第二次切页基本是瞬开。**加数据文件时同步改 `DATA_ROUTES` 与 `index.html` 里的 preload 路由表；加年份数据时只需改 `tools/build_site.py` 的 `write_streams()`。**
- **描画の最適化**：カード題名のツールチップは描画時に全件測らず、hover/focus された 1 件だけ `titleTip()` で実測（クランプ判定の強制レイアウトを排除）。絞り込みバーは状態・言語・データ世代の署名が変わったときだけ再構築。`num()` は整数を自前で桁区切り（小数のみ `toLocaleString`、丸め結果は従来と同一）。配信検索は読み込み時に `_q/_y/_m` を前計算。
- **SEO**：7 个页面各有真实路径和自己的 `canonical` / `og:url` / `og:title`；`og:image` 共用一张 1200×630 卡片（`site/assets/og/og.png`），`twitter:card` 与 `WebSite` JSON-LD 在 shell 里。`sitemap.xml` 由 `build_site.py` 生成 7 条。每个子页是 `site/<route>/index.html` 的预渲染快照——**数字或数据变了要重跑 `node tools/prerender_pages.mjs`**，否则快照会停在旧内容上。
- **page head**：`pageHead()` 输出明朝体 `h1` + `.page-note`，标题下 1px 朱红索引线（`.page-head { border-bottom }`），一页一条。概要页 `page-head--masthead`（大字号「葛葉」+ 日期范围），原 KUZUHA 装饰字已删，不要加回。KPI ≥768 三列、≤767 两列。
- **年別まとめ**：`#/annual?y=` 一年一屏；`annualYears()` 只放出 `stats.yearly[].n > 0` 且已过 7 月 1 日的年份；`annualData()` 从 `yearly/monthly/partners/games/songs/events/goods/meta` 运行时计算，不读 `streams.js`。页面顺序：数字 → 月别折线 → 游戏 → コラボ相手 → 年表 → 记录与成绩。游戏树图 Top5 + **右列“其他”**（其他标题 + 非游戏内容，名称/时间折行，无图例）；コラボ相手是**场次 × 时长散点图** Top10（点名直接标注，无图例，全点绘制引导线）；`partners[].yc` 为排除切片/番组、保留 Shorts 的年度本数，散点用它；大会成绩 7 类（主催独立，不再并入その他，色阶与其它成绩一致）；年表取“大会优胜全部 + 主催 + goods kind=ライブ（排除备注含キャンセル）”，日期列按最长日期实测宽度（最小 120px）、正文统一左对齐，按日期竖排、不写备注，右侧计数只显示非 0 区分；底部入口链接和单独的优胜列表已移除。`yearLine()` / `gameTreemap()` / `partnerScatter()` 在 `charts.js`。
- **年度图片导出**：年度页右上只有一个 `data-act="annualexport"` 按钮，打开 `#export-modal`；弹层内 `#export-tabs` 切换「長い画像 / 4枚+年表」。`viewAnnual()` 用 `.annual-tools` 包住年份 chips；`posterModel(d)` 只在 `app.js` 生成纯字符串模型，`poster.js` 构建 540 CSS 宽海报，`loadExportKit()` 按需加载 `assets/js/vendor/snapdom-3.9.0.js` 再加载 `poster.js?v=ASSET_V`。SnapDOM 固定 3.9.0（MIT，`snapdom-LICENSE.txt`），**不要把游戏/联动改成横向条形**：海报调用 `Charts.gameTreemap()`（Top5+其他，476×500）与 `Charts.partnerScatter()`（Top10、点名+引导线，476×540、padL 44），只传 `width/height/fontScale/idPrefix/static/tickFont/axisFont` 放大字号/画布；页面调用不传这些参数。年度页桌面树图/散点 640×320，窄屏树图 342×440（<340 为 480）、散点 342×360；散点 x 轴从数据最小场次按 10 取整开始（2026=10、2024=20、2018=0），`niceStep()` 生成圆整刻度。海报 `scale:2` 输出 1080×H，`fitHeight()` 上限 6800 CSS（约 13600px），超高先裁时间线并加「其余 N 项」；年表日期列固定 140px，长日期在「–」后换行，右侧内容列不被压缩。年表除赛事/主催/既有 Live 外，读取 `YOUTUBE_TIMELINE` 白名单加入精选 YouTube 事件（新衣装、3D、组合 Live、大型企划；不铺日常直播/固定节目，生日/周年/里程碑直播仅保留选定场次；2024-12-29 仅一条「EXゲーマーズ24時間リレー」），2018 从 `meta.milestones` 取 4 个结成年/出道纪念日（`初ツイート` 与生日不算），并从 `meta.subscribers` 首次达到 100 万/200 万的日期生成 `milestone` 行。**新事件命名规则**（写在 `YOUTUBE_TIMELINE` 上方注释，改数据前先读）：不使用直播标题，只写事件简称；新衣装→`新衣装お披露目`，初次3D→`3Dお披露目`，新3D→`新3Dお披露目`，组合音乐→`ド葛本社MUSICLIVE`，组合3D→`ド葛本社3Dライブ`，EXゲーマーズ→`ゲマズライブ`（按年写 `ゲマズライブ2023`）；已指定 `2021-10-31 サーニャお披露目`、`2024-04-01 サーニャ新衣装お披露目`、`2025-06-11 200万人記念3Dライブ`；标签日文「配信」、中文「直播」。新增/修改事件必须同时检查 `annualTimelineMeta`、`posterTimelineMeta` 与 `.is-*` 样式。**年表顺序**：年度页放在记录/成绩之后、长图放在 footer 之前；4枚+年表套装中为第 5 张。年表旁的计数只显示優勝/主催/ライブ/記念日/マイルストーン，`配信` 不计数（`timelineCounts.youtube` 仍保留供内部使用，但不进入两个 meta 数组）。页眉只保留年份，完整年份不显示日期区间（2018 与进行中的年份保留）；页脚保留 `notes.source`、`notes.page` 与 `kzhrepo.vercel.app`，不输出最终更新/日期。**4枚+年表**：`renderSet()` 依次生成 4 张 540×675 CSS（1080×1350；封面/数字+月度/游戏+成绩/联动，卡片页脚只留域名）和 1 张完整年表长图（`renderTimeline()`，全量、不精选），共 5 张；弹层只显示「5枚を保存」/「保存全部 5 张」（`saveAllPosters()`），无分享/推文/Alt。长图保留保存/分享。预览 `#export-modal` 负责单图/多图预览和保存，语言切换、`hashchange`、年份/路由变化用 `exportToken` 丢弃在途结果并 revoke object URL。新增 `annual.export*` i18n 键；弹层打开时锁滚动、Esc/遮罩关闭、焦点回到导出按钮。
- **页面注释**：`pageNote(extraKey)` 生成 13px 弱化小字；默认 `notes.page`「个人统计，可能有偏差」，支持传数组；联动列表/个人页加 `notes.partnersOld`（2018–2022 时长按配信长度算，偏大），年度页再加 `notes.annualRule`。
- **顶栏**：`.wordmark`「葛葉」+ 内联 SVG 蝙蝠（24×16 viewBox，18×12 显示，`--accent`）；404 引用同一份 CSS，改标记两处一起改。
- **筛选**：桌面 `.filter` + `.filter-panel` 多级菜单（开启 120ms/关闭 250ms 延时 + 安全三角区）；≤767 用 `.filter-open` + `#filter-sheet` 全屏 sheet（`renderFilters()` / `setFilterSheet()` 管焦点、Esc、滚动锁）。每个菜单第一项固定「すべて／全部」。
- **列头/排序**：`.partner-head`（联动/游戏）、`.takes-head`（歌）；五个列表共用 `data-act="sortsel"`，`sort` 写入 URL；默认 collabs/games=`h`，其余=`new`。歌页顶部另有 `songkind` chips（すべて / オリジナル / カバー，写 `c=`）。
- **播放量**：`streams[].vw` 构建时写入；卡片 meta 顺序「日期／时长／种类／播放量」；`viewsText()` ≥1万用一位小数「万」，否则千分位；排序 `views` 只加 streams，降序、同数按日期、无播放量排最后；`notes.views` 仅在存在播放量时显示。
- **KPI**：`<a class="kpi">`，配信/时长→streams、歌→songs、大会→events、联动→collabs、订阅→官方 YouTube；記念日只保留日期与标题。
- **i18n**：`window.KZI18N`，`ja/zh` を対にした `P[key] = [ja, zh]`（キーの二重管理を避ける）、`t(key,{var})` 插值；`localStorage["kz-lang"]`；`applyStatic()` 处理 `data-i18n` / `-aria` / `-placeholder`。只翻译界面，数据字段保持日语原文。`dict` ゲッターは従来互換（必要なときだけ展開）。
- **图标**：`icons.js` 由 `node tools/build_icons.mjs` 从 reicon 生成（24×24、1.5px、`currentColor`），加图标改脚本名单再跑，勿手改。アイコンは `KZIcon.sprite()` で `<symbol>` を 1 回だけ body 先頭に置き、各所は `<use href="#kz-名前">` で参照（カードごとに長い path を innerHTML へ埋めない）。
- **图表**：`KZCharts.trend / yearlyBars / heatmap / subscribers / durationBars / songYearBars / yearLine / gameTreemap / partnerScatter / installTooltips`，手写 SVG、无库无渐变；概要页首次挂载加 `.is-draw`（900ms），之后不重播，reduced motion 直接显示；`viewW(min)` 把 viewBox 收到 `min(820, clientWidth-48)`；年度柱窄屏只画偶数年标签；订阅折线用 `MARKS` 标 50/100/150/200 万。概要页已删除最近配信/记录，顺序为数字 → 記念日 → 年別配信 → 月別配信 → 配信の長さ → カレンダー → コラボ/ゲーム → 登録者 → リンク；`stats.durations / durationsByYear` 由构建期生成（不读 `streams.js`），「配信の長さ」用 `dy` URL 参数切换全期間/年。歌页的「年別の歌唱数」由 `songs` 前端按年×カバー/オリジナル计数（`songYearBars`），「よく歌った曲」用 `songGroups(songs)` 按歌唱次数取 Top 8。年度页折线只画有记录首月到末月；树图/散点图宽度 100% 容器（无上限/无最小宽、无横向滚动），桌面 `640×320`、窄屏 `viewBox` 收到 `320–342`，树图高度 440/480、散点 360；散点 x 轴从数据最小场次按 10 取整开始，`niceStep()` 生成圆整刻度。
- **配色**：暖墨 `--bg #17150f`、`--bg-soft #1e1c16`、`--bg-strong #26231b`、`--bg-deep #0e0d0a`；文字 `--ink #f2ede3` / `--ink-2 #bbb4a6` / `--ink-3 #8f887a`；线 `#33302a / #24221c / #4a463c`，输入边 `#6e675c`；朱红 `--accent #c93150`、`--accent-ink #e87586`、`--accent-deep #7c0f26`；数据条 `--bar-track #33302a` + `--bar-fill #dad3c4`；热力 0 空心、1–5 `#6e675c #8f887a #bbb4a6 #dad3c4 #c93150`。无渐变/阴影，`color-scheme: dark`；规则里不写 `#hex`/`rgba()`。
- **缩略图**：`attach_og_images()` 抓 `og:image`/`twitter:image` 存进 `m`，缓存 `tools/og-images.json`（键=URL，`{src,ts,status}`，fail 7 天重试）；**不下载图片**，前端 `<img referrerpolicy="no-referrer">`，16:9（桌面 112×63 / 手机 80×45）；失败显示分类名占位。全量重抓：`python tools/build_site.py --refresh-og-images`。图片版权归各权利者。
- **联动页 CTA**：`data-act="partner"` 在 `route==="collabs" && state.p===v` 时 `navigate("streams",{p:...})`，避免把自己 toggle 掉。
- **共演時間**：联动页/概要/个人页直接用 `p.h` / `p.y`，个人页分年柱也读 `p.y`，不要在 `app.js` 里按 stream 重算；表里没有的相手会显示「0 時間・N 回」，属预期。
- **种类**：`stats.types` 的 live/bangumi/song/clip/short 互斥，合计=总数（3783+480+122+985+102=5472）；`ライブ`/`案件` 是 live 子类。案件=`内容=案件`或备注含「案件」（歌・番組除外），构建写 `a:1`；`meta.counts.live/hours` 不含番組・歌。
- **大会/成绩**：`normalize_date_text()` 统一 `2019.11.23–24`；`resultRank()` 先判主催，再準優勝，`優勝/1位/チャンピオン/MVP/勝利` 归 champion；0 件时不显示「優勝 N 件」；冠军=朱色填充标签（标题左朱条保留），主催=墨色填充标签，ライブ=空心描边标签；成绩条里主催用与其它成绩相同的墨色阶（0.24），不用纸白色。
- **表格/弹窗**：仅保留日历下月度表；趋势/日别/订阅表用「数値を見る」按需打开 `#data-modal`，弹窗内滚动、表头 sticky。
- **细节**：组合/成员为空时留空（不写「ソロ」）；`.more-tags` 常显；数据文本带 `lang="ja"`；歌页 `songs[].n` 生成活动筛选（`state.n` 要登记进 parseHash/sameState/currentHash/hasFilters/handleAction/clear）；`songRow(s,true)` 用于联动详情，歌页 `songGroupCard` 不传第二参；封面 `maxresdefault` → `hqdefault` → 占位；移动端抽屉 `#nav-toggle` + `#site-nav.is-open`（`html.js` 规则保证无脚本可见）。
- **返回顶部**：`#to-top` 固定右下，滚动 >1 屏切换 `hidden`，无过渡动画，点击 `scrollTo({top:0})` 并聚焦 `#main`。
- **版本串**：不再手写。`python tools/stamp_version.py` 取 `git ls-files` 里的 `site/assets/{js,css}/*` 内容算 8 位哈希（app.js 先抹掉版本行本身；换行统一成 LF），写进 `ASSET_V` 与所有 HTML 的 `?v=`；`--check` 供 CI 判定。**两条规则别破坏**：①只算 git 追踪的文件——新增 js 没提交前不会进哈希，否则本地和 CI 会算出不同值（曾因此让 CI 红过一次）；②哈希前必须 LF 归一化，否则 Windows 工作区的 CRLF 和 Linux runner 的 LF 不一致。只匹配 `/assets/...?v=`，不会误改 YouTube 的 `?videoId`。
- **书的样式**：`site.css` は 1 规则 1 行の圧縮形（`site/assets/css/site.css` に整形済みで、行数・空白を戻さない）。`app.js` / `charts.js` / `poster.js` もコメント・空行・インデントを落とした圧縮形で、1 文 1 行・左揃え。可読性より転送量/実行時間を優先した形なので、差分レビューは関数単位で行う。
- **ゲーム页**：构建用 `NON_GAME`（含告知・企画・衣装などの非ゲーム内容）与含 `/` 的多标题过滤，再取**1 時間以上**プレイした単一タイトル（約 330 個、`n/s/h/l/f`、`y`、`p` Top8）写出 `games.js`；`viewGames()` 复用 `.partner-row`、初始 60 件用 `state.limit` + `data-act="more"` 追加，`state.g` 要登记进 URL 相关函数，CTA `data-act="gamefilter"`。

## 6. 字体与图标

- Geist：自托管 `geist-latin.woff2`（29 KB），`@font-face` + `--font` 首位，无 Google Fonts 外链。
- 标题：Shippori Mincho → ヒラギノ明朝 → 游明朝 → Noto Serif JP/CJK → Noto Serif SC → serif，不加载 CJK Web 字体；**明朝体一律 400**（系统明朝无 600，写 600 会合成粗体）。
- 正文：`--font-ja`（Noto Sans JP → Hiragino Sans → Yu Gothic UI → Meiryo）、`--font-zh`（Noto Sans SC → Microsoft YaHei → PingFang SC）；图标 reicon 24×24 / 1.5px / 显示 18px。

## 7. 发布到 Vercel

GitHub Actions（push + 每 12 小时）：装 openpyxl → 恢复 og/views 缓存 → `build_site.py --google-sheet` → README 有变化自动提交 → `vercel deploy --prod`。**不再用 GitHub Pages。**

| 文件 | 作用 |
| --- | --- |
| `.github/workflows/pages.yml` | 文件名沿用（避免 cron 重新注册） |
| `vercel.json` | Framework=Other、跳过构建、`outputDirectory:"site"`，`/assets/data/*` 缓存 300s |
| `.vercelignore` | 只上传 `site/` 与 `vercel.json` |
| `site/404.html` | `<base href="/">` 适配任意路径 |
| `site/sitemap.xml` | 由 `build_site.py` 每次构建重写（7 条真实路径 + `lastmod`） |
| `site/robots.txt` | `Allow: /` + `Sitemap:` 行，指向上面的 sitemap |
| `site/assets/og/og.png` | 1200×630 社交卡片；数字变动后跑 `python tools/make_og.py` 重新生成（需 Pillow，构建不依赖） |
| `site/<route>/index.html` | 6 个子页面的预渲染快照（`annual` `streams` `songs` `events` `collabs` `games`）：首屏内容直接写进 HTML，浏览器不必等 JS/数据。由 `node tools/prerender_pages.mjs` 用本机 Edge 重新生成（手动步骤，CI 不跑；需要 `npm i --no-save puppeteer-core`，或用 `PUPPETEER_CORE` 指向已装目录）。**卡片只铺首屏需要的 12 张**（`--cards 12`，`data-prerender-limit` 告诉 `app.js` 初始 limit），再多只是白白增加首屏布局：实测 60→12 张，HTML 102→31 KB、长任务 622→86 ms、FCP 2.5→1.2 s、Performance 78→84。`window.__KZ_PRERENDER__` 让 `app.js` 在数据到齐前保留这份 DOM（目前仅 `/streams/` 启用保活） |

首次发布：`npx.cmd vercel@68.4.0`（PowerShell 禁止 npx.ps1 时）→ `login` → `project create kzhrepo` → `link --yes --project kzhrepo`（目录名大写会 400，必须小写项目名）→ 从 `.vercel/project.json` 取 orgId/projectId → Vercel Token → 仓库 Secrets 加 `VERCEL_TOKEN`、`VERCEL_ORG_ID`、`VERCEL_PROJECT_ID` → Run workflow；成功后把 Pages Source 设为 None。

更新：改线上表格后不用 push，最多 12 小时生效（UTC 00:17/12:17）；要立即发布 Run workflow（可填 `sheet_url`）；本地 xlsx 改完仍需 push。页脚年份由 `meta.years` 自动生成。数据文件 `max-age=300`，看不到变化 Ctrl+F5。

- 失败时 Vercel 保留上一次成功部署；看 Actions 或 `build-error.txt`。
- 公开仓库 60 天无提交会停用 schedule：`gh workflow enable pages.yml` 或随便 push。
- 改 `schedule` 后 cron 注册可能延迟数小时。
- `tools/og-images.json`、`.cache/yt-views.json` 用 actions/cache 延续。
- README 自动提交需要 Workflow permissions = Read and write；失败只影响 README。
- Vercel Hobby：100 部署/天；当前 2 次/天 + push。

**访问统计**：Vercel Analytics 用通用脚本（`window.va` + `/_vercel/insights/script.js`，已在 `</body>` 前）；Hobby 5 万 events/月、保留 1 个月；hash 单页只记 `/`，custom events 需 Pro；无 Cookie，需要 LCP/INP 再开 Speed Insights。启用后不要写「无访问统计」。

**改 css/js 时**：`python tools/stamp_version.py`（见第 5 节）；CI 会跑 `--check`，忘了就红。

**自定义域名**：Vercel Domains 加域名 → 域名商 CNAME `cname.vercel-dns.com`（大陆优先 `cname-china.vercel-dns.com`）→ HTTPS 自动；绑定后更新 README/MAINTAINER 的 URL。

**体积**：首屏（不含 streams）≈585 KB / brotli 154 KB；配信データは年別に分割（`streams-YYYY.js` 9 本、合計 ≈1.83 MB / brotli 275 KB、最大の年で 368 KB）で、`streams.js` 自体は年一覧だけの 195 バイト；字体 29 KB + 图标 20 KB；仓库 xlsx 4.7 MB + site 2.7 MB。手写代码（app/charts/i18n/icons/css）合计 318 KB → 251 KB、9,526 行 → 4,665 行（2026-12 压缩）。

## 8. 已知限制

- 非官方数据，名字变体已尽量合并；仅出现 1 次的共演者仍可能是变体。
- 2023+ 共演時間取「联动」表，表里没有的相手该年为 0（只出现在大会/スト鯖的相手）；2022 年以前按配信全尺自算，偏大。
- 封面取 `maxresdefault`，失败降级 `hqdefault`/占位；非 YouTube 平台只有占位。
- 播放量构建时更新（最多约 12 小时延迟）；已删除/私享/非 YouTube 无播放量，直播中数字会变。
- `*.vercel.app` 在大陆可能被墙；`html/body` 设 `overflow-x: clip`，新增横向容器要放 `.heat-wrap`/`.table-wrap` 里。
- 2026 年数据截止 2026-11-30。
- 年度长图依赖 SnapDOM（340KB raw / 约 119KB gzip，只在导出意图后加载），首屏/其它路由不受影响；旧浏览器或没有 `CompressionStream` 时，超长 PNG 可能被降采样。Safari 的保存可能走系统分享面板；iOS/Android 真机需各测一次。海报高度上限 6800 CSS（约 13600px），超出会裁时间线末尾并注明。

## 9. 改完自检

```powershell
node --check site/assets/js/app.js
node --check site/assets/js/charts.js
node --check site/assets/js/poster.js
node --check site/assets/js/i18n.js
node <hallmark>/scripts/sloplint.mjs site/index.html site/404.html site/assets/css/site.css --genre editorial
python tools/build_site.py          # 重建 + 看报告
python tools/build_site.py --google-sheet   # 联网校验表格链路
python -m http.server 8000 --directory site
```

- `site.css` 花括号平衡、页面无 `undefined`/`NaN`；i18n ja/zh 键一致（扫 `t("…")` 与 `data-i18n`）。
- 年度长图：`#/annual?y=2026` 点「画像で保存」应出现弹层；默认「長い画像」为 1080×10974，可保存/分享；切到「4枚+年表」应为 5 张预览（4×1080×1350 + 年表长图），只有「5枚を保存」，点击后下载 5 个文件，无分享/文案/Alt。年表长图输出全量年表（不精选）。
- 年表新项：2018 应有 VTuberデビュー / ChroNoiR結成 / にじさんじゲーマーズデビュー / ド葛本社結成 4 个「記念日」+ 11/26 新衣装；2019 的 YouTube 仅 11/26；2021 有 09/02 登録者100万 + 10/31 サーニャお披露目 + 12/27；2024 有 04/01 サーニャ新衣装お披露目、12/29「EXゲーマーズ24時間リレー」；2025 有 06/03 登録者200万 + 06/11/09/28。年表长图标题里的年份不得换行，meta 一行放下。年表必须在记录/成绩之后；meta 不应出现「配信 N」。
- 数据懒加载：每个路由（含直接打开 URL）都能画出内容；断网/文件缺失时出现「再试」；切页时 hover 预取生效。
- 真实渲染回归：本地起服务后逐路由检查（jsdom/截图脚本不入库）。

### 性能改动后怎么复核

- 冷启动：DevTools Performance 里看 DCL 与 FCP；`streams.js` 只在配信系页面加载，首屏不应出现。
- 交互：配信页切年份、输入搜索、打开弹窗不应触发大段长任务（>100 ms）；若有，检查是否又把逐卡片测量加回渲染流程。
- 字节：`node -e "..."` 或 `Get-ChildItem site/assets/js,site/assets/css | Measure-Object Length -Sum`；改完前端跑 `python tools/stamp_version.py`。
- 不要用 PowerShell `Get-Content/Set-Content` 改含中日文 UTF-8 文件（会按 GBK 重编码）。
