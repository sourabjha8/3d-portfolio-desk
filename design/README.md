# Sourab Jha · Portfolio Design System v1.1

[design.md](../design.md) is the authoritative design source. The foundations are approved for exploration. Semantic applications marked **Test required** need validation in real components, and **Open** decisions need designer review.

| Area | Repository artifact |
| --- | --- |
| Colour | [22 primitives, 16 semantic aliases, and contrast checks](tokens/colors.json) |
| Typography | [25 desktop styles and 14 responsive size entries](tokens/typography.json) |
| Iconography | [Six sizes, visible stroke, and hit area](tokens/icons.json) · [15 Iconoir source glyphs](icons/README.md) |
| Actions | [UI guide](UI.md) and [web tokens](tokens/components.json) |
| Specimens | [Colour, type, icons and visual principles](references/specimens.html) |
| Exports | [Figma import mapping and page checklist](exports/README.md) |
| Governance | [Open foundations](explorations/README.md) · [Changelog](CHANGELOG.md) |

To view the standalone specimens from the repository root, run `python -m http.server 5201 --bind 127.0.0.1` and open [the specimen board](http://127.0.0.1:5201/design/references/specimens.html). The board reads the checked-in tokens and uses web fonts when available. It is separate from the portfolio and the rendering experiments.

## Token conventions

- Colour refs such as `{Color/Tom Thumb/700}` resolve to the primitive palette and shade. Add aliases before wiring components, and preserve the alias in Figma.
- Typography stores font sizes and leading in px and tracking as a percentage. A CSS adapter can convert tracking by dividing by 100 and using `em`. The 1440 px design frame is a specimen reference. The responsive tokens cover font size only.
- Icon stroke values describe the final visible size. The source SVGs are kept intact so specimen adapters can apply the sizing without changing upstream geometry.
- Contrast checks compare solid sRGB pairs. Spring Wood 200 on Spring Wood 100 is a 1.25:1 decorative divider. Test text over imagery and functional controls in context. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Updating an approved decision

1. Update [design.md](../design.md) with the decision and approval status.
2. Update the affected tokens and check exact values, units and alias targets.
3. Update the affected Figma variables, styles or components.
4. Record the decision, rationale and affected artifacts in the [changelog](CHANGELOG.md).
5. Identify implementation differences, including in older experiments, and record which work is needed to reconcile them.
6. Update the design-system version and date when appropriate.

The web portfolio uses the shared foundations. RND01 and the diagnostic renderer retain historical styles.
