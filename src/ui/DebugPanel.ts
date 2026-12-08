import {
  TEST_OBJECT_CONTROLLERS,
  type QualityTier,
} from '../config/sceneConfig';
import type { CameraManager } from '../engine/CameraManager';
import type { LightingManager } from '../engine/LightingManager';
import type { MaterialManager } from '../engine/MaterialManager';
import type { ObjectRegistry } from '../engine/ObjectRegistry';
import type { PerformanceMonitor } from '../engine/PerformanceMonitor';
import type { QualityManager } from '../engine/QualityManager';
import type { RendererManager } from '../engine/RendererManager';

export interface DebugPanelDeps {
  rootEl: HTMLElement;
  rendererManager: RendererManager;
  cameraManager: CameraManager;
  lightingManager: LightingManager;
  materialManager: MaterialManager;
  objectRegistry: ObjectRegistry;
  qualityManager: QualityManager;
  performanceMonitor: PerformanceMonitor;
}

export class DebugPanel {
  private readonly deps: DebugPanelDeps;
  private readonly root: HTMLElement;
  private telemetryTimer: number | null = null;
  private collapsed = false;

  // Dynamic readout elements
  private elFps!: HTMLElement;
  private elFrameTime!: HTMLElement;
  private elDrawCalls!: HTMLElement;
  private elTriangles!: HTMLElement;
  private elTextures!: HTMLElement;
  private elLoadTime!: HTMLElement;
  private elControllers!: HTMLElement;
  private elResolution!: HTMLElement;
  private elMatReadout!: HTMLElement;
  private elObjStatus!: HTMLElement;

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
    const exposure = this.deps.rendererManager.getExposure();
    const matNames = this.deps.materialManager.getInspectableMaterialNames();
    const camVer = this.deps.cameraManager.verification;
    const regVer = this.deps.objectRegistry.verification;
    const tapVer = this.deps.materialManager.tapestryVerification;

    this.root.innerHTML = `
      <div class="debug-header">
        <div class="debug-brand">
          <span class="debug-dot"></span>
          <span>WEB03 Dev Panel</span>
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
                <span class="telemetry-label">FPS (measured)</span>
                <span id="dbg-fps" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Frame Time</span>
                <span id="dbg-frametime" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Draw Calls</span>
                <span id="dbg-drawcalls" class="telemetry-value">--</span>
              </div>
              <div class="telemetry-item">
                <span class="telemetry-label">Triangles</span>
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
            <div class="telemetry-note">
              All values above are directly measured at runtime via <code>renderer.info</code> &amp; <code>performance.now()</code>.
              Tapestry <code>_pin_weight</code>: ${tapVer.pinnedVertexCount}/${tapVer.vertexCount} pinned (normalized=${tapVer.isNormalizedAccessor}).
            </div>
          </div>
        </details>

        <details class="debug-section" open>
          <summary>Quality &amp; Camera</summary>
          <div class="debug-section-content">
            <div class="btn-row" id="dbg-quality-row">
              <button class="btn btn--small btn--active" data-tier="high" type="button">High</button>
              <button class="btn btn--small" data-tier="medium" type="button">Medium</button>
              <button class="btn btn--small" data-tier="low" type="button">Low</button>
              <button id="dbg-aspect-btn" class="btn btn--small" type="button">16:9 Lock: OFF</button>
            </div>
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
            ${this.sliderHtml('dbg-exposure', 'Exposure', exposure, 0.35, 1.6, 0.01)}
            ${this.sliderHtml('dbg-env-int', 'Environment Intensity', lightState.environmentIntensity, 0, 1.8, 0.02)}
            ${this.sliderHtml('dbg-sun-int', 'Sunlight Intensity', lightState.sunIntensity, 0, 8, 0.05)}
            <div class="control-inline">
              <span class="control-label">Sunlight Color</span>
              <input id="dbg-sun-color" type="color" value="${lightState.sunColor}" />
            </div>
            ${this.sliderHtml('dbg-ambient-int', 'Ambient Fill Intensity', lightState.ambientFillIntensity, 0, 1.5, 0.02)}
            ${this.sliderHtml('dbg-front-int', 'Front-Left Fill', lightState.frontFillIntensity, 0, 3.0, 0.05)}
            ${this.sliderHtml('dbg-lamp-int', 'Desk Lamp Intensity', lightState.deskLampIntensity, 0, 12, 0.1)}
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
            </div>
            ${this.sliderHtml('dbg-shadow-bias', 'Sun Shadow Bias', lightState.sunShadowBias, -0.002, 0.0005, 0.00005)}
            ${this.sliderHtml('dbg-shadow-nbias', 'Sun Normal Bias', lightState.sunShadowNormalBias, 0, 0.05, 0.001)}
            ${this.sliderHtml('dbg-shadow-rad', 'Sun PCF Radius', lightState.sunShadowRadius, 0, 8, 0.2)}
            ${this.sliderHtml('dbg-uw-atten', 'Upper Wall Sun Flag', lightState.upperWallAttenuation, 0, 1, 0.05)}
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

        <details class="debug-section">
          <summary>Material Inspection</summary>
          <div class="debug-section-content">
            <div class="control-inline">
              <span class="control-label">Lightweight Glass Override</span>
              <button id="dbg-glass-btn" class="btn btn--small" type="button">Auto</button>
            </div>
            <select id="dbg-mat-select">
              ${matNames.map((n) => `<option value="${this.escapeHtml(n)}">${this.escapeHtml(n)}</option>`).join('')}
            </select>
            <div id="dbg-mat-readout" class="material-readout"></div>
          </div>
        </details>
      </div>
    `;

    this.elFps = this.root.querySelector('#dbg-fps')!;
    this.elFrameTime = this.root.querySelector('#dbg-frametime')!;
    this.elDrawCalls = this.root.querySelector('#dbg-drawcalls')!;
    this.elTriangles = this.root.querySelector('#dbg-triangles')!;
    this.elTextures = this.root.querySelector('#dbg-textures')!;
    this.elLoadTime = this.root.querySelector('#dbg-loadtime')!;
    this.elControllers = this.root.querySelector('#dbg-controllers')!;
    this.elResolution = this.root.querySelector('#dbg-resolution')!;
    this.elMatReadout = this.root.querySelector('#dbg-mat-readout')!;
    this.elObjStatus = this.root.querySelector('#dbg-obj-status')!;

    this.bindEvents();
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
    return `
      <div class="control-row">
        <div class="control-label">
          <span>${label}</span>
          <span id="${id}-val" class="control-value">${value.toFixed(step < 0.001 ? 5 : step < 0.05 ? 2 : 1)}</span>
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

  private bindEvents(): void {
    // Collapse toggle
    const collapseBtn = this.root.querySelector<HTMLButtonElement>('#dbg-collapse-btn')!;
    collapseBtn.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.root.classList.toggle('collapsed', this.collapsed);
      collapseBtn.textContent = this.collapsed ? 'Expand' : 'Collapse';
    });

    // Quality presets
    const qualityRow = this.root.querySelector<HTMLElement>('#dbg-quality-row')!;
    const tierButtons = qualityRow.querySelectorAll<HTMLButtonElement>('button[data-tier]');
    tierButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.tier as QualityTier;
        this.deps.qualityManager.setTier(tier);
        tierButtons.forEach((b) => b.classList.toggle('btn--active', b === btn));
        this.refreshSelectedMaterial();
      });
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
    this.bindSlider('dbg-sun-int', 2, (v) => this.deps.lightingManager.setSunIntensity(v));
    this.bindSlider('dbg-ambient-int', 2, (v) => this.deps.lightingManager.setAmbientFillIntensity(v));
    this.bindSlider('dbg-front-int', 2, (v) => this.deps.lightingManager.setFrontFillIntensity(v));
    this.bindSlider('dbg-lamp-int', 1, (v) => this.deps.lightingManager.setDeskLampIntensity(v));

    const sunColorInput = this.root.querySelector<HTMLInputElement>('#dbg-sun-color')!;
    sunColorInput.addEventListener('input', () => {
      this.deps.lightingManager.setSunColor(sunColorInput.value);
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

    // Shadows & mask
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

    this.bindSlider('dbg-shadow-bias', 5, (v) => this.deps.lightingManager.setSunShadowBias(v));
    this.bindSlider('dbg-shadow-nbias', 3, (v) =>
      this.deps.lightingManager.setSunShadowNormalBias(v),
    );
    this.bindSlider('dbg-shadow-rad', 1, (v) => this.deps.lightingManager.setSunShadowRadius(v));
    this.bindSlider('dbg-uw-atten', 2, (v) =>
      this.deps.lightingManager.setUpperWallAttenuation(v),
    );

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

    // Material inspection
    const matSelect = this.root.querySelector<HTMLSelectElement>('#dbg-mat-select')!;
    matSelect.addEventListener('change', () => {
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

  private updateMaterialReadout(name: string): void {
    const info = this.deps.materialManager.inspectMaterial(name);
    if (!info) {
      this.elMatReadout.textContent = 'No material selected.';
      return;
    }
    this.elMatReadout.textContent = [
      `Type: ${info.type} (${info.meshCount} mesh${info.meshCount === 1 ? '' : 'es'})`,
      `Roughness: ${info.roughness ?? 'n/a'} | Metalness: ${info.metalness ?? 'n/a'}`,
      `Transmission: ${info.transmission ?? 'n/a'} | Opacity: ${info.opacity} (transparent=${info.transparent})`,
      `envMapIntensity: ${info.envMapIntensity ?? 'n/a'}`,
      `Emissive: ${info.emissiveHex ?? 'n/a'} × ${info.emissiveIntensity ?? 'n/a'} | emissiveMap=${info.hasEmissiveMap}`,
      info.isTransmissiveSpec
        ? `Glass Mode: ${info.usingLightweightGlass ? 'Lightweight alpha-specular' : 'Physical transmission'}`
        : 'Glass Mode: Standard opaque/PBR',
    ].join('\n');
  }

  private startTelemetryUpdates(): void {
    const update = () => {
      const m = this.deps.performanceMonitor.getMetrics();
      this.elFps.textContent = m.fps > 0 ? `${m.fps.toFixed(1)}` : '--';
      this.elFrameTime.textContent = m.frameTimeMs > 0 ? `${m.frameTimeMs.toFixed(2)} ms` : '--';
      this.elDrawCalls.textContent = `${m.drawCalls}`;
      this.elTriangles.textContent = m.triangles.toLocaleString();
      this.elTextures.textContent = `${m.gpuTextureCount} / ${m.sceneTextureCount}`;
      this.elLoadTime.textContent = `${Math.round(m.assetLoadMs.totalMs)} ms`;
      this.elControllers.textContent = `${m.controllerCount}/70`;
      this.elResolution.textContent = `${m.resolutionWidth}×${m.resolutionHeight} (${m.pixelRatio}×)`;
    };
    update();
    this.telemetryTimer = window.setInterval(update, 400);
  }

  public dispose(): void {
    if (this.telemetryTimer !== null) {
      window.clearInterval(this.telemetryTimer);
      this.telemetryTimer = null;
    }
  }
}
