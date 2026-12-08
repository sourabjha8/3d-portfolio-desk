import * as THREE from 'three';
import { HERO_CAMERA_SPEC } from '../config/sceneConfig';
import type { ObjectRegistry } from './ObjectRegistry';

export interface FocusStateSnapshot {
  autoFocus: boolean;
  focusTargetId: string;
  targetResolved: boolean;
  targetWorldPosition: [number, number, number];
  opticalAxisFocusDepthM: number;
  euclideanDistanceM: number;
  smoothedFocusDepthM: number;
  manualFocusDistanceM: number;
  prefersReducedMotion: boolean;
}

/**
 * Dynamic camera-relative optical-axis focus system.
 * Calculates projected optical-axis depth: dot(P_target - P_camera, D_camera_forward)
 * to match Blender Cycles' camera.data.dof.focus_distance (1.108610 m at Frame 0),
 * ready for future intro camera pan, scroll dispersal, and monitor close-up sequences.
 */
export class FocusController {
  private autoFocus = true;
  private focusTargetId: string = HERO_CAMERA_SPEC.focusObjectName;
  private target: THREE.Object3D | undefined;
  private manualFocusDistanceM: number = HERO_CAMERA_SPEC.opticalAxisFocusDepthM;
  private smoothRate = 8.0;

  private currentFocusDepthM: number = HERO_CAMERA_SPEC.opticalAxisFocusDepthM;
  private rawOpticalDepthM: number = HERO_CAMERA_SPEC.opticalAxisFocusDepthM;
  private rawEuclideanDistM: number = HERO_CAMERA_SPEC.euclideanFocusDistanceM;
  private initialized = false;

  private readonly tmpCamPos = new THREE.Vector3();
  private readonly tmpCamDir = new THREE.Vector3();
  private readonly tmpTargetPos = new THREE.Vector3(...HERO_CAMERA_SPEC.focusTargetThreeJs);
  private readonly tmpDelta = new THREE.Vector3();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly sceneRoot: THREE.Object3D, private readonly registry: ObjectRegistry) {
    this.setFocusTarget(this.focusTargetId);
  }

  public setAutoFocus(enabled: boolean): void {
    this.autoFocus = enabled;
  }

  public setFocusTarget(targetId: string, snapImmediately = false): void {
    this.focusTargetId = targetId;
    this.target = this.registry.getEntry(targetId)?.object ?? this.sceneRoot.getObjectByName(targetId);
    if (snapImmediately) {
      this.initialized = false;
    }
  }

  public setManualFocusDistance(distanceM: number): void {
    this.manualFocusDistanceM = Math.max(0.001, distanceM);
  }

  public setSmoothRate(rate: number): void {
    this.smoothRate = Math.max(0.5, rate);
  }

  public snapToCurrentTarget(camera: THREE.PerspectiveCamera): number {
    this.initialized = false;
    return this.update(camera, 0);
  }

  /**
   * Computes optical-axis focus depth for the active camera and smoothly interpolates
   * focus transitions (respecting prefers-reduced-motion).
   */
  public update(camera: THREE.PerspectiveCamera, deltaSeconds: number): number {
    camera.getWorldPosition(this.tmpCamPos);
    camera.getWorldDirection(this.tmpCamDir);

    if (this.target) {
      this.target.getWorldPosition(this.tmpTargetPos);
    } else {
      this.tmpTargetPos.set(...HERO_CAMERA_SPEC.focusTargetThreeJs);
    }
    this.tmpDelta.subVectors(this.tmpTargetPos, this.tmpCamPos);

    this.rawEuclideanDistM = this.tmpDelta.length();
    // Optical-axis projected focus depth: dot(P_target - P_cam, D_cam)
    this.rawOpticalDepthM = this.tmpDelta.dot(this.tmpCamDir);

    const desiredDepth = THREE.MathUtils.clamp(
      this.autoFocus ? this.rawOpticalDepthM : this.manualFocusDistanceM,
      camera.near,
      camera.far,
    );

    if (!this.initialized || this.reducedMotion.matches) {
      this.currentFocusDepthM = desiredDepth;
      this.initialized = true;
    } else {
      const alpha = 1 - Math.exp(-this.smoothRate * Math.min(deltaSeconds, 0.1));
      this.currentFocusDepthM = THREE.MathUtils.lerp(
        this.currentFocusDepthM,
        desiredDepth,
        alpha,
      );
    }

    return this.currentFocusDepthM;
  }

  public getSnapshot(): FocusStateSnapshot {
    return {
      autoFocus: this.autoFocus,
      focusTargetId: this.focusTargetId,
      targetResolved: Boolean(this.target),
      targetWorldPosition: [
        Number(this.tmpTargetPos.x.toFixed(6)),
        Number(this.tmpTargetPos.y.toFixed(6)),
        Number(this.tmpTargetPos.z.toFixed(6)),
      ],
      opticalAxisFocusDepthM: Number(this.rawOpticalDepthM.toFixed(6)),
      euclideanDistanceM: Number(this.rawEuclideanDistM.toFixed(6)),
      smoothedFocusDepthM: Number(this.currentFocusDepthM.toFixed(6)),
      manualFocusDistanceM: Number(this.manualFocusDistanceM.toFixed(6)),
      prefersReducedMotion: this.reducedMotion.matches,
    };
  }
}
