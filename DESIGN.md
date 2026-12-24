# Kasefy design system

Verified from the shipped web board. Product copy stays in Hong Kong Traditional Chinese.

## Brand

- Name: **Kasefy**
- Tagline: **幫補習老師穩定搵 case**
- Mark: multicolour K with a rising arrow and gold spark, used beside a bold rounded navy wordmark.
- Do not use the alternate book logo.

## Colour

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Background | `--bg` | `#F8FAFC` | Page ground |
| Surface | `--surface` | `#FFFFFF` | Cards, header, sheets |
| Text | `--ink` | `#1E293B` | Primary copy |
| Secondary text | `--ink-muted` | `#475569` | Supporting copy |
| Border | `--border` | `#DBE3EE` | Card and control edges |
| Action | `--blue` | `#2563EB` | Buttons, selected tabs, focus |
| Action hover | `--blue-hover` | `#1D4ED8` | Primary button hover |
| Emphasis | `--coral` | `#FF6B35` | Brand accent; use `--coral-ink` `#9A3412` for text |
| Success | `--teal` | `#10B981` | Status fills; use `--teal-ink` `#047857` for text |
| Spark | `--gold` | `#FBBF24` | Logo spark only |
| Danger | `--danger` | `#B91C1C` | Errors and destructive actions |

White text on `#2563EB` is 5.17:1. Muted text on the light ground is 7.24:1.

## Type

- UI: PingFang HK, Noto Sans HK, Microsoft JhengHei, system-ui
- Wordmark: Nunito 800
- Fees and case numbers: tabular numerals

## Layout

- Header height: `3.75rem`
- Desktop nav height: `2.75rem`
- Feed controls stick below the header, and below the desktop nav from `768px`
- Listings: one column on phones, two from `640px`, three from `1280px`
- Cards lead with subject, then identity, fee, area, and teaching mode

## Components

- Primary and match buttons: blue fill, white label, 44px minimum height
- Secondary buttons: white fill, ink label, border
- Selected chips and feed tabs: blue fill, white label
- Focus: 2px blue outline with 2px offset
- Empty results: dashed surface panel with a cross-link to the other feed
- Match action stays visible in the card footer; swipe is optional

## Motion

- Feed-tab indicator slides for 200ms
- First card may nudge once unless `prefers-reduced-motion: reduce`
