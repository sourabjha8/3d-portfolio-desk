import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HERO_CAMERA_SPEC } from '../config/sceneConfig';

export type CameraMode = 'hero' | 'inspect';

export interface CameraVerificationSummary {
  cameraName: string;
  positionThreeJs: [number, number, number];
  quaternionXyzw: [number, number, number, number];
  vfovDeg16x9: number;
  near: number;
  far: number;
  maxPositionDeltaM: number;
  maxQuaternionDelta: number;
  matchedApprovedSpec: boolean;
}

export class CameraManager {
  public readonly heroCamera: THREE.PerspectiveCamera;
  public readonly inspectionCamera: THREE.PerspectiveCamera;
  public readonly orbitControls: OrbitControls;
  public readonly verification: CameraVerificationSummary;

  private readonly heroRestPosition: THREE.Vector3;
  private readonly heroRestQuaternion: THREE.Quaternion;
  private readonly heroRestVfov16x9: number;
  private readonly focusTargetWorld: THREE.Vector3;
  private readonly entryCamera: THREE.PerspectiveCamera;
  private readonly entryEndPosition: THREE.Vector3;
  private readonly entryEndQuaternion: THREE.Quaternion;
  private heroExpansion = 0;

  private mode: CameraMode = 'hero';
  private diagnosticCamera: THREE.PerspectiveCamera | null = null;
  private readonly benchmarkCamera = new THREE.PerspectiveCamera();
  private aspect: number = HERO_CAMERA_SPEC.aspect16x9;

  constructor(
    exportedCameras: THREE.Camera[],
    sceneRoot: THREE.Object3D,
    domElement: HTMLElement,
    initialAspect: number,
  ) {
    this.aspect = initialAspect;

    // Locate the actual exported hero camera from workspace.glb
    const foundCamera = this.findExportedHeroCamera(exportedCameras, sceneRoot);
    if (!foundCamera) {
      throw new Error(
        `Approved hero camera "${HERO_CAMERA_SPEC.blenderName}" was not found in workspace.glb.`,
      );
    }

    sceneRoot.updateMatrixWorld(true);

    // Strictly preserve the exact exported camera object, transform, FOV, and clipping planes
    this.heroCamera = foundCamera;
    this.heroRestPosition = new THREE.Vector3();
    this.heroRestQuaternion = new THREE.Quaternion();
    this.heroCamera.getWorldPosition(this.heroRestPosition);
    this.heroCamera.getWorldQuaternion(this.heroRestQuaternion);

    // Preserve exact vertical FOV at 16:9 and clipping planes from exported camera
    this.heroRestVfov16x9 = this.heroCamera.fov;
    this.heroCamera.near = HERO_CAMERA_SPEC.near;
    this.heroCamera.far = HERO_CAMERA_SPEC.far;

    // Locate focus target empty if exported
    const focusObj = sceneRoot.getObjectByName(HERO_CAMERA_SPEC.focusObjectName);
    this.focusTargetWorld = new THREE.Vector3(...HERO_CAMERA_SPEC.focusTargetThreeJs);
    if (focusObj) {
      focusObj.getWorldPosition(this.focusTargetWorld);
    }

    // Track toward the monitor and slightly right. Preserve the exported camera as the rest pose.
    this.entryCamera = new THREE.PerspectiveCamera().copy(this.heroCamera, false);
    this.entryCamera.name = 'Immersive_Entry_Camera';
    const startAim = this.focusTargetWorld.clone().sub(this.heroRestPosition).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.heroRestQuaternion);
    this.entryEndPosition = this.heroRestPosition.clone()
      .addScaledVector(startAim, 0.16)
      .addScaledVector(right, 0.09);
    const endAim = this.focusTargetWorld.clone().sub(this.entryEndPosition).normalize();
    this.entryEndQuaternion = new THREE.Quaternion()
      .setFromUnitVectors(startAim, endAim)
      .multiply(this.heroRestQuaternion);

    // Verify exported camera matches the approved WEB02E / WEB02D spec
    const specPos = new THREE.Vector3(...HERO_CAMERA_SPEC.positionThreeJs);
    const specQuat = new THREE.Quaternion(...HERO_CAMERA_SPEC.quaternionXyzwThreeJs);
    const posDelta = this.heroRestPosition.distanceTo(specPos);
    const quatDelta = Math.min(
      Math.hypot(
        this.heroRestQuaternion.x - specQuat.x,
        this.heroRestQuaternion.y - specQuat.y,
        this.heroRestQuaternion.z - specQuat.z,
        this.heroRestQuaternion.w - specQuat.w,
      ),
      Math.hypot(
        this.heroRestQuaternion.x + specQuat.x,
        this.heroRestQuaternion.y + specQuat.y,
        this.heroRestQuaternion.z + specQuat.z,
        this.heroRestQuaternion.w + specQuat.w,
      ),
    );

    this.verification = {
      cameraName: this.heroCamera.name || HERO_CAMERA_SPEC.blenderName,
      positionThreeJs: [
        Number(this.heroRestPosition.x.toFixed(6)),
        Number(this.heroRestPosition.y.toFixed(6)),
        Number(this.heroRestPosition.z.toFixed(6)),
      ],
      quaternionXyzw: [
        Number(this.heroRestQuaternion.x.toFixed(6)),
        Number(this.heroRestQuaternion.y.toFixed(6)),
        Number(this.heroRestQuaternion.z.toFixed(6)),
        Number(this.heroRestQuaternion.w.toFixed(6)),
      ],
      vfovDeg16x9: Number(this.heroRestVfov16x9.toFixed(6)),
      near: this.heroCamera.near,
      far: this.heroCamera.far,
      maxPositionDeltaM: Number(posDelta.toFixed(6)),
      maxQuaternionDelta: Number(quatDelta.toFixed(6)),
      matchedApprovedSpec:
        posDelta < 0.001 &&
        quatDelta < 0.001 &&
        Math.abs(this.heroRestVfov16x9 - HERO_CAMERA_SPEC.vfovDeg16x9) < 0.01,
    };

    // Separate inspection camera with OrbitControls — NEVER touches heroCamera
    this.inspectionCamera = new THREE.PerspectiveCamera(
      this.heroRestVfov16x9,
      initialAspect,
      HERO_CAMERA_SPEC.near,
      HERO_CAMERA_SPEC.far,
    );
    this.inspectionCamera.name = 'Debug_Inspection_Camera';
    this.syncInspectionToHero();

    this.orbitControls = new OrbitControls(this.inspectionCamera, domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.dampingFactor = 0.06;
    this.orbitControls.minDistance = 0.15;
    this.orbitControls.maxDistance = 8.0;
    this.orbitControls.target.copy(this.focusTargetWorld);
    this.orbitControls.enabled = false;
    this.orbitControls.update();

    this.updateAspect(initialAspect);
  }

  private findExportedHeroCamera(
    exportedCameras: THREE.Camera[],
    sceneRoot: THREE.Object3D,
  ): THREE.PerspectiveCamera | null {
    for (const cam of exportedCameras) {
      if (
        cam instanceof THREE.PerspectiveCamera &&
        (cam.name === HERO_CAMERA_SPEC.blenderName ||
          cam.name === HERO_CAMERA_SPEC.threejsName ||
          cam.name.includes('Camera_R04C_A'))
      ) {
        return cam;
      }
    }

    const byName =
      sceneRoot.getObjectByName(HERO_CAMERA_SPEC.threejsName) ??
      sceneRoot.getObjectByName(HERO_CAMERA_SPEC.blenderName);
    if (byName instanceof THREE.PerspectiveCamera) {
      return byName;
    }

    const firstPerspective = exportedCameras.find(
      (c): c is THREE.PerspectiveCamera => c instanceof THREE.PerspectiveCamera,
    );
    return firstPerspective ?? null;
  }

  /**
   * Responsive HORIZONTAL sensor-fit rule matching Blender CAMERA_SETTINGS.json:
   * - At aspect === 16/9 (and wider): exact approved vertical FOV (41.284046 deg).
   * - Narrower than 16/9: preserves horizontal FOV (67.621335 deg) so workspace isn't cropped.
   */
  private computeResponsiveVfov(aspect: number): number {
    if (aspect >= HERO_CAMERA_SPEC.aspect16x9 - 1e-4) {
      return this.heroRestVfov16x9;
    }
    const halfHfovRad = THREE.MathUtils.degToRad(HERO_CAMERA_SPEC.hfovDeg16x9) * 0.5;
    return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfHfovRad) / Math.max(aspect, 0.25)));
  }

  public updateAspect(aspect: number): void {
    this.aspect = aspect;
    const responsiveVfov = this.computeResponsiveVfov(aspect);

    this.heroCamera.aspect = aspect;
    this.heroCamera.fov = responsiveVfov;
    this.heroCamera.updateProjectionMatrix();

    this.entryCamera.aspect = aspect;
    this.entryCamera.fov = responsiveVfov;
    this.entryCamera.updateProjectionMatrix();

    this.inspectionCamera.aspect = aspect;
    this.inspectionCamera.fov = responsiveVfov;
    this.inspectionCamera.updateProjectionMatrix();
    if (this.diagnosticCamera) {
      this.diagnosticCamera.aspect = aspect;
      this.diagnosticCamera.fov = responsiveVfov;
      this.diagnosticCamera.updateProjectionMatrix();
    }
  }

  public getActiveCamera(): THREE.PerspectiveCamera {
    if (this.diagnosticCamera) return this.diagnosticCamera;
    if (this.mode === 'inspect') return this.inspectionCamera;
    return this.heroExpansion > 0 ? this.entryCamera : this.heroCamera;
  }

  public setHeroExpansion(progress: number): void {
    if (this.heroExpansion === progress) return;
    this.heroExpansion = progress;
    this.entryCamera.position.lerpVectors(this.heroRestPosition, this.entryEndPosition, progress);
    this.entryCamera.quaternion.slerpQuaternions(this.heroRestQuaternion, this.entryEndQuaternion, progress);
    this.entryCamera.updateMatrixWorld();
  }

  public setDiagnosticCamera(camera: THREE.PerspectiveCamera | null): void {
    this.diagnosticCamera = camera;
  }

  public prepareBenchmarkCamera(): THREE.PerspectiveCamera {
    const camera = this.getActiveCamera();
    this.benchmarkCamera.copy(camera, false);
    camera.getWorldPosition(this.benchmarkCamera.position);
    camera.getWorldQuaternion(this.benchmarkCamera.quaternion);
    return this.benchmarkCamera;
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public setMode(mode: CameraMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode === 'inspect') {
      this.syncInspectionToHero();
      this.orbitControls.enabled = true;
      this.orbitControls.update();
    } else {
      this.orbitControls.enabled = false;
    }
  }

  public resetToHeroCamera(): void {
    this.mode = 'hero';
    this.orbitControls.enabled = false;
    this.syncInspectionToHero();
    // Ensure hero projection matches current viewport aspect without touching transform
    this.updateAspect(this.aspect);
  }

  private syncInspectionToHero(): void {
    this.inspectionCamera.position.copy(this.heroRestPosition);
    this.inspectionCamera.quaternion.copy(this.heroRestQuaternion);
    if (this.orbitControls) {
      this.orbitControls.target.copy(this.focusTargetWorld);
      this.orbitControls.update();
    }
  }

  public update(): void {
    if (this.mode === 'inspect') {
      this.orbitControls.update();
    }
  }

  public dispose(): void {
    this.orbitControls.dispose();
  }
}
