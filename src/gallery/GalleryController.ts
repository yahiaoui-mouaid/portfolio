import * as THREE from 'three';
import type { Exhibit, ExhibitCategory } from '../data/gallery';
import { CameraRig } from './CameraRig';
import { CorridorScene, type ExhibitFrameHandle } from './CorridorScene';
import { populateExhibitArtwork, type ExhibitMediaCleanup } from './ExhibitArt';

export interface GalleryCallbacks {
  onHoverChange: (exhibit: Exhibit | null) => void;
  onFocusChange: (exhibit: Exhibit | null) => void;
  onProgressChange: (progress: number, activeSlot: number) => void;
  onReady: () => void;
}

export class GalleryController {
  private readonly canvas: HTMLCanvasElement;
  private readonly exhibits: Exhibit[];
  private readonly callbacks: GalleryCallbacks;
  private readonly scene: CorridorScene;
  private readonly rig: CameraRig;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(99, 99);

  private activeCategory: 'all' | ExhibitCategory = 'all';
  private hoveredId: string | null = null;
  private focusedId: string | null = null;
  private modalOpen = false;

  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private lastDragY = 0;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private lastReportedProgress = -1;
  private mediaCleanup: ExhibitMediaCleanup | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, exhibits: Exhibit[], callbacks: GalleryCallbacks) {
    this.canvas = canvas;
    this.exhibits = exhibits;
    this.callbacks = callbacks;

    this.scene = new CorridorScene(canvas, exhibits);
    this.rig = new CameraRig(this.scene.camera);

    this.bindEvents();

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    populateExhibitArtwork(this.scene.frames, !reduceMotion).then((cleanup) => {
      if (this.disposed) {
        cleanup.dispose();
        return;
      }
      this.mediaCleanup = cleanup;
      this.callbacks.onReady();
    });

    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
  }

  public setCategory(category: 'all' | ExhibitCategory): void {
    this.activeCategory = category;
    let firstMatch: ExhibitFrameHandle | null = null;

    for (const frame of this.scene.frames) {
      const match = category === 'all' || frame.exhibit.category === category;
      frame.dimTarget = match ? 1.0 : 0.17;
      if (match && !firstMatch) firstMatch = frame;
    }

    if (this.focusedId) {
      const focused = this.scene.frames.find((f) => f.exhibit.id === this.focusedId);
      if (focused && category !== 'all' && focused.exhibit.category !== category) {
        this.unfocus();
      }
    }

    if (firstMatch && !this.focusedId) {
      if (category === 'all') {
        this.rig.jumpToProgress(0);
      } else {
        this.rig.jumpToSlot(firstMatch.exhibit.slot);
      }
    }
  }

  public focusExhibitById(id: string): void {
    const frame = this.scene.frames.find((f) => f.exhibit.id === id);
    if (!frame) return;

    // If exhibit was dimmed by another category filter, restore 'all' cleanly
    if (this.activeCategory !== 'all' && frame.exhibit.category !== this.activeCategory) {
      this.activeCategory = 'all';
      for (const f of this.scene.frames) f.dimTarget = 1.0;
    }

    this.focusedId = id;
    this.rig.focusFrame(frame);
    this.setHover(null);

    for (const f of this.scene.frames) {
      f.hoverTarget = f.exhibit.id === id ? 0.85 : 0;
    }

    this.callbacks.onFocusChange(frame.exhibit);
  }

  public unfocus(): void {
    if (!this.focusedId) return;
    this.focusedId = null;
    this.rig.clearFocus();
    for (const f of this.scene.frames) {
      f.hoverTarget = 0;
    }
    this.callbacks.onFocusChange(null);
  }

  public stepExhibit(dir: 1 | -1): void {
    const matching = this.exhibits.filter(
      (e) => this.activeCategory === 'all' || e.category === this.activeCategory,
    );
    if (matching.length === 0) return;

    if (this.focusedId) {
      const idx = matching.findIndex((e) => e.id === this.focusedId);
      const next = matching[(idx + dir + matching.length) % matching.length];
      if (next) this.focusExhibitById(next.id);
    } else {
      this.rig.nudgeProgress(dir * 0.22);
    }
  }

  public jumpToProgress(progress: number): void {
    this.unfocus();
    this.rig.jumpToProgress(progress);
  }

  public jumpToSlot(slot: number): void {
    this.unfocus();
    this.rig.jumpToSlot(slot);
  }

  public snapNow(): void {
    this.rig.snapToTarget();
    this.scene.render(0.016, this.elapsed, this.rig.lookTarget);
  }

  private setHover(id: string | null): void {
    if (this.hoveredId === id) return;
    this.hoveredId = id;

    if (!this.focusedId) {
      for (const f of this.scene.frames) {
        f.hoverTarget = f.exhibit.id === id ? 1.0 : 0;
      }
    }

    this.canvas.style.cursor = id ? 'pointer' : this.isDragging ? 'grabbing' : 'grab';
    const ex = id ? this.exhibits.find((e) => e.id === id) ?? null : null;
    this.callbacks.onHoverChange(ex);
  }

  private pickFrameAtPointer(): ExhibitFrameHandle | null {
    if (this.focusedId || this.modalOpen) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.scene.camera);
    const hits = this.raycaster.intersectObjects(
      this.scene.frames.map((f) => f.hitMesh),
      false,
    );
    if (hits.length === 0) return null;
    const hitId = hits[0].object.userData.exhibitId as string | undefined;
    if (!hitId) return null;
    return this.scene.frames.find((f) => f.exhibit.id === hitId) ?? null;
  }

  private readonly onResize = (): void => {
    this.scene.resize(window.innerWidth, window.innerHeight);
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (this.modalOpen || this.focusedId) return;
    e.preventDefault();
    const delta = (e.deltaY + e.deltaX * 0.6) * 0.00046;
    this.rig.nudgeProgress(delta);
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
    this.pointerNdc.set(nx, ny);
    this.rig.setPointer(nx, -ny);

    if (this.isDragging && !this.focusedId && !this.modalOpen) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (Math.hypot(dx, dy) > 6) this.dragMoved = true;

      const step = (this.lastDragY - e.clientY) * 0.00145;
      this.lastDragY = e.clientY;
      this.rig.nudgeProgress(step);
      return;
    }

    const hit = this.pickFrameAtPointer();
    this.setHover(hit ? hit.exhibit.id : null);
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || this.modalOpen) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastDragY = e.clientY;
    if (!this.hoveredId && !this.focusedId) {
      this.canvas.style.cursor = 'grabbing';
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    this.isDragging = false;

    if (!this.dragMoved && !this.modalOpen) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNdc.set(
        ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1),
      );

      if (this.focusedId) {
        // Clicking empty gallery space outside the drawer closes focus cleanly
        this.unfocus();
      } else {
        const hit = this.pickFrameAtPointer();
        if (hit) {
          this.focusExhibitById(hit.exhibit.id);
        }
      }
    }

    this.canvas.style.cursor = this.hoveredId ? 'pointer' : 'grab';
  };

  private readonly onPointerLeave = (): void => {
    this.isDragging = false;
    this.pointerNdc.set(99, 99);
    this.rig.setPointer(0, 0);
    this.setHover(null);
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (this.modalOpen) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && this.focusedId) {
      e.preventDefault();
      this.unfocus();
      return;
    }

    if (this.focusedId) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.stepExhibit(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.stepExhibit(-1);
      }
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      this.rig.nudgeProgress(0.11);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      this.rig.nudgeProgress(-0.11);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      this.rig.nudgeProgress(0.18);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      this.rig.nudgeProgress(-0.18);
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize, { passive: true });
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp, { passive: true });
    this.canvas.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    window.addEventListener('keydown', this.onKeyDown);
  }

  private readonly tick = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.rig.update(dt);
    this.scene.render(dt, this.elapsed, this.rig.lookTarget);

    if (Math.abs(this.rig.currentProgress - this.lastReportedProgress) > 0.002) {
      this.lastReportedProgress = this.rig.currentProgress;
      const activeSlot = Math.min(4, Math.max(0, Math.round(this.rig.currentProgress * 4)));
      this.callbacks.onProgressChange(this.rig.currentProgress, activeSlot);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('keydown', this.onKeyDown);
    this.mediaCleanup?.dispose();
    this.scene.dispose();
  }
}

export function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
