import * as THREE from 'three';
import type { Exhibit, WallSide } from '../data/gallery';
import {
  CORRIDOR,
  LEFT_WALL_RADIUS,
  RIGHT_WALL_RADIUS,
  arcToWorld,
  exhibitTheta,
  wallFacingRotationY,
  wallInwardNormal,
} from './curve';

export interface ExhibitFrameHandle {
  exhibit: Exhibit;
  theta: number;
  side: WallSide;
  root: THREE.Group;
  movableGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  worldCenter: THREE.Vector3;
  inwardNormal: THREE.Vector3;
  hoverCurrent: number;
  hoverTarget: number;
  dimCurrent: number;
  dimTarget: number;
  setArtworkTexture: (tex: THREE.Texture) => void;
  setVideoTexture: (tex: THREE.Texture) => void;
}

const FOG_COLOR = new THREE.Color('#090807');
const BG_COLOR = new THREE.Color('#070605');

/**
 * Builds a smooth curved quad strip along theta ∈ [thetaStart, thetaEnd]
 * connecting profile edge (r0, y0) to (r1, y1).
 * Winding gives normal along (dP/dtheta) × (P1 - P0).
 */
function buildCurvedStrip(
  r0: number,
  y0: number,
  r1: number,
  y1: number,
  thetaStart: number,
  thetaEnd: number,
  segments = 128,
  uvRepeatU = 1,
  uvRepeatV = 1,
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const normals = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const prof = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const theta = thetaStart + u * (thetaEnd - thetaStart);

    arcToWorld(theta, r0, y0, p0);
    arcToWorld(theta, r1, y1, p1);

    tangent.set(Math.sin(theta), 0, -Math.cos(theta));
    prof.subVectors(p1, p0);
    normal.crossVectors(tangent, prof).normalize();

    const vIdx = i * 2;
    positions[vIdx * 3] = p0.x;
    positions[vIdx * 3 + 1] = p0.y;
    positions[vIdx * 3 + 2] = p0.z;

    positions[(vIdx + 1) * 3] = p1.x;
    positions[(vIdx + 1) * 3 + 1] = p1.y;
    positions[(vIdx + 1) * 3 + 2] = p1.z;

    normals[vIdx * 3] = normal.x;
    normals[vIdx * 3 + 1] = normal.y;
    normals[vIdx * 3 + 2] = normal.z;

    normals[(vIdx + 1) * 3] = normal.x;
    normals[(vIdx + 1) * 3 + 1] = normal.y;
    normals[(vIdx + 1) * 3 + 2] = normal.z;

    uvs[vIdx * 2] = u * uvRepeatU;
    uvs[vIdx * 2 + 1] = 0;

    uvs[(vIdx + 1) * 2] = u * uvRepeatU;
    uvs[(vIdx + 1) * 2 + 1] = uvRepeatV;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Procedural brushed antique-brass PBR textures (neutral bright tones so material color doesn't double-darken). */
function createBrushedBrassTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;
  cctx.fillStyle = '#f2deb0';
  cctx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#484848';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = (Math.sin(y * 1.9) * 0.5 + (Math.random() - 0.5)) * 18;
    const r = Math.min(255, Math.max(195, 240 + shade));
    const g = Math.min(255, Math.max(175, 218 + shade * 0.85));
    const b = Math.min(255, Math.max(130, 168 + shade * 0.55));
    cctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    cctx.fillRect(0, y, size, 1);

    const rv = Math.min(130, Math.max(42, 74 + shade * 2.0)) | 0;
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, size, 1);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

/** Procedural warm museum environment map via PMREM so satin-brass frames gleam realistically. */
function createMuseumEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#14110e');

  // Overhead warm amber ceiling gallery strips (cast rich golden highlights across top bevels of brass frames)
  const stripMatHot = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdfa0').multiplyScalar(4.2) });
  const stripMatMid = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e09b44').multiplyScalar(2.4) });
  const stripMatBase = new THREE.MeshBasicMaterial({ color: new THREE.Color('#f7c774').multiplyScalar(2.2) });

  const stripGeo = new THREE.PlaneGeometry(14, 1.4);
  for (const x of [-4.5, 0, 4.5]) {
    const topStrip = new THREE.Mesh(stripGeo, x === 0 ? stripMatHot : stripMatMid);
    topStrip.position.set(x, 6, 0);
    topStrip.rotation.x = Math.PI / 2;
    envScene.add(topStrip);
  }

  // Side warm ambient panels & low baseboard warm glow bands
  const sideGeo = new THREE.PlaneGeometry(16, 0.7);
  for (const side of [-1, 1]) {
    const baseBand = new THREE.Mesh(sideGeo, stripMatBase);
    baseBand.position.set(side * 6, -3.5, 0);
    baseBand.rotation.y = -side * (Math.PI / 2);
    envScene.add(baseBand);

    const upperBand = new THREE.Mesh(sideGeo, stripMatHot);
    upperBand.position.set(side * 5.5, 4.2, 0);
    upperBand.rotation.y = -side * (Math.PI / 2);
    envScene.add(upperBand);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  stripGeo.dispose();
  sideGeo.dispose();
  stripMatHot.dispose();
  stripMatMid.dispose();
  stripMatBase.dispose();
  return rt.texture;
}

/** Procedural subtle matte architectural plaster texture (light neutral grain so material color controls darkness). */
function createMatteWallTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = (i / size) | 0;
    const grain = (Math.random() - 0.5) * 14;
    const cloud = Math.sin(x * 0.05) * Math.cos(y * 0.05) * 9;
    const v = Math.max(195, Math.min(248, 224 + grain + cloud));
    d[i * 4] = v;
    d[i * 4 + 1] = v - 2;
    d[i * 4 + 2] = v - 6;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Subtle vertical museum architectural panel joint seam
  ctx.fillStyle = 'rgba(30, 26, 22, 0.36)';
  ctx.fillRect(0, 0, 2, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

/**
 * Builds a realistic mitered 3D satin-brass picture frame around (innerW × innerH).
 */
function buildMiteredBrassFrame(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  depth: number,
  brassMat: THREE.Material,
  recessMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const hw = outerW / 2;
  const hh = outerH / 2;
  const iw = innerW / 2;
  const ih = innerH / 2;
  const bw = (outerW - innerW) / 2;
  const mw = hw - bw * 0.42;
  const mh = hh - bw * 0.42;

  // Build mitered beveled profile for all 4 sides cleanly
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  function pushQuad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    uScale = 1,
  ) {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    uvs.push(0, 0, uScale, 0, uScale, 1, 0, 1);
    indices.push(base, base + 3, base + 2, base, base + 2, base + 1);
  }

  // Outer perimeter ring (back -> front edge)
  const oBL0: [number, number, number] = [-hw, -hh, 0];
  const oBR0: [number, number, number] = [hw, -hh, 0];
  const oTR0: [number, number, number] = [hw, hh, 0];
  const oTL0: [number, number, number] = [-hw, hh, 0];

  const oBL1: [number, number, number] = [-hw, -hh, depth];
  const oBR1: [number, number, number] = [hw, -hh, depth];
  const oTR1: [number, number, number] = [hw, hh, depth];
  const oTL1: [number, number, number] = [-hw, hh, depth];

  // Raised mitered crest ridge
  const mBL: [number, number, number] = [-mw, -mh, depth + 0.022];
  const mBR: [number, number, number] = [mw, -mh, depth + 0.022];
  const mTR: [number, number, number] = [mw, mh, depth + 0.022];
  const mTL: [number, number, number] = [-mw, mh, depth + 0.022];

  // Inner lip stepping down toward the artwork
  const iBL1: [number, number, number] = [-iw, -ih, depth * 0.56];
  const iBR1: [number, number, number] = [iw, -ih, depth * 0.56];
  const iTR1: [number, number, number] = [iw, ih, depth * 0.56];
  const iTL1: [number, number, number] = [-iw, ih, depth * 0.56];

  const iBL0: [number, number, number] = [-iw, -ih, 0.015];
  const iBR0: [number, number, number] = [iw, -ih, 0.015];
  const iTR0: [number, number, number] = [iw, ih, 0.015];
  const iTL0: [number, number, number] = [-iw, ih, 0.015];

  // Outer side skirts
  pushQuad(oTL0, oTR0, oTR1, oTL1, 2); // Top outer
  pushQuad(oBR0, oBL0, oBL1, oBR1, 2); // Bottom outer
  pushQuad(oBL0, oTL0, oTL1, oBL1, 3); // Left outer
  pushQuad(oTR0, oBR0, oBR1, oTR1, 3); // Right outer

  // Outer-to-crest bevel (catches warm overhead sconce highlight!)
  pushQuad(oTL1, oTR1, mTR, mTL, 2);
  pushQuad(oBR1, oBL1, mBL, mBR, 2);
  pushQuad(oBL1, oTL1, mTL, mBL, 3);
  pushQuad(oTR1, oBR1, mBR, mTR, 3);

  // Crest-to-inner-lip sloped bevel
  pushQuad(mTL, mTR, iTR1, iTL1, 2);
  pushQuad(mBR, mBL, iBL1, iBR1, 2);
  pushQuad(mBL, mTL, iTL1, iBL1, 3);
  pushQuad(mTR, mBR, iBR1, iTR1, 3);

  // Inner rabbet walls dropping to canvas
  pushQuad(iTL1, iTR1, iTR0, iTL0, 2);
  pushQuad(iBR1, iBL1, iBL0, iBR0, 2);
  pushQuad(iBL1, iTL1, iTL0, iBL0, 3);
  pushQuad(iTR1, iBR1, iBR0, iTR0, 3);

  const frameGeo = new THREE.BufferGeometry();
  frameGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  frameGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  frameGeo.setIndex(indices);
  frameGeo.computeVertexNormals();

  const frameMesh = new THREE.Mesh(frameGeo, brassMat);
  group.add(frameMesh);

  // Dark obsidian shadow backing plate behind canvas
  const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(innerW + 0.02, innerH + 0.02), recessMat);
  backPlate.position.z = 0.012;
  group.add(backPlate);

  return group;
}

/**
 * Custom GLSL curved wall spotlight wash shader:
 * Produces the iconic wide warm-amber cone cascading from each sconce down onto the wall & gold frame.
 */
function createWallSpotlightMaterial(baseIntensity = 1.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uIntensity: { value: baseIntensity },
      uColorHot: { value: new THREE.Color('#ffdfb0') },
      uColorMid: { value: new THREE.Color('#d98d38') },
      uColorDeep: { value: new THREE.Color('#5a2d0a') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform vec3 uColorHot;
      uniform vec3 uColorMid;
      uniform vec3 uColorDeep;
      varying vec2 vUv;

      void main() {
        // vUv.x in [0,1] across wall width; vUv.y = 1.0 at ceiling sconce, 0.0 near floor
        float dx = (vUv.x - 0.5) * 2.0;
        float dy = 1.0 - vUv.y; // 0 at sconce, 1 at bottom

        // Conical beam widens smoothly as light travels downward
        float coneWidth = mix(0.14, 0.96, pow(clamp(dy, 0.0, 1.0), 0.72));
        float radial = abs(dx) / max(coneWidth, 0.001);
        float beamMask = exp(-radial * radial * 2.55);

        // Soft sharp cutoff above fixture and smooth vertical falloff downward
        float topEdge = smoothstep(0.0, 0.045, dy);
        float verticalDecay = pow(1.0 - clamp(dy, 0.0, 1.0), 1.45);
        float hotSpot = exp(-((dx * dx) * 16.0 + (dy * dy) * 28.0));

        // Secondary wide soft wall spill around the frame
        float spill = exp(-((dx * dx) * 2.4 + pow(dy - 0.28, 2.0) * 5.2)) * 0.28;

        float strength = (beamMask * verticalDecay * 0.92 + hotSpot * 0.85 + spill) * topEdge;
        // Edge fade to zero cleanly on quad borders
        float edgeFade = smoothstep(1.0, 0.72, abs(dx)) * smoothstep(1.0, 0.86, dy);
        strength *= edgeFade;

        vec3 col = mix(uColorDeep, uColorMid, smoothstep(0.05, 0.52, strength));
        col = mix(col, uColorHot, smoothstep(0.45, 1.15, strength + hotSpot * 0.55));

        // Subtle dithering to prevent dark gradient banding
        float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        vec3 finalCol = max(col * strength * 1.05 * uIntensity + dither, 0.0);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Subtle volumetric air light-cone veil directly beneath each ceiling sconce. */
function createAirConeMaterial(baseIntensity = 1.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uIntensity: { value: baseIntensity },
      uColor: { value: new THREE.Color('#f6bc6a') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.5);
        float vertical = smoothstep(0.0, 0.65, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        float alpha = fresnel * vertical * 0.085 * uIntensity;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
  });
}

/** Separable 9-tap Gaussian blur shader for the polished floor reflection pass. */
function createBlurPassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: null },
      uDirection: { value: new THREE.Vector2(1 / 512, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uDirection;
      varying vec2 vUv;

      void main() {
        vec4 sum = texture2D(tDiffuse, vUv) * 0.2270270270;
        sum += texture2D(tDiffuse, vUv + uDirection * 1.3846153846) * 0.3162162162;
        sum += texture2D(tDiffuse, vUv - uDirection * 1.3846153846) * 0.3162162162;
        sum += texture2D(tDiffuse, vUv + uDirection * 3.2307692308) * 0.0702702703;
        sum += texture2D(tDiffuse, vUv - uDirection * 3.2307692308) * 0.0702702703;
        gl_FragColor = sum;
      }
    `,
  });
}

/**
 * Dark polished obsidian floor shader sampling real-time sharp + blurred planar reflections
 * with subtle stone micro-roughness, architectural slate seams, Fresnel, and warm baseboard spill.
 */
function createPolishedFloorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tReflectSharp: { value: null },
      tReflectBlur: { value: null },
      uReflectViewProj: { value: new THREE.Matrix4() },
      uCorridorRadius: { value: CORRIDOR.radius },
      uLeftWallR: { value: LEFT_WALL_RADIUS },
      uRightWallR: { value: RIGHT_WALL_RADIUS },
      uFogColor: { value: FOG_COLOR },
      uFogDensity: { value: 0.036 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tReflectSharp;
      uniform sampler2D tReflectBlur;
      uniform mat4 uReflectViewProj;
      uniform float uCorridorRadius;
      uniform float uLeftWallR;
      uniform float uRightWallR;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 3; i++) {
          v += amp * noise(p);
          p *= 2.03;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        // Compute curved radial distance from corridor center of curvature
        vec2 rel = vec2(uCorridorRadius - vWorldPos.x, -vWorldPos.z);
        float r = length(rel);
        float theta = atan(rel.y, rel.x);
        float distLeft = abs(uLeftWallR - r);
        float distRight = abs(r - uRightWallR);
        float wallDist = min(distLeft, distRight);

        // Subtle polished dark stone mottling & faint large-format gallery slab seams
        float stone = fbm(vWorldPos.xz * 1.15);
        float fineGrain = noise(vWorldPos.xz * 7.5);
        float seamR = smoothstep(0.018, 0.0, abs(fract((r - uRightWallR) / 1.45) - 0.5));
        float seamT = smoothstep(0.012, 0.0, abs(fract(theta * 14.0) - 0.5));
        float seamMask = max(seamR, seamT) * 0.22;

        // Projective planar reflection UV from mirrored camera
        vec4 clipPos = uReflectViewProj * vec4(vWorldPos, 1.0);
        vec2 reflUv = clipPos.xy / max(clipPos.w, 0.0001) * 0.5 + 0.5;

        // Tiny roughness ripple modulated by stone mottling (stronger in corridor center, crisp near LEDs)
        float rippleAmt = mix(0.0012, 0.0052, smoothstep(0.05, 1.5, wallDist));
        vec2 jitter = vec2(stone - 0.5, fineGrain - 0.5) * rippleAmt;
        vec2 uvSample = clamp(reflUv + jitter, vec2(0.002), vec2(0.998));

        vec3 sharpRefl = texture2D(tReflectSharp, uvSample).rgb;
        vec3 blurRefl = texture2D(tReflectBlur, uvSample).rgb;

        // Sharp near baseboard LEDs, lushly blurred further onto the floor
        float blurMix = smoothstep(0.04, 1.15, wallDist) * 0.78 + stone * 0.16;
        vec3 reflection = mix(sharpRefl, blurRefl, clamp(blurMix, 0.0, 0.94));

        // View-angle Fresnel for satin-polished dark obsidian concrete
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = max(V.y, 0.001);
        float fresnel = mix(0.32, 0.84, pow(1.0 - ndotv, 2.6));

        // Base dark charcoal stone color with subtle roughness variation
        vec3 baseFloor = mix(vec3(0.018, 0.016, 0.014), vec3(0.036, 0.031, 0.026), stone);
        baseFloor *= (1.0 - seamMask);

        // Warm baseboard LED floor-grazing glow directly along both curved walls
        float ledGrazing = exp(-wallDist * 4.8) * 0.55 + exp(-wallDist * 1.4) * 0.09;
        vec3 ledColor = vec3(0.95, 0.68, 0.34) * ledGrazing;

        // Combine floor albedo, satin reflection, and warm baseboard spill
        float glossMask = mix(0.76, 1.04, stone) * (1.0 - seamMask * 0.5);
        vec3 col = baseFloor + reflection * fresnel * 0.78 * glossMask + ledColor;

        // Exponential distance fog matching the corridor walls & ceiling
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Custom wall-base warm LED ambient bleed material (runs smoothly along bottom of both curved walls).
 */
function createWallBaseGlowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#f4ae55') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float glow = exp(-vUv.y * 5.2) * 0.36;
        gl_FragColor = vec4(uColor * glow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export class CorridorScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly frames: ExhibitFrameHandle[] = [];

  private readonly reflectCamera: THREE.PerspectiveCamera;
  private readonly floorMesh: THREE.Mesh;
  private readonly floorMaterial: THREE.ShaderMaterial;
  private rtReflect: THREE.WebGLRenderTarget;
  private rtBlurH: THREE.WebGLRenderTarget;
  private rtBlurV: THREE.WebGLRenderTarget;
  private readonly blurScene: THREE.Scene;
  private readonly blurCamera: THREE.OrthographicCamera;
  private readonly blurMaterial: THREE.ShaderMaterial;
  private readonly reflectViewProj = new THREE.Matrix4();

  private readonly brassLightLead: THREE.PointLight;
  private readonly brassLightTrail: THREE.PointLight;
  private readonly dustPoints: THREE.Points;
  private readonly spotMaterials: Map<string, { wall: THREE.ShaderMaterial; air: THREE.ShaderMaterial; lens: THREE.MeshBasicMaterial }> =
    new Map();

  private readonly canvasMaterials: Map<string, THREE.MeshBasicMaterial> = new Map();
  private readonly brassMaterials: Map<string, THREE.MeshStandardMaterial> = new Map();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(canvas: HTMLCanvasElement, exhibits: Exhibit[]) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = BG_COLOR;
    this.scene.fog = new THREE.FogExp2(FOG_COLOR.getHex(), 0.032);

    const envTex = createMuseumEnvironment(this.renderer);
    this.scene.environment = envTex;
    this.disposables.push(envTex);

    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 80);
    this.reflectCamera = new THREE.PerspectiveCamera(52, aspect, 0.1, 80);

    // Warm gallery ambient + hemisphere lighting for sculptural matte charcoal walls & gleaming brass frames
    const ambient = new THREE.AmbientLight('#46382b', 0.95);
    const hemi = new THREE.HemisphereLight('#ffe0b4', '#211a14', 0.85);
    this.scene.add(ambient, hemi);

    // Two smooth warm point lights tracking the visitor for authentic metallic specular highlights on brass frames
    this.brassLightLead = new THREE.PointLight('#ffd492', 11.0, 18, 1.5);
    this.brassLightTrail = new THREE.PointLight('#f5b862', 6.5, 16, 1.6);
    this.scene.add(this.brassLightLead, this.brassLightTrail);

    // Offscreen planar reflection & 2-pass blur render targets (UnsignedByteType for universal WebGL compatibility)
    const { rw, rh } = this.computeReflectionSize(window.innerWidth, window.innerHeight);
    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    };
    this.rtReflect = new THREE.WebGLRenderTarget(rw, rh, rtOpts);
    this.rtBlurH = new THREE.WebGLRenderTarget(rw, rh, { ...rtOpts, depthBuffer: false });
    this.rtBlurV = new THREE.WebGLRenderTarget(rw, rh, { ...rtOpts, depthBuffer: false });

    // Fullscreen quad blur pipeline
    this.blurScene = new THREE.Scene();
    this.blurCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.blurMaterial = createBlurPassMaterial();
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.blurScene.add(new THREE.Mesh(quadGeo, this.blurMaterial));
    this.disposables.push(quadGeo, this.blurMaterial);

    // Build curved architectural corridor shell (walls, ceiling, stepped soffit, glowing baseboards)
    this.buildCorridorArchitecture();

    // Build polished reflective obsidian floor
    this.floorMaterial = createPolishedFloorMaterial();
    this.floorMaterial.uniforms.tReflectSharp.value = this.rtReflect.texture;
    this.floorMaterial.uniforms.tReflectBlur.value = this.rtBlurV.texture;
    const floorGeo = buildCurvedStrip(
      RIGHT_WALL_RADIUS - 0.08,
      0,
      LEFT_WALL_RADIUS + 0.08,
      0,
      CORRIDOR.thetaStart,
      CORRIDOR.thetaEnd,
      140,
    );
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMaterial);
    this.floorMesh.renderOrder = 1;
    this.scene.add(this.floorMesh);
    this.disposables.push(floorGeo, this.floorMaterial);

    // Build all 10 interactive brass exhibits & overhead spotlights
    this.buildExhibits(exhibits);

    // Build distant architectural continuation sconces curving gracefully around the bend
    this.buildContinuationSconces();

    // Subtle floating museum dust motes illuminated by warm corridor light
    this.dustPoints = this.buildDustMotes();
    this.scene.add(this.dustPoints);
  }

  private computeReflectionSize(w: number, h: number): { rw: number; rh: number } {
    const scale = 0.5;
    return {
      rw: Math.max(256, Math.min(960, Math.round(w * scale))),
      rh: Math.max(160, Math.min(540, Math.round(h * scale))),
    };
  }

  private buildCorridorArchitecture(): void {
    const wallTex = createMatteWallTexture();
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#2d2823',
      map: wallTex,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.45,
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: '#171513',
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.3,
    });
    const soffitTrimMat = new THREE.MeshStandardMaterial({
      color: '#3a342d',
      roughness: 0.36,
      metalness: 0.62,
      envMapIntensity: 1.1,
    });
    const ledMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff2cc').multiplyScalar(1.85),
    });
    const baseGlowMat = createWallBaseGlowMaterial();
    const t0 = CORRIDOR.thetaStart;
    const t1 = CORRIDOR.thetaEnd;

    const addStrip = (
      r0: number,
      y0: number,
      r1: number,
      y1: number,
      mat: THREE.Material,
      segs = 140,
      renderOrder = 0,
    ) => {
      const geo = buildCurvedStrip(r0, y0, r1, y1, t0, t1, segs);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = renderOrder;
      this.scene.add(mesh);
      this.disposables.push(geo);
    };

    const rL = LEFT_WALL_RADIUS;
    const rR = RIGHT_WALL_RADIUS;
    const h = CORRIDOR.height;
    const sh = CORRIDOR.soffitHeight;
    const sd = CORRIDOR.soffitDepth;

    // Main curved outer (left) & inner (right) matte obsidian walls (starting above 0.065 baseboard cove)
    addStrip(rL, 0.065, rL, sh, wallMat);
    addStrip(rR, sh, rR, 0.065, wallMat);

    // Recessed matte dark cove backing behind baseboard LEDs
    addStrip(rL + 0.04, 0, rL + 0.04, 0.07, ceilingMat);
    addStrip(rR - 0.04, 0.07, rR - 0.04, 0, ceilingMat);

    // Continuous warm glowing baseboard LED strips along BOTH curved walls
    addStrip(rL + 0.015, 0.012, rL + 0.015, 0.056, ledMat);
    addStrip(rR - 0.015, 0.056, rR - 0.015, 0.012, ledMat);

    // Subtle upward warm LED glow wash along lower 0.36 units of both walls
    addStrip(rL - 0.004, 0.065, rL - 0.004, 0.42, baseGlowMat, 128, 2);
    const rightBaseGlowGeo = buildCurvedStrip(rR + 0.004, 0.42, rR + 0.004, 0.065, t0, t1, 128);
    const rightUv = rightBaseGlowGeo.getAttribute('uv');
    for (let i = 0; i < rightUv.count; i++) {
      rightUv.setY(i, 1 - rightUv.getY(i));
    }
    const rightBaseGlowMesh = new THREE.Mesh(rightBaseGlowGeo, baseGlowMat);
    rightBaseGlowMesh.renderOrder = 2;
    this.scene.add(rightBaseGlowMesh);
    this.disposables.push(rightBaseGlowGeo);

    // Stepped upper architectural soffit / cornice (distinctive feature of the reference image)
    // Left soffit underside + vertical inner fascia + brushed metal corner trim
    addStrip(rL, sh, rL - sd, sh, soffitTrimMat);
    addStrip(rL - sd, sh, rL - sd, h, wallMat);
    addStrip(rL - sd + 0.01, sh - 0.025, rL - sd + 0.01, sh + 0.025, soffitTrimMat);

    // Right soffit underside + vertical inner fascia + brushed metal corner trim
    addStrip(rR + sd, sh, rR, sh, soffitTrimMat);
    addStrip(rR + sd, h, rR + sd, sh, wallMat);
    addStrip(rR + sd - 0.01, sh + 0.025, rR + sd - 0.01, sh - 0.025, soffitTrimMat);

    // Recessed central dark ceiling vault
    addStrip(rL - sd, h, rR + sd, h, ceilingMat);

    // Back entrance end-wall behind camera (thetaStart) so reflection & reverse angles never show void
    const endWallMat = new THREE.MeshBasicMaterial({ color: BG_COLOR });
    const backGeo = new THREE.PlaneGeometry(CORRIDOR.width + 0.4, CORRIDOR.height + 0.2);
    const backMesh = new THREE.Mesh(backGeo, endWallMat);
    arcToWorld(t0, CORRIDOR.radius, CORRIDOR.height / 2, backMesh.position);
    backMesh.rotation.y = -t0;
    this.scene.add(backMesh);

    const farMesh = new THREE.Mesh(backGeo, endWallMat);
    arcToWorld(t1, CORRIDOR.radius, CORRIDOR.height / 2, farMesh.position);
    farMesh.rotation.y = Math.PI - t1;
    this.scene.add(farMesh);

    this.disposables.push(wallTex, wallMat, ceilingMat, soffitTrimMat, ledMat, baseGlowMat, backGeo, endWallMat);
  }

  private buildExhibits(exhibits: Exhibit[]): void {
    const brassTextures = createBrushedBrassTextures();
    const recessMat = new THREE.MeshStandardMaterial({
      color: '#0c0b0a',
      roughness: 0.95,
      metalness: 0.05,
    });
    const sconceHousingMat = new THREE.MeshStandardMaterial({
      color: '#151413',
      roughness: 0.52,
      metalness: 0.42,
    });
    const sconceBoxGeo = new THREE.BoxGeometry(0.38, 0.11, 0.22);
    const sconceLensGeo = new THREE.PlaneGeometry(0.3, 0.14);
    const airConeGeo = new THREE.CylinderGeometry(0.14, 1.08, 1.55, 20, 1, true);
    const hitGeo = new THREE.PlaneGeometry(CORRIDOR.frameOuterWidth + 0.16, CORRIDOR.frameOuterHeight + 0.16);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    this.disposables.push(
      brassTextures.map,
      brassTextures.roughnessMap,
      recessMat,
      sconceHousingMat,
      sconceBoxGeo,
      sconceLensGeo,
      airConeGeo,
      hitGeo,
      hitMat,
    );

    for (const exhibit of exhibits) {
      const theta = exhibitTheta(exhibit.slot);
      const isLeft = exhibit.side === 'left';
      const wallR = isLeft ? LEFT_WALL_RADIUS : RIGHT_WALL_RADIUS;
      const inwardSign = isLeft ? -1 : 1; // Moving inward changes radius by inwardSign * offset

      // 1. Curved Wall Spotlight Wash Patch conforming cleanly to the cylindrical wall
      const spotHalfAngle = isLeft ? 0.082 : 0.102;
      const patchR = wallR + inwardSign * 0.007;
      const wallSpotGeo = isLeft
        ? buildCurvedStrip(patchR, 0.35, patchR, CORRIDOR.soffitHeight - 0.02, theta - spotHalfAngle, theta + spotHalfAngle, 14)
        : buildCurvedStrip(patchR, CORRIDOR.soffitHeight - 0.02, patchR, 0.35, theta - spotHalfAngle, theta + spotHalfAngle, 14);
      // Flip V on right wall since y goes top->bottom in winding
      if (!isLeft) {
        const uvAttr = wallSpotGeo.getAttribute('uv');
        for (let i = 0; i < uvAttr.count; i++) {
          uvAttr.setY(i, 1 - uvAttr.getY(i));
        }
      }
      const wallSpotMat = createWallSpotlightMaterial(1.0);
      const wallSpotMesh = new THREE.Mesh(wallSpotGeo, wallSpotMat);
      wallSpotMesh.renderOrder = 2;
      this.scene.add(wallSpotMesh);
      this.disposables.push(wallSpotGeo, wallSpotMat);

      // 2. Overhead Matte-Black Ceiling Sconce Fixture + Warm Glowing Lens + Air Cone
      const sconceGroup = new THREE.Group();
      const sconceR = wallR + inwardSign * 0.24;
      arcToWorld(theta, sconceR, CORRIDOR.soffitHeight - 0.055, sconceGroup.position);
      sconceGroup.rotation.y = wallFacingRotationY(theta, exhibit.side);

      const housing = new THREE.Mesh(sconceBoxGeo, sconceHousingMat);
      sconceGroup.add(housing);

      const lensMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffefd0').multiplyScalar(1.65),
      });
      const lens = new THREE.Mesh(sconceLensGeo, lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.y = -0.057;
      sconceGroup.add(lens);

      const airConeMat = createAirConeMaterial(1.0);
      const airCone = new THREE.Mesh(airConeGeo, airConeMat);
      airCone.position.set(0, -0.84, -0.04);
      airCone.renderOrder = 3;
      sconceGroup.add(airCone);

      this.scene.add(sconceGroup);
      this.disposables.push(lensMat, airConeMat);
      this.spotMaterials.set(exhibit.id, { wall: wallSpotMat, air: airConeMat, lens: lensMat });

      // 3. Beveled 3D Satin-Brass Exhibit Frame Group
      const root = new THREE.Group();
      const frameR = wallR + inwardSign * CORRIDOR.frameWallOffset;
      arcToWorld(theta, frameR, CORRIDOR.frameCenterY, root.position);
      root.rotation.y = wallFacingRotationY(theta, exhibit.side);

      const movableGroup = new THREE.Group();
      root.add(movableGroup);

      const brassMat = new THREE.MeshStandardMaterial({
        color: '#e6c278',
        map: brassTextures.map,
        roughnessMap: brassTextures.roughnessMap,
        metalness: 0.82,
        roughness: 0.28,
        envMapIntensity: 1.65,
        emissive: new THREE.Color('#7a5318'),
        emissiveIntensity: 0.24,
      });
      this.brassMaterials.set(exhibit.id, brassMat);
      this.disposables.push(brassMat);

      const brassFrame = buildMiteredBrassFrame(
        CORRIDOR.frameOuterWidth,
        CORRIDOR.frameOuterHeight,
        CORRIDOR.frameCanvasWidth,
        CORRIDOR.frameCanvasHeight,
        0.075,
        brassMat,
        recessMat,
      );
      movableGroup.add(brassFrame);

      // Artwork canvas mesh
      const canvasMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffffff'),
      });
      this.canvasMaterials.set(exhibit.id, canvasMat);
      this.disposables.push(canvasMat);

      const canvasGeo = new THREE.PlaneGeometry(CORRIDOR.frameCanvasWidth, CORRIDOR.frameCanvasHeight);
      const canvasMesh = new THREE.Mesh(canvasGeo, canvasMat);
      canvasMesh.position.z = 0.022;
      movableGroup.add(canvasMesh);
      this.disposables.push(canvasGeo);

      // Optional GPU-native live video inset window for featured video projects
      let videoMesh: THREE.Mesh | null = null;
      if (exhibit.artKind === 'video') {
        const videoW = CORRIDOR.frameCanvasWidth * 0.86;
        const videoH = videoW * (10 / 16);
        const videoGeo = new THREE.PlaneGeometry(videoW, videoH);
        const videoMat = new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0,
        });
        videoMesh = new THREE.Mesh(videoGeo, videoMat);
        // Align squarely over the upper showcase window drawn by ExhibitArt.ts
        videoMesh.position.set(0, CORRIDOR.frameCanvasHeight * 0.145, 0.028);
        movableGroup.add(videoMesh);
        this.disposables.push(videoGeo, videoMat);
      }

      // Raycast hit target
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.z = 0.085;
      hitMesh.userData.exhibitId = exhibit.id;
      movableGroup.add(hitMesh);

      this.scene.add(root);

      const worldCenter = arcToWorld(theta, frameR, CORRIDOR.frameCenterY, new THREE.Vector3());
      const inwardNormal = wallInwardNormal(theta, exhibit.side, new THREE.Vector3());

      this.frames.push({
        exhibit,
        theta,
        side: exhibit.side,
        root,
        movableGroup,
        hitMesh,
        worldCenter,
        inwardNormal,
        hoverCurrent: 0,
        hoverTarget: 0,
        dimCurrent: 1,
        dimTarget: 1,
        setArtworkTexture: (tex: THREE.Texture) => {
          canvasMat.map = tex;
          canvasMat.needsUpdate = true;
        },
        setVideoTexture: (tex: THREE.Texture) => {
          if (!videoMesh) return;
          const vMat = videoMesh.material as THREE.MeshBasicMaterial;
          vMat.map = tex;
          vMat.opacity = 1;
          vMat.needsUpdate = true;
        },
      });
    }
  }

  /**
   * Architectural sconces continuing softly around the distant bend beyond the exhibits,
   * creating the deep curving corridor perspective from the reference image without fake frames.
   */
  private buildContinuationSconces(): void {
    const housingMat = new THREE.MeshStandardMaterial({
      color: '#141312',
      roughness: 0.55,
      metalness: 0.35,
    });
    const boxGeo = new THREE.BoxGeometry(0.36, 0.1, 0.2);
    const lensGeo = new THREE.PlaneGeometry(0.28, 0.13);
    this.disposables.push(housingMat, boxGeo, lensGeo);

    const sides: WallSide[] = ['left', 'right'];
    for (let slot = CORRIDOR.pairCount; slot < CORRIDOR.pairCount + 4; slot++) {
      const theta = exhibitTheta(slot);
      const fade = Math.max(0.18, 0.72 - (slot - CORRIDOR.pairCount) * 0.16);

      for (const side of sides) {
        const isLeft = side === 'left';
        const wallR = isLeft ? LEFT_WALL_RADIUS : RIGHT_WALL_RADIUS;
        const inwardSign = isLeft ? -1 : 1;

        const sconceGroup = new THREE.Group();
        arcToWorld(theta, wallR + inwardSign * 0.24, CORRIDOR.soffitHeight - 0.055, sconceGroup.position);
        sconceGroup.rotation.y = wallFacingRotationY(theta, side);

        sconceGroup.add(new THREE.Mesh(boxGeo, housingMat));
        const lensMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color('#ffdfb0').multiplyScalar(fade * 1.45),
        });
        const lens = new THREE.Mesh(lensGeo, lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.y = -0.052;
        sconceGroup.add(lens);
        this.scene.add(sconceGroup);

        const spotHalfAngle = isLeft ? 0.075 : 0.095;
        const patchR = wallR + inwardSign * 0.007;
        const patchGeo = isLeft
          ? buildCurvedStrip(patchR, 0.55, patchR, CORRIDOR.soffitHeight - 0.02, theta - spotHalfAngle, theta + spotHalfAngle, 10)
          : buildCurvedStrip(patchR, CORRIDOR.soffitHeight - 0.02, patchR, 0.55, theta - spotHalfAngle, theta + spotHalfAngle, 10);
        if (!isLeft) {
          const uvAttr = patchGeo.getAttribute('uv');
          for (let i = 0; i < uvAttr.count; i++) uvAttr.setY(i, 1 - uvAttr.getY(i));
        }
        const patchMat = createWallSpotlightMaterial(fade * 0.78);
        const patch = new THREE.Mesh(patchGeo, patchMat);
        patch.renderOrder = 2;
        this.scene.add(patch);
        this.disposables.push(lensMat, patchGeo, patchMat);
      }
    }
  }

  private buildDustMotes(): THREE.Points {
    const count = 78;
    const positions = new Float32Array(count * 3);
    const p = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const theta = CORRIDOR.walkStartTheta + Math.random() * 1.15;
      const r = RIGHT_WALL_RADIUS + 0.65 + Math.random() * (CORRIDOR.width - 1.3);
      const y = 0.45 + Math.random() * (CORRIDOR.soffitHeight - 0.9);
      arcToWorld(theta, r, y, p);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
    }

    // Soft circular radial alpha sprite so dust motes are dreamy round specks, never sharp squares
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 32;
    spriteCanvas.height = 32;
    const sctx = spriteCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255, 232, 178, 1)');
    grad.addColorStop(0.4, 'rgba(245, 206, 134, 0.55)');
    grad.addColorStop(1, 'rgba(245, 206, 134, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 32, 32);
    const spriteTex = new THREE.CanvasTexture(spriteCanvas);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#f7d89c',
      map: spriteTex,
      size: 0.036,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(spriteTex, geo, mat);
    return new THREE.Points(geo, mat);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(width, 1);
    const h = Math.max(height, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.reflectCamera.aspect = w / h;
    this.reflectCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    const { rw, rh } = this.computeReflectionSize(w, h);
    this.rtReflect.setSize(rw, rh);
    this.rtBlurH.setSize(rw, rh);
    this.rtBlurV.setSize(rw, rh);
  }

  /**
   * Updates per-frame spotlight hover boosts, elevation, filter dimming, dynamic brass lights,
   * and executes the blurred planar floor reflection + main corridor render passes.
   */
  public render(dt: number, elapsed: number, camLookTarget: THREE.Vector3): void {
    const smooth = 1 - Math.exp(-dt * 8.5);

    // Update interactive frame hover & filter dimming states
    for (const f of this.frames) {
      f.hoverCurrent += (f.hoverTarget - f.hoverCurrent) * smooth;
      f.dimCurrent += (f.dimTarget - f.dimCurrent) * smooth;

      // Subtle elevation off the wall on hover
      f.movableGroup.position.z = f.hoverCurrent * 0.095;

      // Overhead spotlight boost & filter dim
      const spot = this.spotMaterials.get(f.exhibit.id);
      if (spot) {
        const intensity = (1.0 + f.hoverCurrent * 0.52) * f.dimCurrent;
        spot.wall.uniforms.uIntensity.value = intensity;
        spot.air.uniforms.uIntensity.value = intensity;
        spot.lens.color.set('#ffefd0').multiplyScalar((1.45 + f.hoverCurrent * 0.65) * Math.max(0.32, f.dimCurrent));
      }

      // Satin brass rim highlight warmth & canvas brightness
      const brass = this.brassMaterials.get(f.exhibit.id);
      if (brass) {
        brass.emissiveIntensity = (0.18 + f.hoverCurrent * 0.38) * Math.max(0.25, f.dimCurrent);
      }
      const cMat = this.canvasMaterials.get(f.exhibit.id);
      if (cMat) {
        const lum = Math.min(1.08, (0.94 + f.hoverCurrent * 0.14) * (0.28 + 0.72 * f.dimCurrent));
        cMat.color.setRGB(lum, lum, lum);
      }
    }

    // Move warm brass-specular lights smoothly ahead & alongside camera
    const fwd = new THREE.Vector3().subVectors(camLookTarget, this.camera.position).normalize();
    this.brassLightLead.position.copy(this.camera.position).addScaledVector(fwd, 3.6);
    this.brassLightLead.position.y = 2.65;
    this.brassLightTrail.position.copy(this.camera.position).addScaledVector(fwd, -1.2);
    this.brassLightTrail.position.y = 2.35;

    // Very subtle floating motion for warm museum dust motes
    this.dustPoints.position.y = Math.sin(elapsed * 0.35) * 0.06;

    // --- Pass 1: Mirror camera across floor plane y = 0 ---
    this.reflectCamera.fov = this.camera.fov;
    this.reflectCamera.aspect = this.camera.aspect;
    this.reflectCamera.near = this.camera.near;
    this.reflectCamera.far = this.camera.far;
    this.reflectCamera.position.set(this.camera.position.x, -this.camera.position.y, this.camera.position.z);
    this.reflectCamera.up.set(0, 1, 0);
    this.reflectCamera.lookAt(camLookTarget.x, -camLookTarget.y, camLookTarget.z);
    this.reflectCamera.updateMatrixWorld();
    this.reflectCamera.updateProjectionMatrix();

    this.reflectViewProj.multiplyMatrices(
      this.reflectCamera.projectionMatrix,
      this.reflectCamera.matrixWorldInverse,
    );
    this.floorMaterial.uniforms.uReflectViewProj.value.copy(this.reflectViewProj);

    this.floorMesh.visible = false;
    this.renderer.setRenderTarget(this.rtReflect);
    this.renderer.clear();
    this.renderer.render(this.scene, this.reflectCamera);

    // --- Pass 2: Two-pass separable Gaussian blur (slightly stronger vertically for stone reflections) ---
    this.blurMaterial.uniforms.tDiffuse.value = this.rtReflect.texture;
    this.blurMaterial.uniforms.uDirection.value.set(1.35 / this.rtReflect.width, 0);
    this.renderer.setRenderTarget(this.rtBlurH);
    this.renderer.render(this.blurScene, this.blurCamera);

    this.blurMaterial.uniforms.tDiffuse.value = this.rtBlurH.texture;
    this.blurMaterial.uniforms.uDirection.value.set(0, 2.55 / this.rtReflect.height);
    this.renderer.setRenderTarget(this.rtBlurV);
    this.renderer.render(this.blurScene, this.blurCamera);

    // --- Pass 3: Final Corridor Render ---
    this.floorMesh.visible = true;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.rtReflect.dispose();
    this.rtBlurH.dispose();
    this.rtBlurV.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.renderer.dispose();
  }
}
