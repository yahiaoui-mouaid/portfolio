import * as THREE from 'three';
import type { WallSide } from '../data/gallery';

/**
 * Architectural dimensions for the curved obsidian museum corridor.
 * The corridor curves smoothly to the RIGHT (+X) as you move forward (-Z).
 */
export const CORRIDOR = {
  radius: 21.5,
  width: 5.8,
  height: 4.15,
  soffitHeight: 3.62,
  soffitDepth: 0.56,
  eyeHeight: 1.72,

  /** Angular extents of the architectural tunnel (radians) */
  thetaStart: -0.34,
  thetaEnd: 1.72,

  /** First exhibit pair angle & angular pitch between opposing pairs */
  firstExhibitTheta: 0.14,
  exhibitSpacingTheta: 0.168,
  pairCount: 5,

  /** Walkable camera scroll bounds along the centerline */
  walkStartTheta: -0.095,
  walkEndTheta: 0.74,

  /** Vertical frame outer & inner canvas dimensions (2:3.1 museum portrait ratio) */
  frameOuterWidth: 1.52,
  frameOuterHeight: 2.38,
  frameCanvasWidth: 1.28,
  frameCanvasHeight: 2.12,
  frameCenterY: 1.88,
  frameWallOffset: 0.06,
} as const;

export const LEFT_WALL_RADIUS = CORRIDOR.radius + CORRIDOR.width / 2;
export const RIGHT_WALL_RADIUS = CORRIDOR.radius - CORRIDOR.width / 2;

/** Convert (theta, radius, y) on the corridor arc to world XYZ. */
export function arcToWorld(theta: number, radius: number, y = 0, out = new THREE.Vector3()): THREE.Vector3 {
  out.set(CORRIDOR.radius - radius * Math.cos(theta), y, -radius * Math.sin(theta));
  return out;
}

/** Unit forward tangent along the corridor centerline at angle theta. */
export function arcTangent(theta: number, out = new THREE.Vector3()): THREE.Vector3 {
  out.set(Math.sin(theta), 0, -Math.cos(theta));
  return out;
}

/** Unit inward normal pointing from the given wall into the corridor interior. */
export function wallInwardNormal(theta: number, side: WallSide, out = new THREE.Vector3()): THREE.Vector3 {
  const s = side === 'left' ? 1 : -1;
  out.set(s * Math.cos(theta), 0, s * Math.sin(theta));
  return out;
}

/** Y-axis rotation for a +Z-facing mesh mounted flat against the given curved wall. */
export function wallFacingRotationY(theta: number, side: WallSide): number {
  return side === 'left' ? Math.PI / 2 - theta : -Math.PI / 2 - theta;
}

/** Angular coordinate along the corridor for exhibit slot 0..4. */
export function exhibitTheta(slot: number): number {
  return CORRIDOR.firstExhibitTheta + slot * CORRIDOR.exhibitSpacingTheta;
}

/** Normalized scroll progress [0..1] that positions the visitor nicely in front of an exhibit slot. */
export function slotToWalkProgress(slot: number): number {
  const targetTheta = exhibitTheta(slot) - 0.135;
  const t = (targetTheta - CORRIDOR.walkStartTheta) / (CORRIDOR.walkEndTheta - CORRIDOR.walkStartTheta);
  return Math.min(Math.max(t, 0), 1);
}

export function progressToTheta(progress: number): number {
  const clamped = Math.min(Math.max(progress, 0), 1);
  return CORRIDOR.walkStartTheta + clamped * (CORRIDOR.walkEndTheta - CORRIDOR.walkStartTheta);
}
