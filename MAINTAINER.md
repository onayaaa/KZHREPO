# 维护者说明（中文）

面向站点维护者：数据怎么来、怎么重建、怎么发布。读者版说明见 [README.md](README.md)（日文，仓库默认）
和 [README.zh.md](README.zh.md)（中文）。语言切换链接放在两份 README 的标题下方。

---

## 1. 目录结构

```
KZHREPO/
├─ kzhdata/                         数据源（只读，脚本不写回）
│  └─ 葛葉仓库2018.xlsx … 2026.xlsx
├─ site/                              ← Vercel 公开的就是这个目录（GitHub Pages 已停用）
│  ├─ index.html                     单页外壳（中日双语，ja 默认）
│  ├─ 404.html / robots.txt / .nojekyll（.nojekyll 为 Pages 时代遗留）
│  └─ assets/
│     ├─ css/site.css                设计令牌 + 组件样式 + Geist @font-face
│     ├─ fonts/geist-latin.woff2     拉丁可变字体（29 KB，自托管）
│     ├─ js/app.js                   路由、筛选、渲染（IIFE，无依赖）
│     ├─ js/i18n.js                  中日文案字典 + 语言切换
│     ├─ js/icons.js                 Reicon 图标（构建产物，勿手改）
│     ├─ js/charts.js                手写 SVG 图表（折线 / 柱 / 热力 / 登録者）
│     └─ data/*.js                   生成数据（window.KZ.*）+ build-report.txt
├─ tools/build_site.py               xlsx → 站点数据（openpyxl）
├─ tools/build_icons.mjs             从 npm reicon 生成 icons.js（node）
├─ .github/workflows/pages.yml       文件名沿用；push / 每 12 小时重建并部署到 Vercel
├─ vercel.json                       Vercel 静态配置（outputDirectory=site）
├─ .vercelignore                     只上传 site/ 与 vercel.json
├─ design-system/kuzuha-archive/     ui-ux-pro-max 产物（MASTER.md / tokens.css / tokens.json）
└─ README.md / README.zh.md / README.ja.md / MAINTAINER.md
```

本地预览（不要直接双击，字体在 `file://` 下会被 CORS 拦掉）：

```powershell
python -m http.server 8000 --directory site
# → http://127.0.0.1:8000/
```

## 2. 重新生成数据

```powershell
python tools/build_site.py
```

- 约 10 秒；只读 `kzhdata/` 下的 9 个 xlsx，输出到 `site/assets/data/`。
- 需要 `openpyxl`（本地 Python 环境已带；CI 里 `pip install openpyxl`）。
- 失败时写 `site/assets/data/build-error.txt`（含 traceback）。
- 每次都会重写 `build-report.txt`：解析情况、年度校验、共演者校对、数据质量、里程碑、输出文件。
- 同时重写两份 README 里 `<!-- kz:stats:start -->` 与 `<!-- kz:stats:end -->` 之间的「收录件数」表（日文 `README.md`、中文 `README.zh.md`）。只动标记区间，说明文字和语言切换链接不受影响；CI 构建后若有差异会自动提交（见第 7 节）。

### 从 Google 表格构建（线上年册，年份自动识别）

线上「当前年册」以 [谷歌表格](https://docs.google.com/spreadsheets/d/1pWLb5vEkgbNesi2qKxTSWMYunSdbv8x41NNeivHFZ9k) 为准（2026 年起该地址放当年册）。仓库里的 `kzhdata/葛葉仓库2026.xlsx` 只是离线备份：2026 年在线上表格里维护，2027 年起 2018–2026 都从本地读。本地也可走同一链路：

```powershell
python tools/build_site.py --google-sheet
```

- 先把表格 `/export?format=xlsx` 下载到 `.cache/sheet.xlsx`（已 gitignore）；脚本按月份表名（如 `202701`）识别线上册年份，只替换该年，其它年份仍读 `kzhdata/`。
- 年份不写死：`kzhdata/` 里有哪些年册 + 线上册年份，构建就包含哪些年份；中间缺年会在报告里报错。
- 环境变量 `KZ_SHEET_URL` 可覆盖地址；传 `/edit` 链接时脚本会自动改成 xlsx 导出链接。
- 校验不过直接失败（写 `build-error.txt`、`exit 1`），不会静默回退到旧数据：xlsx 文件头、体积、必需工作表（概要 / 歌 / 大会企画 / グッズ&イベント / 直播合集 / 订阅推移 / 直播时间）、至少一个月份表、月份表必须全部属于同一年（混入旧年表会失败并提示删掉）。
- 不加 `--google-sheet` 时只读本地 xlsx。
- 换年（如 2027）：把同一表格内容换成 2027 版（月表 `202701…`、累计表齐全、不再保留 2026 月表），`kzhdata/葛葉仓库2026.xlsx` 留在仓库里；不改代码、不 push，下一次定时构建自动变成 2018–2027。

### 播放量（YouTube Data API v3）

- 构建时把 `streams.js` 里所有 YouTube 视频的播放量取回来：`videos.list`、`part=statistics`，每批最多 50 个 ID，1 单位/次。当前约 4,960 个唯一 ID，全量约 100 次请求；构建每 12 小时一次，缓存 TTL 6 小时，因此定时构建通常都会全量刷新（约 100 次请求/次、约 200 单位/天），远低于 YouTube 默认 10,000 单位/天。
- API key 从环境变量 `KZ_YT_API_KEY` 读取；GitHub Actions 里用同名 secret 注入。本地预览：
  ```powershell
  $env:KZ_YT_API_KEY = "<key>"
  python tools/build_site.py --refresh-views
  ```
- 缓存 `.cache/yt-views.json`（已 gitignore，CI 用 `actions/cache` 跨运行延续），结构 `{"ts": <epoch>, "v": {videoId: 播放量}}`。缓存未超过 6 小时时只补抓新出现的视频 ID；由于定时构建每 12 小时一次，通常每次都会全量刷新；手动运行若距上次不足 6 小时会复用缓存；`--refresh-views` 强制全量。
- 取到的值写进 `streams[].vw`；取不到（非公开/删除/API 失败）保留缓存旧值，没有就留空，前端不显示。API 失败不会让构建失败；报告第九节记录对象数、缓存数、请求数、成功/缺失与脱敏后的状态，key 不会写入报告或日志。
- 从未配置 key 时构建照常，只是没有播放量。首次配置：Google Cloud 建项目 → 启用 **YouTube Data API v3** → 创建 API key（建议只限制到该 API，不加 IP 限制）→ 仓库 Settings → Secrets and variables → Actions → New repository secret，名字 **`KZ_YT_API_KEY`**。

## 3. 数据口径（改脚本前必读）

1. **月表 D 列单位是「分」**。2026-01-01 三行 187.75+38.217+0.767=226.73 分=3.766 h，与「直播2026」网格当日一致。解析时按分钟累加，最后 ÷60。
2. **月表末尾有页脚行**：B=`2026/01再生リスト`、C=`总时间：`、D=12913.2(分)、下一行 D=215.22(小时)。遇到含「总时间／総時間」的行必须停止，否则时长翻倍。
3. 日期列 A 只在该日首行有值；B 有值＝新配信，B 空但 C/D/F 有值＝上一条的分段，要合并到上一条。
4. 2018 年有一个合并 sheet `201803~06`（正则 `^\d{6}~\d{2}$`，月份取 `int(name[4:6])`），sheet 内有 `3月/4月…` 段头，会继续切换月份。
5. **歌 / 大会企画 / グッズ&イベント / 直播合集 / 概要 / 订阅推移 是累计表**：必须「后写覆盖前写」，取最晚文件（2026 册）。取第一个非空会得到 252 首歌、123 条大会的旧值。
6. 直播合集 sheet 是双区块：A/B/C＝游戏合集，E 列＝「公式再生リスト」（`t:"game"|"list"`）。
7. 直播20XX 网格只含本配信、且当月网格可能排除切り抜き，所以站内时长一律**按 type=live 行自算**，不用网格。
8. **共演時間（コラボ相手の `h` / `y[年][1]`）だけは別口径**：2023 年以降は「联动20XX」表の値をそのまま使い（`parse_renzoku` を年ごとに読む）、表に名前が無い相手・値が 0 の年は 0。本数（`s`）は従来どおり配信記録から数える。2022 年以前は配信全尺の自算のまま。

### 年度校验（build-report 第三节，差异突变＝解析错）

| 年 | 站内配信 vs「直播时间」表 |
| --- | --- |
| 2018 | +8.1%（官方未计 3–5 月） |
| 2019 | +1.3% |
| 2020 | +0.5% |
| 2021 | +0.0% |
| 2022 | −0.0% |
| 2023 | +0.2% |
| 2024 | +0.0% |
| 2025 | +0.8% |
| 2026 | 本配信 1394.0 h vs 官方 1393.9 h（+0.0%） |

「直播时间」是本配信表，所以校验比的是 `yearly[y].lh`（配信のみ），不是含番組・歌・切り抜き的总时长。

共演者校对只比 2023–2026（「联动」表只有 2023+）；站内 2023 年以后的共演時間已经直接采用该表，第四节把自算值和表值并列，只作对照。

### 数据更新

数据源统一放在 `kzhdata/`（脚本按 `DATA_DIR` 读取，见 `tools/build_site.py:32`）。把旧的 xlsx 放回仓库根目录不会被读取。

- **线上年册**：CI 一律从 Google 表格下载，改本地 `kzhdata/葛葉仓库2026.xlsx` 只影响本地预览；要让线上生效请改表格。
- **新增配信**：改对应年册的月度 sheet，追加行，日期只写当日首行，保留「总时间」页脚行。
- **歌／大会／グッズ／合集／概要／订阅推移**：只能改最新一册，改旧册会被覆盖（累计表以最晚文件为准，现在 = 线上册）。
- **新增一年（如 2027）**：只要把线上表格换成 2027 版，并保留 `kzhdata/葛葉仓库2026.xlsx`；脚本按月份表名自动识别年份，无需改代码。旧年份想离线保留就把对应 xlsx 放进 `kzhdata/`，构建会一起收录。
- 同一月份不要同时出现在两本年册（脚本按册子年份解析、跨文件不去重，会双份）；月份 sheet 必须放在同年册。
- 更新后看三处：命令行计数、`build-report.txt` 第三节（差异突变）、第五节（无时长/无链接/ID 唯一=否）。

当前结果：**5472 streams（3783 配信 / 480 番組 / 122 歌 / 985 切り抜き / 102 Shorts）、13687 h（配信のみ）、368 歌（其中 122 本「歌」配信）、216 大会企画、120 合集、221 グッズ（うち 193 件が og:image 取得済み）、826 コラボ相手**；区间 2018-03-08〜2026-12-02。

## 4. 里程碑修正

源表 4 处年份疑似笔误，脚本按证据修正并在报告里保留原值：

| 展示 | 源表 |
| --- | --- |
| 2018-03-06 初ツイート | 2024-03-06 |
| 2018-03-08 VTuberデビュー | 2023-03-08 |
| 2018-11-07 ド葛本社結成 | 2023-11-07 |
| 2018-11-10 誕生日 | 2023-11-10 |

另：`葛葉の日` 已按要求从里程碑移除。

## 5. 前端结构

- `app.js`：hash 路由（`#/summary|streams|songs|events|collabs|games`，未知路由进入 `notfound`）+ URL 状态 `?p=&y=&m=&c=&t=&r=&q=&u=&n=&g=&sort=`；`ensureStreams()` 懒加载 1.80 MB 的 `streams.js`；所有点击走 document 级 `[data-act]` 委托。
- **page head / masthead**：`pageHead()` 输出 `.page-head`（明朝体 `h1` + `.page-note`，不再有页眉英文小标签）；标题下的 1px 朱红索引线来自 `site.css` 的 `.page-head { border-bottom: 1px solid var(--accent) }`，一页只此一条。概要页 `viewSummary()` 用 `page-head--masthead`（大字号 `葛葉` + `site.archive` + `meta.range` 日期范围），原 `.page-head--masthead::after` 的 KUZUHA 装饰字已删除，不要把低透明度装饰字加回来。这是唯一新增的顶部块，不新增 section。KPI 在 `≥768px` 三列，`≤767px` 两列。
- **页面注释**：`pageNote(extraKey)` 生成 `.page-note`（标题下方 13px 弱化小字）；`pageHead()` 默认附带 `notes.page`「个人统计，可能有偏差」，概要 masthead、联动/游戏详情页手动插入 `pageNote()`。联动列表页与个人页额外传 `notes.partnersOld`（2018–2022 时长按配信长度算、偏大）。
- **顶栏标记**：`index.html` 的 `.wordmark` 里是「葛葉」+ 内联 SVG `.wordmark-bat`（viewBox 24×16、显示 18×12、`fill: var(--accent)`），`site.css` 只管尺寸与 8px 间距；`site/404.html` 已改为引用 `site.css?v=33` 复用同一套 token 与组件，改标记时两处一起改。
- **概要页联动条**：`.b-name` 是链接/按钮，默认 `text-decoration: none`，只有 hover / `:focus-visible` 才显示下划线；右侧游戏列表同样无静态下划线，不要再加常显 underline。
- **指标格式**：`hoursText()` 统一精度（<1000h 一位、≥1000h 取整、去掉 `.0`）；KPI 配信用 `unit.streams`（本/次），歌用 `songGroups(songs).length` 得 242 曲、label 写「歌 / 368 歌唱」。不要再把 368 叫「曲」或把配信叫「件」。
- **筛选栏/手机 sheet**：桌面仍是 `.filter` + `.filter-panel` 多级菜单；≤767px 隐藏横向触发器，改成一个 `.filter-open` 按钮 + `#filter-sheet` 全屏 sheet。sheet 由 `renderFilters()` 用 `sheetGroupHtml()` 生成，选年就在 sheet 内展开月；`setFilterSheet()` 负责焦点、Esc、滚动锁和 `body.is-filter-open`。
- **列头/排序**：联动/游戏列表使用 `.partner-head`，歌曲使用 `.takes-head`；五个列表统一用 `data-act="sortsel"`，`sort` 写入 URL（`parseHash` / `currentHash` / `sameState`）。默认值：collabs/games=`h`，其余=`new`。
- **播放量**：`streams[].vw` 是构建时写入的整数（缺省＝未取得）。卡片 `.card-meta` 依次「日期／时长／种类／播放量」；`viewsText()` 对 ≥1万 用一位小数的「万」（`1.2万回再生`），否则千分位（`9,999 回再生`），单位走 `unit.views`（ja 回再生 / zh 次播放）。排序值 `views` 只加在 streams（`SORT_OPTIONS.streams` 与 `viewStreams()` 的选项要同步），降序、同数按日期降序、无播放量排最后；`sort=views` 由现有 `parseHash` / `currentHash` 自动处理。标题下的 `notes.views` 只在至少一条播放量存在时出现。
- **KPI**：KPI 是 `<a class="kpi">`，配信/时长→streams，歌→songs，大会→events，联动→collabs，订阅→官方 YouTube。記念日只保留日期与标题，不再跳转。
- **数据说明/错误**：footer `.data-notes` 由 `applyDataNotes()` 用 meta/counts 动态填充；未知 hash 进入 `viewNotFound()`；`streams.js` 失败显示 `error.streams` + `data-act="retry"`；404 页独立双语。
- **筛选栏（桌面）**（`#filter-bar`）：每个筛选项是一个 `.filter` 按钮 + `.filter-panel` 菜单，年月为二级菜单（`.filter-sub`）。多级菜单带开启延时 120ms、关闭延时 250ms 与安全三角区（`pointInTriangle`，鼠标从父项移向子菜单时保持打开）。手机端不使用这套 panel，走上面的 sheet。
- `i18n.js`：`window.KZI18N`，字典 `dict.ja / dict.zh`，`t(key, {var})` 插值；`localStorage["kz-lang"]` 记忆语言；`applyStatic()` 处理 `[data-i18n]`、`[data-i18n-aria]`、`[data-i18n-placeholder]`。**只翻译界面**，视频标题、人名、曲名、分类等数据字段保持日语原文。
- `icons.js`：`window.KZ_ICON_DATA` + `window.KZIcon(name, cls)`，24×24 viewBox、1.5px 线条、`currentColor`。由 `tools/build_icons.mjs` 从 npm `reicon` 生成——加图标时改脚本里的名字列表再跑：
  ```powershell
  node tools/build_icons.mjs
  ```
- `charts.js`：`KZCharts.trend / yearlyBars / heatmap / subscribers / durationBars / weekdayBars / installTooltips`，纯手写 SVG，无第三方库、无渐变（深色细线 + 单一强调色）。概要页首次挂载时给折线加 `.is-draw`（900ms 画线），之后筛选/切语言不重播；reduced motion 直接显示完整线条。
- 筛选完全在前端内存里做（5472 条量级足够），改样式只动 `site.css`。
- **配色**：暖墨（`--bg #17150f`、`--bg-soft #1e1c16`、`--bg-strong #26231b`、`--bg-deep #0e0d0a` 移动端抽屉、`--ink #f2ede3`、`--ink-2 #bbb4a6`、`--ink-3 #8f887a`、`--line #33302a`、`--line-soft #24221c`、`--line-strong #4a463c`、输入框/ghost 边 `--line-field #6e675c`）+ 单一朱红（`--accent #c93150` 图形、`--accent-ink #e87586` 小字/激活条、`--accent-deep #7c0f26` 仅选中文本底色）；年度柱 `--bar #8f887a`；所有横向数据条统一 `--bar-track #33302a` + `--bar-fill #dad3c4`（12.2:1）；热力 0 档空心、1–5 档 `#6e675c #8f887a #bbb4a6 #dad3c4 #c93150`。全站无渐变、无阴影；`color-scheme: dark`。改色只改 `site.css` 的 `:root`，规则里不写 `#hex` / `rgba()`。
- **外部链接**：梗概页「公式リンク」只显示账号/频道名（`l.text`），不再叠加网站名；周边页商品名有超链接时渲染成 `.record-title a`（`goods` 数据里的 `u` 字段来自 xlsx B 列超链接）。
- **缩略图（og:image 直连，活动・周边与大会共用）**：`tools/build_site.py` 的 `attach_og_images()` 为商品（`goods[].u`）与大会（`events[].announce` → `playlist`）各抓一次页面，取出 `og:image` / `twitter:image` 的绝对 URL 存进 `m` 字段，缓存于 `tools/og-images.json`（键＝页面 URL，值为 `{src, ts, status}`）。**不下载图片**，前端 `thumbHtml()` 直接 `<img src>` 并带 `referrerpolicy="no-referrer"`；行内缩略图固定 **16:9**（桌面 112×63、手机 80×45，`object-fit: cover`）。取不到图或 `onerror` 时框内显示该行的分类名（`data-fallback` + `.record-thumb.is-empty::before`，如「DAYZ」「Splatoon3」），不要退化成空灰块。缓存里 `status=fail` 的记录 7 天后重试；全量重抓：
  ```powershell
  python tools/build_site.py --refresh-og-images
  ```
  构建报告的「八、画像（og:image）」会分别给出商品与大会的取得数与失败主机 Top5。图片版权归各权利者，本站为非官方存档，只做缩略图引用。
- **コラボ相手页 CTA**：`data-act="partner"` 在 `route==="collabs" && state.p===v` 时改为 `navigate("streams",{p:...,其余清空})`，否则会把自己这个筛选 toggle 掉。
- **共演時間の表示**：构建时已把 2023 年以后的 `partners[].y[年][1]` / `h` 换成「联动20XX」表的值，所以联动页列表、排序、概要页「よく共演する相手」、个人页都直接用 `p.h` / `p.y`；个人页的分年柱状图也读 `p.y`（不要在 `app.js` 里按 stream 再算一遍，否则会和统计口径打架）。表里没有的相手会有「0 時間・N 回」的条目，这是预期结果。
- **热力图 tooltip**：用 `chart.dayTip`（`{y}年{m}月{d}日 / {h} 時間（{n} 本）`），与趋势图的 `chart.monthTip` 分开。
- **筛选菜单第一行**：每个菜单的第一项固定为「すべて／全部」（`groupHtml` 里 `{ v: "", label: t("filter.all") }`），不要再留空标签。
- **页脚仓库链接**：`index.html` 的 `.footer-meta` 内 `.footer-link`，指向 <https://github.com/<账号>/KZHREPO>（`target="_blank" rel="noopener"`），文案走 `footer.repo`（ja「GitHub リポジトリ」/ zh「GitHub 仓库」），外链箭头图标由 `setStaticIcons()` 注入 `#footer-ext`。
- **種類的划分**：`stats.types` 里 live / bangumi / song / clip / short 互斥，五者相加 = streams 总数（当前 3783 + 480 + 122 + 985 + 102 = 5472）；ライブ / 案件 是 live 的内容子类，与 live 重叠。案件 = 「内容＝案件」或「備考（`n`）含『案件』」的配信（歌・番組は除外），构建时给这些行写 `a:1`，共 208 本 / 296.2 h；前端「案件」筛选用 `s.a`，卡片种类仍显示「配信」（内容=案件的行仍显示「案件」）。`meta.counts.live` 与 `hours` 为**不含番組・歌**的口径，所以「配信の合計」= 13687 h。`公式番組` 与 `番組` 在 `typeLabelOf` 里都归为 `type.bangumi`；`歌` / `歌ってみた` 都归为 `type.song`。
- **大会日期**：`tools/build_site.py` 的 `normalize_date_text()` 把 `2019年11月23日~24日` 统一成 `2019.11.23–24`（`~〜～,，` → `–`，月日补零），前端只显示 `dateText`；改源表写法后重跑构建即可。
- **大会内容筛选**：events 页侧栏「内容」按 `e.content` 计数生成 chip（act `content` / key `c`），`handleAction` 在 `state.route==="events"` 时只 `setState`，不要 navigate 到 streams。
- **成绩分类**：`resultRank()` 先判 `主催`（「主催、8位」这类混合写法也归主催），再判準優勝，然后把 `優勝 / チャンピオン / MVP / 勝利 / 1位` 都归为 `champion`；`RESULT_ORDER` 含 `host`（chip 文案 `result.host`，ja 主催 / zh 主办）。冠军计数为 0 时不显示「優勝 N 件」那一截。视觉上冠军是强调色文字 + 左侧竖条，主催则是 `.record-result.is-host` 的细边框标签 + 标题加粗，两者刻意区分。
- **概要页表格**：保留「配信カレンダー」下的月度表（`heatTable`）。趋势月度表、日别表、订阅年度表不再常驻页面，改为 section 右上的「数値を見る」按钮（`data-act="datatable"`）按需打开 `#data-modal`，表格按需生成、弹窗内滚动；数值列 `<th class="num">` 与 `td.num` 同为右对齐 + `tabular-nums`。
- **不写「ソロ」**：组合/成员为空时留空（`take-unit`、`take-members`），卡片不再补「ソロ」标签；视频标题里原文出现的「ソロ」不动。
- **卡片上的「ほか N 人」**：`.more-tags` 常显（不要加 hover 才出现的 opacity），点开显示全部共演者。
- **书体切换**：`html:lang(zh)` 把 `--font` 换成 `--font-zh`，同时把 `--font-display` 换成 `--font-display-zh`（Noto Serif SC → Songti SC → SimSun …），避免中文标题用日文字形；数据文本（配信标题、人名、曲名、成绩、游戏名、備考）都带 `lang="ja"`，由零特异性的 `:where([lang="ja"]) { font-family: var(--font-ja) }` 保持日文黑体，`.page-head h1`、`.section-head h2`、`.song-title` 等再覆盖为 `--font-display`。新增数据字段的模板记得补 `lang="ja"`。
- **歌页活动筛选**：`songs[].n`（備考＝唱这首歌的活动）生成 `act:"event" / key:"n"` 的筛选组，URL 为 `#/songs?n=…`；`state.n` 要同时登记进 `parseHash` 默认值、`sameState`、`currentHash`、`hasFilters`、`handleAction`（`event` 分支）和 `clear`。没有備考的行只在不筛选时出现。
- **移动端抽屉导航**：`#nav-toggle`（≤767px 才显示，Reicon `menu`/`x` 切换）+ `#nav-scrim` + `#site-nav.is-open`；`setNav(open)` 负责 class、`aria-expanded`、`body.is-nav-open`（锁滚动）、焦点进出；抽屉底色为 `--bg-deep #0e0d0a`，宽度 80vw/320，链接用 Geist 16px，当前页带 2px 纸白下划线；隐藏抽屉的规则挂在 `html.js` 下（脚本关闭时导航保持可见），`index.html` 头部有一行 `document.documentElement.classList.add("js")`。底部 `.nav-meta` 放最终更新/年份/GitHub。`bindNav()` 绑定汉堡、遮罩、导航链接、Esc、`resize`（≥768 自动关闭），`hashchange` 与语言切换也会 `setNav(false)`。
- **一緒の曲（コラボ相手详情页）**：`songRow(s, true)` 在行首插入 `.take-song`（明朝 17px），列表容器用 `.takes--titled`；歌页的 `songGroupCard` 调用 `songRow(s)` **不传第二个参数**——不要写成 `.map(songRow)`，`map` 会把索引当作 `withTitle` 传进去，导致分组内也冒出曲名。窄屏 `.takes--titled .take-play` 下移一行，避免和曲名重叠。
- **封面**：`thumbFor()` 输出 `maxresdefault.jpg`（1280×720），`streamCard` 的 `onerror` 先换成 `hqdefault`、再失败就移除 `<img>` 露出占位层。高分屏清晰度依赖这一步，不要改回 `mqdefault`。
- **资源版本串**：`index.html` 里 `site.css?v=N`、各 `*.js?v=N`，`app.js` 顶部的 `ASSET_V = "N"` 用于 `streams.js?v=`。**每次改前端资源后把两处同时 +1**（HTML 的 `?v=`、`ASSET_V` 与 `404.html` 的样式表，当前为 50），否则浏览器可能拿到旧的 css/js，出现「只更新了一半」的假象。
- **ゲーム页**：`tools/build_site.py` 用非游戏桶（`NON_GAME`：雑談・歌・案件・公式番組・未分類 等）和含 `/` 的多标题合写过滤后，按总时长取前 60 生成 `site/assets/data/games.js`（`window.KZ.games`），每条含 `n/s/h/l/f`、`y`（年→[本数, 小时]）、`p`（Top8 共演者）。前端 `viewGames()` 是列表（`.partner-row` 复用），`gameDetail()` 仿コラボ相手个人页；`state.g` 要登记进 `parseHash`/`sameState`/`currentHash`/`hasFilters`/`clear`，CTA 用 `data-act="gamefilter"` → `navigate("streams",{c:g.n})`。
- **图表自适应与里程碑**：`charts.js` 的 `viewW(min)` 按窗口宽度把 viewBox 收到 `min(820, clientWidth-48)`。年度柱在窄屏（<560）按容器宽度重新分配柱宽与间距，并只画**偶数年**标签（2018/2020/…/2026），保证绘制后的字号不低于 12px；不要改回固定 36px 柱宽 + 全部 9 个年份标签。CSS 在 ≤767px 把 `.chart text` 提到 14px。趋势/订阅折线带 `pathLength="1"`，由 `.chart.is-draw .series-line` 做一次性 900ms 画线。月度折线在窄屏只显示 4 个均匀分布的年份标签（`yearLabelIndexes`），避免 2018-2026 九个标签互相压住；桌面仍显示全部年份。y 轴 tick 不再硬编码 `h`，由 `.axis-unit` 显示 `chart.hoursUnit`。登録者数折线用 `MARKS = [500000,1000000,1500000,2000000]` 找首次到达点，画虚线 + 点 + `50万` + `YYYY-MM`（`.milestone*`，`aria-hidden`），不要给它加交互事件。
- **概要页新增图与统计字段**：`stats.durations`（配信时长 8 档）、`stats.weekdays`（月〜日 7 条）、`stats.recent`（直近 6 条配信）、`stats.records`（最長配信 / 1日の最多時間・本数 / 月間最多 / 連続日数）全部在 `build_site.py` 里由 `live_only` 生成，概要页不读 `streams.js`。区块用 `.facts-grid`（記録）与 `.recent-list`（最近の配信）；柱图共用 `simpleBars()`，轴单位常驻、柱顶数值只在 ≥768 显示。
- **返回顶部**：`index.html` 的 `#to-top`（`.to-top`）固定右下，滚动超过 1 屏由 `bindEvents` 切换 `hidden`；不加过渡动画（DESIGN.md 禁止「滚动出现」），点击后 `scrollTo({top:0})` 并把焦点交回 `#main`。

## 6. 字体与图标

- **Geist**：`site/assets/fonts/geist-latin.woff2`（可变字体，29 KB，latin 子集），`site.css` 顶部 `@font-face` + `--font` 首位。`index.html` 仍无任何 Google Fonts 外链。
- **标题**：`--font-display` = Shippori Mincho → Hiragino Mincho ProN → Yu Mincho → Noto Serif JP/CJK → Noto Serif SC → serif；不下载 CJK Web 字体，由操作系统提供明朝体/宋体。**明朝体标题一律 400**（系统明朝没有 600，写 600 会合成粗体）；`--font-display-zh` 供中文界面使用，避免中文标题用日文字形。原 Montserrat 标签字体已删除，标签统一用 Geist。
- 日本語・中国語とも Web フォントは積まない（CJK 1 ウェイト約 1 MB）：`--font-ja` = Noto Sans JP → Hiragino Sans → Yu Gothic UI → Meiryo、`--font-zh` = Noto Sans SC → Microsoft YaHei → PingFang SC → Hiragino Sans GB のシステムフォントで使い分ける。
- 图标：Reicon（`reicon@1.2.5`），本地生成，无 CDN 请求；线宽 1.5px，看板尺寸 24×24，显示时统一 `.icon` 18px。
- 想换成 Web 字体：把 woff2 放进 `site/assets/fonts/`，在 `site.css` 顶部加 `@font-face` 并把对应变量前移即可（注意 CJK 子集体积）。

## 7. 发布到 Vercel

站点由 GitHub Actions 构建（push + 每 12 小时定时），再用 Vercel CLI 发布 `site/`；**不再使用 GitHub Pages**。

| 文件 | 作用 |
| --- | --- |
| `.github/workflows/pages.yml` | 文件名沿用（避免修改文件名导致定时任务重新注册）。push 到 main/master **或每 12 小时定时**：装 openpyxl → 恢复 og:image / 播放量缓存 → `tools/build_site.py --google-sheet`（线上册从 Google 表格下载，年份按月份表自动识别）→ README 件数有变化就自动提交 → `vercel deploy --prod` 发布 `site/` |
| `vercel.json` | Framework 选 Other、跳过构建、`outputDirectory: "site"`；`/assets/data/*` 设 300 秒缓存 |
| `.vercelignore` | 只上传 `site/` 与 `vercel.json`，不把 xlsx / 工具脚本传到 Vercel |
| `site/.nojekyll` | GitHub Pages 时代遗留；Vercel 不使用，保留以便回滚 |
| `site/404.html` / `site/robots.txt` | 404 页 / 抓取允许；404 用 `<base href="/">` 适配 Vercel 的任意路径 |

### 首次发布（Vercel）

1. Vercel 注册/登录，在本仓库执行（需要本机 Node.js 20+，先用 `node -v` 确认；没有的话先安装 Node LTS）：
   ```powershell
   # Windows PowerShell：执行策略禁止 npx.ps1 时，用同目录的 npx.cmd 绕过
   npx.cmd vercel@68.4.0 login
   # 目录名 KZHREPO 是大写，link --yes 会拿它当项目名而报 400；必须显式创建小写项目
   npx.cmd vercel@68.4.0 project create kzhrepo
   npx.cmd vercel@68.4.0 link --yes --project kzhrepo
   ```
   如果 `vercel` 提示有多个 team，给两条命令都加 `--scope <team-slug>`。如果不想用 `.cmd`，也可以只在当前窗口临时放开：
   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   npx vercel@68.4.0 login
   npx vercel@68.4.0 project create kzhrepo
   npx vercel@68.4.0 link --yes --project kzhrepo
   ```
   创建项目 `kzhrepo`；Root Directory 保持仓库根目录，**不要 Connect Git**（否则 push 会被 Vercel 再部署一次）。
2. 打开 `.vercel/project.json`，记录 `orgId`、`projectId`。
3. Vercel → Account Settings → Tokens → 创建 token。
4. GitHub 仓库 → Settings → Secrets and variables → Actions，新增 `VERCEL_TOKEN`、`VERCEL_ORG_ID`、`VERCEL_PROJECT_ID`。
5. 提交并 push 本次迁移；Actions → `Deploy to Vercel` → Run workflow；成功后访问 `https://kzhrepo.vercel.app/`。
6. 验证通过后：仓库 Settings → Pages → Source = **None**（旧 Pages 站点停止）；可选删除 `github-pages` environment。

> secrets 未配置时 Deploy 步骤会失败；补好 secrets 后重新 Run workflow。构建和 README 提交仍会完成。

### 之后的更新

改线上 Google 表格后**不需要 push**：每 12 小时 `:17`（UTC 00:17 / 12:17 = JST 09:17 / 21:17 = 中国 08:17 / 20:17）的定时任务会重新下载表格并部署，最多约 12 小时生效；想立刻发可以 Actions → `Deploy to Vercel` → Run workflow（可选填 `sheet_url`）。本地年册（`kzhdata/` 里的 xlsx，含换年后的旧年册）改完仍需 `git push`。页脚年份区间由 `meta.years` 自动生成，不用手改。数据文件在 `vercel.json` 里设 `max-age=300`，HTML 走 Vercel 默认缓存；刚发布看不到变化时 Ctrl+F5。

- 定时任务失败时 Deploy 失败，Vercel 保留上一次成功的 production deployment；失败原因看 Actions 日志或构建产物 `site/assets/data/build-error.txt`。
- **公开仓库的 schedule 在 60 天没有新提交时会被 GitHub 自动停用**：到 Actions 里 Enable，或 `gh workflow enable pages.yml`（文件名沿用），或随便 push 一次。
- **刚修改 `schedule` 后**，GitHub 需要时间注册新的 cron，第一次 `Scheduled` 运行可能延迟数小时；期间想立即构建就 push 一次或 Actions → Run workflow。确认定时已生效：Actions 运行列表出现触发方式为 `schedule` 的运行。
- `tools/og-images.json` 通过 actions/cache 在每次运行间传递，避免反复重抓失败的 og:image 链接。
- `.cache/yt-views.json` 同样通过 actions/cache 延续（不进仓库）；`KZ_YT_API_KEY` 见第 2 节。secret 缺失或写错时构建照常，只是没有播放量。
- README 件数表由 CI 构建后自动提交（`permissions: contents: write`；GITHUB_TOKEN 的 push 不会再触发 workflow）。如果 Actions 权限是只读，需要到 Settings → Actions → General → Workflow permissions 改成 Read and write；失败只影响 README，部署仍继续。
- Vercel Hobby：每天 100 次部署、100 GB 流量；当前 2 次/天 + push，远低于额度。

### 访问统计（Vercel Web Analytics）

- 在 Vercel 项目的 **Analytics** 页启用；纯 HTML 不需要 npm 包或 React 组件。
- Dashboard 没有 HTML 选项时，直接用通用脚本路径（与项目专属 `/<unique-path>/script.js` 功能相同；启用后的下一次部署会注册 `/_vercel/insights/*`）：
  ```html
  <script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  </script>
  <script defer src="/_vercel/insights/script.js"></script>
  ```
  已放在 `site/index.html` 的 `</body>` 前。
- 部署后访问站点，Network 里应出现 `/_vercel/insights/view`；Dashboard 数分钟后出数据。若没有，先关闭内容拦截器再试。
- Hobby：50,000 events/月、保留 1 个月；超出后暂停采集。本站是 hash 单页，HTML 接入没有 route support，页面只会记为 `/`，不区分 `#/streams` 等；custom events 需要 Pro。
- 需要 LCP/INP/CLS 时再启用 **Speed Insights**（独立开关）；HTML 接入方式同 Analytics，脚本换成 `window.si` + Speed Insights 的脚本路径（以 Dashboard/文档为准）；Hobby 10,000 events/30 天。
- 隐私：Vercel Analytics 无 Cookie、匿名；README 已注明「仅 Vercel 匿名访问统计」。启用后不要再写「无访问统计」。

**改了 css / js 时**：把 `site/index.html` 里所有 `?v=N` 与 `app.js` 顶部的 `ASSET_V` 同时 +1，再提交。否则浏览器可能继续用旧文件，出现「HTML 是新的、样式还是旧的」这种半更新状态。

### 自定义域名（可选）

1. Vercel 项目 → Settings → Domains 添加域名。
2. 域名商加 CNAME：一般指向 `cname.vercel-dns.com`；大陆访问优先 `cname-china.vercel-dns.com`。
3. HTTPS 由 Vercel 自动签发。境外服务器**不需要 ICP 备案**；若解析到大陆节点则需备案。
4. 绑定后把 README / MAINTAINER 里的 URL 换成新域名。

### 体积

- 首屏（不含 `streams.js`）≈ 0.5 MB，gzip ≈ 120 KB；`streams.js` 约 1.9 MB（含播放量，+约 85 KB），gzip 约 0.4 MB。
- 字体 29 KB + 图标 19 KB；封面直连 `i.ytimg.com`，不占仓库。
- 仓库：xlsx 4.7 MB + site 2.48 MB。播放量缓存 `.cache/yt-views.json` 约 0.1 MB，不提交。

## 8. 已知限制

- 非官方数据；名字变体未合并（报告第七节列出只出现 1 次的 300 人）。
- 2023 年以后的共演時間用「联动」表的数值，表里没有的相手在那些年就是 0（大会・スト鯖だけの相手はこの形になる）。2022 年以前は配信全尺の自算で、そちらは実際の共演時間より大きめ。
- 封面取自 YouTube `maxresdefault`（1280×720）；取不到时依次降级 `hqdefault`、占位块。非 YouTube 平台的配信只有占位。
- 播放量来自 YouTube Data API，构建时更新（每 12 小时构建一次，最多约 12 小时延迟）；已删除/私享视频、非 YouTube 平台没有播放量。直播中的数字会继续变化。
- Vercel 的 `*.vercel.app` 在中国大陆可能被墙或很慢；需要时绑定自定义域名（大陆优先 `cname-china.vercel-dns.com`）。Netlify 也无法保证大陆访问。
- 手机端导航是抽屉（`#nav-toggle`）；`html`/`body` 设了 `overflow-x: clip`，新增横向滚动容器时请放在 `.heat-wrap` / `.table-wrap` 这类局部容器里，不要让它撑破页面。
- 2026 年数据截止 2026-11-30。

## 9. 改完后的自检

```powershell
# 语法
node --check site/assets/js/app.js
node --check site/assets/js/charts.js
node --check site/assets/js/i18n.js
# Hallmark 静态检查（改样式/文案后必须为 0 FAIL；路径按本机 Hallmark 安装位置）
node <hallmark>/scripts/sloplint.mjs site/index.html site/404.html site/assets/css/site.css --genre editorial
# 重建 + 看报告
python tools/build_site.py
# 播放量（需要 key；不带 --refresh-views 时按 6 小时 TTL 复用缓存）
$env:KZ_YT_API_KEY = "<key>"
python tools/build_site.py --refresh-views
# 验证 Google 表格链路（联网；计数应与上面完全一致）
python tools/build_site.py --google-sheet
# 本地打开
python -m http.server 8000 --directory site
```

- `site.css` 花括号数量平衡、页面无 `undefined`/`NaN` 出现，基本就没问题。
- 改了文案：确认 `i18n.js` 里 ja / zh 两份字典键一致（可用本地校验脚本扫描 `t("…")` 与 `data-i18n` 是否缺键）。
- 真实渲染回归：用 jsdom 脚本加载本地 `python -m http.server 8899 --directory site`，逐路由检查（测试脚本不入库，按需在本地准备）。
- 注意：不要用 PowerShell `Get-Content/Set-Content` 改含中文或日文的 UTF-8 文件（会按 GBK 重编码），只用编辑器/工具写。
