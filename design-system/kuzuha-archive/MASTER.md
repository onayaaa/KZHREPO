# Design System Master File

> 葛葉 データアーカイブ / Kuzuha Archive
> 2026-12-02 · Hallmark restyle · runtime source of truth: `site/assets/css/site.css` `:root`

## 0. 一句话

墨色纸面上的档案：暖墨底、纸白字、一条朱红索引线、明朝体标题、全直角、只有一种细线。
布局与信息密度不妥协；不做营销站的 hero、不用渐变和阴影。

## 1. Identity

| 项 | 值 |
| --- | --- |
| 基调 | 暖墨（hue ≈ 42°，彩度 < 6%） |
| 强调 | 单一朱红 `--accent #C93150`，一页一记 |
| 标题 | 明朝体，**400 字重**（不使用合成 600） |
| 正文 | Geist（拉丁）/ 系统日文黑体 / 系统中文黑体 |
| 几何 | 全直角，1px 细线，4px 栅格 |
| 记忆点 | 每页标题下的 1px 朱红索引线 + 顶部「葛葉」蝙蝠标记 |

## 2. Color

| Role | Token | Value | 对比度 |
| --- | --- | --- | --- |
| Background | `--bg` | `#17150F` | — |
| Panel / soft | `--bg-soft` | `#1E1C16` | — |
| Panel / strong | `--bg-strong` | `#26231B` | — |
| Deep (drawer) | `--bg-deep` | `#0E0D0A` | — |
| Ink | `--ink` | `#F2EDE3` | 15.6:1 |
| Ink 2 | `--ink-2` | `#BBB4A6` | 8.9:1 |
| Ink 3 | `--ink-3` | `#8F887A` | 5.2:1 |
| Line | `--line` | `#33302A` | — |
| Line soft | `--line-soft` | `#24221C` | — |
| Line strong | `--line-strong` | `#4A463C` | — |
| Field edge | `--line-field` | `#6E675C` | 3.27:1 |
| Accent | `--accent` | `#C93150` | 3.5:1（图形） |
| Accent ink | `--accent-ink` | `#E87586` | 6.4:1（小字） |
| Accent deep | `--accent-deep` | `#7C0F26` | 选中文本底色 |
| Data fill | `--bar-fill` | `#DAD3C4` | 12.2:1 |
| Data track | `--bar-track` | `#33302A` | — |
| Heat 0–5 | `--heat-0…5` | `#26231B #6E675C #8F887A #BBB4A6 #DAD3C4 #C93150` | — |

规则：任何规则里不写 `#hex` / `rgba()` / `#fff` / `#000`；surface 与文字色成对出现；深色面板必须显式 `color`。

## 3. Typography

- `--font-display`：Shippori Mincho → ヒラギノ明朝 → 游明朝 → Noto Serif JP/CJK → Noto Serif SC → serif。不加载 Web 字体。
- `--font`：Geist（自托管 woff2）→ 系统日文/中文黑体。
- 标题 400；正文 400；数据标题 500；强调数字 600（仅 Geist）。
- 标签、表头、导航、按钮：Geist、12–13px、句首大写或原样、字距 0（wordmark 例外，0.04em）。
- 字号：masthead `clamp(48px, 7vw, 76px)`；页标题 `clamp(30px, 4vw, 42px)`；节标题 21px；正文 16px；meta 13px；表头 12px。
- 所有数字 `font-variant-numeric: tabular-nums`。

## 4. Space · Radius · Motion

- 4px 栅格：4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96 / 128。
- 页面上留白 80（手机 64）；节间距 96（手机 64）；卡片间距 48/32；标题下细线 12。
- 圆角全部 0：`--r-sm/md/lg: 0`，图片 0。
- 动效：`--dur-micro 140ms`（hover/press）、`--dur-short 200ms`（卡片、抽屉）、`--dur-enter 460ms`（页面进入 8px 上移）、`--dur-draw 900ms`（图表画线）。
- 只动 `transform` / `opacity`；`prefers-reduced-motion` 全静止；禁止 `transition: all`。

## 5. Components

- **Button**：44px、1px 边、直角、13px、字距 0；primary 纸白底墨字；ghost 使用 `--line-field`；`:active` 仅 1px 位移；`:disabled` 透明度 + `not-allowed`。
- **Input / Select**：44px、`--line-field` 边、聚焦 1px 朱红 outline（无 box-shadow 光晕）；`caret-color: --accent`。
- **Chip / Tab**：44px；选中反白；tab 当前项 2px 纸白下划线。
- **Card**：16:9 封面（1px `--line-soft`）、标题 2 行截断；hover 仅容器上移 2px + 描边加深，图片不动。
- **Row**：日期 13px `--ink-3`，标题 16px，行底线 `--line-soft`，hover 用 `--veil`。
- **KPI**：外层 1px + 内层 8px 双线框是唯一的 framed block；数字 500 / tabular。
- **Chart**：网格虚线 `2 4`；折线 1.5px `--accent`；柱状直角；热力 15×15 / gap 2。
- **Meta 分隔**：全角「／」或「、」；专名内部保留「・」；不在链接文字后粘箭头。
- **Footer**：非公式注记 + 最终更新 + 仓库链接 + 「データについて」details。
- **Drawer（≤767）**：`--bg-deep`，80vw/320，16px 链接，当前页 2px 下划线；隐藏规则挂在 `html.js` 下。

## 6. Do / Don't

- 不要新增第二种卡片风格或第二种细线。
- 不要用朱红填满一个区域；一页只有一个结构性朱红位置。
- 不要给明朝体写 600/500；不要给标签加大写字距。
- 不要用「・」拼元信息，不要在链接后加箭头图标，不要用装饰性状态点。
- 不要加渐变、投影、霓虹、紫色、圆角大图。

## 7. Changelog

- 2026-12-02 · Hallmark restyle：暖墨色板、朱红索引线、明朝体 400、标签去字距、全直角、动效 token 化、404 重做、`noscript` 兜底。布局与数据未变。
- 2026-11-30 · UI refresh：深色档案主题、单一深红、Geist 自托管。
