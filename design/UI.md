# Portfolio web UI 1.1

## Run locally

Use Node and npm. Run `npm ci` on a fresh checkout, then `npm run dev`. Run `npm run typecheck` and `npm run build` before shipping. The package has no lint script.

The portfolio started with Vite, TypeScript, imperative HTML and CSS, Three.js, GSAP and Lenis. Keep that entry point. React 19 and React DOM mount only the signature actions through [primary-link.ts](../src/components/ui/primary-link.ts). Native links work while the separate chunk loads. A section abort releases its React root. The two project links live as long as the page.

Vite and TypeScript resolve `@/` to `src/`. TSX uses the React JSX runtime. [components.json](../components.json) specifies the shadcn conventions. Put new primitives in `src/components/ui`. The Tailwind 4 Vite plugin generates utilities for that directory. [main.css](../src/styles/main.css) imports [foundations.css](../src/styles/foundations.css) without Preflight so the existing scene keeps its styling. Local Fontsource files provide the three Latin families. The diagnostic renderer keeps its historical theme.

## Action hierarchy

| Use | Treatment |
| --- | --- |
| Get in touch | Standard ShinyButton, mail link |
| Read case study | Compact ShinyButton with a sage rim on the cutting mat. Each link opens the corresponding Framer study in a new tab. |
| View resume | Native anchor with `ui-action ui-outline` |
| Navigation, email, LinkedIn | `ui-link` with a text underline on hover |
| Studio playback and close | Named controls with small outline icons. Preserve monitor proportions and use the larger companion controls on phones. |

In React, import the primitive directly.

```tsx
import ShinyButton from '@/components/ui/shiny-button';

<ShinyButton label="Get in touch" href={emailUrl} icon={arrow} />
<ShinyButton label="Read case study" size="compact" href={projectUrl} />
```

Omit `href` for a native button. Supply a visible label. Icons are decorative. Use `loading` only while an operation is pending. Disabled and loading links lose their destination and tab stop. Focus uses an offset ring. Keep the [web scale and spacing](tokens/components.json) in sync with the stylesheet.

## Motion and review

The inherited `--section-play` pauses the gleam inside inactive pinned sections. Intersection and document visibility handle off-screen and background states. CSS shares the sweep, counter-rotation, sheen and hover glow across instances. Reduced motion and browsers without registered CSS properties keep a static treatment. The effect adds no rendering loop.

Selected work targets the first project's existing scroll label. The project links use the destinations in Sourab's resume. No media, camera transforms or story timings changed. The larger display, italic accents, editorial copy and responsive widths are web proposals. The separate Figma library still needs a matching update if these treatments are adopted.

Review the hero, both workbench projects, focused card and return, studio playback and reverse scrubbing, about text, photographs, career and closing links. Repeat on portrait and landscape viewports. Verify the static reading order with reduced motion enabled.
