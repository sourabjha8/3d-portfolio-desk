# Design-system changelog

| Date | Version | Decision | Status | Artifacts |
| --- | --- | --- | --- | --- |
| 2026-12-13 | 1.0 | Record the approved palettes, type scale, icon rules and storyboard in the repository. Add agent guidance, machine-readable tokens and documentation specimens. | Foundations approved. Semantic component pairings require testing and layout, components and motion remain open. | [Design source](../design.md) · [Tokens](tokens/) · [Specimens](references/specimens.html) |
| 2026-12-14 | 1.0 | Adapt the Designesto hero to the live portfolio with an inset canvas and existing typography styles. | Web preview proposal. | [Design source](../design.md#51-hero-layout-in-the-web-preview--proposed) · [Hero styles](../src/styles/hero.css) |
| 2026-12-15 | 1.0 | Present the full-quality Blender opening still in the existing hero mask. | Offline presentation implemented. Motion delivery remains open. | [Workspace media architecture](../docs/WORKSPACE_MEDIA_ARCHITECTURE.md) |
| 2026-12-15 | 1.0 | Add the Controlled Weightlessness review preview after expansion. | Camera and prop paths are proposals for review. | [MOTION02 animation report](../docs/MOTION02_ANIMATION_REPORT.md) |
| 2026-12-15 | 1.0 | Start the camera with expansion and delay prop lift until full size. | Revised timing for review. | [MOTION02 scroll timing](../docs/MOTION02_ANIMATION_REPORT.md#scroll-timing-revision) |
| 2026-12-15 | 1.0 | Give the desk props a collective release and a suspended final composition. | Physics-informed preview for review. | [MOTION02B](../docs/MOTION02_ANIMATION_REPORT.md#motion02b--physical-weightlessness) |
| 2026-12-16 | 1.0 | Continue from the suspended composition into a centred overhead view of the desk mat. | Cinematic Descent preview. | [Implementation](../docs/CINEMATIC_DESCENT.md) |
| 2026-12-16 | 1.0 | Dolly closer to the mat and hold the overhead workbench composition. | Sequence 04A preview. | [Workbench Focus](../docs/WORKBENCH_FOCUS.md) |
| 2026-12-16 | 1.0 | Show one HTML project study on the stationary workbench. | Sequence 04B static proposal. | [The Designer’s Canvas](../src/workspace/designerCanvas.ts) |
| 2026-12-17 | 1.0 | Record the approved six-print Motion Playground composition and prototype Card 01's reversible focus interaction. | Resting gallery approved. Living Cards choreography and focused framing proposed. | [Beyond the Workbench](../docs/BEYOND_WORKBENCH.md#the-living-cards) |
| 2026-12-20 | 1.1 | Adopt ShinyButton, local fonts and a quieter hierarchy for the cinematic portfolio. | Signature selected. Web styling proposed. Figma sync pending. | [Web UI](UI.md) · [Components](tokens/components.json) · [Colours](tokens/colors.json) |
| 2026-12-21 | 1.1 | Phase 5 mobile photo-board framing, experience typography and scroll holds. | Responsive proposal. | [Design source](../design.md#57-off-the-canvas-and-experience-on-mobile--proposed) |
| 2026-12-21 | 1.1 | Join the gallery and monitor camera spans without a stationary scroll hold. | Requested motion refinement. | [Implementation](../docs/BEYOND_WORKBENCH.md#playback) |
| 2026-12-21 | 1.1 | Temporarily replace the phone experience with a desktop recommendation and Framer portfolio link. | Layout and detection thresholds proposed. | [Design source](../design.md#58-temporary-phone-screen--proposed) |
| 2026-12-21 | 1.1 | Reduce the opening image and scroll film transfer sizes and adapt seeks to buffered frames. | Delivery proposal for testing. | [Rendering context](../design.md#6-rendering-and-asset-context) |
| 2026-12-21 | 1.1 | Add a desktop loading screen with the ShinyButton lighting treatment and download the scroll film before opening the experience. | Proposed visual treatment and timing. | [Rendering context](../design.md#6-rendering-and-asset-context) |
| 2026-12-21 | 1.1 | Correct monitor foreground occlusion for the moving props and tablet during forward and reverse scrolling. | Implementation correction. | [Monitor compositing](../docs/BEYOND_WORKBENCH.md#monitor-foreground-compositing) |
| 2026-12-21 | 1.1 | Replace the ShinyButton-style loading meter with large, plain dot-matrix percentage digits. | Requested visual refinement. | [Rendering context](../design.md#6-rendering-and-asset-context) |
| 2026-12-21 | 1.1 | Remove the preloader's continue link, increase scroll travel through the Motion Studio experiments, and shorten application opening and closing transitions. | Requested interaction refinement. | [Motion timeline](../src/animations/monitorShowcase.ts) |
| 2026-12-21 | 1.1 | Replace the Motion Studio gesture limit with continuous weighted scrolling and smooth entry and exit. | Requested interaction refinement. | [Scroll implementation](../src/animations/smoothScroll.ts) |
| 2026-12-21 | 1.1 | Preload and reuse Motion Studio video previews so their first frames are ready at scroll-driven handoffs. | Playback correction. | [Studio implementation](../src/workspace/motionStudio.ts) |
