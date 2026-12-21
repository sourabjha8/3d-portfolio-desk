# Case study integration

The Framer MCP project Portfolio IV identifies two published case study pages. Vitto Money and Calmify are available through the local portfolio routes `/vitto/` and `/calmify/`. The VXP Lite and Designesto drafts are outside this import.

## Sources and runtime

- [Vitto Money](https://sourabjha.framer.website/vitto) → `public/vitto/index.html`
- [Calmify](https://sourabjha.framer.website/calmify) → `public/calmify/index.html`
- [Portfolio IV project](https://framer.com/projects/Portfolio-IV--8IYU0reVLGWRWrBPSqJL-gMEol)

Framer does not offer a standalone source-code export. The two HTML snapshots contain the published article content, breakpoint styles and initial rendering markup. The original Framer animation and interaction modules, fonts and optimized media still load from Framer's CDN. The pages use the standalone portfolio URLs as their canonical and Open Graph URLs and retain source attribution in the markup. The shared stylesheet hides the floating badge on the standalone articles. Availability of the CDN resources is required for the full visual and interactive experience.

Each page has its own server-rendered social preview title, description and 1200 × 627 JPEG in `public/share/`. The case study import script preserves the respective preview metadata when refreshing the snapshots.

The shared local navigation is in `public/case-studies/navigation.css` and `navigation.js`. It sits outside the Framer hydration tree and matches the 3D desktop navigation with the same icons, DM Sans typography, green resume action, active case study state and reading progress indicator. The phone layout uses a compact project switcher at the existing 810 px case-study breakpoint. Project links on the desk and temporary phone screen point to the local articles. The original analytics script is excluded from these copies.

## Review

Run `npm run build` followed by `npm run preview`. Open `/vitto/` or `/calmify/` on the preview server. Both articles were tested at 1440, 1024, 390 and 320 px, including client hydration and no horizontal overflow. The Calmify carousel responded to Next, and phone navigation worked between the articles and homepage.

To refresh the articles when the Framer pages are updated, use `python scripts/import-framer-case-studies.py` from the repository root. It retrieves only the two published pages and applies the shared local navigation. Review the resulting diff and test the interactive pages again before deployment.
