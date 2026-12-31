# 维护者说明（中文）

面向维护者：结构、数据、前端、发布、自检。读者版见 [README.md](README.md) / [README.zh.md](README.zh.md)。

## 1. 结构

```
kzhdata/                  数据源（只读；DATA_DIR）
site/                     Vercel 发布目录
  index.html / 404.html   外壳（ja 默认）
  <route>/index.html      6 个预渲染页（annual/streams/songs/events/collabs/games）
  assets/css|fonts|js     样式、Geist woff2、app/i18n/icons/charts/poster
  assets/js/vendor        SnapDOM 3.9.0（MIT，导出长图时按需加载）
  assets/data/*.js        生成数据 + build-report.txt（按路由懒加载；playlists.js 仅大会展开时加载）
  sitemap.xml / robots.txt / assets/og/og.png
tools/build_site.py       xlsx → 数据（openpyxl）
tools/search_aliases.json 站内搜索别名词典（partners / games 分开，以正式名为键）
tools/build_search_index.py  离线生成 site/assets/data/search-aliases.js（build_site.py 自动调用）
tools/test_search_aliases.mjs  搜索别名离线针对性测试
tools/build_icons.mjs     reicon → icons.js
tools/stamp_version.py    内容哈希 → ASSET_V 与所有 ?v=
tools/prerender_pages.mjs 6 个子页快照（puppeteer-core + 本机 Edge，手动跑）
tools/make_og.py          1200×630 og.png（Pillow）
tools/serve.cmd|ps1|mjs   本地预览
.github/workflows/pages.yml  构建 + 部署；vercel.json / .vercelignore  只发布 site/
design-system/            ui-ux-pro-max 产物
```

- 预览：双击 `tools\serve.cmd`（自动找空闲端口、开浏览器；`-Port 9000`、`-NoBrowser`）。优先 `serve.mjs`（woff2 MIME 正确、未知路径回 `404.html`），无 Node 才退 `python -m http.server`。等价：`python -m http.server 8000 --directory site` → <http://127.0.0.1:8000/>；子页 `/streams/` 等。
- 必须 http：资源是绝对路径，`file://` 下 404；路由靠 `location.pathname`。本地 `/_vercel/insights/script.js` 404 属正常。
- 改 css/js 后跑 `python tools/stamp_version.py`（CI 用 `--check`，忘跑会红）。

## 2. 重新生成数据

`python tools/build_site.py`（约 10 秒，读 kzhdata/ 9 个 xlsx，写 site/assets/data/）。需 openpyxl；失败写 build-error.txt。每次重写 build-report.txt，README 由人工维护。

**Google 表格**（线上当年册以此为准；`kzhdata/葛葉仓库2026.xlsx` 仅离线备份）
- `python tools/build_site.py --google-sheet`：下载到 `.cache/sheet.xlsx`（gitignore），按月份表名（如 `202701`）识别年份、只替换该年，其余读 kzhdata/；`KZ_SHEET_URL` 可覆盖。
- 缺年报错；校验失败 `exit 1`：xlsx 头/体积、必需工作表（概要/歌/大会企画/グッズ&イベント/直播合集/订阅推移/直播时间）、至少一个月份表、月份表同年。
- 换年：表格换新版（月表 `202701…`、累计表齐全、删旧年月表），旧 xlsx 留仓库；不改代码，下次定时构建自动变 2018–新。
- 不加 `--google-sheet` 只读本地 xlsx。

**播放量（YouTube Data API v3）**
- `videos.list` `part=statistics`，每批 50 ID；约 4,960 个唯一 ID、全量约 100 次请求、约 200 单位/天（配额 10,000）。
- key 读 `KZ_YT_API_KEY`（CI secret；本地 `$env:KZ_YT_API_KEY="<key>"` + `--refresh-views`）。
- 缓存 `.cache/yt-views.json`（`{"ts":epoch,"v":{id:views},"av":{id:状态},"avts":epoch}`，TTL 6h，未过期只补新 ID，`--refresh-views` 全量）；CI 用 actions/cache。
- 取不到保留旧值/留空（前端不显示），失败不阻塞构建；报告第九节记对象数/缓存/请求/成功/缺失（key 不落日志）。
- 同一调用顺带判 YouTube 可访问状态：本轮 API 全部成功时，响应里缺失的 ID 再用 oEmbed 分类（401/403→`private` 非公開，400/404/410→`deleted` 削除済み，200→`ok`），写 `streams[].av` 与 `stats.avail` 计数；API 出错不动旧状态。本地无 key 时只用缓存（通常为空，配信页「状態」筛选组不显示）。
- 首次配置：Google Cloud 启用该 API → 建 key（只限此 API）→ Secrets 加 `KZ_YT_API_KEY`。

**大会の再生リスト（YouTube 動画一覧，API キー不要）**
- innertube `browse`（`VL<playlistId>`、WEB/hl=ja）取列表内动画：ID/标题/时长/频道/`配信済み` 徽标；112 本・约 1,200 条。
- 缓存 `tools/playlists.json`（入库，TTL 1 天，`--refresh-playlists` 全量）；失败沿用旧缓存，报告第十节列失败列表。CI 另用 actions/cache 把结果放 `.cache/playlists.json`；加载时两份文件**按每个播放列表的 `ts` 取较新**合并，避免 CI 旧缓存覆盖仓库里较新的缓存（12 月 ev2 曾因此只显示 1 条），否则缓存过期后每次构建都要全量重抓（112 本约 1–2 分钟）。
- 只留带 `配信済み` 的（Shorts/切り抜き/剪辑约占 22%）；某列表一条都判不出时保留全部，避免整页空白。
- 输出 `site/assets/data/playlists.js`：`{eventId: [[videoId, 标题, 分钟, 频道], …]}`，事件页首次展开再生リスト时才加载（懒加载，不进 `DATA_ROUTES`）。

**站内搜索别名（离线，不读写 xlsx）**
- 词典 `tools/search_aliases.json` 分 `partners` / `games`，键为站内正式名；每项可写 `readings`（假名，保留多读音）、`parts`（姓/名文字与读音）、`aliases`（译名、简称、昵称、罗马音）、`exactOnly`（续作/加长名不做部分匹配，如 Apex Legends Mobile、PUBG MOBILE、Overwatch2）。
- `python tools/build_search_index.py` 先从直播年分片重算分段游戏统计（`tools/game_stats.py`），再读取 `partners.js` / `games.js` / `events.js` 的名称与内容字段，生成 `site/assets/data/search-aliases.js`（`window.KZ.searchAliases`：规范化别名、精确表、二元反查表、事件内容→游戏映射）。`python tools/build_site.py` 写完数据后自动调用；`--check` 校验生成物是否最新。
- 新增/修正搜索别名：改 `tools/search_aliases.json` 后运行 `python tools/build_search_index.py`；需要新人物/游戏以正式名出现在站内数据后再加键；误记、残渣和单条纠错不进搜索词典。`python tools/stamp_version.py` 会把生成的 `search-aliases.js` 计入 `ASSET_V`。
- 源表正式名迁移时，可在新名字的词典条目内登记 `legacyCanonical`（旧源表名称），同时保留读音。在线表与历史本地表应恰好有一个名称；都不存在或同时存在时仍停止构建。旧表输入保留原统计实体，不会自动合并；待最终归档更新后可移除此兼容字段。
- 测试：`python tools/build_search_index.py --check`、`node tools/test_search_aliases.mjs`。匹配规则（app.js 共用）：NFKC、大小写、平片假名归一；原文子串保留；别名支持部分匹配（长度≤2 或 3 位 ASCII/数字的歧义短别名仅完整匹配）；事件内容缩写 LoL/VALO/SF6/TFT 等按结构化 `content` 映射回游戏，不改写标题。

## 3. 数据口径（改脚本前必读）

1. 月表 D 列单位**分**，累加后 ÷60。
2. 月表末尾页脚（`总时间`/`総時間`）必须停止，否则时长翻倍。
3. A 列日期只写当日首行；B 有值=新配信，B 空而 C/D/F 有值=上一条分段，合并。
4. 2018 有合并 sheet `201803~06`（`^\d{6}~\d{2}$`），内含 `3月/4月…` 段头。
5. 歌/大会企画/グッズ&イベント/直播合集/概要/订阅推移是**累计表**：后写覆盖前写，取最晚册。
6. 直播合集双区块：A/B/C=游戏合集，E=公式播放列表（`t:"game"|"list"`）。
7. 直播20XX 网格只含配信，站内时长一律按 type=live 行自算。
8. 联动时长（`partners[].h`、`y[年][1]`）2023+ 用「联动20XX」表合计；缺个人汇总行时普通联动按 0（不使用全长估算）。2022 以前按配信全尺自算，番組（公式番組/番組）不计入。
9. `meta.counts.songTitles` = 曲名正規化去重数（现 242）；概要 KPI/页脚用它，改 `songGroups()` 时同步改 `build_site.py`。
10. 两档节目（くろなん / Cellmates）由 `program_info()` 从标题、E 列、备注及两个特例 ID 识别，只保留本編与ミニ（排除 Shorts、切片、舞台裏映像等）；合格记录写 `pg`/`pk`，相关但排除的写 `px`。快速筛选六类写 `q`（自窗 `self` / 他窗 `other` / `song` / `liveshow` / `kuronan` / `cellmates`，至多一个）。窗别按标题底色 `FFFFE6DD`（自窗）/`FFF3F3F3`（他窗），备注兜底，无法识别按他窗并在 `build-report.txt` 第十二节逐条列出。
11. `partners[]` 的 `y[年]` 为不含两档节目的 `[次数, 时长]`，`yc[年]` 为散点图口径的不含节目本数，`yp[年]` 为可加回的合格节目；`s/h` 为不含节目合计，`ps/ph` 为节目合计。2023+ 按「联动」表 SUMIFS 公式条件检查节目原始行是否已计入并扣除，保留合计与手动修正；缺少汇总行仅记录并补节目。

**年度校验**（build-report 第三节；突变=解析错）：比对 `yearly[y].lh`（配信のみ，不含番組・歌・切り抜き）：

| 年 | 差 | 年 | 差 |
| --- | --- | --- | --- |
| 2018 | +8.1%（官方少 3–5 月） | 2023 | +0.2% |
| 2019 | +1.3% | 2024 | +0.0% |
| 2020 | +0.5% | 2025 | +0.8% |
| 2021 | +0.0% | 2026 | 1394.0 h vs 1393.9 h（+0.0%） |
| 2022 | −0.0% | | |

联动对象校对只比 2023–2026（「联动」表 2023+），第四节并列自算值与表值。

**更新**
- 数据源统一 kzhdata/；线上年册由 CI 从 Google 表格下载，改本地 xlsx 只影响本地预览。
- 新增配信：对应年册月度 sheet 追加行（日期只写首行、保留「总时间」页脚）。
- 累计表只能改最新一册，旧册被覆盖。新增一年=换线上表格，无需改代码。同一月份勿出现在两册（跨文件不去重）。
- 改后看三处：命令行计数、报告第三节（突变）、第五节（无时长/无链接/ID 唯一=否）。

**当前**：5472 streams（3783 配信/480 番組/122 歌/985 切り抜き/102 Shorts）、13687 h、368 歌（242 曲）、216 大会、120 合集、221 グッズ（193 og:image）、826 相手；2018-03-08〜2026-12-02。

## 4. 里程碑修正

源表 4 处年份疑似笔误，按证据修正（报告保留原值）：初ツイート 2018-03-06（表 2024）、VTuberデビュー 2018-03-08（2023）、ド葛本社結成 2018-11-07（2023）、誕生日 2018-11-10（2023）。`葛葉の日` 已移除。

## 5. 前端结构

- **路由**：真实路径。`ROUTE_PATHS` 映射 route→URL（summary=/、annual=/annual/…），`routeFromPath()` 反推，`parseUrl()` 读 `location.search`；未知→notfound。URL 状态 `?p=&y=&m=&c=&t=&r=&q=&u=&n=&g=&sort=`。旧 hash（`#/annual?y=2026`）仍可打开并由 `syncUrl()` 换成真实路径。同站链接由 `onDocumentClick()` 拦截 → `navigateTo()`（pushState 不刷新）；前进/后退走 popstate。资源一律绝对路径。点击走 document 级 `[data-act]` 委托。
- **懒加载**：`index.html` 只 defer 加载 i18n/icons/meta/stats/charts/app；`DATA_ROUTES` 按路由列依赖（summary=partners、streams=partners、annual=全部…），`renderRoute()` 只等这些。配信数据按年拆分：`streams.js` 仅 195 字节年索引（`KZ.streamsMeta`），实数据 `streams-YYYY.js` 9 本；`ensureStreams()` 先索引+最新年即渲染；筛选/排序/搜索/もっと見る 时 `ensureAllStreams()` 并读 9 年（首屏 1.2 MB → 全量 2.7 MB；LCP 9.7→5.1 s、TTI 10.7→5.3 s）。计数用 `streamsMeta.total`，部分加载也显示「5,472 本中 60 本」。`schedulePrefetch()` 首屏 2 s（配信 4 s、尊重 saveData/2g）空闲补读；导航 hover/focus 延迟 150 ms 预取。**加数据文件改 DATA_ROUTES + index.html preload 表；加年份只改 build_site.py 的 `write_streams()`。**
- **渲染优化**：题名 tooltip 只在实际 hover/focus 时用 `titleTip()` 实测（不做全量强制布局）；筛选栏仅在状态/语言/数据签名变化时重建；`num()` 整数自算千分位（小数才 `toLocaleString`，结果一致）；配信搜索预计算 `_q/_y/_m`。
- **分段参与者**：`tools/segment_participants.py` 复用月表解析器、已登记姓名修正与合并单元格规则；逐条核对原工作簿和生成分片后，给多行直播增加 `ps=[内容,秒数,参与者][]`，不改变原 `r`（整场参与者）和 `g`。CI 指定 `KZ_GAME_SEGMENT_SHEET=.cache/sheet.xlsx`，本地线上构建如存在两份同记录但不同分段的工作簿，也应显式指定实际使用的 XLSX；缺失/不匹配的源数据停止构建而非猜测。内容与参与者同时筛选时，匹配同一分段并按该段时长合计。
- **直播卡片内容**：按原始主分类 `c` 与分段 `g[].c` 的录入顺序去重并并列显示；各内容标签可独立筛选，同一场直播只计一次。`streamsMeta.contents` 是内容筛选计数，内容筛选的合计时长采用该内容分段实际时长；卡片时长仍为整场直播。
- **搜索匹配**：`normalizeSearchText/Key` + `searchContext` 统一处理快速搜索、全站结果、直播、联动、游戏、大会成员/内容、歌曲参与者；索引用 `site/assets/data/search-aliases.js`（按需与列表数据一起加载，避免按键遍历词典）；短查询失败时保留原文子串行为。列表/歌曲/大会/商品文本缓存 `_sq`，流媒体 `_q` 预处理归一化文本。
- **SEO**：7 页各有 canonical/og:url/og:title；共用 `assets/og/og.png` 1200×630；`twitter:card` 与 WebSite JSON-LD 在 shell；sitemap 7 条由 `build_site.py` 生成。子页是预渲染快照，**数据/数字变了要重跑 `node tools/prerender_pages.mjs`**。
- **page head**：明朝体 h1 + `.page-note`，标题下 1px 朱线（一页一条）。概要 `page-head--masthead`（大「葛葉」+日期范围），KUZUHA 装饰字已删勿加。KPI ≥768 三列、≤767 两列。
- **年別まとめ**：`/annual/?y=` 一年一屏；`annualYears()` 只放 `yearly[].n>0` 且已过 7/1 的年；`annualData()` 运行时算，不读 streams。顺序：数字→月别折线→游戏→对方→记录成绩→年表。树图 Top5+右列「その他」；游戏节标题为「よく遊んだゲーム」，下方为「月別のゲーム」堆叠柱（`stats.gamesMonthly`＝各年 12 个月的第 1、2 名及其他，柱内写名，点击到 `/streams/?c=&y=&m=`；≤767 横滚）；对方=场次×时长散点 Top10（点名直标、全点引线）；`partners[].yc` 为排除切片/番组的年度本数（不含两档节目为底，切换节目时加回）；`annual.partnersNote`（2023+）与 `annual.partnersNoteOld`（≤2022，另注 2018–2022 按直播长度估算）末尾按当前口径追加节目说明，`notes.partnersOld` 仅在 ≤2022 显示；成绩 7 类（主办独立）；年表=全优胜+主办+goods Live（排除备注含キャンセル），日期列按最长日期实测（≥120px）、正文左对齐、不写备注、计数只显示非 0；底部入口与单独优胜列表已删。`yearLine()/gameTreemap()/partnerScatter()` 在 charts.js。
- **年度图片导出**：年度页右上 `data-act="annualexport"` 开 `#export-modal`；`#export-tabs` 切「長い画像 / 4枚+年表」。`viewAnnual()` 用 `.annual-tools` 包年份 chips；`posterModel(d)` 只生成字符串模型；`loadExportKit()` 按需加载 `vendor/snapdom-3.9.0.js` 再加载 `poster.js?v=ASSET_V`；SnapDOM 固定 3.9.0（MIT，LICENSE 随附）。**不要把游戏/联动改成横条**：海报调 `Charts.gameTreemap()`（Top5+其他 476×500）与 `Charts.partnerScatter()`（Top10、点名+引线，476×540、padL 44），只传 `width/height/fontScale/idPrefix/static/tickFont/axisFont`；页面调用不传。年度页桌面树图/散点 640×320、窄屏 342×440（<340 为 480）/342×360；散点 x 轴从数据最小场次按 10 取整（2026=10、2024=20、2018=0），`niceStep()` 圆整。海报 `scale:2` → 1080×H，`fitHeight()` 上限 6800 CSS（约 13600px），超高裁时间线并加「其余 N 项」；年表日期列 140px、长日期在「–」后换行、右侧列不压。年表除赛事/主催/Live 外读 `YOUTUBE_TIMELINE` 白名单加精选 YouTube 事件（新衣装/3D/组合 Live/大型企划；不铺日常直播、固定节目；生日/周年/里程碑只保留选定场次；2024-12-29 仅「EXゲーマーズ24時間リレー」），2018 从 `meta.milestones` 取 4 个结成年/出道纪念日（初ツイート与生日不算），并从 `meta.subscribers` 首次 100/200 万生成 `milestone`。**新事件命名**（规则注释在 `YOUTUBE_TIMELINE` 上方）：不用直播标题，只写事件简称；新衣装→`新衣装お披露目`、初次3D→`3Dお披露目`、新3D→`新3Dお披露目`、组合音乐→`ド葛本社MUSICLIVE`、组合3D→`ド葛本社3Dライブ`、EXゲーマーズ→`ゲマズライブ`（按年 `ゲマズライブ2023`）；已定 `2021-10-31 サーニャお披露目`、`2024-04-01 サーニャ新衣装お披露目`、`2025-06-11 200万人記念3Dライブ`；标签日文「配信」/中文「直播」。增改事件必须同步 `annualTimelineMeta`、`posterTimelineMeta`、`.is-*` 样式。**顺序**：年度页在记录/成绩之后，长图在 footer 前，套装第 5 张。计数只显示優勝/主催/ライブ/記念日/マイルストーン（`timelineCounts.youtube` 保留但不进 meta，配信不计数）。页眉只留年份，完整年份不显示日期区间（2018 与进行中年份保留）；页脚保留 `notes.source`、`notes.page`、`kzhrepo.vercel.app`，不输出最终更新。**4枚+年表**：`renderSet()` 依次 4 张 540×675 CSS（1080×1350；封面/数字+月度/游戏+成绩/联动，卡片页脚只留域名）+ 1 张全量年表长图（`renderTimeline()`，不精选），弹层只显示「5枚を保存」，无分享/推文/Alt；长图保留保存/分享。预览 `#export-modal` 管单图/多图与保存；语言、hashchange、年份/路由变化用 `exportToken` 丢弃在途并 revoke URL。弹层锁滚动、Esc/遮罩关闭、焦点回导出按钮。
- **页面注释**：`pageNote(extraKey)` 13px 弱化小字；默认 `notes.page`，数组可多项；联动列表/个人页加 `notes.partnersOld`（2018–2022 偏大），年度页加 `notes.annualRule`。
- **顶栏**：`.wordmark`「葛葉」+ 内联 SVG 蝙蝠（24×16 viewBox，18×12，`--accent`）；404 共用 CSS，改标记两处一起改。
- **筛选**：桌面 `.filter`+`.filter-panel`（开 120 ms/关 250 ms + 安全三角区）；≤767 用 `.filter-open`+`#filter-sheet` 全屏（`renderFilters()`/`setFilterSheet()` 管焦点/Esc/滚动锁）。每组首项固定「すべて／全部」。配信页有「状態」组（`av=ok|private|deleted`，数据来自 `stats.avail`；没有任何已知状态时整组隐藏）：只匹配 YouTube 行（`s.av`），非 YouTube 只在「すべて」出现；卡片在 meta 前加 `.card-flag` 标签（非公開/削除済み），链接仍可点。直接打开带筛选的 streams URL 时 `ensureStreamsForView()` 会先加载全部年份再渲染（否则只加载最新年，筛出 0 条）。
- **列头/排序**：`.partner-head`（联动/游戏）、`.takes-head`（歌）；五列表共用 `data-act="sortsel"`，sort 入 URL；默认 collabs/games=`h`，其余 `new`；歌页 `songkind` chips（すべて/オリジナル/カバー，写 `c=`）。
- **图表左侧留白**：窄屏图表字号 14px，`yearlyBars`（年別の配信時間）的 `padL` 必须按最长刻度（`2,000` 这类含千分位）留够——否则标签会越过 viewBox 被 `overflow:hidden` 裁掉；现为 `padL=narrow?56:44`，桌面保持 44、viewBox 仍 820。其他柱状图刻度短，暂用 44。
- **播放量**：`streams[].vw` 构建写入；卡片 meta 序「日期/时长/种类/播放量」；`viewsText()` ≥1万 1 位小数「万」，否则千分位；`sort=views` 仅 streams、降序、同数按日期、无播放量最后；`notes.views` 仅在有播放量时显示。
- **卡片备注与平台**：`streams[].fr` 构建期从備考抽出「◯◯枠」（`frame_label()`：去掉平台名与开始时刻，`Twitch k4sen枠、1:34:05~`→`k4sen枠`，`自枠無 …`→`自枠無`，不含「枠」的備考为空），卡片在协作者下一行显示；非 YouTube 且平台已知时，meta 的种类标签与缩略图占位改用平台名（`PLATFORM_LABEL`：Twitch/ニコニコ/ABEMA/X/TwitCasting/Instagram/radiko），`web`/`other` 保持原样。
- **KPI**：`<a class="kpi">`，配信/时长→streams、歌→songs、大会→events、联动→collabs、订阅→官方 YouTube；記念日只留日期+标题。
- **i18n**：`window.KZI18N`，`P[key]=[ja,zh]`（键只写一次）、`t(key,{var})` 插值；`localStorage["kz-lang"]`；`applyStatic()` 处理 `data-i18n`/`-aria`/`-placeholder`；只译界面，数据保持日文；`dict` getter 兼容旧用法。
- **图标**：`node tools/build_icons.mjs` 从 reicon 生成（24×24、1.5px、currentColor；路径坐标保留 2 位小数），勿手改；`KZIcon.sprite()` 在 body 首插一次 `<symbol>`，各处以 `<use href="#kz-名">` 引用。
- **图表**：`KZCharts.trend/yearlyBars/heatmap/subscribers/durationBars/songYearBars/yearLine/gameTreemap/partnerScatter/installTooltips`，手写 SVG、无库/渐变。代码级约定：概要首次挂载 `.is-draw` 900 ms 只播一次，reduced motion 直显；`viewW(min)` 收 viewBox 到 `min(820, clientWidth-48)`；年度柱窄屏只画偶数年标签；订阅折线 `MARKS` 标 50/100/150/200 万；`stats.durations/durationsByYear` 构建期生成，`dy` 切全期間/年；概要顺序：数字→記念日→年別→月別→配信の長さ→カレンダー→コラボ/ゲーム→登録者→リンク（无最近配信/记录）；歌页年别歌唱数前端按年×カバー/オリジナル计，常唱曲 `songGroups` 取 Top 8；年度折线只画有记录首月到末月。视觉规格（树图/散点尺寸、配色、刻度）见 DESIGN §4。
- **配色/字体/间距/组件视觉**：见 [DESIGN.md](DESIGN.md) §2–4。改样式前先读该文件的 token 与禁则。
- **缩略图**：`attach_og_images()` 取 `og:image`/`twitter:image` 存 `m`，缓存 `tools/og-images.json`（URL→`{src,ts,status}`，fail 7 天重试）；不下载图片，前端 `<img referrerpolicy="no-referrer">` 16:9（桌面 112×63/手机 80×45），失败显示分类名占位。全量重抓 `--refresh-og-images`。版权归权利人。
- **联动 CTA**：`data-act="partner"` 在 `route==="collabs" && state.p===v` 时 `navigate("streams",{p})`，避免自己 toggle。
- **联动时长**：联动/概要/个人页直接用 `p.h`/`p.y`（个人页分年柱也读 `p.y`），不在 app.js 按 stream 重算；表中没有的相手显示「0 時間・N 回」属预期。
- **种类**：`stats.types` 的 live/bangumi/song/clip/short 互斥，合计=总数（3783+480+122+985+102=5472）；`ライブ`/`案件` 是 live 子类；案件=`内容=案件`或备注含「案件」（歌/番組除外）写 `a:1`；`meta.counts.live/hours` 不含番組/歌。
- **大会/成绩**：`normalize_date_text()` 统一 `2019.11.23–24`；`resultRank()` 先主催、再準優勝，`優勝/1位/チャンピオン/MVP/勝利`=champion；0 件不显示「優勝 N 件」；冠军=朱色实填（标题左朱条保留）、主催=墨色实填、ライブ=空心描边；成绩条主催用与其它成绩相同的墨色阶（0.24）。
- **大会的再生リスト**：`events[].pn` = 只含配信存档的本数（0 则维持原来的外链）。行右侧「再生リスト（N 本）」按钮（`data-act="pl"`）在行内展开视频列表（缩略图 `mqdefault` + 标题 + 时长 ／ 频道，点击跳 YouTube），`data-act="plmore"` 一次展开全部（首屏 8 条）；状态在 `expandedPlaylists`/`playlistLimits`，`aria-expanded`/`aria-controls` 同步、键盘 Enter/Space 可用；≤767px 隐藏本数、面板拉通整行；懒加载 `playlists.js`，失败显示「无法加载」。
- **表格/弹窗**：仅日历下月度表常驻；趋势/日别/订阅表用「数値を見る」开 `#data-modal`（内滚、表头 sticky）。
- **细节**：组合/成员为空留空（不写「ソロ」）；`.more-tags` 常显；数据文本 `lang="ja"`；歌页 `songs[].n` 生成活动筛选（`state.n` 需登记进 parseHash/sameState/currentHash/hasFilters/handleAction/clear）；`songRow(s,true)` 用于联动详情，歌页 `songGroupCard` 不传第二参；封面 `maxresdefault`→`hqdefault`→占位；移动抽屉 `#nav-toggle`+`#site-nav.is-open`（`html.js` 保证无脚本可见）。
- **返回顶部**：`#to-top` 固定右下，>1 屏出现，无过渡；点击 scrollTo 0 并聚焦 `#main`。
- **版本串**：`python tools/stamp_version.py` 对 `git ls-files` 的 js/css 算 8 位哈希（app.js 先抹版本行、换行 LF），写 `ASSET_V` 与所有 HTML `?v=`；`--check` 供 CI。①只算 git 追踪文件（新 js 未提交不进哈希）；②必须 LF 归一化（Windows/CI 一致）；只匹配 `/assets/...?v=`，不误改 YouTube `?v=`。
- **压缩格式**：site.css 一规则一行；app/charts/poster 去注释/空行/非必要空格、左对齐；少改多看，按函数审查。
- **ゲーム页**：`tools/game_stats.py` 在搜索索引生成前按原始主分类、游戏分段及分段参与者重算，主分类时长=整场总时长−后续分段时长；同一场同一游戏只计一次，缺少时长不估算。用 `NON_GAME`（告知/企画/衣装等）与含 `/` 多标题过滤，取 **1 時間以上** 单一标题（约 330 个，`n/s/h/l/f`、`y`、`p` Top8、`py`=年別 Top8 `[名前,本数,時間]`）写 games.js；年度页的「月別のゲーム」用 `stats.gamesMonthly`（同口径，年→`a`/`b` 各 12 个月 `[名前,時間]`、`o` 12 个月その他）；`viewGames()` 复用 `.partner-row`，初始 60 件 `state.limit` + `data-act="more"`；`state.g` 登记进 URL 相关函数；CTA `data-act="gamefilter"`；**详情页「よく一緒に遊ぶ相手」随年份切换**（有 `state.y` 用 `g.py[y]`，全期間用 `g.p`；该年没有联动时显示 `game.partnersEmpty`）。

## 6. 字体与图标

字体栈、字号、明朝体 400 规则见 [DESIGN.md](DESIGN.md) §3；图标 reicon 24×24/1.5px/显示 18px，Geist 自托管 29 KB，不加载 CJK Web 字体。

## 7. 发布（Vercel）

GitHub Actions（push + 每 12 h，后者由 Cloudflare Worker Cron 调 `workflow_dispatch`）：装 openpyxl → 恢复 og/views 缓存 → `build_site.py --google-sheet` → 预渲染与校验 → `vercel deploy --prod`。不用 GitHub Pages。

| 文件 | 作用 |
| --- | --- |
| `.github/workflows/pages.yml` | 文件名沿用；`push` + `workflow_dispatch` 触发（GitHub 自带 `schedule` 已删，整点高峰会延迟/丢任务） |
| `tools/cf-cron/` | Cloudflare Worker Cron Trigger：`0 4,16 * * *`（UTC = 北京 12:00/24:00）→ 调 GitHub API 触发 `pages.yml`；Worker Secret `GITHUB_TOKEN`（fine-grained PAT，Actions: Read and write），可选 `CRON_KEY` 用于手动测试 `/run`；部署步骤见该目录 README.md |
| `vercel.json` | Framework=Other、跳过构建、outputDirectory=site；data 缓存 300 s，js/css/fonts 一年 immutable |
| `.vercelignore` | 只传 site/ 与 vercel.json |
| `site/404.html` | `<base href="/">` 适配任意路径 |
| `site/sitemap.xml` | 每次构建重写（7 条 + lastmod） |
| `site/robots.txt` | `Allow: /` + Sitemap 行 |
| `site/assets/og/og.png` | 1200×630；数字变动后 `python tools/make_og.py`（Pillow，构建不依赖） |
| `site/<route>/index.html` | 6 个预渲染快照；由 `node tools/prerender_pages.mjs` + 本机 Edge 重新生成（手动，CI 不跑；`npm i --no-save puppeteer-core` 或 `PUPPETEER_CORE`）。**卡片只铺首屏 12 张**（`--cards 12`，`data-prerender-limit` 告知初始 limit）：60→12 时 HTML 102→31 KB、长任务 622→86 ms、FCP 2.5→1.2 s、Performance 78→84；`window.__KZ_PRERENDER__` 让 app.js 在数据到齐前保留 DOM（目前仅 /streams/）。**快照过期会自愈**：`data-prerender-stamp` 与当前 `meta.generated\|counts.streams` 不一致时，app.js 放弃保活、用新数据重绘（不会继续显示旧内容）。这是**有意取舍**：CI 不装浏览器，所以数据更新后第一次访问会走重绘；要恢复保活收益就跑一次 `node tools/prerender_pages.mjs --cards 12` |

首次发布：`npx.cmd vercel@68.4.0` → login → `project create kzhrepo` → `link --yes --project kzhrepo`（目录名大写会 400）→ 从 `.vercel/project.json` 取 orgId/projectId → Vercel Token → Secrets `VERCEL_TOKEN/VERCEL_ORG_ID/VERCEL_PROJECT_ID` → Run workflow；成功后将 Pages Source 设为 None。

更新：改线上表格后不用 push，最多 12 h 生效（Cloudflare Worker Cron 在北京 12:00/24:00 触发 `workflow_dispatch`）；立即发布 Run workflow（可填 sheet_url）；本地 xlsx 改完仍需 push。页脚年份由 `meta.years` 生成；数据 `max-age=300`，看不到变化 Ctrl+F5。

- 失败保留上次成功部署；看 Actions 或 build-error.txt。
- 定时是外部 Cloudflare Worker（`tools/cf-cron/`，UTC 04:00/16:00）；Worker 失败时构建不会跑，但 push / 手动 Run workflow 仍可部署。改触发时间：改 `tools/cf-cron/wrangler.toml`（或 Cloudflare 控制台 Cron Triggers）并重新部署 Worker。
- `tools/og-images.json`、`.cache/yt-views.json`、`.cache/playlists.json` 用 actions/cache，仓库内容权限为只读。
- Hobby：100 部署/天（当前 2/天 + push）。

**访问统计**：Vercel Analytics 通用脚本（`window.va` + `/_vercel/insights/script.js`，在 `</body>` 前）；Hobby 5 万 events/月、保留 1 个月；单页只记 `/`，custom events 需 Pro；无 Cookie；要 LCP/INP 再开 Speed Insights。启用后不要写「无访问统计」。

**自定义域名**：Vercel Domains → CNAME `cname.vercel-dns.com`（大陆优先 `cname-china.vercel-dns.com`）→ HTTPS 自动；绑定后更新 README/MAINTAINER 的 URL。

**体积**：首屏（不含 streams）≈585 KB / brotli 154 KB；配信按年拆分（9 本合计 ≈1.83 MB / brotli 275 KB，最大年 368 KB），streams.js 仅 195 B；字体 29 KB + 图标 16 KB；仓库 xlsx 4.7 MB + site 2.7 MB。手写 JS/CSS（app/charts/i18n/icons/poster/site.css，不含 vendor SnapDOM）318.9 KB → 286.5 KB（−10.2%）、6,042 → 5,939 行；文档 49.7 KB → 37.7 KB（−24.1%）、386 → 167 行（−57%）。

## 8. 已知限制

- 非官方数据，名字变体已尽量合并；仅 1 次的联动对象仍可能是变体。
- 2023+ 联动时长取「联动」表，表里没有的相手该年为 0（只在大会/スト鯖出现）；2022 以前按全尺自算偏大。
- 封面 `maxresdefault`→`hqdefault`/占位；非 YouTube 平台只有占位。
- 播放量构建时更新（≤12 h）；删除/私享/非 YouTube 无播放量；直播中数字会变。
- `*.vercel.app` 大陆可能被墙；`html/body` 设 `overflow-x: clip`，新增横向容器要放 `.heat-wrap`/`.table-wrap`。
- 2026 数据截止 2026-11-30（原文，站内实际到 12-02）。
- 长图依赖 SnapDOM（340 KB raw / ~119 KB gzip，只在导出意图后加载）；无 `CompressionStream` 的旧浏览器超长 PNG 可能降采样；Safari 保存可能走系统分享；iOS/Android 需真机各测一次；海报高度上限 6800 CSS（约 13600px），超出裁时间线末尾并注明。

## 9. 改完自检

```powershell
node --check site/assets/js/app.js
node --check site/assets/js/charts.js
node --check site/assets/js/poster.js
node --check site/assets/js/i18n.js
python tools/stamp_version.py --check
python tools/build_site.py                 # 重建 + 看报告
python tools/build_site.py --google-sheet  # 联网校验表格链路
python -m http.server 8000 --directory site
```

- site.css 花括号平衡、页面无 `undefined`/`NaN`；i18n ja/zh 键一致（扫 `t("…")` 与 `data-i18n`）。
- 长图：`/annual/?y=2026` 点「画像で保存」应出弹层；默认「長い画像」1080×10974，可保存/分享；切「4枚+年表」应 5 张预览（4×1080×1350 + 年表长图），只有「5枚を保存」，点击下载 5 个文件，无分享/文案/Alt；年表输出全量。
- 年表：2018 应有 VTuberデビュー/ChroNoiR結成/にじさんじゲーマーズデビュー/ド葛本社結成 4 个記念日 + 11/26 新衣装；2019 YouTube 仅 11/26；2021 有 09/02 100万 + 10/31 サーニャお披露目 + 12/27；2024 有 04/01 サーニャ新衣装、12/29 EXゲーマーズ；2025 有 06/03 200万 + 06/11/09/28；长图标题年份不换行、meta 一行放下；年表在记录/成绩之后；meta 不出现「配信 N」。
- 懒加载：每个路由（含直接 URL）都能画出内容；断网/缺文件出现「再试」；hover 预取生效。
- 大会再生リスト：行内展开/收起、`残り N 本を表示`、列表外链；390/320 无横向溢出、标题不被压成单列（`.record-pl` 移动端 `grid-column:1 / -1` 必须写在基础规则之后）。
- 人物卡片（配信）：`◯◯枠` 备注行只在有「枠」时出现；Twitch 等非 YouTube 卡片的 meta 与占位显示平台名。
- 真实渲染回归：本地起服务逐路由检查（jsdom/截图脚本不入库）。
- 性能：冷启动看 DCL/FCP，首屏不应出现 streams；配信切年份/搜索/弹窗不应有 >100 ms 长任务；字节用 `Get-ChildItem site/assets/js,site/assets/css | Measure-Object Length -Sum`。
- 不要用 PowerShell `Get-Content/Set-Content` 改含中日文的 UTF-8 文件（会按 GBK 重编码）。

## 档案升级后的本地验收

使用 Node.js 22.12 以上、Python 和 openpyxl。在项目根目录运行。数据构建会更新站点数据，先备份。浏览器测试只访问本机，第三方封面不在测试范围内。

1. 按原流程运行 `python tools/build_site.py`。脚本会自动调用 `node tools/live_archive.mjs` 生成纯直播统计和年度首次出现索引 firsts.js。保留现有数据时跳过 Python 构建。
2. 运行 `node tools/live_archive.mjs --check` 和 `python tools/stamp_version.py`。
3. 安装 `npm install --prefix .tmp/pptr --no-save puppeteer-core@26.0.0`，设置 CHROME_PATH 或使用本机 Edge。运行 `node tools/prerender_pages.mjs --cards 12`。
4. 依次运行 `node tools/prerender_pages.mjs --check`、`python tools/stamp_version.py --check`、`node tools/smoke.mjs` 和 `node tools/archive_checks.mjs`。最后一项使用端口 8987，并将截图写入 .tmp。
5. 发布流水线使用既有 Google Sheet 来源，抓取与预渲染校验各最多尝试三次。失败时不执行生产部署。

首页保留所有记录。直播默认排除节目、歌曲、切片和 Shorts。游戏时长按主分类及明确的分段时长归档；不将整场时长重复计入多个游戏。游戏联动对象按原始分段行参与者和时长累计，整场新增修正对象若无法定位到具体分段则不推算。首页和年度对比热力图共用每日时长分档与配色。联动页保留列表和姓名搜索。年度首次记录按纯直播日期及记录编号排序，游戏匹配主分类和分段，联动对象按姓名去重。年度对比使用双横条，单年总结和对比互斥。图片显示前十名，网页可展开全榜。个人联动详情的首次联动直播固定取完整直播数据中最早的纯直播记录，不随年份和节目筛选变化。直播页合计时长（内容筛选时仅计该内容分段）按秒四舍五入，满一小时向下取整小时并加千分位，不足一小时显示分和秒。
