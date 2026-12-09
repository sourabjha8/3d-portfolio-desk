import {
  QUALITY_AO_DEFAULTS,
  AO_PRESETS,
  type AoPresetId,
  type AoSamplingQuality,
} from '../config/aoConfig';
import {
  QUALITY_DOF_DEFAULTS,
  DOF_PRESETS,
  FOCUS_TARGET_OPTIONS,
  type DofPresetId,
} from '../config/dofConfig';
import {
  ACTIVE_DEFAULT_MATERIAL_PRESET,
  MATERIAL_PRESET_BATCHES,
  type MaterialPresetId,
} from '../config/materialOverrides';
import {
  ACTIVE_DEFAULT_PRESET_ID,
  LIGHTING_PRESETS,
  QUALITY_PRESETS,
  TEST_OBJECT_CONTROLLERS,
  type LightingPresetId,
  type QualityTier,
  type ShadowFilterMode,
} from '../config/sceneConfig';
import { VISUAL_PRESETS, type HdrMsaaSamples, type VisualPresetId } from '../config/visualConfig';
import type { CameraManager } from '../engine/CameraManager';
import type { LightingManager } from '../engine/LightingManager';
import type { MaterialManager } from '../engine/MaterialManager';
import type { ObjectRegistry } from '../engine/ObjectRegistry';
import type { PerformanceMonitor } from '../engine/PerformanceMonitor';
import type { PostProcessingManager } from '../engine/PostProcessingManager';
import type { QualityManager } from '../engine/QualityManager';
import type { RendererManager } from '../engine/RendererManager';
import { MOTION_SCENARIOS, type RenderingBenchmarkMode, type RenderingBenchmarkResult } from '../engine/RenderingBenchmark';
import type { RigidMeshInstances } from '../engine/RigidMeshInstances';

const VISUAL_SLIDERS = [
  { key: 'contrast', label: 'Midtone Contrast', min: -0.3, max: 0.8 },
  { key: 'saturation', label: 'Saturation', min: 0.7, max: 1.35 },
  { key: 'warmth', label: 'Cool / Warm Balance', min: -0.2, max: 0.2 },
  { key: 'shadows', label: 'Shadow Lift', min: -0.25, max: 0.25 },
  { key: 'highlights', label: 'Highlight Lift', min: -0.25, max: 0.25 },
  { key: 'edgeStrength', label: 'Edge AA Strength', min: 0, max: 0.5 },
] as const;

export interface DebugPanelDeps {
  rootEl: HTMLElement;
  rendererManager: RendererManager;
  postProcessingManager: PostProcessingManager;
  cameraManager: CameraManager;
  lightingManager: LightingManager;
  materialManager: MaterialManager;
  objectRegistry: ObjectRegistry;
  qualityManager: QualityManager;
  performanceMonitor: PerformanceMonitor;
  runBenchmark: (mode: RenderingBenchmarkMode) => Promise<RenderingBenchmarkResult>;
  getInstancingStats: () => ReturnType<RigidMeshInstances['getStats']> | undefined;
  uniqueSceneTriangles: number;
}

export class DebugPanel {
  private readonly deps: DebugPanelDeps;
  private readonly root: HTMLElement;
  private telemetryTimer: number | null = null;
  private unsubscribeQuality: (() => void) | null = null;
  private collapsed = false;

  private elFps!: HTMLElement;
  private elFrameTime!: HTMLElement;
  private elGpuTime!: HTMLElement;
  private elDrawCalls!: HTMLElement;
  private elTriangles!: HTMLElement;
  private elTextures!: HTMLElement;
  private elLoadTime!: HTMLElement;
  private elControllers!: HTMLElement;
  private elResolution!: HTMLElement;
  private elMatReadout!: HTMLElement;
  private elObjStatus!: HTMLElement;
  private elExportStatus!: HTMLElement;
  private elFocusReadout!: HTMLElement;

  private activeTestLift = 0;
  private activeTestRot = 0;
  private selectedTestCtrl: string = TEST_OBJECT_CONTROLLERS[0].id;
  private selectedTestAxis: 'x' | 'y' | 'z' = TEST_OBJECT_CONTROLLERS[0].rotAxis;

  constructor(deps: DebugPanelDeps) {
    this.deps = deps;
    this.root = deps.rootEl;

    const params = new URLSearchParams(window.location.search);
    const hidePanel = params.get('debug') === '0' || params.get('hud') === '0';
    this.collapsed = params.get('panel') === 'collapsed';

    this.buildDom();

    if (!hidePanel) {
      this.root.classList.remove('hidden');
    }
    this.root.classList.toggle('collapsed', this.collapsed);

    this.startTelemetryUpdates();
  }

  private buildDom(): void {
    const lightState = this.deps.lightingManager.getState();
    const aoState = this.deps.postProcessingManager.getConfig();
    const dofState = this.deps.postProcessingManager.getDofConfig();
    const visual = this.deps.postProcessingManager.getVisualConfig();
    const focusSnap = this.deps.postProcessingManager.getFocusSnapshot();
    const matNames = this.deps.materialManager.getInspectableMaterialNames();
    const camVer = this.deps.cameraManager.verification;
    const regVer = this.deps.objectRegistry.verification;
    const tapVer = this.deps.materialManager.tapestryVerification;
    const presetList = Object.values(LIGHTING_PRESETS);
    const aoPresetList = Object.values(AO_PRESETS);
    const dofPresetList = Object.values(DOF_PRESETS);

    this.root.innerHTML = `
      <div class="debug-header">
        <div class="debug-brand">
          <span class="debug-dot"></span>
          <span>WEB05C Development Panel</span>
        </div>
        <button id="dbg-collapse-btn" class="btn btn--small" type="button">
          ${this.collapsed ? 'Expand' : 'Collapse'}
        </button>
      </div>
      <div class="debug-body">
        <details class="debug-section" open>
          <summary>Measured Telemetry</summary>
          <div class="debug-section-content">
            <div class="telemetry-grid">
              <div class="telemetry-item">
                <span class="telemetry-label">Frame cadence (FPS)</span>
                <span id="dbg-fps" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Frame interval / GPU</span>
                <span class="telemetry-value"><span id="dbg-frametime">--</span> / <span id="dbg-gputime">--</span></span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Draw Calls</span>
                <span id="dbg-drawcalls" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Submitted / unique triangles</span>
                <span id="dbg-triangles" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">GPU / Scene Tex</span>
                <span id="dbg-textures" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Load Time</span>
                <span id="dbg-loadtime" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Controllers</span>
                <span id="dbg-controllers" class="telemetry-value">${regVer.foundControllers}/${regVer.expectedControllers}</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Resolution</span>
                <span id="dbg-resolution" class="telemetry-value">--</span>
              </div>
            </div>
            <div id="dbg-render-stats" class="telemetry-note"></div>
            <canvas id="dbg-frame-history" width="284" height="44" aria-label="Recent frame intervals with a 16.7 millisecond reference line"></canvas>
            <pre id="dbg-native-sizes" class="telemetry-note"></pre>
            <div class="telemetry-note">
              <label><input id="dbg-profile-stages" type="checkbox"> Profile rendering stages</label>
              <pre id="dbg-stage-times" hidden></pre>
              Tapestry <code>_pin_weight</code>: ${tapVer.pinnedVertexCount}/${tapVer.vertexCount}.
            </div>
          </div>
        </details>

        <details class="debug-section" open>
          <summary>Final Color Grade &amp; Anti-aliasing</summary>
          <div class="debug-section-content">
            <label for="dbg-visual-preset" class="control-label">Visual Preset</label>
            <select id="dbg-visual-preset">
              ${Object.entries(VISUAL_PRESETS).map(([id, preset]) =>
                `<option value="${id}">${this.escapeHtml(preset.label)}</option>`,
              ).join('')}
            </select>
            <button id="dbg-grade-toggle" class="btn btn--small" type="button" aria-pressed="${visual.gradeEnabled}">Color Grade</button>
            ${VISUAL_SLIDERS.map(({ key, label, min, max }) =>
              this.sliderHtml(`dbg-visual-${key}`, label, visual[key], min, max, 0.005),
            ).join('')}
            <label for="dbg-visual-msaa" class="control-label">Anti-aliasing</label>
            <select id="dbg-visual-msaa">
              <option value="4">4× MSAA</option>
              <option value="2">2× MSAA</option>
              <option value="fxaa">FXAA only</option>
              <option value="0">Off</option>
            </select>
            <div id="dbg-visual-aa-state" class="telemetry-note"></div>
            <div class="btn-row">
              <button id="dbg-visual-reset-4d" class="btn btn--small" type="button">Reset WEB04D</button>
              <button id="dbg-visual-reset-4e" class="btn btn--small" type="button">Reset WEB04E</button>
              <button id="dbg-post-export-btn" class="btn btn--small" type="button">Export Rendering JSON</button>
            </div>
          </div>
        </details>

        <details class="debug-section">
          <summary>Depth of Field &amp; Dynamic Focus</summary>
          <div class="debug-section-content">
            <select id="dbg-dof-preset-select">
              ${dofPresetList
                .map(
                  (p) =>
                    `<option value="${p.id}" ${p.id === dofState.presetId ? 'selected' : ''}>${this.escapeHtml(p.label)}</option>`,
                )
                .join('')}
            </select>
            <div class="btn-row">
              <button id="dbg-dof-toggle-btn" class="btn btn--small ${dofState.enabled ? 'btn--active' : ''}" type="button" ${this.deps.qualityManager.getTier() === 'low' ? 'disabled' : ''}>DOF: ${dofState.enabled ? 'ON' : 'OFF'}</button>
              <button id="dbg-dof-autofocus-btn" class="btn btn--small ${dofState.autoFocus ? 'btn--active' : ''}" type="button">Auto Focus: ${dofState.autoFocus ? 'ON' : 'OFF'}</button>
              <button id="dbg-dof-depth-btn" class="btn btn--small ${dofState.debugView === 'depth' ? 'btn--active' : ''}" type="button">Depth View</button>
              <button id="dbg-dof-focusplane-btn" class="btn btn--small ${dofState.debugView === 'focus-plane' ? 'btn--active' : ''}" type="button">Focus Plane</button>
            </div>
            <div class="control-row">
              <span class="control-label">Focus Target</span>
              <select id="dbg-dof-target-select">
                ${FOCUS_TARGET_OPTIONS.map(
                  (t) =>
                    `<option value="${t.id}" ${t.id === dofState.focusTargetId ? 'selected' : ''}>${this.escapeHtml(t.label)}</option>`,
                ).join('')}
              </select>
            </div>
            ${this.sliderHtml('dbg-dof-focus-dist', 'Focus Distance (m)', focusSnap.smoothedFocusDepthM, 0.25, 4.0, 0.005)}
            ${this.sliderHtml('dbg-dof-fstop', 'Aperture (f-stop)', dofState.fStop, 1.4, 16.0, 0.1)}
            ${this.sliderHtml('dbg-dof-maxblur', 'Max Blur (px)', dofState.maxBlurPx, 0, 14, 0.2)}
            ${this.sliderHtml('dbg-dof-fgscale', 'Foreground Blur', dofState.foregroundBlurScale, 0, 2.0, 0.01)}
            ${this.sliderHtml('dbg-dof-bgscale', 'Background Blur', dofState.backgroundBlurScale, 0, 2.0, 0.05)}
            <div class="btn-row">
              <button id="dbg-dof-reset-4c-btn" class="btn btn--small" type="button">Reset WEB04C</button>
              <button id="dbg-dof-reset-4d-btn" class="btn btn--small" type="button">Reset WEB04D Focus</button>
            </div>
            <div id="dbg-focus-readout" class="telemetry-note">
              Optical focus: ${focusSnap.opticalAxisFocusDepthM.toFixed(4)}m (eucl ${focusSnap.euclideanDistanceM.toFixed(4)}m)
            </div>
          </div>
        </details>

        <details class="debug-section">
          <summary>Ambient Occlusion &amp; Contact Shadows</summary>
          <div class="debug-section-content">
            <select id="dbg-ao-preset-select">
              ${aoPresetList
                .map(
                  (p) =>
                    `<option value="${p.id}" ${p.id === aoState.presetId ? 'selected' : ''}>${this.escapeHtml(p.label)}</option>`,
                )
                .join('')}
            </select>
            <div class="btn-row">
              <button id="dbg-ao-toggle-btn" class="btn btn--small ${aoState.enabled ? 'btn--active' : ''}" type="button">AO: ${aoState.enabled ? 'ON' : 'OFF'}</button>
              <button id="dbg-ao-halfres-btn" class="btn btn--small ${aoState.halfResolution ? 'btn--active' : ''}" type="button">Half-Res: ${aoState.halfResolution ? 'ON' : 'OFF'}</button>
              <button id="dbg-ao-contact-btn" class="btn btn--small ${aoState.contactShadowsEnabled ? 'btn--active' : ''}" type="button">Contact: ${aoState.contactShadowsEnabled ? 'ON' : 'OFF'}</button>
              <button id="dbg-ao-only-btn" class="btn btn--small ${aoState.debugView === 'ao-only' ? 'btn--active' : ''}" type="button">AO-Only: ${aoState.debugView === 'ao-only' ? 'ON' : 'OFF'}</button>
            </div>
            ${this.sliderHtml('dbg-ao-intensity', 'AO Intensity', aoState.intensity, 0, 1.4, 0.02)}
            ${this.sliderHtml('dbg-ao-radius', 'AO Radius (m)', aoState.radius, 0.04, 0.45, 0.01)}
            ${this.sliderHtml('dbg-ao-falloff', 'Distance Falloff', aoState.distanceFallOff, 0.2, 2.0, 0.05)}
            ${this.sliderHtml('dbg-ao-contact-str', 'Contact Strength', aoState.contactStrength, 0, 1.0, 0.02)}
            <div class="control-row">
              <span class="control-label">Sampling Quality</span>
              <select id="dbg-ao-samples">
                ${([8, 12, 16, 24] as const)
                  .map(
                    (s) =>
                      `<option value="${s}" ${aoState.samples === s ? 'selected' : ''}>${s} samples (GTAO)</option>`,
                  )
                  .join('')}
              </select>
            </div>
            <div class="btn-row">
              <button id="dbg-ao-reset-4b-btn" class="btn btn--small" type="button">Reset WEB04B</button>
              <button id="dbg-ao-reset-4c-btn" class="btn btn--small btn--active" type="button">Reset WEB04C</button>
              <button id="dbg-ao-export-btn" class="btn btn--small" type="button">Export AO JSON</button>
            </div>
          </div>
        </details>

        <details class="debug-section">
          <summary>Lighting Presets &amp; Export</summary>
          <div class="debug-section-content">
            <select id="dbg-preset-select">
              ${presetList
                .map(
                  (p) =>
                    `<option value="${p.id}" ${p.id === lightState.presetId ? 'selected' : ''}>${this.escapeHtml(p.label)}</option>`,
                )
                .join('')}
            </select>
            <div class="btn-row">
              <button id="dbg-reset-web03-btn" class="btn btn--small" type="button">Reset WEB03</button>
              <button id="dbg-reset-web04a-btn" class="btn btn--small btn--active" type="button">Reset WEB04A</button>
              <button id="dbg-export-lighting-btn" class="btn btn--small" type="button">Export JSON</button>
            </div>
            <div id="dbg-export-status" class="telemetry-note">Active preset: ${this.escapeHtml(lightState.presetId)}</div>
          </div>
        </details>

        <details class="debug-section" open>
          <summary>Quality &amp; Camera</summary>
          <div class="debug-section-content">
            <div class="btn-row" id="dbg-quality-row">
              ${Object.values(QUALITY_PRESETS).map(({ tier, label }) =>
                `<button class="btn btn--small" data-tier="${tier}" type="button">${label}</button>`).join('')}
              <button id="dbg-aspect-btn" class="btn btn--small" type="button">16:9 Lock: OFF</button>
            </div>
            <div class="telemetry-note">Device-pixel output locked across quality presets. Adaptive resolution off.</div>
            <div id="dbg-ratio-status" class="telemetry-note"></div>
            <div class="btn-row">
              <label><input id="dbg-cache-shadows" type="checkbox"> Reuse shadow maps</label>
              <label><input id="dbg-environment" type="checkbox" checked> HDR reflections</label>
            </div>
            <div class="btn-row">
              <button id="dbg-reference-reset" class="btn btn--small" type="button">Reset to WEB04E</button>
              <button id="dbg-optimized-reset" class="btn btn--small" type="button">Reset to Optimized Cinematic</button>
              <button id="dbg-web05-reset" class="btn btn--small" type="button">WEB05 Effects at Native</button>
              <button id="dbg-static-bench" class="btn btn--small" type="button">Benchmark Static</button>
            </div>
            <div class="control-row">
              <label class="control-label" for="dbg-motion-scenario">Diagnostic motion</label>
              <select id="dbg-motion-scenario">
                ${Object.entries(MOTION_SCENARIOS).map(([value, label]) =>
                  `<option value="${value}"${value === 'combined' ? ' selected' : ''}>${label}</option>`).join('')}
              </select>
              <button id="dbg-motion-bench" class="btn btn--small" type="button">Benchmark Motion</button>
            </div>
            <div id="dbg-benchmark-result" class="telemetry-note" role="status"></div>
            <div class="btn-row">
              <button id="dbg-cam-mode-btn" class="btn btn--small" type="button">Inspect Camera: OFF</button>
              <button id="dbg-cam-reset-btn" class="btn btn--small" type="button">Reset Hero Camera</button>
            </div>
            <div class="telemetry-note">
              Hero: ${camVer.cameraName} | FOV ${camVer.vfovDeg16x9.toFixed(2)}° | Pos (${camVer.positionThreeJs.map((n) => n.toFixed(3)).join(', ')})
            </div>
          </div>
        </details>

        <details class="debug-section" open>
          <summary>Lighting &amp; Exposure</summary>
          <div class="debug-section-content">
            ${this.sliderHtml('dbg-exposure', 'Exposure', lightState.exposure, 0.35, 1.5, 0.01)}
            ${this.sliderHtml('dbg-env-int', 'Environment Intensity', lightState.environmentIntensity, 0, 1.4, 0.01)}
            ${this.sliderHtml('dbg-sun-int', 'Sunlight Intensity', lightState.sunIntensity, 0, 14, 0.1)}
            <div class="control-inline">
              <span class="control-label">Sunlight Color</span>
              <input id="dbg-sun-color" type="color" value="${lightState.sunColor}" />
            </div>
            ${this.sliderHtml('dbg-wb-int', 'Warm Window Bounce', lightState.windowBounceIntensity, 0, 14, 0.1)}
            <div class="control-inline">
              <span class="control-label">Window Bounce Color</span>
              <input id="dbg-wb-color" type="color" value="${lightState.windowBounceColor}" />
            </div>
            ${this.sliderHtml('dbg-ambient-int', 'Ambient Fill (Hemi)', lightState.ambientFillIntensity, 0, 1.0, 0.005)}
            ${this.sliderHtml('dbg-front-int', 'Front-Left Fill', lightState.frontFillIntensity, 0, 3.0, 0.05)}
            ${this.sliderHtml('dbg-desk-bounce-int', 'Desk Bounce Fill', lightState.deskBounceIntensity, 0, 3.0, 0.05)}
            ${this.sliderHtml('dbg-lamp-int', 'Desk Lamp Intensity', lightState.deskLampIntensity, 0, 14, 0.1)}
            ${this.sliderHtml('dbg-mini-lamp-int', 'Pegboard Mini Lamp', lightState.pegboardLampIntensity, 0, 2.0, 0.02)}
            <div class="control-inline">
              <span class="control-label">Monitor Light Bar (Resting OFF)</span>
              <button id="dbg-lightbar-btn" class="btn btn--small" type="button">OFF</button>
            </div>
          </div>
        </details>

        <details class="debug-section">
          <summary>Shadows &amp; Window Mask</summary>
          <div class="debug-section-content">
            <div class="btn-row">
              <button id="dbg-shadows-btn" class="btn btn--small btn--active" type="button">Shadows: ON</button>
              <button id="dbg-mask-btn" class="btn btn--small btn--active" type="button">Window Mask: ON</button>
              <button id="dbg-mask-vis-btn" class="btn btn--small" type="button">Mask Wireframe: OFF</button>
            </div>
            <div class="control-row">
              <span class="control-label">Shadow Filtering</span>
              <select id="dbg-shadow-filter">
                <option value="pcf" ${lightState.shadowFilterMode === 'pcf' ? 'selected' : ''}>PCFShadowMap (Vogel-IGN)</option>
                <option value="vsm" ${lightState.shadowFilterMode === 'vsm' ? 'selected' : ''}>VSMShadowMap (Variance Blur)</option>
              </select>
            </div>
            ${this.sliderHtml('dbg-shadow-bias', 'Sun Shadow Bias', lightState.sunShadowBias, -0.0015, 0.0004, 0.00002)}
            ${this.sliderHtml('dbg-shadow-nbias', 'Sun Normal Bias', lightState.sunShadowNormalBias, 0, 0.04, 0.001)}
            ${this.sliderHtml('dbg-shadow-rad', 'Sun Shadow Softness', lightState.sunShadowRadius, 0, 8, 0.1)}
            ${this.sliderHtml('dbg-wb-rad', 'Bounce Shadow Softness', lightState.windowBounceShadowRadius, 0, 10, 0.1)}
            ${this.sliderHtml('dbg-lamp-rad', 'Desk Lamp Softness', lightState.deskLampShadowRadius, 0, 10, 0.1)}
            ${this.sliderHtml('dbg-uw-sun-atten', 'Upper Wall Flag (Sun)', lightState.upperWallSunAttenuation, 0, 1, 0.05)}
            ${this.sliderHtml('dbg-uw-bounce-atten', 'Upper Wall Flag (Bounce)', lightState.upperWallBounceAttenuation, 0, 1, 0.05)}
          </div>
        </details>

        <details class="debug-section">
          <summary>Object Movement Test</summary>
          <div class="debug-section-content">
            <select id="dbg-obj-select">
              ${TEST_OBJECT_CONTROLLERS.map(
                (item) => `<option value="${item.id}">${item.label} (${item.id})</option>`,
              ).join('')}
            </select>
            ${this.sliderHtml('dbg-obj-lift', 'Lift Offset (m)', 0, -0.05, 0.28, 0.005)}
            ${this.sliderHtml('dbg-obj-rot', 'Rotation Offset (°)', 0, -45, 45, 1)}
            <div class="btn-row">
              <button id="dbg-obj-nudge-btn" class="btn btn--small" type="button">Apply Sample Lift/Rot</button>
              <button id="dbg-obj-reset-one-btn" class="btn btn--small" type="button">Restore Selected</button>
              <button id="dbg-obj-reset-all-btn" class="btn btn--small" type="button">Reset All Objects</button>
            </div>
            <div id="dbg-obj-status" class="telemetry-note">All 70 controllers at exact resting transform.</div>
          </div>
        </details>

        <details class="debug-section" open>
          <summary>Material Refinement &amp; Inspection</summary>
          <div class="debug-section-content">
            <select id="dbg-mat-preset-select">
              <option value="web04a-baseline">WEB04A Baseline (No WEB04B Overrides)</option>
              <option value="batch-a">Batch A — Keyboard, Mouse, Desktop, Mat</option>
              <option value="batch-ab">Batch A + B (+ Monitor &amp; Laptop Screens)</option>
              <option value="batch-abc">Batch A + B + C (+ Goku, Cars, Metals)</option>
              <option value="web04b-candidate">WEB04B Candidate (All Batches A–D)</option>
              <option value="web04d-candidate">WEB04D Candidate (Framed Artwork)</option>
            </select>
            <div class="btn-row">
              <button id="dbg-mat-reset-4a-btn" class="btn btn--small" type="button">Reset WEB04A</button>
              <button id="dbg-mat-reset-4b-btn" class="btn btn--small btn--active" type="button">Reset WEB04B</button>
              <button id="dbg-mat-export-btn" class="btn btn--small" type="button">Export JSON</button>
            </div>
            <div class="control-inline">
              <span class="control-label">Lightweight Glass Override</span>
              <button id="dbg-glass-btn" class="btn btn--small" type="button">Auto</button>
            </div>
            <select id="dbg-mat-select">
              ${matNames.map((n) => `<option value="${this.escapeHtml(n)}">${this.escapeHtml(n)}</option>`).join('')}
            </select>
            ${this.sliderHtml('dbg-mat-rough', 'Roughness', 0.5, 0, 1, 0.01)}
            ${this.sliderHtml('dbg-mat-metal', 'Metalness', 0, 0, 1, 0.01)}
            ${this.sliderHtml('dbg-mat-env', 'Env Reflection', 1.0, 0, 2.0, 0.02)}
            ${this.sliderHtml('dbg-mat-norm', 'Normal Strength', 1.0, 0, 1.5, 0.02)}
            ${this.sliderHtml('dbg-mat-emissive', 'Emissive Intensity', 0, 0, 3.0, 0.02)}
            ${this.sliderHtml('dbg-mat-coat', 'Clearcoat', 0, 0, 1.0, 0.01)}
            ${this.sliderHtml('dbg-mat-sheen', 'Sheen', 0, 0, 1.0, 0.01)}
            <div class="btn-row">
              <button id="dbg-mat-reset-one-btn" class="btn btn--small" type="button">Reset Selected Material</button>
            </div>
            <div id="dbg-mat-readout" class="material-readout"></div>
          </div>
        </details>
      </div>
    `;

    this.elFps = this.root.querySelector('#dbg-fps')!;
    this.elFrameTime = this.root.querySelector('#dbg-frametime')!;
    this.elGpuTime = this.root.querySelector('#dbg-gputime')!;
    this.elDrawCalls = this.root.querySelector('#dbg-drawcalls')!;
    this.elTriangles = this.root.querySelector('#dbg-triangles')!;
    this.elTextures = this.root.querySelector('#dbg-textures')!;
    this.elLoadTime = this.root.querySelector('#dbg-loadtime')!;
    this.elControllers = this.root.querySelector('#dbg-controllers')!;
    this.elResolution = this.root.querySelector('#dbg-resolution')!;
    this.elMatReadout = this.root.querySelector('#dbg-mat-readout')!;
    this.elObjStatus = this.root.querySelector('#dbg-obj-status')!;
    this.elExportStatus = this.root.querySelector('#dbg-export-status')!;
    this.elFocusReadout = this.root.querySelector('#dbg-focus-readout')!;

    this.bindEvents();
    this.syncVisualControlsFromState();
    this.updateMaterialReadout(matNames[0] ?? '');
  }

  private sliderHtml(
    id: string,
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
  ): string {
    const digits = step < 0.001 ? 5 : step < 0.01 ? 3 : step < 0.08 ? 2 : 1;
    return `
      <div class="control-row">
        <div class="control-label">
          <span>${label}</span>
          <span id="${id}-val" class="control-value">${value.toFixed(digits)}</span>
        </div>
        <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
      </div>
    `;
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private setSliderDisplay(id: string, value: number, digits: number): void {
    const input = this.root.querySelector<HTMLInputElement>(`#${id}`);
    const valEl = this.root.querySelector<HTMLElement>(`#${id}-val`);
    if (input) input.value = String(value);
    if (valEl) valEl.textContent = value.toFixed(digits);
  }

  private syncControlsFromLightingState(): void {
    const s = this.deps.lightingManager.getState();
    const presetSelect = this.root.querySelector<HTMLSelectElement>('#dbg-preset-select');
    if (presetSelect) presetSelect.value = s.presetId;

    this.setSliderDisplay('dbg-exposure', s.exposure, 2);
    this.setSliderDisplay('dbg-env-int', s.environmentIntensity, 2);
    this.setSliderDisplay('dbg-sun-int', s.sunIntensity, 1);
    this.setSliderDisplay('dbg-wb-int', s.windowBounceIntensity, 1);
    this.setSliderDisplay('dbg-ambient-int', s.ambientFillIntensity, 3);
    this.setSliderDisplay('dbg-front-int', s.frontFillIntensity, 2);
    this.setSliderDisplay('dbg-desk-bounce-int', s.deskBounceIntensity, 2);
    this.setSliderDisplay('dbg-lamp-int', s.deskLampIntensity, 1);
    this.setSliderDisplay('dbg-mini-lamp-int', s.pegboardLampIntensity, 2);
    this.setSliderDisplay('dbg-shadow-bias', s.sunShadowBias, 5);
    this.setSliderDisplay('dbg-shadow-nbias', s.sunShadowNormalBias, 3);
    this.setSliderDisplay('dbg-shadow-rad', s.sunShadowRadius, 1);
    this.setSliderDisplay('dbg-wb-rad', s.windowBounceShadowRadius, 1);
    this.setSliderDisplay('dbg-lamp-rad', s.deskLampShadowRadius, 1);
    this.setSliderDisplay('dbg-uw-sun-atten', s.upperWallSunAttenuation, 2);
    this.setSliderDisplay('dbg-uw-bounce-atten', s.upperWallBounceAttenuation, 2);

    const sunColor = this.root.querySelector<HTMLInputElement>('#dbg-sun-color');
    if (sunColor) sunColor.value = s.sunColor;
    const wbColor = this.root.querySelector<HTMLInputElement>('#dbg-wb-color');
    if (wbColor) wbColor.value = s.windowBounceColor;
    const filterSel = this.root.querySelector<HTMLSelectElement>('#dbg-shadow-filter');
    if (filterSel) filterSel.value = s.shadowFilterMode;

    this.elExportStatus.textContent = `Active preset: ${s.presetId}`;
  }

  private bindSlider(
    id: string,
    digits: number,
    onChange: (value: number) => void,
  ): HTMLInputElement {
    const input = this.root.querySelector<HTMLInputElement>(`#${id}`)!;
    const valEl = this.root.querySelector<HTMLElement>(`#${id}-val`)!;
    input.addEventListener('input', () => {
      const num = parseFloat(input.value);
      valEl.textContent = num.toFixed(digits);
      onChange(num);
    });
    return input;
  }

  private syncAoControlsFromState(): void {
    const ao = this.deps.postProcessingManager.getConfig();
    const presetSel = this.root.querySelector<HTMLSelectElement>('#dbg-ao-preset-select');
    if (presetSel) presetSel.value = ao.presetId;

    const toggleBtn = this.root.querySelector<HTMLButtonElement>('#dbg-ao-toggle-btn');
    if (toggleBtn) {
      toggleBtn.textContent = `AO: ${ao.enabled ? 'ON' : 'OFF'}`;
      toggleBtn.classList.toggle('btn--active', ao.enabled);
    }
    const halfBtn = this.root.querySelector<HTMLButtonElement>('#dbg-ao-halfres-btn');
    if (halfBtn) {
      halfBtn.textContent = `Half-Res: ${ao.halfResolution ? 'ON' : 'OFF'}`;
      halfBtn.classList.toggle('btn--active', ao.halfResolution);
    }
    const contactBtn = this.root.querySelector<HTMLButtonElement>('#dbg-ao-contact-btn');
    if (contactBtn) {
      contactBtn.textContent = `Contact: ${ao.contactShadowsEnabled ? 'ON' : 'OFF'}`;
      contactBtn.classList.toggle('btn--active', ao.contactShadowsEnabled);
    }
    const onlyBtn = this.root.querySelector<HTMLButtonElement>('#dbg-ao-only-btn');
    if (onlyBtn) {
      const isOnly = ao.debugView === 'ao-only';
      onlyBtn.textContent = `AO-Only: ${isOnly ? 'ON' : 'OFF'}`;
      onlyBtn.classList.toggle('btn--active', isOnly);
    }
    const samplesSel = this.root.querySelector<HTMLSelectElement>('#dbg-ao-samples');
    if (samplesSel) samplesSel.value = String(ao.samples);

    this.setSliderDisplay('dbg-ao-intensity', ao.intensity, 2);
    this.setSliderDisplay('dbg-ao-radius', ao.radius, 2);
    this.setSliderDisplay('dbg-ao-falloff', ao.distanceFallOff, 2);
    this.setSliderDisplay('dbg-ao-contact-str', ao.contactStrength, 2);
    this.syncVisualAAStatus();
  }

  private syncDofControlsFromState(): void {
    const dof = this.deps.postProcessingManager.getDofConfig();
    const snap = this.deps.postProcessingManager.getFocusSnapshot();

    const presetSel = this.root.querySelector<HTMLSelectElement>('#dbg-dof-preset-select');
    if (presetSel) presetSel.value = dof.presetId;

    const toggleBtn = this.root.querySelector<HTMLButtonElement>('#dbg-dof-toggle-btn');
    if (toggleBtn) {
      toggleBtn.textContent = `DOF: ${dof.enabled ? 'ON' : 'OFF'}`;
      toggleBtn.classList.toggle('btn--active', dof.enabled);
      toggleBtn.disabled = this.deps.qualityManager.getTier() === 'low';
    }

    const autoBtn = this.root.querySelector<HTMLButtonElement>('#dbg-dof-autofocus-btn');
    if (autoBtn) {
      autoBtn.textContent = `Auto Focus: ${dof.autoFocus ? 'ON' : 'OFF'}`;
      autoBtn.classList.toggle('btn--active', dof.autoFocus);
    }

    const depthBtn = this.root.querySelector<HTMLButtonElement>('#dbg-dof-depth-btn');
    if (depthBtn) {
      depthBtn.classList.toggle('btn--active', dof.debugView === 'depth');
    }

    const planeBtn = this.root.querySelector<HTMLButtonElement>('#dbg-dof-focusplane-btn');
    if (planeBtn) {
      planeBtn.classList.toggle('btn--active', dof.debugView === 'focus-plane');
    }

    const targetSel = this.root.querySelector<HTMLSelectElement>('#dbg-dof-target-select');
    if (targetSel) targetSel.value = dof.focusTargetId;

    this.setSliderDisplay('dbg-dof-focus-dist', dof.autoFocus ? snap.smoothedFocusDepthM : dof.manualFocusDistanceM, 3);
    this.setSliderDisplay('dbg-dof-fstop', dof.fStop, 1);
    this.setSliderDisplay('dbg-dof-maxblur', dof.maxBlurPx, 1);
    this.setSliderDisplay('dbg-dof-fgscale', dof.foregroundBlurScale, 2);
    this.setSliderDisplay('dbg-dof-bgscale', dof.backgroundBlurScale, 2);
    this.syncVisualAAStatus();
  }

  private syncVisualAAStatus(): void {
    const state = this.deps.postProcessingManager.getVisualConfig();
    this.root.querySelector('#dbg-visual-aa-state')!.textContent =
      `HDR MSAA ${state.activeMsaaSamples ? `${state.activeMsaaSamples}×` : 'off'} · FXAA ${state.fxaa ? 'on' : 'off'} · Edge AA ${state.activeEdgeStrength ? state.activeEdgeStrength.toFixed(2) : 'off'}`;
  }

  private syncVisualControlsFromState(): void {
    const state = this.deps.postProcessingManager.getVisualConfig();
    this.root.querySelector<HTMLSelectElement>('#dbg-visual-preset')!.value = state.presetId;
    this.root.querySelector<HTMLSelectElement>('#dbg-visual-msaa')!.value = state.fxaa ? 'fxaa' : String(state.msaaSamples);
    const toggle = this.root.querySelector<HTMLButtonElement>('#dbg-grade-toggle')!;
    toggle.setAttribute('aria-pressed', String(state.gradeEnabled));
    toggle.classList.toggle('btn--active', state.gradeEnabled);
    toggle.textContent = `Color Grade ${state.gradeEnabled ? 'On' : 'Off'}`;
    for (const { key } of VISUAL_SLIDERS) this.setSliderDisplay(`dbg-visual-${key}`, state[key], 3);
    this.syncVisualAAStatus();
  }

  private bindEvents(): void {
    const collapseBtn = this.root.querySelector<HTMLButtonElement>('#dbg-collapse-btn')!;
    collapseBtn.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.root.classList.toggle('collapsed', this.collapsed);
      collapseBtn.textContent = this.collapsed ? 'Expand' : 'Collapse';
    });

    const post = this.deps.postProcessingManager;
    const visualPreset = this.root.querySelector<HTMLSelectElement>('#dbg-visual-preset')!;
    visualPreset.addEventListener('change', () => {
      post.applyVisualPreset(visualPreset.value as VisualPresetId);
      this.syncVisualControlsFromState();
      this.syncDofControlsFromState();
    });
    this.root.querySelector('#dbg-grade-toggle')!.addEventListener('click', () => {
      post.updateVisualConfig({ gradeEnabled: !post.getVisualConfig().gradeEnabled });
      this.syncVisualControlsFromState();
    });
    for (const { key } of VISUAL_SLIDERS) {
      this.bindSlider(`dbg-visual-${key}`, 3, value => {
        post.updateVisualConfig({ [key]: value });
        if (key === 'edgeStrength') this.syncVisualAAStatus();
      });
    }
    const msaa = this.root.querySelector<HTMLSelectElement>('#dbg-visual-msaa')!;
    msaa.addEventListener('change', () => {
      const fxaa = msaa.value === 'fxaa';
      post.updateVisualConfig({ msaaSamples: fxaa ? 0 : Number(msaa.value) as HdrMsaaSamples, fxaa, edgeStrength: 0 });
      this.syncVisualControlsFromState();
    });
    const resetVisual = (preset: VisualPresetId) => {
      post.resetVisualPreset(preset);
      this.syncVisualControlsFromState();
      this.syncAoControlsFromState();
      this.syncDofControlsFromState();
    };
    this.root.querySelector('#dbg-visual-reset-4d')!.addEventListener('click', () => resetVisual('web04d-baseline'));
    this.root.querySelector('#dbg-visual-reset-4e')!.addEventListener('click', () => resetVisual('web04e-final'));

    // Depth of Field & Dynamic Focus controls (WEB04D)
    const dofPresetSel = this.root.querySelector<HTMLSelectElement>('#dbg-dof-preset-select')!;
    dofPresetSel.addEventListener('change', () => {
      this.deps.postProcessingManager.applyDofPreset(dofPresetSel.value as DofPresetId);
      this.syncDofControlsFromState();
    });

    this.root.querySelector('#dbg-dof-toggle-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getDofConfig().enabled;
      this.deps.postProcessingManager.setDofEnabled(!cur);
      this.syncDofControlsFromState();
    });

    this.root.querySelector('#dbg-dof-autofocus-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getDofConfig().autoFocus;
      this.deps.postProcessingManager.setDofAutoFocus(!cur);
      this.syncDofControlsFromState();
    });

    this.root.querySelector('#dbg-dof-depth-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getDofConfig().debugView;
      this.deps.postProcessingManager.setDofDebugView(cur === 'depth' ? 'final' : 'depth');
      this.syncDofControlsFromState();
    });

    this.root.querySelector('#dbg-dof-focusplane-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getDofConfig().debugView;
      this.deps.postProcessingManager.setDofDebugView(
        cur === 'focus-plane' ? 'final' : 'focus-plane',
      );
      this.syncDofControlsFromState();
    });

    const dofTargetSel = this.root.querySelector<HTMLSelectElement>('#dbg-dof-target-select')!;
    dofTargetSel.addEventListener('change', () => {
      this.deps.postProcessingManager.setDofAutoFocus(true);
      this.deps.postProcessingManager.setDofFocusTarget(dofTargetSel.value, false);
      this.syncDofControlsFromState();
    });

    this.bindSlider('dbg-dof-focus-dist', 3, (v) => {
      this.deps.postProcessingManager.setDofManualFocusDistance(v);
      this.syncDofControlsFromState();
    });
    this.bindSlider('dbg-dof-fstop', 1, (v) => this.deps.postProcessingManager.setDofFStop(v));
    this.bindSlider('dbg-dof-maxblur', 1, (v) =>
      this.deps.postProcessingManager.setDofMaxBlurPx(v),
    );
    this.bindSlider('dbg-dof-fgscale', 2, (v) =>
      this.deps.postProcessingManager.setDofForegroundScale(v),
    );
    this.bindSlider('dbg-dof-bgscale', 2, (v) =>
      this.deps.postProcessingManager.setDofBackgroundScale(v),
    );

    this.root.querySelector('#dbg-dof-reset-4c-btn')!.addEventListener('click', () => {
      this.deps.postProcessingManager.resetPostProcessing('web04c-baseline');
      this.syncAoControlsFromState();
      this.syncDofControlsFromState();
    });

    this.root.querySelector('#dbg-dof-reset-4d-btn')!.addEventListener('click', () => {
      this.deps.postProcessingManager.resetPostProcessing('web04d-candidate');
      this.syncAoControlsFromState();
      this.syncDofControlsFromState();
    });

    this.root.querySelector('#dbg-post-export-btn')!.addEventListener('click', async () => {
      const json = JSON.stringify({
        ...post.exportConfig(),
        qualityPresets: QUALITY_PRESETS,
        qualityAoDefaults: QUALITY_AO_DEFAULTS,
        qualityDofDefaults: QUALITY_DOF_DEFAULTS,
        adaptiveQuality: false,
        activeQuality: this.deps.qualityManager.getPresetConfig(),
        instancing: this.deps.getInstancingStats(),
        camera: this.deps.cameraManager.verification,
        renderer: this.deps.rendererManager.getMetrics(),
        lighting: this.deps.lightingManager.getState(),
        materials: this.deps.materialManager.exportMaterialOverrides(),
      }, null, 2);
      try {
        await navigator.clipboard.writeText(json);
      } catch {
        // Ignore clipboard errors in headless/unfocused contexts
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'web05c-rendering-config.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    // Ambient Occlusion & Contact Shadows controls
    const aoPresetSel = this.root.querySelector<HTMLSelectElement>('#dbg-ao-preset-select')!;
    aoPresetSel.addEventListener('change', () => {
      this.deps.postProcessingManager.applyPreset(aoPresetSel.value as AoPresetId);
      this.syncAoControlsFromState();
    });

    this.root.querySelector('#dbg-ao-toggle-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getConfig().enabled;
      this.deps.postProcessingManager.setEnabled(!cur);
      this.syncAoControlsFromState();
    });

    this.root.querySelector('#dbg-ao-halfres-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getConfig().halfResolution;
      this.deps.postProcessingManager.setHalfResolution(!cur);
      this.syncAoControlsFromState();
    });

    this.root.querySelector('#dbg-ao-contact-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getConfig().contactShadowsEnabled;
      this.deps.postProcessingManager.setContactShadowsEnabled(!cur);
      this.syncAoControlsFromState();
    });

    this.root.querySelector('#dbg-ao-only-btn')!.addEventListener('click', () => {
      const cur = this.deps.postProcessingManager.getConfig().debugView;
      this.deps.postProcessingManager.setDebugView(cur === 'ao-only' ? 'final' : 'ao-only');
      this.syncAoControlsFromState();
    });

    this.bindSlider('dbg-ao-intensity', 2, (v) => this.deps.postProcessingManager.setIntensity(v));
    this.bindSlider('dbg-ao-radius', 2, (v) => this.deps.postProcessingManager.setRadius(v));
    this.bindSlider('dbg-ao-falloff', 2, (v) =>
      this.deps.postProcessingManager.setDistanceFallOff(v),
    );
    this.bindSlider('dbg-ao-contact-str', 2, (v) =>
      this.deps.postProcessingManager.setContactStrength(v),
    );

    const aoSamplesSel = this.root.querySelector<HTMLSelectElement>('#dbg-ao-samples')!;
    aoSamplesSel.addEventListener('change', () => {
      this.deps.postProcessingManager.setSamples(
        parseInt(aoSamplesSel.value, 10) as AoSamplingQuality,
      );
    });

    this.root.querySelector('#dbg-ao-reset-4b-btn')!.addEventListener('click', () => {
      this.deps.postProcessingManager.applyPreset('web04b-baseline');
      this.deps.postProcessingManager.setDebugView('final');
      this.syncAoControlsFromState();
    });

    this.root.querySelector('#dbg-ao-reset-4c-btn')!.addEventListener('click', () => {
      this.deps.postProcessingManager.applyPreset('web04c-candidate');
      this.deps.postProcessingManager.setDebugView('final');
      this.syncAoControlsFromState();
    });

    this.root.querySelector('#dbg-ao-export-btn')!.addEventListener('click', async () => {
      const json = JSON.stringify(this.deps.postProcessingManager.exportConfig(), null, 2);
      try {
        await navigator.clipboard.writeText(json);
      } catch {
        // Ignore clipboard errors in unfocused/headless contexts
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'web04c-ao-config.json';
      a.click();
      URL.revokeObjectURL(url);
      console.info('[WEB04C Exported AO Config]', json);
    });

    // Presets, reset & export
    const presetSelect = this.root.querySelector<HTMLSelectElement>('#dbg-preset-select')!;
    presetSelect.addEventListener('change', () => {
      this.deps.lightingManager.applyPreset(presetSelect.value as LightingPresetId);
      this.syncControlsFromLightingState();
    });

    this.root.querySelector('#dbg-reset-web03-btn')!.addEventListener('click', () => {
      this.deps.lightingManager.applyPreset('web03-baseline');
      this.syncControlsFromLightingState();
    });

    this.root.querySelector('#dbg-reset-web04a-btn')!.addEventListener('click', () => {
      this.deps.lightingManager.applyPreset('web04a-candidate');
      this.syncControlsFromLightingState();
    });

    this.root.querySelector('#dbg-export-lighting-btn')!.addEventListener('click', async () => {
      const json = JSON.stringify(this.deps.lightingManager.exportConfig(), null, 2);
      try {
        await navigator.clipboard.writeText(json);
        this.elExportStatus.textContent = 'Exported lighting JSON copied to clipboard & logged.';
      } catch {
        this.elExportStatus.textContent = 'Exported lighting JSON logged to DevTools console.';
      }
      // Trigger file download as well for easy saving
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'web04a-lighting-config.json';
      a.click();
      URL.revokeObjectURL(url);
      console.info('[WEB04A Exported Lighting Config]', json);
    });

    // Quality presets
    const qualityRow = this.root.querySelector<HTMLElement>('#dbg-quality-row')!;
    const tierButtons = qualityRow.querySelectorAll<HTMLButtonElement>('button[data-tier]');
    const referenceReset = this.root.querySelector<HTMLButtonElement>('#dbg-reference-reset')!;
    const optimizedReset = this.root.querySelector<HTMLButtonElement>('#dbg-optimized-reset')!;
    const web05Reset = this.root.querySelector<HTMLButtonElement>('#dbg-web05-reset')!;
    const ratioStatus = this.root.querySelector<HTMLElement>('#dbg-ratio-status')!;
    const cacheShadows = this.root.querySelector<HTMLInputElement>('#dbg-cache-shadows')!;
    const environment = this.root.querySelector<HTMLInputElement>('#dbg-environment')!;
    const shadows = this.deps.rendererManager.renderer.shadowMap;
    const refreshQuality = () => {
      const quality = this.deps.qualityManager;
      ratioStatus.textContent = quality.isWeb05Reference() ? 'WEB05 Balanced effects at device-pixel resolution' : '';
      cacheShadows.checked = !shadows.autoUpdate;
      tierButtons.forEach(button => button.classList.toggle('btn--active', button.dataset.tier === quality.getTier()));
      this.syncAoControlsFromState();
      this.syncDofControlsFromState();
      this.syncVisualControlsFromState();
      this.refreshSelectedMaterial();
    };
    cacheShadows.addEventListener('change', () => {
      shadows.autoUpdate = !cacheShadows.checked;
      shadows.needsUpdate = true;
    });
    environment.addEventListener('change', () => this.deps.lightingManager.setEnvironmentEnabled(environment.checked));
    this.unsubscribeQuality = this.deps.qualityManager.onChange(refreshQuality);
    refreshQuality();
    tierButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.tier as QualityTier;
        this.deps.qualityManager.setTier(tier);
      });
    });
    const restoreReference = (tier: 'ultra' | 'high' | 'web05') => {
      if (tier === 'web05') {
        this.deps.qualityManager.useWeb05Reference();
      } else {
        this.deps.qualityManager.setTier(tier);
      }
      this.deps.lightingManager.setShadowsEnabled(true);
      this.deps.lightingManager.applyPreset(ACTIVE_DEFAULT_PRESET_ID);
      this.deps.lightingManager.setMonitorLightBar(false);
      this.deps.lightingManager.setEnvironmentEnabled(true);
      environment.checked = true;
      this.deps.materialManager.setForceLightweightTransmission(false);
      this.deps.materialManager.applyMaterialPreset(ACTIVE_DEFAULT_MATERIAL_PRESET);
      this.deps.cameraManager.resetToHeroCamera();
      this.deps.postProcessingManager.resetVisualPreset('web04e-final');
      this.syncControlsFromLightingState();
      refreshQuality();
    };
    referenceReset.addEventListener('click', () => restoreReference('ultra'));
    optimizedReset.addEventListener('click', () => restoreReference('high'));
    web05Reset.addEventListener('click', () => restoreReference('web05'));
    const staticBenchmark = this.root.querySelector<HTMLButtonElement>('#dbg-static-bench')!;
    const motionBenchmark = this.root.querySelector<HTMLButtonElement>('#dbg-motion-bench')!;
    const motionScenario = this.root.querySelector<HTMLSelectElement>('#dbg-motion-scenario')!;
    const benchmarkResult = this.root.querySelector<HTMLElement>('#dbg-benchmark-result')!;
    const benchmarkControls = [staticBenchmark, motionBenchmark, motionScenario, referenceReset, optimizedReset, web05Reset, ...tierButtons];
    const runBenchmark = async (mode: RenderingBenchmarkMode) => {
      benchmarkControls.forEach(control => { control.disabled = true; });
      benchmarkResult.textContent = mode === 'static' ? 'Measuring static rendering…' : `Measuring ${MOTION_SCENARIOS[mode]}…`;
      try {
        const result = await this.deps.runBenchmark(mode);
        const ms = (value: number | null) => value === null ? 'n/a' : `${value.toFixed(1)} ms`;
        benchmarkResult.textContent = result
          ? `${result.fps.toFixed(1)} FPS · median ${ms(result.medianMs)} · P95 ${ms(result.p95Ms)} · GPU ${ms(result.gpuMs)} · ${result.drawCalls.join('–')} draws · ${result.frames} frames`
          : 'Benchmark interrupted';
      } catch {
        benchmarkResult.textContent = 'Benchmark could not complete';
      } finally {
        benchmarkControls.forEach(control => { control.disabled = false; });
      }
    };
    staticBenchmark.addEventListener('click', () => void runBenchmark('static'));
    motionBenchmark.addEventListener('click', () => void runBenchmark(motionScenario.value as keyof typeof MOTION_SCENARIOS));
    const profiling = this.root.querySelector<HTMLInputElement>('#dbg-profile-stages')!;
    profiling.addEventListener('change', () => {
      this.deps.performanceMonitor.setStageProfiling(profiling.checked);
      this.root.querySelector<HTMLElement>('#dbg-stage-times')!.hidden = !profiling.checked;
    });

    // 16:9 viewport lock
    const aspectBtn = this.root.querySelector<HTMLButtonElement>('#dbg-aspect-btn')!;
    const syncAspectBtn = () => {
      const locked = this.deps.rendererManager.isAspectLocked16x9();
      aspectBtn.textContent = `16:9 Lock: ${locked ? 'ON' : 'OFF'}`;
      aspectBtn.classList.toggle('btn--active', locked);
    };
    syncAspectBtn();
    aspectBtn.addEventListener('click', () => {
      const next = !this.deps.rendererManager.isAspectLocked16x9();
      this.deps.rendererManager.setAspectLock16x9(next);
      const { aspect } = this.deps.rendererManager.resize();
      this.deps.cameraManager.updateAspect(aspect);
      this.deps.postProcessingManager.resize();
      syncAspectBtn();
    });

    // Camera inspection mode & reset
    const camModeBtn = this.root.querySelector<HTMLButtonElement>('#dbg-cam-mode-btn')!;
    const camResetBtn = this.root.querySelector<HTMLButtonElement>('#dbg-cam-reset-btn')!;
    const syncCamBtn = () => {
      const inspect = this.deps.cameraManager.getMode() === 'inspect';
      camModeBtn.textContent = `Inspect Camera: ${inspect ? 'ON' : 'OFF'}`;
      camModeBtn.classList.toggle('btn--active', inspect);
    };
    camModeBtn.addEventListener('click', () => {
      const next = this.deps.cameraManager.getMode() === 'hero' ? 'inspect' : 'hero';
      this.deps.cameraManager.setMode(next);
      syncCamBtn();
    });
    camResetBtn.addEventListener('click', () => {
      this.deps.cameraManager.resetToHeroCamera();
      syncCamBtn();
    });

    // Lighting & exposure sliders
    this.bindSlider('dbg-exposure', 2, (v) => this.deps.rendererManager.setExposure(v));
    this.bindSlider('dbg-env-int', 2, (v) => this.deps.lightingManager.setEnvironmentIntensity(v));
    this.bindSlider('dbg-sun-int', 1, (v) => this.deps.lightingManager.setSunIntensity(v));
    this.bindSlider('dbg-wb-int', 1, (v) => this.deps.lightingManager.setWindowBounceIntensity(v));
    this.bindSlider('dbg-ambient-int', 3, (v) =>
      this.deps.lightingManager.setAmbientFillIntensity(v),
    );
    this.bindSlider('dbg-front-int', 2, (v) => this.deps.lightingManager.setFrontFillIntensity(v));
    this.bindSlider('dbg-desk-bounce-int', 2, (v) =>
      this.deps.lightingManager.setDeskBounceIntensity(v),
    );
    this.bindSlider('dbg-lamp-int', 1, (v) => this.deps.lightingManager.setDeskLampIntensity(v));
    this.bindSlider('dbg-mini-lamp-int', 2, (v) =>
      this.deps.lightingManager.setPegboardLampIntensity(v),
    );

    this.root.querySelector<HTMLInputElement>('#dbg-sun-color')!.addEventListener('input', (e) => {
      this.deps.lightingManager.setSunColor((e.target as HTMLInputElement).value);
    });
    this.root.querySelector<HTMLInputElement>('#dbg-wb-color')!.addEventListener('input', (e) => {
      this.deps.lightingManager.setWindowBounceColor((e.target as HTMLInputElement).value);
    });

    // Monitor light bar toggle
    const lightBarBtn = this.root.querySelector<HTMLButtonElement>('#dbg-lightbar-btn')!;
    lightBarBtn.addEventListener('click', () => {
      const next = !this.deps.lightingManager.getState().monitorLightBarOn;
      this.deps.lightingManager.setMonitorLightBar(next);
      lightBarBtn.textContent = next ? 'ON' : 'OFF';
      lightBarBtn.classList.toggle('btn--active', next);
      this.refreshSelectedMaterial();
    });

    // Shadows, filtering & window mask diagnostics
    const shadowsBtn = this.root.querySelector<HTMLButtonElement>('#dbg-shadows-btn')!;
    shadowsBtn.addEventListener('click', () => {
      const next = !this.deps.lightingManager.getState().shadowsEnabled;
      this.deps.lightingManager.setShadowsEnabled(next);
      shadowsBtn.textContent = `Shadows: ${next ? 'ON' : 'OFF'}`;
      shadowsBtn.classList.toggle('btn--active', next);
    });

    const maskBtn = this.root.querySelector<HTMLButtonElement>('#dbg-mask-btn')!;
    maskBtn.addEventListener('click', () => {
      const next = !this.deps.lightingManager.getState().windowMaskEnabled;
      this.deps.lightingManager.setWindowMaskEnabled(next);
      maskBtn.textContent = `Window Mask: ${next ? 'ON' : 'OFF'}`;
      maskBtn.classList.toggle('btn--active', next);
    });

    const maskVisBtn = this.root.querySelector<HTMLButtonElement>('#dbg-mask-vis-btn')!;
    maskVisBtn.addEventListener('click', () => {
      const next = !this.deps.lightingManager.getState().windowMaskDiagnosticVisible;
      this.deps.lightingManager.setWindowMaskDiagnosticVisible(next);
      maskVisBtn.textContent = `Mask Wireframe: ${next ? 'ON' : 'OFF'}`;
      maskVisBtn.classList.toggle('btn--active', next);
    });

    this.root
      .querySelector<HTMLSelectElement>('#dbg-shadow-filter')!
      .addEventListener('change', (e) => {
        this.deps.lightingManager.setShadowFilterMode(
          (e.target as HTMLSelectElement).value as ShadowFilterMode,
        );
      });

    this.bindSlider('dbg-shadow-bias', 5, (v) => this.deps.lightingManager.setSunShadowBias(v));
    this.bindSlider('dbg-shadow-nbias', 3, (v) =>
      this.deps.lightingManager.setSunShadowNormalBias(v),
    );
    this.bindSlider('dbg-shadow-rad', 1, (v) => this.deps.lightingManager.setSunShadowRadius(v));
    this.bindSlider('dbg-wb-rad', 1, (v) =>
      this.deps.lightingManager.setWindowBounceShadowRadius(v),
    );
    this.bindSlider('dbg-lamp-rad', 1, (v) =>
      this.deps.lightingManager.setDeskLampShadowRadius(v),
    );
    this.bindSlider('dbg-uw-sun-atten', 2, (v) =>
      this.deps.lightingManager.setUpperWallAttenuation(v, undefined),
    );
    this.bindSlider('dbg-uw-bounce-atten', 2, (v) => {
      const curSun = this.deps.lightingManager.getState().upperWallSunAttenuation;
      this.deps.lightingManager.setUpperWallAttenuation(curSun, v);
    });

    // Object movement testing
    const objSelect = this.root.querySelector<HTMLSelectElement>('#dbg-obj-select')!;
    const liftSlider = this.bindSlider('dbg-obj-lift', 3, (v) => {
      this.activeTestLift = v;
      this.applySelectedObjectTest();
    });
    const rotSlider = this.bindSlider('dbg-obj-rot', 0, (v) => {
      this.activeTestRot = v;
      this.applySelectedObjectTest();
    });

    objSelect.addEventListener('change', () => {
      const meta =
        TEST_OBJECT_CONTROLLERS.find((x) => x.id === objSelect.value) ??
        TEST_OBJECT_CONTROLLERS[0];
      this.selectedTestCtrl = meta.id;
      this.selectedTestAxis = meta.rotAxis;
      this.activeTestLift = 0;
      this.activeTestRot = 0;
      liftSlider.value = '0';
      rotSlider.value = '0';
      this.root.querySelector('#dbg-obj-lift-val')!.textContent = '0.000';
      this.root.querySelector('#dbg-obj-rot-val')!.textContent = '0';
    });

    this.root.querySelector('#dbg-obj-nudge-btn')!.addEventListener('click', () => {
      const meta =
        TEST_OBJECT_CONTROLLERS.find((x) => x.id === this.selectedTestCtrl) ??
        TEST_OBJECT_CONTROLLERS[0];
      this.activeTestLift = meta.defaultLift;
      this.activeTestRot = meta.defaultRotDeg;
      liftSlider.value = String(meta.defaultLift);
      rotSlider.value = String(meta.defaultRotDeg);
      this.root.querySelector('#dbg-obj-lift-val')!.textContent = meta.defaultLift.toFixed(3);
      this.root.querySelector('#dbg-obj-rot-val')!.textContent = String(meta.defaultRotDeg);
      this.applySelectedObjectTest();
    });

    this.root.querySelector('#dbg-obj-reset-one-btn')!.addEventListener('click', () => {
      const res = this.deps.objectRegistry.restoreController(this.selectedTestCtrl);
      this.activeTestLift = 0;
      this.activeTestRot = 0;
      liftSlider.value = '0';
      rotSlider.value = '0';
      this.root.querySelector('#dbg-obj-lift-val')!.textContent = '0.000';
      this.root.querySelector('#dbg-obj-rot-val')!.textContent = '0';
      this.elObjStatus.textContent = `Restored ${this.selectedTestCtrl} (posDelta=${res.positionDelta.toFixed(6)}m, quatDelta=${res.quaternionDelta.toFixed(6)})`;
    });

    this.root.querySelector('#dbg-obj-reset-all-btn')!.addEventListener('click', () => {
      this.deps.objectRegistry.restoreAllControllers();
      this.activeTestLift = 0;
      this.activeTestRot = 0;
      liftSlider.value = '0';
      rotSlider.value = '0';
      this.root.querySelector('#dbg-obj-lift-val')!.textContent = '0.000';
      this.root.querySelector('#dbg-obj-rot-val')!.textContent = '0';
      this.elObjStatus.textContent = 'All 70 controllers restored to exact resting snapshot.';
    });

    // Material refinement presets, live per-material sliders, reset & export
    const matPresetSelect = this.root.querySelector<HTMLSelectElement>('#dbg-mat-preset-select')!;
    matPresetSelect.value = this.deps.materialManager.getActiveMaterialPreset();
    matPresetSelect.addEventListener('change', () => {
      const id = matPresetSelect.value as MaterialPresetId;
      if (id in MATERIAL_PRESET_BATCHES) {
        this.deps.materialManager.applyMaterialPreset(id);
        this.refreshSelectedMaterial();
      }
    });

    this.root.querySelector('#dbg-mat-reset-4a-btn')!.addEventListener('click', () => {
      this.deps.materialManager.applyMaterialPreset('web04a-baseline');
      matPresetSelect.value = 'web04a-baseline';
      this.refreshSelectedMaterial();
    });

    this.root.querySelector('#dbg-mat-reset-4b-btn')!.addEventListener('click', () => {
      this.deps.materialManager.applyMaterialPreset('web04b-candidate');
      matPresetSelect.value = 'web04b-candidate';
      this.refreshSelectedMaterial();
    });

    this.root.querySelector('#dbg-mat-export-btn')!.addEventListener('click', async () => {
      const json = JSON.stringify(this.deps.materialManager.exportMaterialOverrides(), null, 2);
      try {
        await navigator.clipboard.writeText(json);
      } catch {
        // Clipboard unavailable in headless/unfocused context
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'web04b-material-overrides.json';
      a.click();
      URL.revokeObjectURL(url);
      console.info('[WEB04B Exported Material Overrides]', json);
    });

    const matSelect = this.root.querySelector<HTMLSelectElement>('#dbg-mat-select')!;
    matSelect.addEventListener('change', () => {
      this.updateMaterialReadout(matSelect.value);
    });

    this.bindSlider('dbg-mat-rough', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { roughness: v });
      this.updateMaterialReadout(matSelect.value, false);
    });
    this.bindSlider('dbg-mat-metal', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { metalness: v });
      this.updateMaterialReadout(matSelect.value, false);
    });
    this.bindSlider('dbg-mat-env', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { envMapIntensity: v });
      this.updateMaterialReadout(matSelect.value, false);
    });
    this.bindSlider('dbg-mat-norm', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { normalScale: v });
      this.updateMaterialReadout(matSelect.value, false);
    });
    this.bindSlider('dbg-mat-emissive', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { emissiveIntensity: v });
      this.updateMaterialReadout(matSelect.value, false);
    });
    this.bindSlider('dbg-mat-coat', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { clearcoat: v });
      this.updateMaterialReadout(matSelect.value, false);
    });
    this.bindSlider('dbg-mat-sheen', 2, (v) => {
      this.deps.materialManager.updateMaterialProperty(matSelect.value, { sheen: v });
      this.updateMaterialReadout(matSelect.value, false);
    });

    this.root.querySelector('#dbg-mat-reset-one-btn')!.addEventListener('click', () => {
      this.deps.materialManager.resetMaterialToBaseline(matSelect.value);
      this.updateMaterialReadout(matSelect.value);
    });

    const glassBtn = this.root.querySelector<HTMLButtonElement>('#dbg-glass-btn')!;
    glassBtn.addEventListener('click', () => {
      const next = !this.deps.materialManager.isForcingLightweightTransmission();
      this.deps.materialManager.setForceLightweightTransmission(next);
      glassBtn.textContent = next ? 'Lightweight Forced' : 'Auto';
      glassBtn.classList.toggle('btn--active', next);
      this.refreshSelectedMaterial();
    });
  }

  private applySelectedObjectTest(): void {
    const ok = this.deps.objectRegistry.applyTestOffset(
      this.selectedTestCtrl,
      this.activeTestLift,
      this.activeTestRot,
      this.selectedTestAxis,
    );
    this.elObjStatus.textContent = ok
      ? `Moved ${this.selectedTestCtrl}: lift ${this.activeTestLift.toFixed(3)}m, rot ${this.activeTestRot}° (${this.selectedTestAxis.toUpperCase()})`
      : `Controller ${this.selectedTestCtrl} not found.`;
  }

  private refreshSelectedMaterial(): void {
    const matSelect = this.root.querySelector<HTMLSelectElement>('#dbg-mat-select');
    if (matSelect) {
      this.updateMaterialReadout(matSelect.value);
    }
  }

  private updateMaterialReadout(name: string, syncSliders = true): void {
    const info = this.deps.materialManager.inspectMaterial(name);
    if (!info) {
      this.elMatReadout.textContent = 'No material selected.';
      return;
    }
    if (syncSliders) {
      this.setSliderDisplay('dbg-mat-rough', info.roughness ?? 0.5, 2);
      this.setSliderDisplay('dbg-mat-metal', info.metalness ?? 0, 2);
      this.setSliderDisplay('dbg-mat-env', info.envMapIntensity ?? 1.0, 2);
      this.setSliderDisplay('dbg-mat-norm', info.normalScale ?? 1.0, 2);
      this.setSliderDisplay('dbg-mat-emissive', info.emissiveIntensity ?? 0, 2);
      this.setSliderDisplay('dbg-mat-coat', info.clearcoat ?? 0, 2);
      this.setSliderDisplay('dbg-mat-sheen', info.sheen ?? 0, 2);
    }
    this.elMatReadout.textContent = [
      `Type: ${info.type} (${info.meshCount} mesh${info.meshCount === 1 ? '' : 'es'}) | Override: ${info.hasActiveOverride ? 'WEB04B' : 'Baseline'}`,
      `Roughness: ${info.roughness ?? 'n/a'} | Metalness: ${info.metalness ?? 'n/a'} | Specular: ${info.specularIntensity ?? 'n/a'}`,
      `Normal: ${info.normalScale ?? 'n/a'} | Coat: ${info.clearcoat ?? 'n/a'} (r=${info.clearcoatRoughness ?? 'n/a'}) | Sheen: ${info.sheen ?? 'n/a'}`,
      `Transmission: ${info.transmission ?? 'n/a'} | Opacity: ${info.opacity} | envMap: ${info.envMapIntensity ?? 'n/a'}`,
      `Emissive: ${info.emissiveHex ?? 'n/a'} × ${info.emissiveIntensity ?? 'n/a'} | emissiveMap=${info.hasEmissiveMap}`,
    ].join('\n');
  }

  private startTelemetryUpdates(): void {
    const stats = this.root.querySelector<HTMLElement>('#dbg-render-stats')!;
    const chart = this.root.querySelector<HTMLCanvasElement>('#dbg-frame-history')!;
    const context = chart.getContext('2d');
    const update = () => {
      if (this.root.classList.contains('hidden') || this.collapsed || document.hidden) return;
      const m = this.deps.performanceMonitor.getMetrics();
      this.elFps.textContent = m.fps > 0 ? `${m.fps.toFixed(1)}` : '--';
      this.elFrameTime.textContent = m.frameTimeMs > 0 ? `${m.frameTimeMs.toFixed(2)}ms` : '--';
      this.elGpuTime.textContent =
        m.gpuFrameTimeMs !== null ? `${m.gpuFrameTimeMs.toFixed(2)}ms` : 'n/a';
      this.elDrawCalls.textContent = `${m.drawCalls}`;
      this.elTriangles.textContent = `${m.triangles.toLocaleString()} / ${this.deps.uniqueSceneTriangles.toLocaleString()}`;
      this.elTextures.textContent = `${m.gpuTextureCount} / ${m.sceneTextureCount}`;
      this.elLoadTime.textContent = `${Math.round(m.assetLoadMs.totalMs)} ms`;
      this.elControllers.textContent = `${m.controllerCount}/70`;
      const timing = this.deps.performanceMonitor.getFrameTiming();
      const ms = (value: number | null) => value === null ? '—' : `${value.toFixed(1)} ms`;
      const bins = this.deps.getInstancingStats();
      stats.textContent = `${this.deps.qualityManager.getPresetConfig().label} · Median ${ms(timing.medianMs)} · P95 ${ms(timing.p95Ms)} · Shadow draws ${m.shadowDraws} (${m.shadowUpdates} updates) · ${bins?.enabled ? `${bins.batches} batches / ${bins.sources} sources` : 'Instancing off'}`;
      if (context && timing.history.length > 1) {
        const { width, height } = chart;
        const max = Math.max(33.3, ...timing.history);
        const y = (value: number) => (height - 2) * (1 - value / max) + 1;
        context.clearRect(0, 0, width, height);
        context.strokeStyle = '#776452';
        context.beginPath();
        context.moveTo(0, y(1000 / 60));
        context.lineTo(width, y(1000 / 60));
        context.stroke();
        context.strokeStyle = '#edbe91';
        context.beginPath();
        timing.history.forEach((value, i) => {
          const x = i * (width - 1) / (timing.history.length - 1);
          if (i === 0) context.moveTo(x, y(value));
          else context.lineTo(x, y(value));
        });
        context.stroke();
      }
      const renderer = this.deps.rendererManager;
      const resolution = renderer.getMetrics();
      const sizes = this.deps.postProcessingManager.getBufferSizes();
      const textSize = (size: number[] | null) => size ? size.join(' × ') : 'off';
      const native = resolution.nativeOutput && sizes.hdrColor.join() === sizes.finalOutput.join();
      this.elResolution.textContent = `${textSize(sizes.finalOutput)} px · ${native ? 'Native' : 'Size mismatch'}`;
      this.root.querySelector<HTMLElement>('#dbg-native-sizes')!.textContent = [
        `Window CSS    ${textSize(resolution.windowSize)}`,
        `Canvas CSS    ${textSize(resolution.canvasClientSize)}`,
        `Browser DPR   ${resolution.devicePixelRatio} · renderer DPR ${resolution.pixelRatio}`,
        `Device box    ${textSize(resolution.nativeDeviceSize)}`,
        `Beauty HDR    ${textSize(sizes.hdrColor)}`,
        `AO / denoise  ${textSize(sizes.occlusion)} / ${textSize(sizes.denoisedOcclusion)}`,
        `AO composite  ${textSize(sizes.aoComposite)}`,
        `Contact AO    ${textSize(sizes.contactOcclusion)}`,
        `Depth / mask  ${textSize(sizes.depth)} / ${textSize(sizes.displayMask)}`,
        `DOF color     ${textSize(sizes.dofColor)}`,
        `FXAA input    ${textSize(sizes.fxaaInput)}`,
        `Final output  ${textSize(sizes.finalOutput)}`,
      ].join('\n');
      const stages = this.root.querySelector<HTMLElement>('#dbg-stage-times')!;
      if (!stages.hidden) {
        stages.textContent = [
          `Submission ${m.submissionMs.toFixed(2)} ms CPU · ${m.targetSwitches} target binds`,
          ...this.deps.performanceMonitor.getStageMetrics().map(({ stage, drawCalls, gpuMs, cpuMs }) =>
            `${stage} · ${drawCalls} draws · ${cpuMs.toFixed(2)} ms CPU${gpuMs === null ? '' : ` · ${gpuMs.toFixed(2)} ms GPU`}`),
        ].join('\n');
      }
      const focusSnap = this.deps.postProcessingManager.getFocusSnapshot();
      const dofCfg = this.deps.postProcessingManager.getDofConfig();
      if (this.elFocusReadout) {
        this.elFocusReadout.textContent = `Optical focus: ${focusSnap.smoothedFocusDepthM.toFixed(4)}m (raw ${focusSnap.opticalAxisFocusDepthM.toFixed(4)}m | eucl ${focusSnap.euclideanDistanceM.toFixed(4)}m | ${focusSnap.autoFocus ? 'AUTO' : 'MANUAL'})`;
      }
      if (dofCfg.autoFocus) {
        this.setSliderDisplay('dbg-dof-focus-dist', focusSnap.smoothedFocusDepthM, 3);
      }
    };
    update();
    this.telemetryTimer = window.setInterval(update, 400);
  }

  public dispose(): void {
    this.unsubscribeQuality?.();
    this.root.classList.add('hidden');
    if (this.telemetryTimer !== null) {
      window.clearInterval(this.telemetryTimer);
      this.telemetryTimer = null;
    }
  }
}
