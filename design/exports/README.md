# Figma import specification

| Figma page | Editable source |
| --- | --- |
| 00 — Readme | [System overview, status and maintenance workflow](../README.md) |
| 01 — Colour | [Primitive and semantic colour collections](../tokens/colors.json) |
| 02 — Typography | [Desktop text styles and responsive size table](../tokens/typography.json) |
| 03 — Iconography | [Icon tokens](../tokens/icons.json) and [source SVGs](../icons/README.md) |
| 04 — Visual Principles | [Specimen board](../references/specimens.html) and [approved workspace reference](../../references/R05C-hero-preview.png) |
| 05 — Pending Foundations | [Open decisions](../explorations/README.md) |
| 99 — Changelog | [Version history](../CHANGELOG.md) |

Create colour variables under `Colour — Primitives` with names of the form `Color/Tom Thumb/700`. Create the `Colour — Semantic` collection next. Use each `color.*` token name as its semantic variable name and bind each to the primitive identified by its `alias`. Use one baseline mode for each collection.

Use `desktopStyles` to create native text styles. Use the listed family, weight and font style, px for size and line height, and percentage letter spacing. Apply these styles to editable specimens. Expressive regular and italic are distinct native styles. Keep responsive size-only rows as documentation until leading, tracking and breakpoints are approved.

Import the SVG glyphs as editable vectors, then wrap each in a named 24 × 24 icon component. Document sizes with instances or editable size specimens. Use 1.5 px as the standard visible stroke and show a separate 44 × 44 px illustrative hit-area outline.
