import * as THREE from 'three';
import type { ExhibitFrameHandle } from './CorridorScene';
import {
  CORRIDOR,
  arcToWorld,
  progressToTheta,
  slotToWalkProgress,
} from './curve';

export class CameraRig {
  public targetProgress = 0;
  public currentProgress = 0;
  public focusedFrame: ExhibitFrameHandle | null = null;
  public readonly lookTarget = new THREE.Vector3();

  private readonly camera: THREE.PerspectiveCamera;
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();

  private pointerX = 0;
  private pointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;
  private initialized = false;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.snapToProgress(0);
  }

  public setPointer(nx: number, ny: number): void {
    this.pointerX = Math.max(-1, Math.min(1, nx));
    this.pointerY = Math.max(-1, Math.min(1, ny));
  }

  public nudgeProgress(delta: number): void {
    if (this.focusedFrame) return;
    this.targetProgress = Math.max(0, Math.min(1, this.targetProgress + delta));
  }

  public jumpToProgress(progress: number): void {
    this.focusedFrame = null;
    this.targetProgress = Math.max(0, Math.min(1, progress));
  }

  public jumpToSlot(slot: number): void {
    this.jumpToProgress(slotToWalkProgress(slot));
  }

  public focusFrame(frame: ExhibitFrameHandle): void {
    this.focusedFrame = frame;
    // Keep walk progress synced near the inspected exhibit so closing feels natural
    this.targetProgress = slotToWalkProgress(frame.exhibit.slot);
  }

  public clearFocus(): void {
    if (!this.focusedFrame) return;
    this.targetProgress = slotToWalkProgress(this.focusedFrame.exhibit.slot);
    this.focusedFrame = null;
  }

  public snapToTarget(): void {
    this.currentProgress = this.targetProgress;
    if (this.focusedFrame) {
      this.computeFocusPose(this.focusedFrame, this.currentPos, this.currentLook);
    } else {
      this.computeCorridorPose(this.currentProgress, 0, 0, this.currentPos, this.currentLook);
    }
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.lookTarget.copy(this.currentLook);
  }

  public snapToProgress(progress: number): void {
    this.targetProgress = Math.max(0, Math.min(1, progress));
    this.currentProgress = this.targetProgress;
    this.computeCorridorPose(this.currentProgress, 0, 0, this.currentPos, this.currentLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.lookTarget.copy(this.currentLook);
    this.initialized = true;
  }

  private computeCorridorPose(
    progress: number,
    px: number,
    py: number,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
  ): void {
    const theta = progressToTheta(progress);
    // Subtle lateral breathing shift from pointer X
    const lateralRadius = CORRIDOR.radius - px * 0.24;
    arcToWorld(theta, lateralRadius, CORRIDOR.eyeHeight, outPos);

    // Look smoothly ahead down the curve with gentle gaze parallax toward left/right frames
    const lookTheta = theta + 0.27;
    const lookRadius = CORRIDOR.radius - px * 1.18;
    const lookY = CORRIDOR.eyeHeight - 0.04 - py * 0.32;
    arcToWorld(lookTheta, lookRadius, lookY, outLook);
  }

  private computeFocusPose(
    frame: ExhibitFrameHandle,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
  ): void {
    const n = frame.inwardNormal;
    // Viewer's horizontal right vector when facing the exhibit frame squarely
    const viewerRight = new THREE.Vector3(n.z, 0, -n.x).normalize();

    // Wide screens reserve right ~42% for the detail drawer, shifting the frame gracefully left-of-center
    const isWide = window.innerWidth >= 980;
    const distance = isWide ? 3.12 : 3.25;
    const rightShiftCam = isWide ? 0.56 : 0;
    const rightShiftLook = isWide ? 0.68 : 0;

    outPos
      .copy(frame.worldCenter)
      .addScaledVector(n, distance)
      .addScaledVector(viewerRight, rightShiftCam);
    outPos.y = CORRIDOR.frameCenterY - 0.04;

    outLook.copy(frame.worldCenter).addScaledVector(viewerRight, rightShiftLook);
    outLook.y = CORRIDOR.frameCenterY - 0.02;
  }

  public update(dt: number): void {
    const dampWalk = 1 - Math.exp(-dt * 5.8);
    const dampFocus = 1 - Math.exp(-dt * 5.2);
    const dampPtr = 1 - Math.exp(-dt * 5.0);

    this.currentProgress += (this.targetProgress - this.currentProgress) * dampWalk;
    this.smoothPointerX += (this.pointerX - this.smoothPointerX) * dampPtr;
    this.smoothPointerY += (this.pointerY - this.smoothPointerY) * dampPtr;

    if (this.focusedFrame) {
      this.computeFocusPose(this.focusedFrame, this.desiredPos, this.desiredLook);
      this.currentPos.lerp(this.desiredPos, dampFocus);
      this.currentLook.lerp(this.desiredLook, dampFocus);
    } else {
      this.computeCorridorPose(
        this.currentProgress,
        this.smoothPointerX,
        this.smoothPointerY,
        this.desiredPos,
        this.desiredLook,
      );
      if (!this.initialized) {
        this.currentPos.copy(this.desiredPos);
        this.currentLook.copy(this.desiredLook);
        this.initialized = true;
      } else {
        this.currentPos.lerp(this.desiredPos, dampWalk);
        this.currentLook.lerp(this.desiredLook, dampWalk);
      }
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.lookTarget.copy(this.currentLook);
  }
}
