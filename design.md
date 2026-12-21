# Portfolio Design System — v1.1

**Project:** Sourab Jha — Product Design Portfolio\
**Status:** Foundation approved; layout and motion design in exploration\
**Last updated:** 2026-12-21\
**Owner:** Sourab Jha
**Purpose:** Living source of truth for designers, developers and AI agents working on the portfolio.

## 0. How to use this document

Read this file before designing, coding or changing the portfolio. Read the repository's `CLAUDE.md` (and `AGENTS.md`, if present) for engineering conventions. This file defines design intent and visual tokens; it does not replace engineering documentation.

Decision statuses:

- **APPROVED** — use as the baseline; do not change silently.
- **PROPOSED** — usable for exploration, not a locked product decision.
- **OPEN** — not decided; do not invent a final specification.
- **TEST REQUIRED** — validate against real layouts, devices or motion before treating as production-ready.

If a new design decision is approved, update the relevant section, dependent tokens/styles and changelog. Keep the Figma design system, this file and any implemented tokens in sync. Report conflicts instead of silently choosing a different value. Where implementation differs from design intent, document the discrepancy and obtain approval for a change. Do not overwrite approved assets or earlier experiments.

## 1. Art direction and principles — APPROVED

**Editorial minimalism × Experimental motion × Cinematic realism.**

A warm, tactile, contemporary personal portfolio with the precision of a digital product and the visual character of an independent creative studio. It should communicate the designer's work and personality, not simply demonstrate a graphics engine.

- Warm light theme with immersive visual transitions, not a required user-selectable dark mode.
- Use a restrained green and warm neutral palette; let the existing workspace supply richer colours and material detail.
- Use large, confident typography in quiet compositions and restrained typography during visually rich motion.
- Make the case studies easy to discover, read and navigate. Animation should support the content, not obstruct it.
- Maintain photorealistic 3D imagery, natural depth and sharpness; do not flatten the workspace into a generic illustration.
- Avoid generic SaaS styling, excessive gradients, heavy outlines, gratuitous effects and gaming-style UI unless explicitly approved for a specific exploration.

## 2. Colour foundations — APPROVED

Use primitive colour variables first, then semantic aliases. Do not regenerate these scales or alter their hex values. Keep numeric shade names exactly as specified. Figma suggested naming: `Color/Tom Thumb/700` and `Color/Spring Wood/100`.

### 2.1 Tom Thumb — primary brand palette

| Shade | Hex |
| --- | --- |
| 50 | `#F6F8F5` |
| 100 | `#E9F0E8` |
| 200 | `#D4E0D2` |
| 300 | `#B1C7AE` |
| 400 | `#86A682` |
| 500 | `#658760` |
| 600 | `#4F6E4B` |
| **700 — brand** | **`#435B40`** |
| 800 | `#364734` |
| 900 | `#2D3B2C` |
| 950 | `#161E15` |

### 2.2 Spring Wood — background and warm neutral palette

| Shade | Hex |
| --- | --- |
| 50 | `#F9F7F3` |
| **100 — main background** | **`#F5F2EB`** |
| 200 | `#E2D9C6` |
| 300 | `#CFBFA2` |
| 400 | `#BBA07C` |
| 500 | `#AD8A62` |
| 600 | `#A07956` |
| 700 | `#856249` |
| 800 | `#6D503F` |
| 900 | `#594335` |
| 950 | `#2F221B` |

### 2.3 Semantic aliases — V1 baseline; TEST REQUIRED in components

The two primitive palettes, brand green and main background are approved. The additional semantic assignments below are the agreed working design-system baseline; validate them in context before shipping.

| Semantic token | Primitive alias | Hex | Intended use |
| --- | --- | --- | --- |
| `color.brand.primary` | Tom Thumb/700 | `#435B40` | Brand, links and focus indicators |
| `color.action.primary.default` | Tom Thumb/900 | `#2D3B2C` | ShinyButton base |
| `color.action.primary.hover` | Tom Thumb/900 | `#2D3B2C` | Broader sage highlight |
| `color.action.primary.pressed` | Tom Thumb/900 | `#2D3B2C` | Pressed |
| `color.surface.accent-subtle` | Tom Thumb/100 | `#E9F0E8` | Subtle accents |
| `color.surface.canvas` | Spring Wood/100 | `#F5F2EB` | Main page background |
| `color.surface.elevated` | Spring Wood/50 | `#F9F7F3` | Raised/light surfaces |
| `color.border.subtle` | Spring Wood/200 | `#E2D9C6` | Decorative dividers, subtle borders |
| `color.text.primary` | Tom Thumb/950 | `#161E15` | Main text |
| `color.text.secondary` | Spring Wood/800 | `#6D503F` | Supporting text |
| `color.surface.immersive` | Tom Thumb/950 | `#161E15` | Dark immersive section |
| `color.text.inverse` | Spring Wood/50 | `#F9F7F3` | Text on dark surfaces |
| `color.icon.default` | Tom Thumb/950 | `#161E15` | Default outline icons |
| `color.icon.accent` | Tom Thumb/700 | `#435B40` | Accent outline icons |
| `color.icon.inverse` | Spring Wood/50 | `#F9F7F3` | Outline icons on dark surfaces |
| `color.action.primary.foreground` | Spring Wood/50 | `#F9F7F3` | ShinyButton label and icon |

Do not treat an immersive section as a full dark-mode variant of every component.

### 2.4 Contrast checks

Calculated using WCAG relative luminance for solid sRGB pairs (rounded to two decimal places). These do not validate gradients, image overlays, transparency or actual component states.

| Foreground | Background | Contrast |
| --- | --- | ---: |
| Tom Thumb/950 | Spring Wood/100 | 15.26:1 |
| Tom Thumb/700 | Spring Wood/100 | 6.69:1 |
| Spring Wood/800 | Spring Wood/100 | 6.55:1 |
| Spring Wood/50 | Tom Thumb/700 | 6.99:1 |
| Spring Wood/50 | Tom Thumb/800 | 9.31:1 |
| Spring Wood/50 | Tom Thumb/900 | 11.07:1 |
| Spring Wood/50 | Tom Thumb/950 | 15.95:1 |
| Tom Thumb/700 | Tom Thumb/100 | 6.44:1 |
| Spring Wood/200 | Spring Wood/100 | 1.25:1 |

Aim for WCAG AA: 4.5:1 for normal text, 3:1 for large text and required non-text visual indicators (as applicable). Spring Wood/200 is a subtle decorative border, not an adequate sole indicator for a control boundary or focus state on the main background. Choose and test stronger aliases for functional boundaries and focus indicators later. Check text over rendered imagery at the actual animation frames where it appears.

### 2.5 Accent colours — OPEN

Lavender and mustard yellow were discussed as possible decorative accents inspired by the keyboard and miniature car. They are not part of the approved palettes. Do not add accent scales or status colours yet. Success, warning, error and info tokens remain open until required.

## 3. Typography — APPROVED V1

### 3.1 Typeface roles

| Role | Family | Allowed starting weights/styles | Usage |
| --- | --- | --- | --- |
| Primary | Space Grotesk | 400, 500, 600, 700; normal | Headlines, display, project titles, identity |
| Secondary | DM Sans | 400, 500, 600; normal | Body copy, interface, navigation, buttons, captions |
| Expressive | Instrument Serif | 400; regular and italic | Occasional editorial emphasis and large expressive text |

Default heading weight: 500. Default body weight: 400. Instrument Serif is not a small UI or body typeface. Use it selectively, with optical adjustment if paired in the same headline with Space Grotesk. Do not synthesize unavailable font weights or italic styles.

### 3.2 Desktop scale (1440 px reference design frame)

Units: font size and line height in px; letter spacing in percent of font size. For CSS, -3% tracking equals `-0.03em`. Figma text styles should preserve these values, not reinterpret them as pixels. Use the listed style names consistently.

| Figma style | Family | Size | Weight | Line height | Tracking |
| --- | --- | ---: | ---: | ---: | ---: |
| Display / XL | Space Grotesk | 112 | 500 | 104 | -4% |
| Display / LG | Space Grotesk | 80 | 500 | 84 | -3% |
| Display / MD | Space Grotesk | 64 | 500 | 68 | -3% |
| Heading / H1 | Space Grotesk | 48 | 500 | 54 | -2.5% |
| Heading / H2 | Space Grotesk | 36 | 500 | 42 | -2% |
| Heading / H3 | Space Grotesk | 28 | 500 | 34 | -1.5% |
| Heading / H4 | Space Grotesk | 24 | 500 | 30 | -1% |
| Heading / H5 | Space Grotesk | 20 | 600 | 26 | -0.5% |
| Body / XL | DM Sans | 20 | 400 | 30 | 0% |
| Body / LG | DM Sans | 18 | 400 | 28 | 0% |
| Body / MD | DM Sans | 16 | 400 | 26 | 0% |
| Body / SM | DM Sans | 14 | 400 | 20 | 0% |
| Label / LG | DM Sans | 16 | 500 | 24 | 0% |
| Label / MD | DM Sans | 14 | 500 | 20 | 0% |
| Label / SM | DM Sans | 12 | 500 | 16 | +1% |
| Caption | DM Sans | 12 | 400 | 18 | 0% |
| Overline | DM Sans | 12 | 500 | 16 | +8% |
| Expressive / XL | Instrument Serif | 112 | 400 | 108 | -1% |
| Expressive / LG | Instrument Serif | 80 | 400 | 84 | 0% |
| Expressive / MD | Instrument Serif | 64 | 400 | 68 | 0% |
| Expressive / SM | Instrument Serif | 48 | 400 | 54 | 0% |

Create regular and italic variants for the four Expressive styles (e.g. `Expressive/LG/Italic`). Display/LG (80 px) is the initial hero exploration starting point, not a final hero composition. Body/LG (18 px) is preferred for long-form case studies. Visual text styles are independent of HTML heading levels; use semantic heading order in implementation. Display/XL has deliberately tight leading; test multiline wraps, descenders and clipping before committing to a layout.

### 3.3 Responsive font sizes — APPROVED V1

| Style | Desktop px | Tablet px | Mobile px |
| --- | ---: | ---: | ---: |
| Display / XL | 112 | 80 | 56 |
| Display / LG | 80 | 64 | 48 |
| Display / MD | 64 | 48 | 40 |
| Heading / H1 | 48 | 40 | 32 |
| Heading / H2 | 36 | 32 | 28 |
| Heading / H3 | 28 | 24 | 24 |
| Heading / H4 | 24 | 20 | 20 |
| Heading / H5 | 20 | 20 | 18 |
| Body / XL | 20 | 20 | 18 |
| Body / LG | 18 | 18 | 16 |
| Body / MD | 16 | 16 | 16 |
| Body / SM | 14 | 14 | 14 |
| Label / MD | 14 | 14 | 14 |
| Caption | 12 | 12 | 12 |

Exact responsive line heights, tracking adjustments, breakpoint widths, the other label/overline responsive styles and responsive Instrument Serif sizes are OPEN. For specimens only, use desktop ratios as a starting point and mark any derived value PROPOSED. Do not publish them as approved. Prefer fluid typography in future implementation if it supports the final layout. Maintain readable text on mobile; do not scale an entire desktop frame down.

## 4. Iconography — APPROVED V1

The portfolio browser icon uses the existing cheering avatar sticker from the navigation. Transparent PNG exports at 32, 64 and 180 pixels support browser tabs and mobile home-screen shortcuts.

### 4.1 Visual language

- Primary library: Iconoir (thin, refined outline icons).
- Aesthetic reference: Apple SF Symbols light-weight optical balance. Do not embed proprietary Apple assets in a public website simply because they are a reference; verify licensing for any asset used.
- Base grid: 24 × 24; default size: 24 × 24 px; target default visible stroke: 1.5 px.
- No fill by default; rounded caps and joins where appropriate for the source glyph; consistent visual weight and optical alignment.
- Use semantic icon colour aliases. Prefer one coherent library; Phosphor Thin/Light or customized Lucide were discussed only as alternatives, not additional approved libraries.
- Do not confuse the icon bounding box with its interactive hit area.

### 4.2 Icon size tokens

| Style | Visible box px | Target visible stroke px | Use |
| --- | ---: | ---: | --- |
| Icon / XS | 16 | 1.5 | Inline text, metadata |
| Icon / SM | 20 | 1.5 | Navigation, buttons |
| Icon / MD | 24 | 1.5 | Default interface |
| Icon / LG | 32 | 1.5 | Prominent actions |
| Icon / XL | 48 | 1.5 | Editorial/directional |
| Icon / XXL | 64 | 1.5–2 | Large graphical elements |

Stroke values refer to the final visible width, not a fixed SVG source stroke at every scale. Adjust SVG stroke width or use non-scaling stroke where appropriate; confirm optical clarity at the actual rendered size. For large decorative icons only, 1–1.25 px strokes may be explored (PROPOSED). Preferred minimum interactive area: 44 × 44 CSS px, even for smaller glyphs. Provide accessible names for icon-only buttons, visible keyboard focus, and mark purely decorative icons appropriately.

### 4.3 Initial icon specimen set — PROPOSED inventory

Use actual Iconoir equivalents for arrow down, arrow right, arrow up-right/external link, chevrons, menu, close, plus, minus, expand, mail, link and download. Include a small representative specimen rather than importing the entire library. Confirm source glyph names and licences before using. Final product icon inventory and motion states are OPEN.

Icon motion direction (PROPOSED): subtle directional translation, restrained hover colour change and intentional transitions; avoid bouncy or aggressive scaling. No final durations or easing curves have been selected.

## 5. Experience and motion storyboard

**APPROVED concept direction, NOT production-ready choreography.** Consecutive stages, not alternative layouts:

1. **Initial hero:** Navbar; large heading and subheading; independent decorative graphical elements (not part of Blender); contained photorealistic workspace visual in the lower portion; scroll affordance. Decorative graphics and final layout/copy are open.
2. **Immersive entry:** On scroll, the workspace expands (scale is the meaning of the sketched 0-to-1 annotation) towards an almost full-viewport presentation with some padding. The camera also moves within the environment. Exact container geometry, timing, and UI exits are open.
3. **Object dispersal:** Individual objects fly with differing speeds and trajectories to communicate perspective and depth while camera position changes. Exact objects, paths, speed and easing are open.
4. **Overhead transition:** Camera moves to a top-down view of the desk mat. The mat becomes the stage for selected work. Composition and remaining objects are open.
5. **Case study reveal:** Case studies appear individually as the camera subtly shifts. Integrate live HTML or another suitable interactive overlay so it feels physically situated in the 3D environment. Case study content is not baked into the 3D scene. The overlay should feel polished, not like a generic floating UI card. Exact perspective, shadows, layout and transition mechanisms remain open.

Proposed colour progression: warm ivory hero → natural workspace colours during immersion → green mat and warm wood during selected work → warm light long-form case studies → possible dark forest/charcoal footer. This is art direction, not a requirement to implement a global dark-mode toggle.

### 5.1 Hero layout in the web preview — PROPOSED

The preview keeps the inset workspace from the [Designesto reference](https://www.figma.com/design/YT7KCaBk6mYmURPQiWGbcB/Designesto?node-id=15929-25561). A fine rule separates the full-width navigation from the two-line introduction, “I design and build digital products.” The opening and closing pair Space Grotesk with a single phrase in Instrument Serif italic. The display scale caps at 112 px and respects viewport height and line width. The navigation links to the workspace and the first selected project.

### 5.2 MOTION02 · Controlled Weightlessness

Camera rotation and translation begin with the first scroll input as the workspace expands. The props stay at rest until the workspace reaches full size, then respond to a shared release with separate trajectories while the camera continues toward centre. Depth comes from the authored 3D trajectories and optical perspective. The monitor anchors the composition, and the desk mat and room stay fixed. Weighted scrolling drives the shot in both directions and holds the centred composition at the end. The approved opening camera and full-quality Blender master remain the reference.

The MOTION02 preview proposes the specific dolly path, timings, tilts and exits. These creative decisions, the delivery encode and device-specific framing remain open for review. [MOTION02 animation report](docs/MOTION02_ANIMATION_REPORT.md)

MOTION02B keeps the grounded expansion and uses a shared release with independent momentum, drift and rotation. The centred composition holds the props at several depths around the stationary monitor. The release strength, drift and final arrangement remain preview decisions. [MOTION02B review](docs/MOTION02_ANIMATION_REPORT.md#motion02b--physical-weightlessness)

### 5.3 Cinematic Descent

The overhead transition begins on the final Controlled Weightlessness frame. The camera cranes forward and upward as its attention moves from the monitor to the green desk mat. Floating props continue their motion around the camera. The sequence settles directly overhead with the mat centred and the workspace still at full size. Case study content remains a later stage. [Cinematic Descent implementation](docs/CINEMATIC_DESCENT.md)

### 5.4 Workbench Focus · Sequence 04A

The camera continues from the Cinematic Descent endpoint and dollies straight toward the mat at 90 degrees. The centered overhead hold gives the mat approximately 94–96% of the desktop viewport width and leaves a narrow border of wood to either side. The camera settles before the case study stage. [Workbench Focus implementation](docs/WORKBENCH_FOCUS.md)

### 5.5 The Designer’s Canvas · Sequence 04B

The project title and link sit beside the physical tablet. The screen carries the artwork while live HTML carries the copy. Narrow portraits place the text above the scene. Reduced motion shows each thumbnail inline. The preview uses the supplied Vitto Money and Calmify screens and reserves the third slot. The layout is a proposal. [Project data](src/workspace/projects.ts)

### 5.6 Beyond the Workbench · Motion Playground

The designer approved the six-print gallery on the wooden desktop, including its three-column, two-row composition, camera perspective, artwork, colours, spacing and physical materials. Use this resting composition as the reference for future gallery interactions. The Living Cards prototype adds a tactile hover and cinematic focus interaction to Card 01, with a reversible return and a reduced-motion static view. The interaction timing and focused framing remain proposals for review. The gallery flows directly into the monitor approach, with selection available near the shared gallery pose. [Implementation](docs/BEYOND_WORKBENCH.md#the-living-cards)

### 5.7 Off the Canvas and Experience on mobile — PROPOSED

Portrait phones use a taller projected pegboard with five personal photographs arranged across three rows and the existing handwritten note. Landscape phones fit the board below the navigation. The existing desktop camera and print arrangement remain the reference. Experience uses a centered paper sheet, with roles and dates at 14 px or larger in portrait and compact rows in landscape. Both compositions receive longer reading holds within the existing reversible scroll timeline on compact screens.

The Motion Studio preview allocates additional scroll travel to each of its six experiments. Wheel and trackpad input use continuous weighting through this section, with progressively stronger damping for large impulses and a gradual return to normal sensitivity at its boundaries. The six clips are prepared during startup and their video elements are reused, with the outgoing preview remaining visible until the incoming preview has decoded. The monitor application opening, window switch and editor closing use shorter scroll intervals. Direct navigation and manual experiment selection remain available.

**Monitor desktop refinement — APPROVED.** The monitor desktop remains visible between Motion Studio and the letter, with a brief wallpaper hold. Its compact menu bar follows the active application and its status icons stay on the right. The letter retains its personal styling with the window controls on the upper left and the filename centred. These refinements follow the conventions described in [Apple's menu bar guide](https://support.apple.com/en-us/guide/mac-help/mchlp1446/mac) and [window management guide](https://support.apple.com/en-us/guide/mac-help/mchlp2469/mac). The designer approved the desktop preview on 2026-12-21.

### 5.8 Temporary phone screen — PROPOSED

While mobile work is paused, phones skip the cinematic workspace, including the layouts in §5.7. The notice recommends opening the site on a computer and links to [Sourab’s portfolio](https://sourabjha.framer.website/). The illustrated tile grid and phone detection thresholds remain proposals. The preview uses a coarse primary pointer and a viewport up to 600 px wide or up to 959 × 500 px in landscape.

### 5.9 Imported case studies — PROPOSED

The Vitto Money and Calmify articles retain the published Portfolio IV Framer layouts, responsive breakpoints, colours, typefaces, media and motion. The local routes are `/vitto/` and `/calmify/`. Their persistent navigation matches the cinematic portfolio's rounded dark controls, DM Sans, coloured icons, active case study state, green resume action and progress indicator. A compact project switcher appears at phone widths. The phone notice includes direct links to both readable case studies. The cinematic homepage and the articles retain their distinct visual systems.

The imported HTML uses Framer's published client runtime and CDN assets. This preserves the authored experience while keeping the article markup in this repository. It depends on the published Framer resources remaining available. The [case study integration notes](docs/CASE_STUDIES.md) record the source and verification.

## 6. Rendering and asset context

**Delivery proposal, 2026-12-21.** The browser uses a 1920 × 1080 WebP opening image with the lossless PNG as fallback. The scroll film uses a separate 1280 × 720 H.264 encode at 48 fps with eight-frame keyframe intervals. Both delivery files use lossy compression. Compare fine details against the retained masters before approving the encode.

**Loading screen — PROPOSED.** The desktop experience opens on the warm canvas with a large, plain dot-matrix download percentage in the primary ink colour. The screen holds scrolling until the full compressed film, its first decoded frame and initial tablet overlays are ready. The film is then read from a browser-local Blob. The screen releases automatically after 45 seconds or a failed download if preparation cannot finish. The phone fallback, reduced-motion preference and data-saving preference bypass it. The visual treatment and timing remain subject to review.

- The full-quality Blender/Cycles master workspace is the visual source. Preserve it and the existing object controllers.
- The primary cinematic workspace uses offline-authored Blender/Cycles media. The web preview presents the approved full-quality opening still and begins the MOTION02B review clip at the first scroll. Video is the lead motion delivery candidate, with WebP/Canvas 2D available for comparison. Final motion, delivery format, responsive framing and production benchmarks remain open. Three.js is available as an optional experiment.
- Keep navigation, typography and case study content accessible and interactive, independent of rendered media wherever appropriate.
- Provide reduced-motion access and a static visual fallback in the eventual product. Do not rely on animation completion to make project links available.
- No final camera path, object choreography, media encoding or production implementation is approved in this file. Motion is being explored manually by the designer. Do not create animation or development prompts unless requested.
- Use existing approved workspace renders for visual context if available. Do not substitute unrelated generated assets or redesign the room.

## 7. Design system organization

Recommended Figma structure (organizational proposal; not new visual decisions):

| Page | Content |
| --- | --- |
| 00 — Readme | Version, art direction, owner, status legend, instructions |
| 01 — Colour | 22 primitive swatches, semantic aliases, contrast examples |
| 02 — Typography | Font roles, desktop type specimens, responsive size table, expressive italic examples |
| 03 — Iconography | Actual source icons, size/stroke specimens, hit-area and alignment examples |
| 04 — Visual Principles | Approved render/reference, colour/type combination specimens, brief usage guidance |
| 05 — Pending Foundations | Clearly marked placeholders for layout grid, spacing, radius, components and motion rules |
| 99 — Changelog | Dated revisions and pending decisions |

Create native editable Figma colour variables and text styles when supported. Semantic colour variables should alias primitives rather than duplicate hex values. Icon components should preserve editable vectors, naming and attribution. Keep examples as specimens, not as approved production screens or component designs. Do not publish a shared design library or install fonts without explicit authorization.

## 8. Open decisions — do not finalize without review

| Area | Status |
| --- | --- |
| Desktop/tablet/mobile layout grids, margins, gutters and breakpoints | OPEN |
| Spacing scale and section rhythm | OPEN |
| Border radius, elevation, shadows and component styles | OPEN |
| Additional decorative accent and feedback/status palettes | OPEN |
| Final hero heading, copy, layout and graphical decoration | OPEN |
| Signature primary CTA | ShinyButton selected. Navigation, sizes and state treatments proposed. |
| Responsive type details not listed in section 3.3 | OPEN |
| Final icon inventory and icon motion timing | OPEN |
| Motion language, storyboard details, easing, durations and scroll distances | OPEN |
| Desk-mat case study overlay design and interaction | OPEN |
| Production media delivery, mobile animation and device/network testing | OPEN |

The 1440 px desktop frame is a typography reference, not a finalized breakpoint or grid. The two palettes and type/icon foundations do not imply that the component system is finished.

### 8.1 Web actions and typography

**ShinyButton is the signature primary CTA.** Use compact “Read case study” on the mat and standard “Get in touch” at the close. Keep one primary visible at a time. View resume uses a quiet outline. Navigation, LinkedIn and the email address use text links. The gallery and studio retain local outline controls.

The [component tokens](design/tokens/components.json) and [implementation guide](design/UI.md) describe the web proposal. The solid label and base pair measures 11.07:1. A fine sage rim separates the action from the mat. Keep the shine out of playback controls and respect reduced motion. Motion Studio retains neutral software colours and the editor retains monospace body copy. Layout and motion remain subject to review.

## 9. References

Previously selected system references (inspiration, not copied specifications):

- IBM Carbon — expressive vs productive typography: https://carbondesignsystem.com/elements/typography/overview/
- Material Design 3 — semantic type hierarchy: https://m3.material.io/styles/typography/overview
- Apple HIG — typography and symbol balance: https://developer.apple.com/design/human-interface-guidelines/typography and https://developer.apple.com/sf-symbols/
- Iconoir: https://iconoir.com/
- Space Grotesk: https://github.com/floriankarsten/space-grotesk
- DM Sans: https://fonts.google.com/specimen/DM+Sans
- Instrument Serif: https://github.com/Instrument/instrument-serif
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Project-specific evidence, if present in repository: `docs/RESEARCH01_POLY_RENDERING_ANALYSIS.md` and `docs/RND01_RENDERING_EXPERIMENT.md`.

External references are for context; the exact portfolio specifications in this file take precedence unless the owner approves a revision.

## 10. Maintenance and changelog

For each approved design update:

1. Identify the affected section and tokens/styles.
2. Record the decision and rationale, including approval status.
3. Update this file and any related Figma primitives, aliases, styles or components.
4. If design tokens are implemented in code, update them together or document the mismatch.
5. Update the version/date and add a changelog entry. Keep open items visible until resolved.

Suggested entry format: `YYYY-MM-DD | version | change | rationale | status | affected artifacts`.

| Date | Version | Change | Status |
| --- | --- | --- | --- |
| 2026-12-13 | 1.0 | Consolidated approved art direction, palettes, type scale, iconography and current storyboard into a living reference. Added computed solid-colour contrast checks and proposed file organization. | Foundation baseline; remaining decisions explicitly open |
| 2026-12-20 | 1.1 | Adopt ShinyButton and refine the web typography and action hierarchy. | Signature selected, visual treatments proposed |
