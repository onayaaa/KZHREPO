# Design System Master File

> 葛葉 データアーカイブ · Hallmark restyle · 运行时真源：`site/assets/css/site.css` 的 `:root`

## 0. 一句话

墨色纸面上的档案：暖墨底、纸白字、一条朱红索引线、明朝体标题、全直角、只有一种细线；不做 hero、不用渐变与阴影。

## 1. Identity

暖墨（hue≈42°，彩度<6%）；单一朱红 `#C93150`，一页一记；标题明朝体 400；正文 Geist + 系统日文/中文黑体；4px 栅格、全直角。记忆点：标题下 1px 朱红线 + 顶栏「葛葉」蝙蝠。

## 2. Color

- 面：`--bg #17150F`、`--bg-soft #1E1C16`、`--bg-strong #26231B`、`--bg-deep #0E0D0A`。
- 字：`--ink #F2EDE3`（15.6:1）、`--ink-2 #BBB4A6`（8.9:1）、`--ink-3 #8F887A`（5.2:1）。
- 线：`--line #33302A`、`--line-soft #24221C`、`--line-strong #4A463C`、`--line-field #6E675C`（3.27:1）。
- 朱红：`--accent #C93150`、`--accent-ink #E87586`（6.4:1）、`--accent-deep #7C0F26`（选中文字底）。
- 数据：`--bar-fill #DAD3C4`（12.2:1）、`--bar-track #33302A`；热力 0–5 `#26231B #6E675C #8F887A #BBB4A6 #DAD3C4 #C93150`。
- 规则：规则里不写 `#hex`/`rgba()`；surface 与文字色成对；深色面板显式 `color`。

## 3. Typography

- 标题栈 Shippori Mincho → ヒラギノ明朝 → 游明朝 → Noto Serif JP/CJK → Noto Serif SC，不加载 Web 字体；正文 Geist + 系统黑体。
- 字重 400/500/600（600 仅 Geist 数字）；标签/表头 Geist 12–13px、字距 0（wordmark 0.04em）；字号 masthead `clamp(48px,7vw,76px)`、页标题 `clamp(30px,4vw,42px)`、节标题 21、正文 16、meta 13、表头 12；数字 `tabular-nums`。

## 4. Space · Radius · Motion

- 4px 栅格（4–128）；页顶 80/64、节间 96/64、卡片 48/32、标题下细线 12；圆角全 0。
- `--dur-micro 140ms`（hover）/ `--dur-short 200ms`（卡片抽屉）/ `--dur-enter 460ms`（上移 8px）/ `--dur-draw 900ms`（画线）；只动 `transform`/`opacity`；reduced motion 静止；禁 `transition:all`。

## 5. Components

- Button/Input：44px、1px 边、直角、13px；primary 纸白墨字、ghost `--line-field`；输入聚焦 1px 朱红 outline。
- Card/Row/KPI：16:9 封面、标题 2 行；hover 上移 2px、图片不动；KPI 双线框是唯一 framed block。
- Chart：网格 `2 4`、折线 1.5px `--accent`、柱直角、热力 15×15/gap 2；轴单位常驻、柱顶数值 ≥768、前年比进 tooltip。
- Meta/Footer/Drawer：全角「／」「、」，专名「・」；≤767 抽屉 `--bg-deep` 80vw/320，隐藏规则挂 `html.js`。

## 6. Do / Don't

- 不新增第二种卡片/细线；朱红不填满区域；明朝体不写 600/500；标签不加字距。
- 不用「・」拼元信息、不加箭头图标/装饰状态点；无渐变、投影、霓虹、紫色、圆角大图。

## 7. Changelog

- 2026-12-02 Hallmark restyle：暖墨色板、朱红索引线、明朝体 400、全直角、动效 token、404 重做。
- 2026-11-30 UI refresh：深色档案主题、Geist 自托管。
