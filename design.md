# Agent Colab — UI Redesign Direction (`design.md`)

> Extracted via `antislop-pixel` (Output B — Redesign Route) from the AturnDeck dashboard reference (`1024×768`, sampled with Pillow).

## 1. Design Read & Liveliness Dials

- **Reading this as:** Dark-first developer & AI-agent workspace dashboard for a technical operator managing multi-agent projects, tasks, skills, and context, in a matte graphite-obsidian utility style.
- **Dial:** `ENERGY 1 / RHYTHM 2 / MOTION 1`
- **Identity Motif:** Three-tier matte obsidian elevation (`#111315` / `#191b1d` / `#26282c`), hairline dark borders (`#2a2d31`), and soft pastel count pills (`#ffee98`, `#fcc699`, `#b9e1cf`, `#e0b8de`, `#e7999a`, `#c7b9e5`) paired with dark ink (`#111315`).

## 2. Measured `:root` CSS Custom Properties

```css
:root {
  --bg-canvas: #111315;
  --bg-sidebar: #191b1d;
  --bg-surface: #1a1c1e;
  --bg-rail: #232526;
  --bg-card: #26282c;
  --bg-elevated: #2e3032;
  --bg-segment-active: #272a30;
  --bg-btn-primary: #454749;
  --bg-btn-primary-hover: #555758;

  --border-subtle: #25282c;
  --border-default: #2e3136;
  --border-strong: #3c4047;

  --text-primary: #f2f4f7;
  --text-secondary: #a1a7b0;
  --text-muted: #7d838c;
  --text-on-pastel: #111315;

  --badge-high-bg: #3b3638;
  --badge-high-text: #f09b9b;
  --badge-medium-bg: #3a3d35;
  --badge-medium-text: #e5d88a;
  --badge-low-bg: #383e37;
  --badge-low-text: #a5d99e;

  --accent-progress-high: #a9ff9d;
  --accent-progress-mid: #ffee9b;
  --accent-toggle-on: #5b9bf8;

  --pill-yellow: #ffee98;
  --pill-peach: #fcc699;
  --pill-pink: #e0b8de;
  --pill-mint: #b9e1cf;
  --pill-coral: #e7999a;
  --pill-lavender: #c7b9e5;

  --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;

  --rail-width: 58px;
  --sidebar-width: 248px;
}
```

## 3. Machined Bevel Surface System (Pixel-Measured)

- **Primary Raised Button (`.bevel-btn-primary`):** `linear-gradient(180deg, #4e5154, #434648)`, `1px solid #35383b`, `inset 0 1px 0 rgba(255,255,255,0.22)` top specular rim, `0 2px 4px rgba(0,0,0,0.45)` outer drop shadow, tactile `translateY(0.5px)` active press.
- **Dark Control Button (`.bevel-btn-dark`):** `linear-gradient(180deg, #232528, #191b1d)`, `1px solid #2c2f34`, `inset 0 1px 0 rgba(255,255,255,0.10)`.
- **Active Nav / Segment Pill (`.bevel-pill-active` & `.bevel-rail-active`):** Raised keycap gradient with `inset 0 1px 0 rgba(255,255,255,0.14..0.22)` top highlight and bottom shadow.
- **Recessed Wells (`.bevel-well`):** `#111315` with `inset 0 2px 4px rgba(0,0,0,0.55)` and `0 1px 0 rgba(255,255,255,0.05)` lower lip (search box, segmented control track, form inputs).
- **Elevated Cards (`.bevel-card`):** `linear-gradient(180deg, #282a2e, #232529)`, `inset 0 1px 0 rgba(255,255,255,0.09)` top rim, `0 6px 16px -4px rgba(0,0,0,0.5)` elevation shadow.
- **Date Chips & Private Toggle:** Raised `#3c4143 -> #34393b` date chip (`.bevel-date-chip`); pastel sky-blue `#a4d2f8` toggle track (`.bevel-toggle-on`) with machined dark `#272a30` knob (`.bevel-toggle-knob`).
- **Light Mode Parity:** Full `[data-theme="light"]` bevel & token overrides in `apps/web/src/index.css`.
