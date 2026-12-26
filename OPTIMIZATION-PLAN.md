# 葛葉数据网站 · 优化计划

**先备份 · 保留现有全部功能 · 可新增功能 · 先证据后改动**

- 计划日期：2026-12-23（Asia/Shanghai）
- 审计基线：`D:\DSH\KZHREPO`，`main` @ `075ed2043b384e19ca0e25bbfe0144e8d0070652`
- 当前状态：**只完成备份、审计和计划；没有实施任何站点优化，没有修改现有页面、脚本、样式、数据或构建脚本。**
- 计划来源：Codex 独立审阅意见 + 主代理真实浏览器实测/源码复核 + 独立运行态审计（jsdom、axe-core、线上 HTTPS 实抓）。
- 交付性质：供确认优先级和下一步实施范围；工作量 S/M/L 是相对复杂度，不是工期承诺。

---

## 0. 先看结论

1. **备份已完成且可校验**：仓库基线与当前线上公开站点各有一份快照，均位于 `.backup/`，不在 `.backup/` 内开发。详见 §1。
2. **没有已证实的停站级 P0 事故**：7 个路由可加载，主要交互通过，年度图片导出真实可用（本地打开约 2.44 秒，长图 1080×11514，4 枚+年表 5 张），静态检查全过。
3. **最该先修的是“发布一致性与确定性”**（P1，第一周）：
   - 线上 6/6 预渲染页仍是旧数据 stamp（`2026-12-16|5508`），而线上 meta 已是 `2026-12-23|5554`；启用 JS 会自愈，但首屏、无 JS 和爬虫仍看到旧内容。
   - 7 个 HTML 的预加载使用旧版本 `?v=845b78f2`，应用加载用 `b5cd704a`，真实浏览器实测每个路由都重复下载数据文件（年度页重复约 460 KB 原始数据）。
   - 带筛选深链（如 `/streams/?y=2024&q=VALORANT&sort=old`）只显示 12 条，而同页操作显示 23/23：预渲染的 `limit=12` 被无条件带入带参数 URL。真实 Edge 复核：12 张卡 + “さらに表示（残り 11 件）”，点击后 23/23，**不是数据丢失**。
   - 桌面首页本地 lab 的 CLS 为 **0.240**（footer 被异步内容推下）；`#view:empty` 的防跳规则目前只在移动端媒体查询内生效。
4. **无障碍有明确、可复现的缺陷**（P1）：真实浏览器 axe 检出年度短段链接无名称（6 个）、图表 `role=img` 内含可聚焦子元素（4 个节点）、触控目标过小（8 个）、大会页 H1→H3；手机导航抽屉打开后 Tab 会跑到背景控件，数据/导出弹窗背景未设 `inert`；语言按钮不暴露当前状态，语言也不进入 URL。
5. **数据数字不一致首先是治理问题，不是“哪套数字错了”**：同一时点存在 5,472 / 5,508 / 5,516 / 5,517 / 线上 5,554 五套数字，来源和日期不同；先建立数据快照清单与同批次一致性校验，**不要直接把隔离重建的 5,517 条覆盖线上 5,554 条**。
6. **首批新增功能建议只选两个**（S–M，低风险、直接复用现有数据）：
   - **数据说明 / 口径 / 更新时间页**：解释来源、统计规则、已知缺失与版本；
   - **保留筛选与语言的分享链接**：一键复制当前状态，新浏览器打开保持一致。
   其余候选（筛选结果 CSV/JSON 导出、图表数据表、年度对比、全站搜索等）排在数据治理与正确性修复之后；不建议先做 PWA、账号、评论、框架迁移。

> 完整 Codex 审阅见 [.dsh/audit/codex-report.md](.dsh/audit/codex-report.md)；独立运行态审计见 [.dsh/audit/runtime-report.md](.dsh/audit/runtime-report.md)；主代理真实浏览器证据见 [.dsh/audit/lead-browser.json](.dsh/audit/lead-browser.json)、[.dsh/audit/lead-browser-interactions.json](.dsh/audit/lead-browser-interactions.json)、[.dsh/audit/lead-axe.json](.dsh/audit/lead-axe.json)。

---

## 1. 先备份（已完成）

### 1.1 仓库基线备份

在任何修改、构建、测试脚本运行或写入审计产物**之前**创建（此前只做了目录浏览与说明文档阅读）：

`D:\DSH\KZHREPO\.backup\pre-optimization-20261223-203007\`

| 文件 | 内容 | 大小 | SHA-256 |
| --- | --- | ---: | --- |
| `repo.bundle` | 完整 Git 历史与全部引用（4 refs，本地/远端 main 均指向 `075ed20`） | 15,300,045 B | `562540E966A4CFCD722B3AECA19D9F2CC1DC8665D5226D95C6C1389BF23EDD43` |
| `project.zip` | `git archive HEAD` 的 tracked 工作树快照（79 个文件；ZIP 103 条目含目录） | 4,405,851 B | `88CB9F4DB7794EC6D5D92EBF47C4476E16AEE56F24B16716D2C155140EE66AF0` |
| `BACKUP-INFO.txt` | 时间、HEAD、分支、恢复命令、排除项说明 | 558 B | — |

验证记录：`git bundle verify` 返回 “The bundle records a complete history”，4 个 refs 均指向 `075ed20`；ZIP 可列出 103 个条目；备份时 `git status --short --branch` 为 `## main...origin/main`（tracked 干净）。

**不包含**：`.env.local`、`.dsh/`、`.cache/`、`.tmp/`、`.vercel/`、依赖目录等未跟踪/敏感/缓存内容。需要部署凭据时另行从安全存储恢复，不放进仓库备份。

### 1.2 线上公开站点快照（补充备份）

审计发现线上数据（5,554 条，2026-12-23 生成）比本地仓库数据（5,508 条，2026-12-16 生成）新，因此另做了只读镜像：

`D:\DSH\KZHREPO\.backup\production-20261223-124651\`

- `site/`：7 个路由 HTML、404、sitemap、robots、全部公开 `/assets/` 资源（JS/CSS/字体/OG/数据，共 39 个文件，0 失败）；当前线上 `meta.js` SHA-256 `20ABFA96A9480969187D79365C129449444BE25BBC8D095553EB9AA56A9A007A`，`generated=2026-12-23`、`streams=5554`、`range` 至 `2026-12-21`。
- `manifest.json`：每个 URL 的状态、字节数、SHA-256、content-type、cache-control；SHA-256 `6C34492A1DAAABC9EA5C64BB0E317CE2D0510EBD5C3AF97AFF178A98F8278920`。
- `PRODUCTION-BACKUP-INFO.txt`：抓取时间 `2026-12-23T12:46:53Z`、来源 `https://kzhrepo.vercel.app`、覆盖范围与限制。

**边界**：这是公开内容的静态镜像，不是 Vercel 部署，也不能代替 Vercel 的部署回滚。它不包含密钥、Vercel 项目配置或外部缩略图。**线上回滚仍应在实施前记录当前 Vercel 部署 ID，并保留 Vercel 历史部署。**

### 1.3 恢复方法（先恢复到独立目录，不直接覆盖当前工作区）

```powershell
# 1) 恢复完整 Git 仓库与历史
git clone "D:\DSH\KZHREPO\.backup\pre-optimization-20261223-203007\repo.bundle" "D:\DSH\KZHREPO-restored"
git -C "D:\DSH\KZHREPO-restored" log -1 --oneline

# 2) 或只恢复 tracked 文件快照（解到空目录后逐项对照）
Expand-Archive -LiteralPath "D:\DSH\KZHREPO\.backup\pre-optimization-20261223-203007\project.zip" -DestinationPath "D:\DSH\KZHREPO-restored-site"

# 3) 复核 bundle
git bundle verify "D:\DSH\KZHREPO\.backup\pre-optimization-20261223-203007\repo.bundle"
```

- 本次已完成 bundle 完整性校验和 ZIP 条目核对；**尚未做完整恢复演练**，实施阶段应先作一次并确认 7 路由可访问。
- 当前工作区新增的 `OPTIMIZATION-PLAN.md` 与 `.dsh/audit/` 不在备份快照中；`.backup/`、`.dsh/`、`.tmp/` 均为 gitignore。站点源码未改。

---

## 2. 审计方法、证据与限制

### 2.1 已执行

| 证据 | 条件 / 范围 | 结果位置 |
| --- | --- | --- |
| 静态检查 | `node --check` ×4、`python tools/stamp_version.py --check`、`node tools/smoke.mjs`、`node tools/prerender_pages.mjs --check` | 本文件 §4；主代理执行 |
| 真实浏览器 | 无头 Edge `159.0.4402.78`，1440×900 桌面与 390×844 触屏；9 个 URL 状态（7 路由 + `/streams/?y=2024` + 404） | `.dsh/audit/lead-browser.json` |
| 真实浏览器深链复核 | 无头 Edge，全新上下文；`/streams/?y=2024&q=VALORANT&sort=old` 的 12→23 与加载更多 | `.dsh/audit/lead-deep-link.json` |
| 真实浏览器交互 | 年度导出弹层/两个 tab/Esc/焦点；语言切换与新上下文；手机导航 Tab 顺序；弹窗背景 | `.dsh/audit/lead-browser-interactions.json` |
| 真实浏览器 axe | axe-core 4.10.3，桌面 1440×900，7 路由 | `.dsh/audit/lead-axe.json` |
| 独立运行态审计 | jsdom 26.1.0 DOM/交互、axe（关闭 color-contrast）、Node HTTPS 实抓线上 | `.dsh/audit/runtime-report.md`、`.dsh/audit/runtime/raw/` |
| 线上快照 | 2026-12-23 20:46（Asia/Shanghai）抓取 | `.backup/production-20261223-124651/` |
| 隔离重建 | `git archive HEAD` 到 `.tmp/audit-repro-20261223/`，用 DSH 自带 Python（openpyxl 3.1.5）跑 `tools/build_site.py`；未改当前工作区 | 本文件 §4.2 |
| Codex 独立审阅 | 基于主代理/运行态审计员采集并核验的证据包，不直接读仓库 | `.dsh/audit/codex-report.md` |

### 2.2 必须带上的限制

- **Codex 未能直接读取仓库**：本机 `C:\Users\xxx\.codex\.sandbox-bin` 为管理员所有、当前用户缺少修改权限，Codex 的读取/终端工具以 `helper_sandbox_lock_failed` 失败；按 Windows 权限诊断规则运行修复脚本得到 `REPAIR_REFUSED`（缺少修改权限），未绕过或提权。因此 Codex 的独立审阅是基于证据包完成的；报告中“已证实”的表述均来自主代理/运行态审计员提供的证据，关键项又经主代理以真实浏览器或静态/HTTPS 证据复核。完整说明与报告见 `.dsh/audit/codex-report.md`。
- **本地 lab 不是 CWV 实测**：FCP/LCP/CLS 来自本地 Node 静态服务（无 CDN 压缩、无网络节流）；真实用户 CWV 仍需上线后通过 RUM/CrUX 或带节流的线上测量确认。CLS 的来源与差异是真实浏览器观测。
- **jsdom 只证明 DOM 逻辑/事件/URL/焦点顺序**：不能证明布局、对比度、触控尺寸或图片加载。jsdom axe 的 `link-name: 24` 是上界；真实浏览器为 `6`（短段删除标签后才为空）。本计划采用真实浏览器的 6。
- **未验证**：Lighthouse/CrUX、真实 4G/慢网、Safari、真实手机、屏幕阅读器、年度图片真实下载/分享取消、Safari 保存路径、Search Console、线上真实浏览器全量回归。
- 线上响应中的 `app.js` / `site.css` 字节数不要直接当作压缩收益依据：Codex 已提醒响应头 `br` 与统计口径需核对；本计划只使用**请求次数/重复关系**和**本地原始字节**，不计算线上压缩后节省比例。
- 所有优化建议以“保留现有功能”为前提；无法证明的收益一律标注为待验证/待测量。

---

## 3. 不回归契约：必须保留的功能

| 路由 / 范围 | 必须保留的能力 |
| --- | --- |
| `/` 概要 | KPI、纪念日、年度/月度趋势、日历、联动/游戏、订阅、时长、数据表、官方链接 |
| `/annual/?y=2026` 年度 | 年份 chips、图表、记录与成绩、年表；**长图**与**4 枚+年表**导出；SnapDOM 懒加载 |
| `/streams/` 配信 | 首屏最新年加载、搜索、年/月/对象/内容/类型/状态筛选、排序、加载更多、播放量展示、非 YouTube 平台/备注 |
| `/songs/` 歌 | 同名合并、长期统计、原创/翻唱、分类/组合/活动/对象筛选、联动内歌单 |
| `/events/` 大会·活动 | 大会/周边 tab、年份/类别/成绩/对象筛选、播放列表行内展开（懒加载 `playlists.js`） |
| `/collabs/` 联动 | 年度排行、个人页、共同配信/歌曲/大会、分年统计 |
| `/games/` 游戏 | 时长/最近/名称排序、年份联动、详情与常一起玩的相手、最近 6 条 |
| 跨页能力 | JA 默认 / ZH 切换（localStorage）；真实路径 + 全部查询参数 + 旧 hash 兼容；前进/后退；数据表弹窗；手机导航/筛选 sheet；返回顶部；reduced-motion；预渲染自愈；Vercel Analytics |
| 数据与发布 | 现有数据口径；Google Sheet / YouTube API / playlist/og 缓存 / README 更新 / Vercel 部署链路；现有 URL 与预渲染 12 卡首屏策略 |

**现有可用性的实测底线**（修复时不得破坏）：

- 静态：`node --check` ×4 通过；stamp check 通过；static smoke 全过；本地 prerender freshness 6/6 通过。
- 真实浏览器 7 路由全部加载，无页面错误/失败请求（本地 stub 掉 Vercel Analytics 后）；390 宽已抽验路由无横向溢出。
- 年度导出真实打开；两个 tab 与 5 张 gallery 正确；Esc 关闭并归还焦点。真实下载/分享未测，实施后需补测。
- 播放列表展开前不加载 `playlists.js`，展开才加载；数据表/筛选 sheet 焦点陷阱与 Esc/归还通过；手机导航打开/关闭与焦点归还逻辑通过，但 Tab 约束有缺陷（见 F5）。
- 语言同页切换 `html lang`、标题、H1、localStorage 正确；新上下文不会保留语言（见 F5/F8）。

---

## 4. 现状证据与关键发现

### 4.1 基线数字（同一时点）

| 来源 / 时点 | 记录数 | 配信 / 番組 / 歌 / 切抜 / Shorts | 时长 | 联动对象 | 数据范围 | 说明 |
| --- | ---: | --- | ---: | ---: | --- | --- |
| `MAINTAINER.md:84`（历史） | 5,472 | 3,783 / 480 / 122 / 985 / 102 | 13,687 h | 826 | 至 2026-12-02 | 明显早于当前产物，且 `:166` 仍写 11-30 截止 |
| 本地 `meta.js` / `build-report.txt` | 5,508 | 3,798 / — / — / 1,003 / 102 | 13,746 h | 834 | 至 2026-12-13 | 生成 2026-12-16；README 与它不一致 |
| `README.zh.md:16-23` / `README.md` | 5,516 | 3,800 / 485 / 122 / 1,007 / 102 | 13,757 h | 850 | 至 2026-12-15 | 正文 `:48` 仍写部分 2026 数据截止 11-30 |
| 隔离重建（`HEAD` xlsx，2026-12-23 运行） | 5,517 | 3,801 / — / — / 1,007 / 102 | 13,757 h | 851 | 至 2026-12-16 | `葛葉仓库2026.xlsx` 已有 949 行；自动改写了 README；同时刷新 playlist 缓存 |
| 线上抓取（2026-12-23 20:36–20:46） | 5,554 | 3,806 / — / — / 1,037 / 102 | 13,796 h | 865 | 至 2026-12-21 | `generated=2026-12-23`；当前生产 |

> **判断**：差异主要说明快照/来源/时间没有对齐，不能据此断言哪一套统计错误。修复方向是“同批次可追溯 + 自动校验 + 明确页面/文档的 as-of 与来源”，而不是手工改成同一个数字。

### 4.2 发现清单（按影响与确定性排序）

优先级：**P1 = 第一周先做**；P2 = 本月；P3 = 以后。没有已证实的停站级 P0；若实施中出现关键功能失效/数据损坏，按 §8 回退。

| ID | 级别 | 发现（证据） | 影响 | 判断/归因 |
| --- | --- | --- | --- | --- |
| **F1** | P1 | **线上预渲染与数据版本漂移**：线上 6/6 `data-prerender-stamp=2026-12-16\|5508`；线上 meta 已是 `2026-12-23\|5554`；线上 `/streams/` 原始 HTML 仍“5,508 本中 12 本”，sitemap lastmod 已是 2026-12-23。CI 的 freshness 仅 `continue-on-error` 警告（`.github/workflows/pages.yml:107-112`），且不运行预渲染 | 无 JS/爬虫/分享快照看到旧数据；JS 首屏先旧后新；索引新鲜度不一致 | 根因方向：数据更新链路未重新生成/发布预渲染；需核对完整 CI 顺序与产物，不能只怪缓存 |
| **F2** | P1 | **数据/文档/产物版本漂移**：§4.1 五套数字；本地 README、MAINTAINER、meta、预渲染、源表互不同步；`prerender --check` 只对本地 meta 比 stamp；`README` 由构建自动写，但当前 README 与本地 meta 不一致 | 本地预览、文档与实际发布可能各说各话；审计/回滚误判 | 治理缺陷：缺 source/版本清单与跨产物断言；不是手工改数即可解决 |
| **F3** | P1 | **预加载/资源版本失配**：7 个 HTML 内联 preload 写死 `/assets/data/…?v=845b78f2`（`site/index.html:48`），`app.js:8` 为 `b5cd704a`，`loadData` 用 `ASSET_V`（`app.js:371`、`:409-418`）；`site/404.html:11` 仍引用 `845b78f2`。真实浏览器每个路由都把同一数据文件按两个不同 query 各请求一次：summary `partners` 2×127 KB；annual 5 个数据文件 2×（约 460 KB 重复）；streams、songs、events、collabs、games 同样；`stamp_version.py:92-112` 只匹配字面量绝对 `/assets/...`，漏掉相对路径和 JS 拼接，`--check` 仍通过 | 每个首屏多下载数据；年度页数据量几乎翻倍；旧缓存键污染；容易掩盖后续缓存错误 | 高确定性、低风险、可量化收益。先统一版本来源，再扩大检查覆盖；注意真实收益需以线上网络为准 |
| **F4** | P1 | **带筛选深链只显示 12 条**：`site/streams/index.html` 预渲染 `data-prerender-limit="12"`，`app.js:3351-3353` 在 boot 无条件把 `state.limit=12`，即使 URL 已有 query。真实 Edge 全新上下文打开 `/streams/?y=2024&q=VALORANT&sort=old` 显示“23 本中 12 本”、12 张卡；同页操作显示 23/23；点击“さらに表示”后 23/23，未丢失数据（`lead-deep-link.json`、`lead-browser.json` 亦见 `/streams/?y=2024` 只有 12 条） | 分享/书签用户误以为结果不完整，需额外点击 | 归因明确是初始化展示条数；**不要描述为数据丢失**；验收同时覆盖加载更多和完整结果 |
| **F5** | P1 | **无障碍/焦点**（真实 Edge axe）：summary `nested-interactive` 2；annual `link-name` 6（短 `.gm-seg` 因 `fitSegLabels()` 删除 `<span>` 且无 aria-label，`charts.js:763-781,812-817`）、`nested-interactive` 2（SVG/`.gm[role=img]` 内含可聚焦项，`charts.js:51,466,516,829,1197`）、`target-size` 6；streams `target-size` 2（`.p-link` 60.7×17.8px）；events `heading-order` 1（H1→H3，`app.js:1848`）。另：手机导航打开后 Tab 离开导航进入语言/筛选/搜索（真实 Edge）；数据/导出弹窗有焦点陷阱但背景未 inert/aria-hidden；语言按钮无 `aria-pressed`/当前状态，URL 不带语言 | 键盘/读屏/触屏用户被阻挡或误解；分享语言丢失 | 都有具体节点/代码。`target-size` 需结合 WCAG 间距例外复核；axe 通过不等于全面合规；jsdom 的 24 个 link-name 不作为真实数量 |
| **F6** | P1 | **桌面首页布局位移**：1440×900 本地首页 FCP 124 ms、LCP 1060 ms、**CLS 0.240**；t≈260 ms 的 shift 来自 `.site-footer` 从 y=241 被推下。初始 `#view` 为空（`site/index.html:138-146`）；`#view:empty{min-height:75vh}` 只在 `@media (max-width:767px)` 内（`site.css:477,486-489`）。同机移动端首页 CLS=0；其他桌面路由 0–0.0357 | 首屏跳动；可能影响 CWV 与阅读体验 | 根因明确，修复后可复测；本地 CLS 不能直接代表线上 field 数据 |
| **F7** | P2 | **单年筛选加载全部年份**：真实 Edge `/streams/` 默认数据 683 KB 原始、6 个数据请求（本地资源总请求 13）；`/streams/?y=2024` 加载全部 9 个年份（data 2,258 KB 原始、14 个数据请求，本地资源总请求 21），LCP 本地 404→828 ms。`hasFilters()` 使任意筛选触发 `ensureAllStreams()` | 单年深链在移动网络下多下多年数据 | 优化计算要谨慎：年份筛选只加载所需年，其他跨年查询仍必须完整；不能“变快但少结果” |
| **F8** | P2 | **SEO / 分享基础**：首页原始 HTML 无 H1/正文；7/7 同一条 meta description；events H1→H3；共用一张 OG；Twitter 仅 card；JSON-LD 仅全站 WebSite；语言不进 URL；无 CSP；404 样式版本旧。正向：7 路由 title/canonical/og:url 唯一正确；sitemap/robots 正常；HSTS、nosniff、X-Frame-Options、Referrer-Policy、Permissions-Policy 已在线上 | 首页无 JS 时内容弱；摘要区分度低；分享语言不一致；CSP 纵深不足 | 不是紧急故障；与 F5 的 a11y/分享项合并排期。新增 OG/结构化数据需避免过度承诺 |
| **F9** | P2 | **测试/构建可复现性**：CI 有 stamp、static smoke；无 `node --check`、无解析/统计单元测试；pre-render 只警告；构建联网刷新 og/playlists（隔离重建时 playlist 1,197/936→1,203/942）；系统 Python 缺 openpyxl，需用带依赖的解释器；本地 `/_vercel/insights/script.js` 404（线上 200） | 回归靠人工；外部缓存变化造成构建差异；本地伪错误干扰 | 与 F1/F2 一起治理；不要为了"可复现"冻结所有外部刷新，需区分业务产物与缓存差异 |

### 4.3 真实浏览器基线（本地 lab；只作相对参考）

| 状态 | FCP | LCP | CLS | 本地数据字节（原始） | 数据请求 |
| --- | ---: | ---: | ---: | ---: | --- |
| `/` | 124 ms | 1060 ms | **0.240** | 691 KB | 8（含重复 `partners` + 2s 预取） |
| `/annual/?y=2026` | 284 ms | 284 ms | 0 | 1024 KB | 12（5 个重复 + 预取） |
| `/streams/` | 220 ms | 404 ms | 0.0357 | 683 KB | 6 |
| `/streams/?y=2024` | 212 ms | 828 ms | 0.0357 | 2258 KB | 14（含全部年份） |
| `/songs/` | 428 ms | 428 ms | 0.0357 | 758 KB | 9 |
| `/events/` | 356 ms | 356 ms | 0.0357 | 834 KB | 10 |
| `/collabs/` | 220 ms | 220 ms | 0.0357 | 841 KB | 10 |
| `/games/` | 204 ms | 204 ms | 0.0357 | 686 KB | 8 |

- 环境：无头 Edge 159、1440×900、本地 Node HTTP（无压缩/无 CDN）；每状态新浏览器上下文；Vercel Analytics stub 掉。**不是线上性能成绩，也不是 CWV 通过证明。**
- 移动 390×844：summary/annual/streams/events 的 `scrollWidth=390=innerWidth`，无横向溢出；移动首页 CLS=0；streams LCP 360 ms（本地）。其余移动路由/真实设备待测。
- 线上测试基线要等修复后再做带节流/CDN 的重复测量；当前仅记录“页面可加载、无控制台错误、无失败资源（stub 后）”。

---

## 5. 优化路线图

### 阶段 0（已完成）：先备份，再审计

- 仓库基线备份 + 线上公开站点快照，恢复说明见 §1。
- 真实浏览器、axe、jsdom、HTTPS 实抓、隔离重建与源码复核全部完成。
- **未改动任何现有站点文件**；本阶段不是站点优化，仅建立安全起点与证据。

### 阶段 1（建议先批准；第一周）：确定性、首屏与明确缺陷

目标：先修“会让用户看到旧数据/重复下载/少结果/跳动/无法用键盘操作”的问题；每项独立提交、独立回滚。建议顺序 1.1 → 1.2 → 1.3 → 1.4 → 1.5，1.6 与修复并行补测试。

| 项 | 改动范围 | 验收标准（必须实测） | 工作量 / 风险 |
| --- | --- | --- | --- |
| **1.1 统一资源版本与 preload** | 7 HTML 的 preload、`404.html`、`app.js` 加载器、`tools/stamp_version.py`。让 HTML、404、内联脚本、JS 拼接处共用同一版本来源；扩展现有检查覆盖相对路径/动态字符串，发现任何与 `ASSET_V` 不一致的引用就失败；不要再保留 `845b78f2` | 冷启动 `/`、`/annual/`、`/streams/`、`/streams/?y=2024` 等，同一数据文件不再因 `?v` 不同被请求两次；年度页路由数据请求由 5 个文件×2=10 次降为 5 次（总数据请求 12→7）；`stamp_version --check` 对植入旧版本的测试必须失败；`node --check` 通过 | S–M / 低；单独提交并成套回退 HTML+JS |
| **1.2 预渲染纳入发布门禁** | CI 在 `build_site.py` 后运行预渲染生成（用 CI 可用的无头 Chromium/现有脚本方案），再检查 6 页 stamp、`/streams/` 静态计数、sitemap lastmod 与当前 meta 同批；把 freshness 从 warning 升级为真实门禁；部署后再抓线上做同样比对 | 构造一次数据更新后 6/6 page 刷新；故意放入旧 placeholder 时 CI 阻止部署；线上 6/6 `data-prerender-stamp === generated\|counts.streams`；`/streams/` 原始 HTML 计数与 meta 一致；部署前后检查记录在案 | M / 中；若 CI 浏览器太慢，先以“生成步骤 + 显式告警”落地，不要只删 `continue-on-error` 阻塞发布 |
| **1.3 深链 limit 修复** | `app.js` 的 boot 状态合并：仅当 URL 无查询且无（旧 hash 的）查询时沿用预渲染 `limit`；带筛选/搜索/排序的深链从默认 60 起；保留预渲染首屏 12 卡策略。检查“加载更多”与全部结果终态 | 全新上下文 `/streams/?y=2024&q=VALORANT&sort=old` 显示 23/23（或明确的完整结果）；与页内操作一致；无参 `/streams/` 仍为 12 卡预渲染；点击加载更多后显示 60 条/完整；刷新、前进后退、清除筛选无回归 | S / 低；独立提交；用浏览器回归防重复渲染 |
| **1.4 首页桌面 CLS** | 将空 `#view` 的保留高度策略放到全断点（或更稳的骨架/首页静态基线）；保证真实内容到达时不发生大幅 footer 位移；如有条件同时补最小可用 H1/KPI 语义骨架 | 1440×900 反复冷启动 `/` CLS 明显下降，本地目标 ≤0.05（当前 0.240）；移动端仍无回归；加载失败/慢网仍可见合理内容；无空白闪烁 | S–M / 低；只动样式/壳结构时单独回滚；不修改数据算法 |
| **1.5 已确认的无障碍/焦点修复** | ① `.gm-seg` 保留可访问名称（用 `data-tip` 生成 `aria-label`，不再因删 `<span>` 丢名）；② 调整图表容器角色/可聚焦项，解决 `role=img` 内嵌交互；③ 调整短段/内容按钮命中间距或提供数据表替代；④ events 加 H2/改标题层级；⑤ 手机导航打开时容器内焦点约束或背景 `inert`；⑥ 数据/导出弹窗背景 `inert`/`aria-hidden`；⑦ 语言按钮暴露当前状态（`aria-pressed`/更清晰名称） | 真实浏览器 axe 7 路由复扫：现有 `link-name`/`nested-interactive`/`heading-order`/`target-size` 违规清零（或明确记录 WCAG 例外）；Tab/Shift+Tab/Esc/焦点归还逐项通过；手机导航不再 Tab 到背景；导出两个 tab、5 张 gallery、数据表、筛选 sheet 无回归；语音/读屏抽验 | M / 中；按“图表名称与角色”“焦点管理”“标题/触控”拆提交，避免一次性全站 ARIA 改写 |
| **1.6 回归测试与发布清单** | 增加 `node --check` 到 CI；扩展 static smoke/版本检查；加入关键浏览器回归（深链 limit、重复请求、CLS 阈值、axe 已修规则、语言/焦点）；记录部署 ID、构建环境、输入/缓存摘要、meta/build-report/预渲染摘要；在独立目录做恢复演练 | 已知错误输入能失败，基线功能能通过；恢复副本能跑静态检查并访问 7 路由；CI 失败能定位到具体检查项；测试脚本不依赖某台机器的 DSH 路径 | S–M / 低；测试与运行代码分开提交 |

**阶段 1 完成门槛（建议作为首个 PR 集的 Definition of Done）**：

- F1（线上预渲染一致）、F3（无重复数据请求）、F4（深链一致）、F6（桌面 CLS 达标）全部有前后对比；
- F5 的已确认 axe 违规清零，焦点/语言状态修复；
- 现有 7 路由、导出、播放列表、筛选、搜索、排序、语言、前进后退回归全过；
- 没有数据口径变更，没有删减功能或 URL 参数。

### 阶段 2（本月）：数据治理、加载优化与基础 SEO

| 项 | 改动范围 | 验收标准 | 工作量 / 风险 |
| --- | --- | --- | --- |
| **2.1 数据快照与一致性门禁**（P1） | 每次构建生成 `data-manifest`/快照摘要：来源（Google Sheet vs 本地 xlsx）、generated、range、counts、输入/缓存摘要、输出哈希；同批次 `meta`、`build-report`、README 统计块、sitemap lastmod、预渲染 stamp 互相对照；把 README 当前统计与 MAINTAINER 的“当前”数字改为自动生成或明确 as-of；增加 `check_consistency` 在 CI 运行 | 同批次所有“当前统计”一致；故意改一个数、旧预渲染或旧 README 会被 CI 发现；数据范围/来源在页脚或数据说明页可见；不再出现“README/`MAINTAINER`/meta 各写一套”无日期的数字；差异先告警而非自动覆盖 | M–L / 中；先对历史快照/固定样本跑检查，再启用门禁；定义统计关系时禁止把不同集合误判为相等 |
| **2.2 构建可复现与外部缓存**（P2） | 区分“固定缓存重跑”与“在线刷新”；记录 og/playlist/views 缓存的更新时间与失败；固定输入重跑业务产物一致；保留现有刷新入口；构建报告给出数据 vs 缓存差异 | 同一输入/缓存重跑只允许 generated 等时间字段变化；外部抓取失败不清空旧数据；报告能解释本次变化来自哪类缓存；不把 DSH 专有路径写进 CI 文档 | M–L / 中；需要与 2.1 一起设计，不先冻结所有外部更新 |
| **2.3 按查询范围加载年份**（P2） | `ensureStreams()` / `ensureStreamsForView()` / `hasFilters()` 等：仅 `y` 筛选时只加载该年；无 `y` 且跨年搜索/排序/筛选时仍加载所需全部；保留全量路径作回退开关；更新计数与加载更多 | 冷启动 `/streams/?y=2024` 不再请求 2018–2023/2025/2026 年份；搜索 `VALORANT` 等结果与旧实现完全一致；单年→全部/清筛选/前进后退/av 筛选正常；`/collabs/`、`/games/`、年度等依赖全部数据的路由不受影响 | M / 中；正确性优先，必须有差异测试与网络日志 |
| **2.4 预取策略测量后调整**（P2） | `app.js:484-497` 的 2s 全局 prefetch 改为可测量策略（如按路由必要数据、hover/focus 意图、saveData/2g 保守默认、更长 idle），保留集中开关可回退 | 记录前后：首屏必需请求不增；无访问意图时非必需流量下降；从首页到配信/歌曲/大会等下一跳的可见内容时间不明显退化；saveData/2g 下不预取 | S–M / 低–中；先测量再调，不把“预取”直接认定为浪费 |
| **2.5 SEO 与分享基础**（P2） | 7 路由独立 meta description；首页原始 HTML 给出 H1/KPI 或可读基线；events H2 层级；`?lang=`（或等价）显式语言入口与旧链接兼容；评估 OG/Twitter/结构化数据（只做与内容真实匹配的） | 7 页 title/description/canonical 合理且独立；无 JS 抓取首页有可读 H1/关键信息；新上下文打开显式语言链接得到指定语言；旧链接/旧 hash/默认 JA 不变；不改 canonical 造成重复索引 | M / 低–中；语言 URL 与 canonical 策略先定再实现 |
| **2.6 新功能 A：数据说明页**（P2，最推荐） | 新增 `/data/` 或等价入口（不删原有 7 路由）：数据来源、统计口径（时长/歌曲合并/联动时间 2023+ 等）、覆盖范围、更新时间、已知缺失（无链接/无时长/单次对象）、版本/构建报告链接、非官方声明；动态数字来自同一 manifest，说明文字标注维护责任 | JA/ZH 完整；数字与当前 meta/range 一致；能解释 368 歌唱 vs 242 曲、2023+ 联动口径等常见问题；sitemap/导航/移动端/无 JS 基线与现有路由一致；不改现有统计 | S–M / 低；优先于搜索/对比等重功能 |
| **2.7 新功能 B：分享筛选与语言**（P2，最推荐） | 复用现有 URL 状态实现“复制当前链接”按钮与轻量反馈；显式语言参数优先于 localStorage；复制失败提供可手动复制的回退；不塞入导出/弹窗等临时状态 | 新浏览器上下文打开复制链接：路由、p/y/m/c/t/q/sort/r/u/n/g/av 等状态一致 + 语言正确；无参/旧 hash/旧链接兼容；复制反馈对键盘/读屏可读（live region）；不强制改写用户地址栏，不覆盖偏好 | S–M / 低；作为 2.5 的语言方案孪生项 |

> 有余力再做 **2.8 当前筛选结果 CSV/JSON 导出**（M）：从统一筛选结果模型导出全部匹配行（不是仅已渲染 12 条），附数据版本/筛选条件/字段说明；注意 CSV 公式注入、BOM/UTF-8、日中文字符；不替代年度图片导出。

### 阶段 3（以后，按反馈与测量决定）

- **3.1 可访问图表数据表**（M）：为年度/概要主要图表提供“查看数据”入口，复用现有聚合结果；与图表并存，不替换图表。可先于全站搜索。
- **3.2 年度对比**（M–L）：先做两年少量核心指标，标清未完结年度累计范围；不改原年度页/海报口径。
- **3.3 全站搜索**（L）：在年份加载优化与数据治理后做；构建轻量索引，分组结果；保留各页原有搜索筛选。
- **3.4 单条记录永久链接**（M）：基于稳定 ID，标题变化仍有效；不存在 ID 有清楚提示；不隐藏下架记录。
- **3.5 本地收藏 / 稍后看**（M，后置）：仅 localStorage，明确“非云同步”，提供清除/导入导出与失效提示。
- **3.6 代码渐进拆分**（L）：`app.js` 3366 行 / `build_site.py` 2418 行；优先抽取已有行为测试的状态/查询/数据模块，**不引入框架或 bundler 作为前置**；每次一个模块独立回滚。
- **3.7 CSP**（M）：先 `Report-Only`；需要迁移内联 `onerror`/内联脚本、列出 SnapDOM/analytics/外域图片来源后再收紧；不是当前已证实漏洞的紧急修复。
- **暂不建议先做**：PWA/完整离线（数据与缓存一致性复杂）、账号/云收藏（身份/隐私/运维）、评论（治理/反垃圾）、框架迁移或大规模视觉重做、新的分享图生成链（先验证现有年度导出保存/分享）、RSS（先定义新增/修改语义）。

---

## 6. 新增功能候选对比

| 候选 | 用户价值 | 数据/实现依赖 | 成本·风险 | 建议时点 |
| --- | --- | --- | --- | --- |
| **A. 数据说明 / 口径 / 更新时间** | 解释来源、口径、覆盖和缺失，减少“数字为什么不同”的误解；提升非官方档案可信度 | meta、build-report、来源说明；动态数字来自同一 manifest | S–M · 低 | **首批推荐**（阶段 2.6） |
| **B. 分享当前筛选 + 语言** | 发给别人的链接能复现年份/筛选/排序/语言 | 复用现有 URL 状态，前端无后端 | S–M · 低 | **首批推荐**（阶段 2.7） |
| C. 当前筛选结果 CSV/JSON 导出 | 方便二次分析与保存 | 统一查询结果模型；跨年须等数据齐；CSV 转义/公式注入 | M · 中低 | 阶段 2.8（有余力） |
| D. 图表数据表视图 | 读屏/精确查数/短段可读 | 复用图表聚合，不新增独立口径 | M · 中低 | 阶段 3.1（也可与 a11y 合并） |
| E. 年度对比 | 比较时长、数量、游戏、联动 | 各年指标完整度不同；未完结年需显式标注 | M–L · 中 | 阶段 3.2 |
| F. 全站搜索 | 跨配信/歌曲/游戏/大会/联动统一找 | 需轻量索引、别名/日中文分词、稳定 ID；不能每次载全部原始数据 | L · 中 | 阶段 3.3（数据治理后） |
| G. 单条记录永久链接 | 精确引用与分享 | 稳定 ID；下架/改名/删除保留策略 | M · 中 | 阶段 3.4 |
| H. 本地收藏 / 稍后看 | 无需账号保留待看 | 稳定 ID、存储迁移与失效提示 | M · 中 | 阶段 3.5（后置） |

**不建议先做**：PWA/离线、账号/云同步、评论、框架迁移、RSS（在明确变更语义前）、扩展分享图片体系（先验证现有 4+1 导出真实保存、分享与 iOS/Android）。

---

## 7. 防回归与上线验收

### 7.1 路由回归矩阵

- **基础矩阵**：7 路由 × 桌面 1440×900 / 移动 390×844 × JA / ZH × 默认入口 / 带参深链，**至少 56 组合**；每条至少检查：状态码、H1/标题、`html lang`、无页面/控制台错误、无横向溢出、关键内容可见、URL 状态正确；自动截图留档（人工抽看）。
- 路由专项：
  - `/`：KPI、图表、数据表、CLS、原始 HTML、语言。
  - `/annual/`：年份切换、4+1 导出两 tab、Esc/焦点、年表、图表链接可访问名称、H2/H3。
  - `/streams/`：无参 12 卡；仅年 `/streams/?y=2024`；组合筛选+搜索+排序；加载更多；无结果；清除；`av` 状态；前进/后退。
  - `/songs/`：同名合并统计、分类/原创/翻唱、筛选/搜索、零结果、清除。
  - `/events/`：大会/周边 tab、年份/成绩/类别筛选、播放列表展开/收起/懒加载、标题层级。
  - `/collabs/`：列表、详情、年份、返回状态。
  - `/games/`：排序、详情、年份联动、合作对象年份。
- 兼容：旧 hash（`#/annual?y=2026` 等）、未知路由 404、无效年份/未知参数、无 JS 首页（记录现状/改进）、空结果。
- 手工补充：真实手机、Safari/iOS、屏幕阅读器、键盘全程、reduced-motion、触屏目标、中文长文本换行、缩放。

### 7.2 现有命令（基线已跑）与新门禁

```powershell
node --check site/assets/js/app.js
node --check site/assets/js/charts.js
node --check site/assets/js/poster.js
node --check site/assets/js/i18n.js
python tools/stamp_version.py --check
node tools/smoke.mjs
node tools/prerender_pages.mjs --check
```

- Python 构建命令必须用装有 openpyxl 的解释器（本机 DSH 内置 Python）；不要把某台机器的路径写进 CI/文档。
- **立即加入 CI**（阶段 1.6）：上述 4 个 `node --check`、扩展后的版本检查、现有 `smoke.mjs`。
- **修复后强制**：预渲染 freshness、同批次数据一致性、深链 limit 回归、已修的 axe 规则。
- **建议独立浏览器套件**：固定数据样本 + Playwright/Puppeteer，覆盖本文件 7.1/7.2 的自动部分；性能只做相对阈值/趋势，不用一次毫秒值当脆弱门禁；外部 YouTube/线上探测另设任务，避免阻塞构建。
- **线上部署后探测**：核对 6 页 stamp、meta、`/streams/` 静态计数、sitemap lastmod、7 路由/robots/404/OG/font/analytics；注意 data 的 300 秒缓存窗口，避免把传播延迟误判为故障。

### 7.3 每一批的上线验收

- 变更范围与预期一致；没有把未授权的缓存/数据/文档改动混入。
- 新行为有“修复前失败 → 修复后通过”的证据；旧功能回归通过。
- F1–F6 对应项的实测目标：
  - 线上 6/6 预渲染与 meta 同批；`/streams/` 原始 HTML 与 meta 一致；
  - 全部路由无同一数据的双版本请求；`stamp_version --check` 能拦截旧版本；
  - `/streams/?y=2024&q=VALORANT&sort=old` 深链与页内一致；
  - 桌面首页 CLS 明显下降（本地目标 ≤0.05，当前 0.240），移动端不回归；
  - 已确认 axe 违规清零，手机导航焦点不泄漏，模态背景不可误操作；
  - 数据/文档同一时点一致，版本与来源可查。
- 若发现关键功能回归、无法解释的数据缺失或混版 → **停止发布并回退**；不要用继续修来掩盖。

---

## 8. 备份、回滚与发布流程

### 8.1 每次实施前

1. 保留 `.backup/pre-optimization-20261223-203007/` 与 `.backup/production-20261223-124651/` 原样不动，不在 `.backup/` 内开发。
2. 记录当前生产部署 ID、生产 meta `generated`/`counts`/`range`、sitemap lastmod 与 6 页 stamp；保存到本次发布记录（不含密钥）。
3. 在独立分支/预览部署实施；涉及数据/预渲染的改动与 UI/性能修复分批，避免纠缠回滚。
4. 先跑一次备份恢复演练到独立目录，确认 7 路由与静态检查通过。

### 8.2 回滚

- **代码**：按小批次提交，出现回归优先 `git revert` 该批；保留历史，不掩盖。
- **线上**：优先回退到优化前已验证的完整 Vercel 部署；不能默认用本地 5,508 条覆盖线上 5,554 条。数据回滚必须与代码/资源版本成套。
- **资源**：若动过 `?v`/immutable 资源，回滚时成套回退 HTML/CSS/JS/data，确认旧 HTML 引用的资源仍可访问；不要仅替换其中一类。
- **预渲染/数据**：若 stamp/meta 混版，恢复上一组一致的预渲染 HTML + data + sitemap；不能仅恢复 HTML 而留下新数据。
- **恢复命令**见 §1.3；当前备份仅为仓库/线上公开内容快照，不是 Vercel 平台回滚。

### 8.3 发布前/发布后

- 发布前：跑 7.2 全部门禁；检查 diff；记录输入/缓存/输出摘要；确认预览环境（或本地生产构建）7 路由与关键交互通过；确认回滚点和部署 ID。
- 发布后：抓线上 meta、6 页 stamp、`/streams/` 静态计数、sitemap、404、缓存头；用冷启动浏览器检查重复请求、默认年与单年深链；抽验 JA/ZH、筛选、弹窗、播放列表、导出；若异常先回退再定位。
- 上线后至少一个数据更新周期（12h 构建）后再验证一次预渲染/数据同步，不能只测“代码刚部署”的那一次。

---

## 9. Codex 审阅摘要与采纳说明

- 完整报告：[.dsh/audit/codex-report.md](.dsh/audit/codex-report.md)（基于证据包审阅，未亲自读仓库；边界见 §2.2）。
- Codex 与主代理一致的关键判断：
  - 没有已证实的停站级 P0；先做 P1 高确定性修复，不引入框架/后端；
  - 预渲染漂移、资源版本失配、深链 limit、桌面 CLS、无障碍/焦点是本周优先；
  - 数据多套数字首先按“快照/来源未对齐”治理，不能机械统一、更不能把 5,517 条直接覆盖线上 5,554 条；
  - 空闲预取有首跳价值，应测量后调整，不能直接全删；仅年筛选全量加载收益明确，但排在正确性之后；
  - 首批新增功能只推荐“数据说明”和“分享筛选+语言”；PWA、账号、评论、框架迁移、RSS 等暂缓。
- 主代理补充/校正的证据：
  - 线上 6/6 预渲染旧 stamp、线上 meta 5554/至 12-21：来自独立审计员 2026-12-23 的 HTTPS 实抓，并已镜像留存；
  - 真实浏览器 axe 的具体数量（link-name 6、target-size 8、nested-interactive 4、heading-order 1）与短段来源，非 jsdom 上界 24；
  - 真实浏览器观测到首页桌面 CLS 0.240 的 footer shift、重复请求、深链 12 条（加载更多可到 23/23）、导出 2.44s/1080×11514/5 张、手机导航焦点泄漏；
  - 隔离重建 5,517/851/至 12-16、并刷新 playlist 缓存；以及本地/线上/README/MAINTAINER 的版本差异；
  - 生产公开快照（39 文件，0 失败）。
- 采纳范围：Codex 的阶段划分、风险/回滚要求、测试矩阵、新增功能排序与不优先清单已纳入本计划；主代理把“发布清单/恢复演练”并入阶段 1.6 与 §8，把“数据说明/分享链接”排为阶段 2 的首批新增功能。

---

## 10. 待确认问题与下一步

实施前需要确认（不妨碍先批准低风险修复）：

1. Google Sheet、本地 XLSX、线上数据各自的权威范围与允许延迟；README/MAINTAINER 的“当前”数字应视为实时统计还是历史示例？
2. Vercel 当前及历史部署的保留窗口是否足以回退到优化前完整产物？CI 是否允许加入无头 Chromium 来生成预渲染？
3. 单年筛选下的搜索是否只搜该年；清除年份是否恢复跨年？跨年搜索/排序/`av` 筛选是否必须全量？需在实现 2.3 前明确。
4. 语言链接采用何种参数/路径（建议先在现有 URL 上扩展可选 `lang`，默认 JA，显式参数优先于 localStorage），是否要独立可索引语言页？canonical 策略需同时确定。
5. 默认初始展示条数：无参 `/streams/` 保持预渲染 12 卡；带参数从 60 起是否满足产品预期？是否希望统一为 60 或提供“显示更多”？
6. 数据说明页口径文字由谁维护？新增 CSV/JSON 导出与分享图片的来源/使用边界是否需要额外声明？
7. 浏览器/设备支持范围（iOS Safari、低端 Android）与年度导出的真实保存/分享最低验收标准。
8. 维护人力是否支持 L 级新功能；若否，保持静态低运维，先做数据治理与基础修复。

**建议下一步**：先批准并实施 **阶段 1（1.1–1.6）**；其中 1.1、1.3、1.4 是低风险快赢，1.2 需要同时改 CI 流程，1.5 按图表/焦点分批。阶段 1 验证通过后，再进入阶段 2 的数据治理与两个推荐新功能。**本轮未实施任何优化、未改任何现有站点功能。**

---

## 附录：证据索引

| 文件 | 内容 |
| --- | --- |
| [.dsh/audit/codex-report.md](.dsh/audit/codex-report.md) | Codex 独立审阅完整报告（基于证据包） |
| [.dsh/audit/runtime-report.md](.dsh/audit/runtime-report.md) | 独立运行态审计报告（jsdom/axe/HTTPS 实抓/交互逻辑） |
| [.dsh/audit/lead-browser.json](.dsh/audit/lead-browser.json) | 真实 Edge 路由基线（桌面/移动、请求、时序、CLS、SEO/可访问性基础） |
| [.dsh/audit/lead-deep-link.json](.dsh/audit/lead-deep-link.json) | 真实 Edge 深链筛选 12→23 / 加载更多复核 |
| [.dsh/audit/lead-browser-interactions.json](.dsh/audit/lead-browser-interactions.json) | 真实 Edge 交互（导出、语言、导航焦点、弹窗 inert、CLS shift 来源） |
| [.dsh/audit/lead-axe.json](.dsh/audit/lead-axe.json) | 真实 Edge axe-core 7 路由违规明细 |
| `.dsh/audit/runtime/raw/` | jsdom、axe-jsdom、seo-http、online-*.html 等原始证据 |
| `.dsh/audit/acl-recovery/` | Codex 沙箱权限诊断与拒绝记录（未修改权限） |
| `.backup/pre-optimization-20261223-203007/` | 仓库基线备份（bundle + tracked ZIP + INFO） |
| `.backup/production-20261223-124651/` | 线上公开站点镜像（39 文件 + manifest + INFO） |
| `.tmp/audit-repro-20261223/` | 隔离重建（仅临时；不在备份/发布内） |
| `.tmp/lead-audit/` | 主代理真实浏览器/快照脚本（临时目录） |
