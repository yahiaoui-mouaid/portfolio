import * as THREE from 'three';
import type { Exhibit } from '../data/gallery';
import type { ExhibitFrameHandle } from './CorridorScene';

const CANVAS_W = 768;
const CANVAS_H = 1272;

// Exact showcase window coordinates aligned with videoMesh in CorridorScene.ts
const WIN_W = CANVAS_W * 0.86;
const WIN_H = WIN_W * (10 / 16);
const WIN_X = (CANVAS_W - WIN_W) / 2;
const WIN_Y = CANVAS_H * (0.5 - 0.145) - WIN_H / 2;

const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Geist Variable", system-ui, sans-serif';
const MONO = '"Geist Mono Variable", ui-monospace, monospace';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawApiArtwork(ctx: CanvasRenderingContext2D, exhibit: Exhibit): void {
  const x = WIN_X;
  const y = WIN_Y;
  const w = WIN_W;
  const h = WIN_H;

  // Deep archival obsidian showcase panel
  const panelGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  panelGrad.addColorStop(0, '#161411');
  panelGrad.addColorStop(1, '#0c0b09');
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = panelGrad;
  ctx.fill();

  // Subtle architectural grid
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.clip();
  ctx.strokeStyle = 'rgba(216, 180, 108, 0.07)';
  ctx.lineWidth = 1;
  for (let gx = x + 44; gx < x + w; gx += 44) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y + 44; gy < y + h; gy += 44) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }

  // Warm ambient corner glow
  const glow = ctx.createRadialGradient(x + w * 0.85, y + h * 0.15, 10, x + w * 0.85, y + h * 0.15, 290);
  glow.addColorStop(0, 'rgba(222, 178, 96, 0.18)');
  glow.addColorStop(1, 'rgba(222, 178, 96, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  // Top bar of technical blueprint
  ctx.fillStyle = 'rgba(255, 240, 210, 0.04)';
  ctx.fillRect(x, y, w, 46);
  ctx.strokeStyle = 'rgba(216, 180, 108, 0.22)';
  ctx.beginPath();
  ctx.moveTo(x, y + 46);
  ctx.lineTo(x + w, y + 46);
  ctx.stroke();

  // Three delicate brass window dots
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + 26 + i * 16, y + 23, 4, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? 'rgba(216, 180, 108, 0.72)' : 'rgba(216, 180, 108, 0.24)';
    ctx.fill();
  }

  ctx.font = `500 16px ${MONO}`;
  ctx.fillStyle = 'rgba(232, 206, 152, 0.65)';
  ctx.textAlign = 'right';
  ctx.fillText('REST · BACK-END ARCHITECTURE', x + w - 22, y + 28);
  ctx.textAlign = 'left';

  // Endpoint signature
  const [method, path] = (exhibit.endpoint ?? 'GET /api/').split(' ');
  const pillY = y + 86;
  drawRoundedRect(ctx, x + 28, pillY, 82, 34, 6);
  ctx.fillStyle = 'rgba(216, 180, 108, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 180, 108, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = `600 17px ${MONO}`;
  ctx.fillStyle = '#f2d391';
  ctx.textAlign = 'center';
  ctx.fillText(method, x + 69, pillY + 23);

  ctx.textAlign = 'left';
  ctx.font = `500 23px ${MONO}`;
  ctx.fillStyle = '#f6efe2';
  ctx.fillText(path ?? '/', x + 126, pillY + 24);

  // Bespoke vector architectural motif per project
  if (exhibit.id === 'daim') {
    // Streak bars + Django app modules
    const barBaseY = y + 276;
    const heights = [48, 72, 60, 92, 82, 108, 96, 122, 114, 134, 104, 128];
    const barW = 28;
    const gap = 16;
    const startX = x + 36;
    heights.forEach((bh, i) => {
      const bx = startX + i * (barW + gap);
      const grad = ctx.createLinearGradient(bx, barBaseY - bh, bx, barBaseY);
      grad.addColorStop(0, i >= 9 ? 'rgba(240, 203, 128, 0.92)' : 'rgba(216, 180, 108, 0.52)');
      grad.addColorStop(1, 'rgba(216, 180, 108, 0.08)');
      drawRoundedRect(ctx, bx, barBaseY - bh, barW, bh, 4);
      ctx.fillStyle = grad;
      ctx.fill();
    });
    const modules = ['apps.users', 'apps.habits', 'apps.notes', 'HTTP-only JWT'];
    modules.forEach((m, i) => {
      const mx = x + 32 + i * 150;
      drawRoundedRect(ctx, mx, y + 314, 136, 40, 6);
      ctx.fillStyle = 'rgba(255, 244, 224, 0.04)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 180, 108, 0.28)';
      ctx.stroke();
      ctx.font = `500 14px ${MONO}`;
      ctx.fillStyle = '#dcc493';
      ctx.textAlign = 'center';
      ctx.fillText(m, mx + 68, y + 339);
    });
    ctx.textAlign = 'left';
  } else if (exhibit.id === 'techvault') {
    // Clean checkout pipeline nodes
    const steps = ['CATALOGUE', 'CART', 'JWT AUTH', 'CHECKOUT'];
    const cy = y + 225;
    ctx.strokeStyle = 'rgba(216, 180, 108, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 90, cy);
    ctx.lineTo(x + w - 90, cy);
    ctx.stroke();

    steps.forEach((label, i) => {
      const nx = x + 90 + i * 160;
      ctx.beginPath();
      ctx.arc(nx, cy, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#14120f';
      ctx.fill();
      ctx.strokeStyle = '#dfb972';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = `600 15px ${MONO}`;
      ctx.fillStyle = '#f2d391';
      ctx.textAlign = 'center';
      ctx.fillText(`0${i + 1}`, nx, cy + 5);

      ctx.font = `500 13px ${MONO}`;
      ctx.fillStyle = 'rgba(246, 239, 226, 0.78)';
      ctx.fillText(label, nx, cy + 52);
    });

    ctx.font = `400 16px ${MONO}`;
    ctx.fillStyle = 'rgba(216, 180, 108, 0.65)';
    ctx.fillText('200 OK · LIVE ON RENDER · PREDECESSOR TO BOUTIQUE', x + w / 2, y + 346);
    ctx.textAlign = 'left';
  } else {
    // Little Lemon: reservation table grid & auth layers
    const cols = 4;
    const rows = 2;
    const cw = 132;
    const ch = 64;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = x + 34 + c * (cw + 20);
        const by = y + 160 + r * (ch + 20);
        const active = (r === 0 && c === 1) || (r === 1 && c === 2);
        drawRoundedRect(ctx, bx, by, cw, ch, 6);
        ctx.fillStyle = active ? 'rgba(222, 178, 96, 0.2)' : 'rgba(255, 244, 224, 0.03)';
        ctx.fill();
        ctx.strokeStyle = active ? 'rgba(222, 178, 96, 0.78)' : 'rgba(216, 180, 108, 0.22)';
        ctx.stroke();

        ctx.font = `500 14px ${MONO}`;
        ctx.fillStyle = active ? '#f6d898' : 'rgba(232, 222, 206, 0.56)';
        ctx.textAlign = 'center';
        ctx.fillText(`T-0${r * 4 + c + 1}`, bx + cw / 2, by + 28);
        ctx.font = `400 12px ${MONO}`;
        ctx.fillText(active ? 'RESERVED' : 'OPEN', bx + cw / 2, by + 48);
      }
    }
    ctx.font = `400 15px ${MONO}`;
    ctx.fillStyle = 'rgba(216, 180, 108, 0.72)';
    ctx.textAlign = 'center';
    ctx.fillText('DJANGO · DJOSER · JWT · POSTGRESQL', x + w / 2, y + 356);
    ctx.textAlign = 'left';
  }

  ctx.restore();
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.strokeStyle = 'rgba(216, 180, 108, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawAcademicArtwork(ctx: CanvasRenderingContext2D, exhibit: Exhibit): void {
  const x = WIN_X;
  const y = WIN_Y;
  const w = WIN_W;
  const h = WIN_H;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Archival dark velvet card
  const bg = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy, w * 0.65);
  bg.addColorStop(0, '#1c1813');
  bg.addColorStop(1, '#0b0a08');
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.clip();

  if (exhibit.artKind === 'degree-msc') {
    // Concentric statistical/ML Gaussian manifold contours
    for (let i = 1; i <= 7; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, i * 48, i * 26, -0.24, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(232, 192, 118, ${Math.max(0.11, 0.44 - i * 0.045)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    // Delicate axes
    ctx.strokeStyle = 'rgba(232, 192, 118, 0.24)';
    ctx.beginPath();
    ctx.moveTo(x + 40, cy);
    ctx.lineTo(x + w - 40, cy);
    ctx.moveTo(cx, y + 36);
    ctx.lineTo(cx, y + h - 36);
    ctx.stroke();
  } else {
    // B.Sc. Statistics: clean golden scatter plot + least-squares regression line
    ctx.strokeStyle = 'rgba(205, 168, 100, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 70, y + h - 66);
    ctx.lineTo(x + w - 70, y + h - 66);
    ctx.moveTo(x + 70, y + h - 66);
    ctx.lineTo(x + 70, y + 60);
    ctx.stroke();

    // Confidence band
    ctx.beginPath();
    ctx.moveTo(x + 92, y + h - 86);
    ctx.lineTo(x + w - 88, y + 72);
    ctx.lineTo(x + w - 88, y + 128);
    ctx.lineTo(x + 92, y + h - 46);
    ctx.closePath();
    ctx.fillStyle = 'rgba(216, 180, 108, 0.09)';
    ctx.fill();

    // Regression fit line
    ctx.beginPath();
    ctx.moveTo(x + 92, y + h - 66);
    ctx.lineTo(x + w - 88, y + 100);
    ctx.strokeStyle = 'rgba(240, 203, 128, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Data points
    const pts = [
      [0.08, 0.14], [0.16, 0.25], [0.24, 0.21], [0.33, 0.4], [0.42, 0.36],
      [0.51, 0.56], [0.6, 0.52], [0.68, 0.68], [0.78, 0.74], [0.88, 0.85],
    ];
    for (const [px, py] of pts) {
      const dx = x + 92 + px * (w - 180);
      const dy = y + h - 66 - py * (h - 150);
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#f2d391';
      ctx.fill();
    }
  }

  // Classical serif monogram centered in double gold cartouche
  ctx.fillStyle = 'rgba(13, 12, 10, 0.78)';
  drawRoundedRect(ctx, cx - 138, cy - 68, 276, 136, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(222, 182, 106, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawRoundedRect(ctx, cx - 130, cy - 60, 260, 120, 2);
  ctx.strokeStyle = 'rgba(222, 182, 106, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `500 84px ${SERIF}`;
  ctx.fillStyle = '#f6ecd9';
  ctx.textAlign = 'center';
  ctx.fillText(exhibit.monogram ?? 'DEG', cx, cy + 28);

  ctx.font = `500 14px ${MONO}`;
  ctx.fillStyle = 'rgba(222, 182, 106, 0.75)';
  ctx.fillText((exhibit.institution ?? '').toUpperCase(), cx, y + h - 24);
  ctx.textAlign = 'left';

  ctx.restore();
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.strokeStyle = 'rgba(216, 180, 108, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawCertificateArtwork(ctx: CanvasRenderingContext2D, exhibit: Exhibit): void {
  const x = WIN_X;
  const y = WIN_Y;
  const w = WIN_W;
  const h = WIN_H;
  const cx = x + w / 2;
  const cy = y + h / 2;

  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, '#181511');
  bg.addColorStop(1, '#0b0a08');
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = bg;
  ctx.fill();

  // Inner archival double border
  drawRoundedRect(ctx, x + 18, y + 18, w - 36, h - 36, 4);
  ctx.strokeStyle = 'rgba(218, 178, 104, 0.42)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  drawRoundedRect(ctx, x + 26, y + 26, w - 52, h - 52, 2);
  ctx.strokeStyle = 'rgba(218, 178, 104, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Bespoke minimalist emblem per issuer
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 195, 122, 0.78)';
  ctx.lineWidth = 2.2;
  const ey = cy - 42;
  if (exhibit.artKind === 'cert-meta') {
    // Elegant minimalist golden infinity curve
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.08) {
      const denom = 1 + Math.sin(t) * Math.sin(t);
      const px = cx + (58 * Math.cos(t)) / denom;
      const py = ey + (58 * Math.sin(t) * Math.cos(t)) / denom;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (exhibit.artKind === 'cert-ibm') {
    // Crisp architectural horizontal data strata bars
    for (let i = 0; i < 6; i++) {
      const barW = 94 - Math.abs(i - 2.5) * 10;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 195, 122, 0.78)' : 'rgba(232, 195, 122, 0.34)';
      ctx.fillRect(cx - barW / 2, ey - 28 + i * 11, barW, 4.5);
    }
  } else {
    // Imperial College London: PCA ellipse + orthogonal eigenvectors
    ctx.beginPath();
    ctx.ellipse(cx, ey, 58, 28, -0.35, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232, 195, 122, 0.55)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 52, ey + 19);
    ctx.lineTo(cx + 52, ey - 19);
    ctx.moveTo(cx - 12, ey - 28);
    ctx.lineTo(cx + 12, ey + 28);
    ctx.strokeStyle = 'rgba(246, 215, 146, 0.85)';
    ctx.stroke();
  }
  ctx.restore();

  // Issuer nameplate
  ctx.textAlign = 'center';
  ctx.font = `600 34px ${SERIF}`;
  ctx.fillStyle = '#f6edd9';
  ctx.fillText((exhibit.institution ?? exhibit.monogram ?? '').toUpperCase(), cx, cy + 48);

  // Subtle decorative divider
  ctx.strokeStyle = 'rgba(218, 178, 104, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 88, cy + 72);
  ctx.lineTo(cx + 88, cy + 72);
  ctx.stroke();

  // Status badge pill
  const verified = exhibit.links.length > 0;
  const pillLabel = verified ? 'VERIFIED · COURSERA' : 'IN PROGRESS · COURSERA';
  drawRoundedRect(ctx, cx - 128, cy + 92, 256, 36, 18);
  ctx.fillStyle = verified ? 'rgba(222, 182, 106, 0.16)' : 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = verified ? 'rgba(222, 182, 106, 0.65)' : 'rgba(218, 178, 104, 0.28)';
  ctx.stroke();

  ctx.font = `500 14px ${MONO}`;
  ctx.fillStyle = verified ? '#f4d594' : '#c6baa7';
  ctx.fillText(pillLabel, cx, cy + 115);
  ctx.textAlign = 'left';

  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.strokeStyle = 'rgba(216, 180, 108, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/**
 * Generates a crisp HiDPI archival museum canvas texture for one exhibit.
 */
async function renderExhibitCanvasTexture(exhibit: Exhibit): Promise<THREE.CanvasTexture> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  // 1. Archival deep obsidian paper ground with warm overhead museum illumination falloff
  const baseGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  baseGrad.addColorStop(0, '#181511');
  baseGrad.addColorStop(0.45, '#11100d');
  baseGrad.addColorStop(1, '#090807');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const topSpot = ctx.createRadialGradient(CANVAS_W * 0.5, 40, 20, CANVAS_W * 0.5, 160, CANVAS_W * 0.85);
  topSpot.addColorStop(0, 'rgba(235, 190, 112, 0.14)');
  topSpot.addColorStop(1, 'rgba(235, 190, 112, 0)');
  ctx.fillStyle = topSpot;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Fine archival outer mat hairline
  ctx.strokeStyle = 'rgba(214, 174, 102, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(26, 26, CANVAS_W - 52, CANVAS_H - 52);

  // 2. Museum Exhibition Masthead
  ctx.font = `500 20px ${MONO}`;
  ctx.fillStyle = '#d9b56c';
  ctx.textAlign = 'left';
  ctx.fillText(`NO. ${exhibit.number}`, 54, 88);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(240, 232, 218, 0.72)';
  ctx.fillText(`${exhibit.categoryLabel.toUpperCase()} · ${exhibit.year.toUpperCase()}`, CANVAS_W - 54, 88);
  ctx.textAlign = 'left';

  // Masthead hairline divider
  ctx.strokeStyle = 'rgba(214, 174, 102, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(54, 114);
  ctx.lineTo(CANVAS_W - 54, 114);
  ctx.stroke();

  // Secondary badge / tag label above artwork window
  ctx.font = `500 17px ${SANS}`;
  ctx.fillStyle = 'rgba(217, 181, 108, 0.85)';
  ctx.fillText(exhibit.badge.toUpperCase(), 54, 168);

  if (exhibit.side === 'left') {
    ctx.textAlign = 'right';
    ctx.font = `400 16px ${MONO}`;
    ctx.fillStyle = 'rgba(216, 206, 190, 0.45)';
    ctx.fillText('LEFT WING · BUILT WORK', CANVAS_W - 54, 168);
  } else {
    ctx.textAlign = 'right';
    ctx.font = `400 16px ${MONO}`;
    ctx.fillStyle = 'rgba(216, 206, 190, 0.45)';
    ctx.fillText('RIGHT WING · CREDENTIALS', CANVAS_W - 54, 168);
  }
  ctx.textAlign = 'left';

  // 3. Centerpiece Visual Window (aligned identically across all frames)
  if (exhibit.artKind === 'video') {
    const posterImg = exhibit.posterSrc ? await loadImage(exhibit.posterSrc) : null;
    ctx.save();
    drawRoundedRect(ctx, WIN_X, WIN_Y, WIN_W, WIN_H, 6);
    ctx.fillStyle = '#0e0d0b';
    ctx.fill();
    ctx.clip();
    if (posterImg) {
      // Cover-crop poster cleanly into the 16:10 showcase window
      const imgAspect = posterImg.width / Math.max(posterImg.height, 1);
      const winAspect = WIN_W / WIN_H;
      let sx = 0;
      let sy = 0;
      let sw = posterImg.width;
      let sh = posterImg.height;
      if (imgAspect > winAspect) {
        sw = posterImg.height * winAspect;
        sx = (posterImg.width - sw) / 2;
      } else {
        sh = posterImg.width / winAspect;
        sy = (posterImg.height - sh) / 2;
      }
      ctx.drawImage(posterImg, sx, sy, sw, sh, WIN_X, WIN_Y, WIN_W, WIN_H);
      // Subtle museum warmth glaze so bright white UI posters integrate gracefully into dark gold gallery
      ctx.fillStyle = 'rgba(18, 14, 10, 0.14)';
      ctx.fillRect(WIN_X, WIN_Y, WIN_W, WIN_H);
    }
    ctx.restore();
    drawRoundedRect(ctx, WIN_X, WIN_Y, WIN_W, WIN_H, 6);
    ctx.strokeStyle = 'rgba(216, 180, 108, 0.44)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (exhibit.artKind === 'api') {
    drawApiArtwork(ctx, exhibit);
  } else if (exhibit.artKind === 'degree-msc' || exhibit.artKind === 'degree-bsc') {
    drawAcademicArtwork(ctx, exhibit);
  } else {
    drawCertificateArtwork(ctx, exhibit);
  }

  // 4. Lower Curatorial Typography Block
  let curY = WIN_Y + WIN_H + 88;

  // Exhibit Serif Title
  ctx.font = `600 66px ${SERIF}`;
  ctx.fillStyle = '#f7f1e5';
  const titleLines = wrapText(ctx, exhibit.title, CANVAS_W - 108, 2);
  for (const line of titleLines) {
    ctx.fillText(line, 54, curY);
    curY += 68;
  }

  // Concise subtitle / hook
  curY += 6;
  ctx.font = `400 26px ${SANS}`;
  ctx.fillStyle = '#bfb3a0';
  const subLines = wrapText(ctx, exhibit.subtitle, CANVAS_W - 108, 2);
  for (const line of subLines) {
    ctx.fillText(line, 54, curY);
    curY += 36;
  }

  // Key metric / stat highlight strip
  if (exhibit.stat) {
    curY += 20;
    ctx.strokeStyle = 'rgba(214, 174, 102, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(54, curY - 12);
    ctx.lineTo(CANVAS_W - 54, curY - 12);
    ctx.stroke();

    ctx.font = `600 32px ${MONO}`;
    ctx.fillStyle = '#e4c27d';
    ctx.fillText(exhibit.stat.value, 54, curY + 34);

    const valW = ctx.measureText(exhibit.stat.value).width;
    ctx.font = `400 20px ${SANS}`;
    ctx.fillStyle = '#a89c8a';
    const statLabelLines = wrapText(ctx, exhibit.stat.label, CANVAS_W - 128 - valW, 2);
    statLabelLines.forEach((line, idx) => {
      ctx.fillText(line, 54 + valW + 22, curY + 20 + idx * 26);
    });
    curY += 66;
  }

  // Bottom restrained tech/focus tag row
  const tagY = CANVAS_H - 128;
  let tagX = 54;
  ctx.font = `500 16px ${MONO}`;
  const visibleTags = exhibit.tags.slice(0, 4);
  for (const tag of visibleTags) {
    const tw = ctx.measureText(tag).width + 26;
    if (tagX + tw > CANVAS_W - 54) break;
    drawRoundedRect(ctx, tagX, tagY, tw, 36, 5);
    ctx.fillStyle = 'rgba(216, 180, 108, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 180, 108, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#d9c59d';
    ctx.fillText(tag, tagX + 13, tagY + 23);
    tagX += tw + 12;
  }

  // Bottom micro-cue
  ctx.font = `500 15px ${MONO}`;
  ctx.fillStyle = 'rgba(217, 181, 108, 0.56)';
  ctx.fillText('CLICK TO INSPECT EXHIBIT', 54, CANVAS_H - 54);
  ctx.textAlign = 'right';
  ctx.fillText('→', CANVAS_W - 54, CANVAS_H - 54);
  ctx.textAlign = 'left';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export interface ExhibitMediaCleanup {
  dispose: () => void;
}

/**
 * Generates and binds artwork textures + muted live video textures for all gallery frames.
 */
export async function populateExhibitArtwork(
  frames: ExhibitFrameHandle[],
  allowVideoAutoplay: boolean,
): Promise<ExhibitMediaCleanup> {
  // Wait briefly for local web fonts (Cormorant Garamond / Geist) so canvas typography is razor crisp
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise((r) => setTimeout(r, 350)),
    ]);
  } catch {
    // Proceed even if FontFaceSet isn't available
  }

  const textures: THREE.Texture[] = [];
  const videos: HTMLVideoElement[] = [];

  await Promise.all(
    frames.map(async (frame) => {
      const tex = await renderExhibitCanvasTexture(frame.exhibit);
      textures.push(tex);
      frame.setArtworkTexture(tex);

      // Attach GPU-native live looping video inside featured video frames
      if (allowVideoAutoplay && frame.exhibit.video) {
        const video = document.createElement('video');
        video.src = frame.exhibit.video;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.crossOrigin = 'anonymous';
        videos.push(video);

        const attach = () => {
          const vTex = new THREE.VideoTexture(video);
          vTex.colorSpace = THREE.SRGBColorSpace;
          vTex.minFilter = THREE.LinearFilter;
          vTex.magFilter = THREE.LinearFilter;
          textures.push(vTex);
          frame.setVideoTexture(vTex);
          video.play().catch(() => {});
        };

        if (video.readyState >= 2) {
          attach();
        } else {
          video.addEventListener('canplay', attach, { once: true });
        }
      }
    }),
  );

  return {
    dispose: () => {
      for (const v of videos) {
        v.pause();
        v.removeAttribute('src');
        v.load();
      }
      for (const t of textures) {
        t.dispose();
      }
    },
  };
}
