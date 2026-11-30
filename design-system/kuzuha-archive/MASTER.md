# Design System Master File

> **2026-11-30 UI refresh（当前有效）**：站点已改为参考 <https://alexsandll.com/> 的深色编辑部档案风。
> 当前 token 以 `site/assets/css/site.css :root` 与 `tokens.css` / `tokens.json` 为准：
> `--bg #1B1B1B`、`--ink #F3F1ED`、`--line #3A3937`、`--accent #C93150`、`--accent-ink #E56A7D`、`--accent-deep #90042B`；
> 标题用系统明朝体（Shippori Mincho 优先栈），数据正文用 Geist；圆角 0–2px；无渐变、无阴影。
> 下面由 `ui-ux-pro-max` 生成的 Gaming 紫色/霓虹/Russo One 部分仅作历史记录，**不要再用于站点**。

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Kuzuha Archive
**Generated:** 2026-11-26 20:39:16
**Category:** Gaming
**Token files:** `tokens.json` (W3C Design Tokens Community Group JSON).
**CSS variables:** `tokens.css` (`:root` custom properties).
Token files are master-level only; `--page` overrides do not emit tokens.
**Design Dials:** Variance 8/10 (Bold / Asymmetric) | Motion 6/10 (Standard) | Density 7/10 (Standard)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#7C3AED` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#A78BFA` | `--color-secondary` |
| On Secondary | `#0F172A` | `--color-on-secondary` |
| Accent/CTA | `#F43F5E` | `--color-accent` |
| On Accent/CTA | `#000000` | `--color-on-accent` |
| Background | `#0F0F23` | `--color-background` |
| Foreground | `#E2E8F0` | `--color-foreground` |
| Card | `#1E1C35` | `--color-card` |
| Card Foreground | `#E2E8F0` | `--color-card-foreground` |
| Muted | `#27273B` | `--color-muted` |
| Muted Foreground | `#94A3B8` | `--color-muted-foreground` |
| Border | `#4C1D95` | `--color-border` |
| Destructive | `#EF4444` | `--color-destructive` |
| On Destructive | `#000000` | `--color-on-destructive` |
| Ring | `#7C3AED` | `--color-ring` |

**Color Notes:** Neon purple + rose action

### Typography

- **Heading Font:** Russo One
- **Body Font:** Chakra Petch
- **Mood:** gaming, bold, action, esports, competitive, energetic
- **Google Fonts:** [Russo One + Chakra Petch](https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@300;400;500;600;700&family=Russo+One&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@300;400;500;600;700&family=Russo+One&display=swap');
```

### Spacing Variables

*Density: 7/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #F43F5E;
  color: #000000;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #E2E8F0;
  border: 2px solid #7C3AED;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #0F0F23;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #7C3AED;
  outline: none;
  box-shadow: 0 0 0 3px #7C3AED20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Brutalism

**Keywords:** Raw, unpolished, stark, high contrast, plain text, default fonts, visible borders, asymmetric, anti-design

**Best For:** Design portfolios, artistic projects, counter-culture brands, editorial/media sites, tech blogs

**Key Effects:** No smooth transitions (instant), sharp corners (0px), bold typography (700+), visible grid, large blocks

### Page Pattern

**Pattern Name:** Feature-Rich Showcase

- **Conversion Strategy:** Clear feature hierarchy. One key message per card. Strong CTA repetition.
- **CTA Placement:** Hero (sticky) + After features + Bottom
- **Section Order:** Hero (value prop) > Feature grid/cards (4-6) > Use cases or benefits > Social proof or logos > CTA

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger; Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## Anti-Patterns (Do NOT Use)

- ❌ Minimalist design
- ❌ Static assets

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

---

## 実装メモ（このサイトでの適用 / 2026-11-26）

このファイルは `ui-ux-pro-max` の生成結果。実装では次の点だけ意図的に調整した（配色・書体・モーション方針は正本どおり）。

1. **書体を追加**: Chakra Petch は仮名を持たないため、日文は `Noto Sans JP`、ラテン見出しは `Russo One`、ラテン本文は `Chakra Petch` の 3 系統にした（`--font-ja` / `--font-display` / `--font-body`）。
2. **Brutalism の一部を不採用**: 0px 角丸・無遷移・過剰なオーバーシュートは情報型 UI で読みにくいため、8–14px の角丸と 150–250ms の遷移に留めた。`back.out(1.4)` のスタッガーはカードの初期表示のみで、表・チャートには使っていない。
3. **ヒートマップ用に heat-0..5 を追加**: `#171215 → #2c1119 → #4e1220 → #7c1229 → #b01235 → #ff3b5c`（黒 + 赤テーマに合わせて改訂）。数値は「表で見る」で必ず併記（色だけに依存しない）。
4. **実装トークン**: `site/assets/css/site.css` の `:root`。`--line: rgba(225,29,72,.30)` は card 上の分割線用に Border `#7A1229` を透過させたもの。
5. **配色を黒 + 赤へ変更（ユーザー指定 / 2026-11-26）**: Gaming パレットの紫 `#7C3AED` 系を廃止し、`primary #E11D48` / `secondary #FB7185` / `accent #FF3B5C` / `background #08070A` / `card #141114` / `border #7A1229` に置換した。トークンは `tokens.css` / `tokens.json` にも反映済み。バッジは「本配信 = 実心の赤」「切り抜き / Shorts = 中性色」で区別する。
6. **DESIGN.md に沿って全面改訂（2026-11-27）**: 書体は Geist（`site/assets/fonts/geist-latin.woff2`）に統一し、この MASTER.md の Gaming 配色は**サイト本体では使っていない**。グラデーション・影・ネオンは全廃、強調色は 1 色のみ、余白は 4px の倍数、アイコンは Reicon（24 枠 / 1.5px）。
7. **参考官网 UI 刷新（2026-11-30）**: <https://alexsandll.com/> の明朝体・細線・直角・深紅の言語を、既存のデータレイアウトに合わせて移植した。最終トークンは `site/assets/css/site.css` の `:root`：`--bg #1b1b1b` / `--bg-soft #212121` / `--ink #f3f1ed` / `--ink-2 #b6b1aa` / `--ink-3 #8c8781` / `--line #3a3937` / `--line-strong #4a4946` / `--bar #8c8781` / `--accent #c93150` / `--accent-ink #e56a7d` / `--accent-deep #90042b`。タイトルはシステム明朝体、データ本文は Geist、角丸 0–2px。熱力は 0 档を空心、1–5 档を `#6a6a6a → #8c8781 → #b6b1aa → #d8d3cc → #c93150`。概要页 masthead / KPI 3 列 / 深色移动端抽屉 / 手机筛选 sheet / 列表列头与排序 / 复制与 CSV / 404 もこの改訂に含む。
8. **Impeccable 修复（version 26）**: 指标单位统一（本/曲/歌唱、4,015 時間 不再出现 4,015.0）、年度柱与热力对比度提升、所有横向数据条统一 `#3a3937` 轨道 + `#d8d3cc` 填充（7.75:1）、详情页年份条 `bar-list--detail`、移动端筛选 sheet、深色抽屉、KPI 可点、数据说明、图表数值按需弹窗、未知路由/404/加载重试。記念日恢复为静态时间线，不再跳转。

