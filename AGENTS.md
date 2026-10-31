# Repository Guidelines

## Project Structure & Module Organization

This is a static, mobile-first travel route site. `index.html` is the landing page; `trip/藏东川藏中线穿越12日.html` is the itinerary detail page. Shared design-system styles live in `assets/design-system/`:

- `tokens.css` is the source of truth for colors, spacing, type, breakpoints, and motion.
- `base.css` provides resets, typography, focus states, and accessibility defaults.
- `components.css` contains reusable UI components.
- `spec.css` is for `design-system.html` only and must not be used by business pages.

Page-specific styles are in `assets/home.css`; keep new page styles in a separate page stylesheet. `DESIGN.md` documents the component and accessibility contract. Images and other static assets should stay under `assets/`.

## Build, Test, and Development Commands

There is no package manager or build step. Preview the site locally with:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/`. For a quick static check, verify both pages load directly and that all relative links resolve. Use browser DevTools to check the console, responsive layouts, and print preview.

## Coding Style & Naming Conventions

Use two-space indentation in HTML and CSS, lowercase kebab-case for new filenames and classes, and semantic HTML with `lang="zh-CN"`. Follow the existing BEM-like component names (for example, `.trip-card__meta`). Load styles in this order: `tokens.css`, `base.css`, `components.css`, then the page stylesheet. Use design tokens instead of hard-coded colors or spacing; keep spacing on the 4px scale. Preserve visible focus rings, reduced-motion behavior, and touch targets of at least 44px.

## Testing Guidelines

No automated test suite is configured. Before submitting changes, manually test at 375px and 390px widths, desktop width, keyboard-only Tab navigation, reduced-motion settings, and print preview. Confirm route SVGs include `role="img"`, a complete `aria-label`, and a text legend where applicable.

## Commit & Pull Request Guidelines

No local Git history is available in this checkout, so use short imperative commit subjects such as `Refine itinerary timeline` or `Fix mobile route overflow`. Keep commits focused. Pull requests should describe the affected page and visual or accessibility behavior, include screenshots for UI changes, list manual checks performed, and link the related issue when one exists.

## Security & Configuration Tips

Keep the site deployable as static files; do not add secrets or server-side configuration. Review externally hosted images and links before shipping, and prefer local assets when practical.
