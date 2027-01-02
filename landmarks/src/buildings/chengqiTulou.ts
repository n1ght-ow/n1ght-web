import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, semicircularArch, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 32. CHENGQI LOU · FUJIAN TULOU (福建土楼承启楼 · 永定高头)
 * v2 rebuild (iter 4 — R1 visual review polish):
 * - Fixed radial UV seam band on ALL annular roofs by using LatheGeometry's continuous uv.x * integer repeat.
 * - Removed South Gate cylindrical drum piers (low flat stone kerbs only per spec & photo) and removed tiny arch-shoulder floating lanterns.
 * - Fixed East/West side gate granite jambs clipping through battered wall + added subtle flush adobe patch above lintel.
 * - Unified outer eave outriggers & neat pier-aligned radial knee braces with wall corbel blocks.
 * - Completed Ring 2 second-floor solid timber deck, vertical balustrade pickets & second-floor room doors/windows.
 * - Added clean end-cap fascia closures to Ring 2 lower skirt eave; recessed inner-ring door frames flush into brick walls.
 * - Rendered ancestral hall gabled roof ribs in lighter ridgeGrey matching rings; exact drum-wall trim.
 * - Restored delicate twin vertical hanger rods on outer gallery lanterns per spec.
 * - Organic irregular river-cobble plinth texture (no polka dots), flush trough bridges, and true E + SW well locations.
 */

const UNIT = 0.1; // 1 u = 10 m
const FLOOR_Y = 0.08;
const OUTER_R = 3.65;
const OUTER_R_TOP = 3.53;
const OUTER_H = 1.64;
const PLINTH_TOP = 0.24;
const WALL_INNER_BOT = 3.50;
const WALL_INNER_TOP = 3.44;
const ROOM_FRONT_R = 3.12;
const GALLERY_INNER = 2.95;
const STOREY_H = (OUTER_H - FLOOR_Y) / 4;

const SOUTH_GATE_HALF_W = 0.145;
const SOUTH_GATE_SPRING_Y = 0.355;
const SOUTH_GATE_APEX_Y = SOUTH_GATE_SPRING_Y + SOUTH_GATE_HALF_W;
const SIDE_GATE_HALF_W = 0.095;
const SIDE_GATE_HEAD_Y = 0.37;

const BAYS_OUTER = 72;
const BAYS_RING2 = 40;
const BAYS_RING3 = 32;

type Batch = THREE.BufferGeometry[];

function radialPt(r: number, phi: number, y: number): Point {
  return [r * Math.sin(phi), y, r * Math.cos(phi)];
}

function placeRadial(geo: THREE.BufferGeometry, r: number, phi: number, y: number): THREE.BufferGeometry {
  return geo.translate(0, y, r).rotateY(phi);
}

function radialBox(
  w: number,
  h: number,
  d: number,
  r: number,
  phi: number,
  y: number,
  tiltX = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (tiltX !== 0) g.rotateX(tiltX);
  return placeRadial(g, r, phi, y);
}

function applyBoxMetricUV(geo: THREE.BufferGeometry, scaleU: number, scaleV: number): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uv[i * 2] = x * scaleU;
      uv[i * 2 + 1] = z * scaleV;
    } else if (nx >= nz) {
      uv[i * 2] = z * scaleU;
      uv[i * 2 + 1] = y * scaleV;
    } else {
      uv[i * 2] = x * scaleU;
      uv[i * 2 + 1] = y * scaleV;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function annularSmoothShell(
  rOutBot: number,
  rOutTop: number,
  rInBot: number,
  rInTop: number,
  y0: number,
  y1: number,
  segments = 96,
  phiStart = 0,
  phiLength = Math.PI * 2,
  uvScaleU = 1.0,
  uvScaleV = 1.0,
  capTop = false,
  capBottom = false,
  capEnds = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const h = y1 - y0;
  const slopeOut = rOutBot - rOutTop;
  const lenOut = Math.hypot(h, slopeOut) || 1;
  const outNY = slopeOut / lenOut;
  const outNR = h / lenOut;

  const slopeIn = rInTop - rInBot;
  const lenIn = Math.hypot(h, slopeIn) || 1;
  const inNY = slopeIn / lenIn;
  const inNR = -h / lenIn;

  const pushVert = (r: number, phi: number, y: number, nx: number, ny: number, nz: number, u: number, v: number) => {
    positions.push(r * Math.sin(phi), y, r * Math.cos(phi));
    normals.push(nx, ny, nz);
    uvs.push(u, v);
  };

  const pushQuad = (
    p0: [number, number, number, number, number],
    p1: [number, number, number, number, number],
    p2: [number, number, number, number, number],
    p3: [number, number, number, number, number],
    n0: Point, n1: Point, n2: Point, n3: Point,
  ) => {
    pushVert(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], p0[3], p0[4]);
    pushVert(p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], p1[3], p1[4]);
    pushVert(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], p2[3], p2[4]);
    pushVert(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], p0[3], p0[4]);
    pushVert(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], p2[3], p2[4]);
    pushVert(p3[0], p3[1], p3[2], n3[0], n3[1], n3[2], p3[3], p3[4]);
  };

  const rMidOut = (rOutBot + rOutTop) * 0.5;
  const rMidIn = (rInBot + rInTop) * 0.5;

  for (let i = 0; i < segments; i++) {
    const phi0 = phiStart + (i / segments) * phiLength;
    const phi1 = phiStart + ((i + 1) / segments) * phiLength;
    const s0 = Math.sin(phi0); const c0 = Math.cos(phi0);
    const s1 = Math.sin(phi1); const c1 = Math.cos(phi1);
    const uO0 = phi0 * rMidOut * uvScaleU;
    const uO1 = phi1 * rMidOut * uvScaleU;
    const uI0 = phi0 * rMidIn * uvScaleU;
    const uI1 = phi1 * rMidIn * uvScaleU;
    const v0 = y0 * uvScaleV;
    const v1 = y1 * uvScaleV;

    pushQuad(
      [rOutBot, phi0, y0, uO0, v0],
      [rOutBot, phi1, y0, uO1, v0],
      [rOutTop, phi1, y1, uO1, v1],
      [rOutTop, phi0, y1, uO0, v1],
      [s0 * outNR, outNY, c0 * outNR],
      [s1 * outNR, outNY, c1 * outNR],
      [s1 * outNR, outNY, c1 * outNR],
      [s0 * outNR, outNY, c0 * outNR],
    );
    pushQuad(
      [rInBot, phi1, y0, uI1, v0],
      [rInBot, phi0, y0, uI0, v0],
      [rInTop, phi0, y1, uI0, v1],
      [rInTop, phi1, y1, uI1, v1],
      [s1 * inNR, inNY, c1 * inNR],
      [s0 * inNR, inNY, c0 * inNR],
      [s0 * inNR, inNY, c0 * inNR],
      [s1 * inNR, inNY, c1 * inNR],
    );
    if (capTop) {
      pushQuad(
        [rInTop, phi0, y1, uI0, 0],
        [rOutTop, phi0, y1, uO0, (rOutTop - rInTop) * uvScaleV],
        [rOutTop, phi1, y1, uO1, (rOutTop - rInTop) * uvScaleV],
        [rInTop, phi1, y1, uI1, 0],
        [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0],
      );
    }
    if (capBottom) {
      pushQuad(
        [rInBot, phi1, y0, uI1, 0],
        [rOutBot, phi1, y0, uO1, (rOutBot - rInBot) * uvScaleV],
        [rOutBot, phi0, y0, uO0, (rOutBot - rInBot) * uvScaleV],
        [rInBot, phi0, y0, uI0, 0],
        [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
      );
    }
  }
  if (capEnds && phiLength < Math.PI * 2 - 0.001) {
    const s0 = Math.sin(phiStart); const c0 = Math.cos(phiStart);
    const nStart: Point = [-c0, 0, s0];
    pushQuad(
      [rInBot, phiStart, y0, rInBot * uvScaleU, y0 * uvScaleV],
      [rInTop, phiStart, y1, rInTop * uvScaleU, y1 * uvScaleV],
      [rOutTop, phiStart, y1, rOutTop * uvScaleU, y1 * uvScaleV],
      [rOutBot, phiStart, y0, rOutBot * uvScaleU, y0 * uvScaleV],
      nStart, nStart, nStart, nStart,
    );
    const phiEnd = phiStart + phiLength;
    const s1 = Math.sin(phiEnd); const c1 = Math.cos(phiEnd);
    const nEnd: Point = [c1, 0, -s1];
    pushQuad(
      [rOutBot, phiEnd, y0, rOutBot * uvScaleU, y0 * uvScaleV],
      [rOutTop, phiEnd, y1, rOutTop * uvScaleU, y1 * uvScaleV],
      [rInTop, phiEnd, y1, rInTop * uvScaleU, y1 * uvScaleV],
      [rInBot, phiEnd, y0, rInBot * uvScaleU, y0 * uvScaleV],
      nEnd, nEnd, nEnd, nEnd,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function annularWall(
  rOutBot: number,
  rOutTop: number,
  rInBot: number,
  rInTop: number,
  y0: number,
  y1: number,
  segments = 72,
  phiStart = 0,
  phiLength = Math.PI * 2,
  uvScaleU = 1.0,
  uvScaleV = 1.0,
): THREE.BufferGeometry {
  return annularSmoothShell(rOutBot, rOutTop, rInBot, rInTop, y0, y1, segments, phiStart, phiLength, uvScaleU, uvScaleV, true, true, true);
}

function roofCurvePoint(r0: number, r1: number, y0: number, y1: number, curveDrop: number, t: number): [number, number] {
  return [
    THREE.MathUtils.lerp(r0, r1, t),
    THREE.MathUtils.lerp(y0, y1, t) - curveDrop * Math.sin(t * Math.PI),
  ];
}

/** SEAMLESS radial UV mapping using LatheGeometry's continuous uv.x * integer tile repeat (ZERO atan2 seam!). */
function annularCurvedRoof(
  rOut: number,
  rRidge: number,
  rIn: number,
  yEaveOut: number,
  yRidge: number,
  yEaveIn: number,
  thick: number,
  segments = 96,
  curveDrop = 0.018,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.BufferGeometry {
  const ptsTop: [number, number][] = [];
  const sub = 4;
  for (let i = 0; i <= sub; i++) ptsTop.push(roofCurvePoint(rIn, rRidge, yEaveIn, yRidge, curveDrop, i / sub));
  for (let i = 1; i <= sub; i++) ptsTop.push(roofCurvePoint(rRidge, rOut, yRidge, yEaveOut, curveDrop, i / sub));
  const profile: THREE.Vector2[] = [];
  for (let i = ptsTop.length - 1; i >= 0; i--) profile.push(new THREE.Vector2(ptsTop[i][0], ptsTop[i][1] - thick));
  for (let i = 0; i < ptsTop.length; i++) profile.push(new THREE.Vector2(ptsTop[i][0], ptsTop[i][1]));
  profile.push(profile[0].clone());
  const geo = new THREE.LatheGeometry(profile, segments, phiStart, phiLength);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const arcLen = phiLength * rRidge;
  const repeatU = Math.max(1, Math.round(arcLen * 1.45));
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    uv.setXY(i, uv.getX(i) * repeatU, Math.abs(r - rRidge) * 2.1);
  }
  uv.needsUpdate = true;
  return geo;
}

function addCurvedRoofRibs(
  target: Batch,
  rOut: number,
  rRidge: number,
  rIn: number,
  yEaveOut: number,
  yRidge: number,
  yEaveIn: number,
  curveDrop: number,
  phi: number,
  ribW = 0.009,
  ribH = 0.009,
) {
  const sub = 4;
  for (let k = 0; k < sub; k++) {
    const [ra, ya] = roofCurvePoint(rIn, rRidge, yEaveIn, yRidge, curveDrop, k / sub);
    const [rb, yb] = roofCurvePoint(rIn, rRidge, yEaveIn, yRidge, curveDrop, (k + 1) / sub);
    target.push(bar(radialPt(ra, phi, ya + 0.0065), radialPt(rb, phi, yb + 0.0065), ribW, ribH));
    const [rc, yc] = roofCurvePoint(rRidge, rOut, yRidge, yEaveOut, curveDrop, k / sub);
    const [rd, yd] = roofCurvePoint(rRidge, rOut, yRidge, yEaveOut, curveDrop, (k + 1) / sub);
    target.push(bar(radialPt(rc, phi, yc + 0.0065), radialPt(rd, phi, yd + 0.0065), ribW, ribH));
  }
}

function annularRoofSoffit(
  rOut: number,
  rRidge: number,
  rIn: number,
  yEaveOut: number,
  yRidge: number,
  yEaveIn: number,
  thick: number,
  segments = 96,
  curveDrop = 0.018,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.BufferGeometry {
  const sub = 4;
  const pts: [number, number][] = [];
  for (let i = 0; i <= sub; i++) pts.push(roofCurvePoint(rIn, rRidge, yEaveIn, yRidge, curveDrop, i / sub));
  for (let i = 1; i <= sub; i++) pts.push(roofCurvePoint(rRidge, rOut, yRidge, yEaveOut, curveDrop, i / sub));
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < segments; i++) {
    const phi0 = phiStart + (i / segments) * phiLength;
    const phi1 = phiStart + ((i + 1) / segments) * phiLength;
    const s0 = Math.sin(phi0); const c0 = Math.cos(phi0);
    const s1 = Math.sin(phi1); const c1 = Math.cos(phi1);
    for (let k = 0; k < pts.length - 1; k++) {
      const [r0, y0] = pts[k];
      const [r1, y1] = pts[k + 1];
      const yb0 = y0 - thick - 0.003;
      const yb1 = y1 - thick - 0.003;
      const dr = r1 - r0; const dy = y1 - y0;
      const len = Math.hypot(dr, dy) || 1;
      const nr = dy / len; const ny = -dr / len;
      const push = (r: number, s: number, c: number, y: number, u: number, v: number) => {
        positions.push(r * s, y, r * c);
        normals.push(s * nr, ny, c * nr);
        uvs.push(u, v);
      };
      push(r0, s0, c0, yb0, phi0 * r0, r0);
      push(r1, s0, c0, yb1, phi0 * r1, r1);
      push(r1, s1, c1, yb1, phi1 * r1, r1);
      push(r0, s0, c0, yb0, phi0 * r0, r0);
      push(r1, s1, c1, yb1, phi1 * r1, r1);
      push(r0, s1, c1, yb0, phi1 * r0, r0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/** SEAMLESS radial UV skirt roof with clean optional end caps at doorway breaks. */
function annularSkirtRoof(
  rHigh: number,
  rLow: number,
  yHigh: number,
  yLow: number,
  thick: number,
  segments = 72,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.BufferGeometry {
  const rMid = (rHigh + rLow) / 2;
  const yMid = (yHigh + yLow) / 2 - 0.004;
  const lo = Math.min(rHigh, rLow);
  const hi = Math.max(rHigh, rLow);
  const yLo = rLow < rHigh ? yLow : yHigh;
  const yHi = rLow < rHigh ? yHigh : yLow;
  const profile = [
    new THREE.Vector2(lo, yLo - thick),
    new THREE.Vector2(rMid, yMid - thick),
    new THREE.Vector2(hi, yHi - thick),
    new THREE.Vector2(hi, yHi),
    new THREE.Vector2(rMid, yMid),
    new THREE.Vector2(lo, yLo),
    new THREE.Vector2(lo, yLo - thick),
  ];
  const geo = new THREE.LatheGeometry(profile, segments, phiStart, phiLength);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const repeatU = Math.max(1, Math.round(phiLength * rMid * 1.45));
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    uv.setXY(i, uv.getX(i) * repeatU, Math.abs(r - rHigh) * 2.2);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeCanvasTex(
  ctx: ArchitectureBuilderContext,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  wrapRepeat = false,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return null;
  draw(g, w, h);
  const tex = ctx.texture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createRammedEarthTexture(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 512, 512, (g, w, h) => {
    g.fillStyle = '#bb9664';
    g.fillRect(0, 0, w, h);
    let seed = 1709;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 160; i++) {
      const cx = rand() * w; const cy = rand() * h;
      const rx = 24 + rand() * 82; const ry = 16 + rand() * 48;
      const warm = rand() > 0.46;
      const alpha = 0.05 + rand() * 0.09;
      const drawBlob = (ox: number, oy: number) => {
        const rg = g.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, Math.max(rx, ry));
        rg.addColorStop(0, warm ? `rgba(222, 190, 138, ${alpha})` : `rgba(104, 76, 44, ${alpha})`);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath();
        g.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      };
      drawBlob(0, 0);
      if (cx < rx) drawBlob(w, 0);
      if (cx > w - rx) drawBlob(-w, 0);
      if (cy < ry) drawBlob(0, h);
      if (cy > h - ry) drawBlob(0, -h);
    }
    for (let i = 0; i < 9500; i++) {
      const x = rand() * w; const y = rand() * h;
      const light = rand() > 0.50;
      g.fillStyle = light ? `rgba(232, 204, 158, ${0.08 + rand() * 0.14})` : `rgba(72, 52, 32, ${0.09 + rand() * 0.15})`;
      g.fillRect(x, y, 1 + rand() * 2.0, 1 + rand() * 2.0);
    }
    for (let i = 0; i < 20; i++) {
      let x = rand() * w; let y = rand() * h;
      g.strokeStyle = 'rgba(72, 52, 32, 0.12)';
      g.lineWidth = 0.8 + rand() * 0.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 4; y += 8 + rand() * 12;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, true);
}

/** Organic tightly-packed irregular river-cobble masonry (no polka-dot grid!). */
function createCobbleTexture(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#4c4840';
    g.fillRect(0, 0, w, h);
    let seed = 421;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    // Irregular dry-stacked river stone courses with varied stone widths
    let y = 0;
    let row = 0;
    while (y < h) {
      const rh = 20 + Math.floor(rand() * 12);
      let x = (row % 2) * -18;
      while (x < w + 24) {
        const sw = 28 + Math.floor(rand() * 34);
        const cx = x + sw * 0.5;
        const cy = y + rh * 0.5;
        const base = 104 + Math.floor((rand() - 0.5) * 46);
        const warm = Math.floor((rand() - 0.35) * 24);
        // Irregular rounded stone polygon wrapped seamlessly
        const drawStone = (ox: number) => {
          g.beginPath();
          const pts = 8;
          for (let p = 0; p < pts; p++) {
            const a = (p / pts) * Math.PI * 2;
            const rJitter = 0.86 + Math.sin(a * 3 + seed) * 0.08 + (rand() - 0.5) * 0.12;
            const px = cx + ox + Math.cos(a) * (sw * 0.47 * rJitter);
            const py = cy + Math.sin(a) * (rh * 0.43 * rJitter);
            if (p === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
          const rg = g.createRadialGradient(cx + ox - 4, cy - 3, 2, cx + ox, cy, sw * 0.5);
          rg.addColorStop(0, `rgb(${Math.min(200, base + warm + 18)}, ${Math.min(195, base + Math.floor(warm * 0.5) + 16)}, ${Math.min(190, base + 12)})`);
          rg.addColorStop(1, `rgb(${Math.max(46, base + warm - 24)}, ${Math.max(44, base + Math.floor(warm * 0.5) - 22)}, ${Math.max(42, base - 20)})`);
          g.fillStyle = rg;
          g.fill();
          g.strokeStyle = 'rgba(40, 36, 30, 0.55)';
          g.lineWidth = 1.6;
          g.stroke();
        };
        drawStone(0);
        if (cx + sw * 0.5 > w) drawStone(-w);
        if (cx - sw * 0.5 < 0) drawStone(w);
        x += sw + 2;
      }
      y += rh + 1;
      row++;
    }
  }, true);
}

function createGreyBrickTexture(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#585955';
    g.fillRect(0, 0, w, h);
    let seed = 911;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const bh = 16; const bw = 32;
    for (let r = 0; r < h / bh; r++) {
      const off = (r % 2) * (bw / 2);
      for (let c = -1; c <= w / bw; c++) {
        const base = 118 + Math.floor((rand() - 0.5) * 24);
        const warm = Math.floor((rand() - 0.45) * 6);
        g.fillStyle = `rgb(${base + warm}, ${base + Math.floor(warm * 0.3)}, ${base - 3 - Math.floor(warm * 0.3)})`;
        g.fillRect(c * bw + off + 1, r * bh + 1, bw - 2, bh - 2);
      }
    }
    for (let i = 0; i < 65; i++) {
      g.fillStyle = `rgba(54, 55, 49, ${0.05 + rand() * 0.07})`;
      g.fillRect(rand() * w, rand() * h, 18 + rand() * 34, 8 + rand() * 18);
    }
  }, true);
}

function createRedBrickTexture(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#6c4943';
    g.fillRect(0, 0, w, h);
    let seed = 313;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const bh = 16; const bw = 32;
    for (let r = 0; r < h / bh; r++) {
      const off = (r % 2) * (bw / 2);
      for (let c = -1; c <= w / bw; c++) {
        const dr = Math.floor((rand() - 0.5) * 26);
        g.fillStyle = `rgb(${144 + dr}, ${84 + Math.floor(dr * 0.6)}, ${75 + Math.floor(dr * 0.5)})`;
        g.fillRect(c * bw + off + 1, r * bh + 1, bw - 2, bh - 2);
      }
    }
    for (let i = 0; i < 50; i++) {
      g.fillStyle = `rgba(58, 38, 32, ${0.05 + rand() * 0.09})`;
      g.fillRect(rand() * w, rand() * h, 18 + rand() * 34, 10 + rand() * 20);
    }
  }, true);
}

function createClayTileTexture(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#333732';
    g.fillRect(0, 0, w, h);
    let seed = 557;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const cols = 16; const cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const grad = g.createLinearGradient(c * cw, 0, (c + 1) * cw, 0);
      grad.addColorStop(0, '#272b26');
      grad.addColorStop(0.5, '#62675e');
      grad.addColorStop(1, '#252924');
      g.fillStyle = grad;
      g.fillRect(c * cw, 0, cw, h);
      for (let y = 0; y < h; y += 16) {
        if (rand() > 0.60) {
          g.fillStyle = `rgba(92, 102, 82, ${0.11 + rand() * 0.14})`;
          g.fillRect(c * cw + 2, y, cw - 4, 11);
        }
        g.fillStyle = 'rgba(18, 20, 17, 0.48)';
        g.fillRect(c * cw, y, cw, 2.0);
      }
    }
  }, true);
}

function createCourtyardPavingTex(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 512, 512, (g, w, h) => {
    g.fillStyle = '#8b8478';
    g.fillRect(0, 0, w, h);
    let seed = 883;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 90; i++) {
      const cx = rand() * w; const cy = rand() * h;
      const rad = 28 + rand() * 68;
      const light = rand() > 0.5;
      const rg = g.createRadialGradient(cx, cy, 4, cx, cy, rad);
      rg.addColorStop(0, light ? 'rgba(165, 156, 140, 0.16)' : 'rgba(92, 86, 76, 0.18)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 5500; i++) {
      const x = rand() * w; const y = rand() * h;
      const s = 104 + Math.floor((rand() - 0.5) * 48);
      g.fillStyle = `rgba(${s + 8}, ${s + 3}, ${s - 6}, 0.25)`;
      g.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
    }
    for (let y = 0; y < h; y += 32) {
      g.strokeStyle = 'rgba(72, 66, 58, 0.16)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    for (let x = 0; x < w; x += 48) {
      g.strokeStyle = 'rgba(72, 66, 58, 0.12)'; g.lineWidth = 1.0;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    }
  }, true);
}

function createMainPlaqueTex(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 512, 200, (g, w, h) => {
    g.fillStyle = '#c4a058'; g.fillRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(82, 54, 20, 0.24)');
    grad.addColorStop(0.5, 'rgba(232, 202, 134, 0.10)');
    grad.addColorStop(1, 'rgba(70, 48, 18, 0.26)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6f3b34'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    g.strokeStyle = '#4a2621'; g.lineWidth = 3; g.strokeRect(20, 20, w - 40, h - 40);
    g.fillStyle = '#1b1713'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 108px "KaiTi", "STKaiti", "SimSun", "Noto Serif SC", serif';
    g.fillText('承', w * 0.78, h * 0.53); g.fillText('啓', w * 0.52, h * 0.53); g.fillText('樓', w * 0.26, h * 0.53);
    g.font = 'bold 21px "KaiTi", "STKaiti", "SimSun", serif';
    ['康', '熙', '己', '丑', '歲'].forEach((ch, i) => g.fillText(ch, w * 0.088, 42 + i * 29));
  });
}

function createSubPlaqueTex(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 256, 96, (g, w, h) => {
    g.fillStyle = '#8e7c64'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6a3a33'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.strokeStyle = '#3e3328'; g.lineWidth = 2; g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = '#201a14'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 38px "KaiTi", "STKaiti", "SimSun", "Noto Serif SC", serif';
    g.fillText('江 氏 祖 樓', w / 2, h / 2 + 2);
  });
}

function createCoupletTex(ctx: ArchitectureBuilderContext, chars: string[]): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 128, 640, (g, w, h) => {
    g.fillStyle = '#d4cab5'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7d4941'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#1e1a16'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 64px "KaiTi", "STKaiti", "SimSun", "Noto Serif SC", serif';
    const step = (h - 70) / chars.length;
    chars.forEach((ch, i) => g.fillText(ch, w / 2, 35 + step * (i + 0.5)));
  });
}

function createHallPlaqueTex(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 512, 176, (g, w, h) => {
    g.fillStyle = '#e5dfd0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5c3c36'; g.lineWidth = 10; g.strokeRect(6, 6, w - 12, h - 12);
    g.strokeStyle = '#383430'; g.lineWidth = 2; g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#171512'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 94px "KaiTi", "STKaiti", "SimSun", "Noto Serif SC", serif';
    g.fillText('筆', w * 0.72, h * 0.54); g.fillText('花', w * 0.50, h * 0.54); g.fillText('廬', w * 0.28, h * 0.54);
    g.font = 'bold 15px "KaiTi", "STKaiti", "SimSun", serif';
    ['民', '國', '三', '十', '一', '年', '秋', '月'].forEach((ch, i) => g.fillText(ch, w * 0.90, 28 + i * 17));
    ['林', '森', '題'].forEach((ch, i) => g.fillText(ch, w * 0.11, 56 + i * 28));
  });
}

function createBotanicalPaintingTex(ctx: ArchitectureBuilderContext, flip = false): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 220, 380, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#d5cdbc'); bg.addColorStop(0.5, '#dcd5c3'); bg.addColorStop(1, '#c5bcab');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5c5d56'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.strokeStyle = '#8b8373'; g.lineWidth = 2; g.strokeRect(15, 15, w - 30, h - 30);
    g.save();
    if (flip) { g.translate(w, 0); g.scale(-1, 1); }
    const vGrad = g.createLinearGradient(w * 0.30, 0, w * 0.70, 0);
    vGrad.addColorStop(0, '#3a544d'); vGrad.addColorStop(0.42, '#78988d'); vGrad.addColorStop(0.75, '#557369'); vGrad.addColorStop(1, '#2c403a');
    g.fillStyle = vGrad;
    g.beginPath();
    g.moveTo(w * 0.42, h * 0.84);
    g.bezierCurveTo(w * 0.25, h * 0.76, w * 0.28, h * 0.61, w * 0.41, h * 0.56);
    g.lineTo(w * 0.44, h * 0.43); g.lineTo(w * 0.41, h * 0.41); g.lineTo(w * 0.59, h * 0.41); g.lineTo(w * 0.56, h * 0.43); g.lineTo(w * 0.59, h * 0.56);
    g.bezierCurveTo(w * 0.72, h * 0.61, w * 0.75, h * 0.76, w * 0.58, h * 0.84);
    g.closePath(); g.fill();
    g.strokeStyle = '#2d3b37'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#4e3525';
    g.fillRect(w * 0.35, h * 0.84, w * 0.30, h * 0.032);
    g.fillRect(w * 0.38, h * 0.87, w * 0.04, h * 0.025);
    g.fillRect(w * 0.58, h * 0.87, w * 0.04, h * 0.025);
    g.strokeStyle = '#423e33'; g.lineWidth = 3.0;
    g.beginPath();
    g.moveTo(w * 0.49, h * 0.41); g.bezierCurveTo(w * 0.46, h * 0.30, w * 0.68, h * 0.25, w * 0.64, h * 0.13);
    g.moveTo(w * 0.50, h * 0.34); g.bezierCurveTo(w * 0.36, h * 0.28, w * 0.30, h * 0.22, w * 0.27, h * 0.16);
    g.moveTo(w * 0.54, h * 0.26); g.lineTo(w * 0.72, h * 0.21);
    g.stroke();
    for (const [lx, ly, rot] of [[w * 0.36, h * 0.26, -0.6], [w * 0.44, h * 0.29, 0.5], [w * 0.58, h * 0.29, 0.3], [w * 0.67, h * 0.22, -0.4], [w * 0.48, h * 0.19, -0.7], [w * 0.32, h * 0.19, 0.8]] as [number, number, number][]) {
      g.save(); g.translate(lx, ly); g.rotate(rot); g.fillStyle = '#4f6448';
      g.beginPath(); g.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    const drawFlower = (fx: number, fy: number, r: number, col1: string, col2: string) => {
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        g.fillStyle = col1; g.beginPath();
        g.ellipse(fx + Math.cos(a) * r * 0.55, fy + Math.sin(a) * r * 0.55, r * 0.55, r * 0.42, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = col2; g.beginPath(); g.arc(fx, fy, r * 0.28, 0, Math.PI * 2); g.fill();
    };
    drawFlower(w * 0.61, h * 0.14, 15, '#b06459', '#cfa35e');
    drawFlower(w * 0.30, h * 0.20, 13, '#b88253', '#68422d');
    drawFlower(w * 0.51, h * 0.23, 12, '#a3584e', '#cca464');
    g.restore();
  });
}

function createPorcelainFriezeTex(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  return makeCanvasTex(ctx, 512, 72, (g, w, h) => {
    g.fillStyle = '#cdc6b8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#38464d'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
    const cols = ['#36647d', '#c78c35', '#ad493d', '#49704e'];
    for (let i = 0; i < 12; i++) {
      const cx = (i + 0.5) * (w / 12);
      g.strokeStyle = '#3f6249'; g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx - 21, h / 2 + (i % 2 ? 12 : -12));
      g.quadraticCurveTo(cx, h / 2 + (i % 2 ? -18 : 18), cx + 21, h / 2 + (i % 2 ? 12 : -12));
      g.stroke();
      const col = cols[i % cols.length];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.fillStyle = col; g.beginPath();
        g.ellipse(cx + Math.cos(a) * 6, h / 2 + Math.sin(a) * 6, 5.5, 4.0, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#e7e0d0'; g.beginPath(); g.arc(cx, h / 2, 2.5, 0, Math.PI * 2); g.fill();
    }
  });
}

function makeReadableMat(ctx: ArchitectureBuilderContext, map: THREE.CanvasTexture | null, fallbackHex: number, roughness = 0.78): THREE.MeshStandardMaterial {
  return ctx.mat(new THREE.MeshStandardMaterial({ color: map ? 0xffffff : fallbackHex, ...(map ? { map } : {}), roughness, metalness: 0.0, side: THREE.FrontSide }));
}

function makeTexturedStoneMat(ctx: ArchitectureBuilderContext, map: THREE.CanvasTexture | null, fallbackHex: number, roughness: number, metalness = 0, doubleSide = false): THREE.MeshStandardMaterial {
  return ctx.mat(new THREE.MeshStandardMaterial({ color: map ? 0xffffff : fallbackHex, ...(map ? { map } : {}), roughness, metalness, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide }));
}

function radialArchedWall(rInner: number, rOuter: number, y0: number, y1: number, thick: number, archWidth: number, archSpringH: number, phi: number): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(rInner, y0); outer.lineTo(rOuter, y0); outer.lineTo(rOuter, y1); outer.lineTo(rInner, y1); outer.closePath();
  const rMid = (rInner + rOuter) / 2;
  const arch = semicircularArch(archWidth, archSpringH, y0 + 0.002, rMid, 12);
  const hole = new THREE.Path();
  arch.forEach(([px, py], idx) => (idx === 0 ? hole.moveTo(px, py) : hole.lineTo(px, py)));
  hole.closePath(); outer.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(outer, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(phi - Math.PI / 2);
  return applyBoxMetricUV(geo, 1.4, 1.4);
}

/** Gabled roof with separate protruding rib array (rendered in lighter ridgeGrey to match circular ring roofs!). */
function gabledRoofWithRibs(
  halfW: number,
  halfD: number,
  yEave: number,
  yRidge: number,
  thick = 0.026,
  cx = 0,
  cz = 0,
  ribSpacing = 0.050,
): { slopes: THREE.BufferGeometry[]; ribs: THREE.BufferGeometry[]; ridge: THREE.BufferGeometry } {
  const slopeLen = Math.hypot(halfD, yRidge - yEave) + 0.018;
  const angle = Math.atan2(yRidge - yEave, halfD);
  const slopes: THREE.BufferGeometry[] = [];
  const ribs: THREE.BufferGeometry[] = [];
  for (const sz of [-1, 1]) {
    const slab = new THREE.BoxGeometry(halfW * 2, thick, slopeLen);
    const pos = slab.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) * 1.45;
      uv[i * 2 + 1] = pos.getZ(i) * 2.1;
    }
    slab.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    slopes.push(slab.rotateX(sz * angle).translate(cx, (yEave + yRidge) / 2, cz + sz * (halfD / 2)));
    const ny = Math.cos(angle) * (thick * 0.65);
    const nz = sz * Math.sin(angle) * (thick * 0.65);
    const count = Math.max(5, Math.round((halfW * 2) / ribSpacing));
    for (let i = 0; i <= count; i++) {
      const rx = cx - halfW + 0.018 + (i / count) * (halfW * 2 - 0.036);
      ribs.push(bar([rx, yRidge + ny, cz + nz], [rx, yEave + ny, cz + sz * (halfD + 0.006) + nz], 0.011, 0.011));
    }
  }
  const ridge = box(halfW * 2 + 0.02, 0.026, 0.038, cx, yRidge + thick * 0.35, cz);
  return { slopes, ribs, ridge };
}

function gableEndTriangle(x: number, cz: number, halfD: number, yEave: number, yRidge: number, thick = 0.030): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-halfD, yEave); s.lineTo(halfD, yEave); s.lineTo(0, yRidge); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2).translate(x, 0, cz);
  return applyBoxMetricUV(geo, 1.4, 1.4);
}

function makeArchPortalExtrusion(outerHalfW: number, innerHalfW: number, yBase: number, ySpring: number, yTop: number, depth: number, segs = 24): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-outerHalfW, yBase); sh.lineTo(-innerHalfW, yBase); sh.lineTo(-innerHalfW, ySpring);
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI - (i / segs) * Math.PI;
    sh.lineTo(Math.cos(a) * innerHalfW, ySpring + Math.sin(a) * innerHalfW);
  }
  sh.lineTo(innerHalfW, yBase); sh.lineTo(outerHalfW, yBase); sh.lineTo(outerHalfW, yTop); sh.lineTo(-outerHalfW, yTop); sh.closePath();
  return applyBoxMetricUV(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), 1.2, 1.2);
}

export function buildChengqiTulou(ctx: ArchitectureBuilderContext) {
  const earthTex = createRammedEarthTexture(ctx);
  const cobbleTex = createCobbleTexture(ctx);
  const greyBrickTex = createGreyBrickTexture(ctx);
  const redBrickTex = createRedBrickTexture(ctx);
  const tileTex = createClayTileTexture(ctx);
  const pavingTex = createCourtyardPavingTex(ctx);

  const rammedEarth = makeTexturedStoneMat(ctx, earthTex, 0xbb9664, 0.94, 0.0, true);
  const cobbleStone = makeTexturedStoneMat(ctx, cobbleTex, 0x7c756a, 0.90, 0.0, true);
  const greyBrick = makeTexturedStoneMat(ctx, greyBrickTex, 0x75766f, 0.91, 0.0, true);
  const redBrick = makeTexturedStoneMat(ctx, redBrickTex, 0x90554b, 0.87, 0.0, true);
  const clayTile = makeTexturedStoneMat(ctx, tileTex, 0x42463f, 0.86, 0.0, true);
  const courtyardStone = makeTexturedStoneMat(ctx, pavingTex, 0x8b8478, 0.93, 0.0);

  const limeMortar = stone(ctx, 0xded8ca, 0.94, 0.0, 'plaster');
  const weatheredWhiteRidge = stone(ctx, 0xd4cfc2, 0.92, 0.0, 'plaster');
  const weatheredOuterRidge = stone(ctx, 0x858178, 0.92, 0.0, 'sandstone');
  const pinkWhitePlaster = stone(ctx, 0xdcd2c3, 0.93, 0.0, 'plaster');
  const adobePatch = stone(ctx, 0xc3a273, 0.95, 0.0, 'sandstone');
  const scrollRose = stone(ctx, 0xa5685e, 0.86, 0.0, 'plaster');
  const granite = stone(ctx, 0x8e887e, 0.86, 0.01, 'masonry');
  const darkStone = stone(ctx, 0x46423e, 0.84, 0.02, 'masonry');
  const wellWater = stone(ctx, 0x1d2b2a, 0.16, 0.12, 'architecturalGlass');
  const timberCorridor = stone(ctx, 0x6c4830, 0.80, 0.02, 'timber');
  const timberLight = stone(ctx, 0x825b3d, 0.83, 0.01, 'timber');
  const darkTimber = stone(ctx, 0x382418, 0.84, 0.02, 'timber');
  const lanternRed = stone(ctx, 0xb5241c, 0.50, 0.02, 'lacquer');
  const lanternWire = stone(ctx, 0x2f2a25, 0.55, 0.45, 'wroughtIron');
  const plaqueGold = stone(ctx, 0xc89d3e, 0.36, 0.58, 'gildedMetal');
  const drainTrough = stone(ctx, 0x524f49, 0.94, 0.0, 'masonry');
  const ridgeGrey = stone(ctx, 0x565952, 0.88, 0.0, 'sandstone');
  const warmWindow = stone(ctx, 0x241c15, 0.42, 0.05, 'architecturalGlass');

  const mainPlaqueMat = makeReadableMat(ctx, createMainPlaqueTex(ctx), 0xc4a058, 0.74);
  const subPlaqueMat = makeReadableMat(ctx, createSubPlaqueTex(ctx), 0x8e7c64, 0.82);
  const coupletRightMat = makeReadableMat(ctx, createCoupletTex(ctx, ['承', '前', '祖', '德', '勤', '和', '儉']), 0xd4cab5, 0.88);
  const coupletLeftMat = makeReadableMat(ctx, createCoupletTex(ctx, ['啓', '後', '孫', '謀', '讀', '與', '耕']), 0xd4cab5, 0.88);
  const hallPlaqueMat = makeReadableMat(ctx, createHallPlaqueTex(ctx), 0xe5dfd0, 0.76);
  const paintingRightMat = makeReadableMat(ctx, createBotanicalPaintingTex(ctx, false), 0xdcd5c3, 0.82);
  const paintingLeftMat = makeReadableMat(ctx, createBotanicalPaintingTex(ctx, true), 0xdcd5c3, 0.82);
  const porcelainFriezeMat = makeReadableMat(ctx, createPorcelainFriezeTex(ctx), 0xbec0b8, 0.62);

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `chengqi-tulou:${name}`;
    return mesh;
  };

  const wallOutR = (y: number) =>
    THREE.MathUtils.lerp(OUTER_R, OUTER_R_TOP, THREE.MathUtils.clamp((y - PLINTH_TOP) / (OUTER_H - PLINTH_TOP), 0, 1));
  const wallInR = (y: number) =>
    THREE.MathUtils.lerp(WALL_INNER_BOT, WALL_INNER_TOP, THREE.MathUtils.clamp((y - PLINTH_TOP) / (OUTER_H - PLINTH_TOP), 0, 1));

  const buildSmoothBandWithCuts = (
    target: Batch,
    rOutBot: number, rOutTop: number, rInBot: number, rInTop: number,
    y0: number, y1: number,
    cuts: { center: number; halfAngle: number }[],
    baseSegs = 128, uvScaleU = 0.55, uvScaleV = 0.65,
    capTop = false, capBottom = false, addEndCaps = true, addSills = false,
  ) => {
    if (cuts.length === 0) {
      target.push(annularSmoothShell(rOutBot, rOutTop, rInBot, rInTop, y0, y1, baseSegs, 0, Math.PI * 2, uvScaleU, uvScaleV, capTop, capBottom, false));
      return;
    }
    const norm = cuts.map((c) => ({ c: THREE.MathUtils.euclideanModulo(c.center, Math.PI * 2), hw: c.halfAngle })).sort((a, b) => a.c - b.c);
    for (let i = 0; i < norm.length; i++) {
      const cur = norm[i];
      const nxt = norm[(i + 1) % norm.length];
      const start = cur.c + cur.hw;
      const end = i === norm.length - 1 ? nxt.c - nxt.hw + Math.PI * 2 : nxt.c - nxt.hw;
      if (end > start + 0.0005) {
        const segs = Math.max(2, Math.ceil(((end - start) / (Math.PI * 2)) * baseSegs));
        target.push(annularSmoothShell(rOutBot, rOutTop, rInBot, rInTop, y0, y1, segs, start, end - start, uvScaleU, uvScaleV, capTop, capBottom, addEndCaps));
      }
      if (addSills) {
        const rMid = (rOutBot + rInBot + rOutTop + rInTop) / 4;
        const depth = Math.max(0.02, (rOutBot + rOutTop) / 2 - (rInBot + rInTop) / 2 + 0.008);
        const w = Math.max(0.04, cur.hw * 2 * rMid + 0.016);
        target.push(radialBox(w, 0.014, depth, rMid, cur.c, y0));
        target.push(radialBox(w, 0.014, depth, rMid, cur.c, y1));
      }
    }
  };

  // ── 1. Base Platform, Walkways, Troughs & Twin Monolithic Wells (TRUE East + Southwest!) ──
  const baseGeos: Batch = [];
  const baseRimGeos: Batch = [];
  const cobbleGeos: Batch = [];
  const walkwayGeos: Batch = [];
  const troughGeos: Batch = [];
  const wellGeos: Batch = [];
  const wellWaterGeos: Batch = [];

  const topDisc = new THREE.CircleGeometry(4.24, 96).rotateX(-Math.PI / 2).translate(0, FLOOR_Y, 0);
  {
    const pos = topDisc.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) * 0.65;
      uv[i * 2 + 1] = pos.getZ(i) * 0.65;
    }
    topDisc.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  baseGeos.push(topDisc);
  baseRimGeos.push(annularWall(4.28, 4.24, 4.20, 4.20, 0, FLOOR_Y, 96, 0, Math.PI * 2, 1.0, 1.0));

  troughGeos.push(
    annularWall(2.74, 2.74, 2.66, 2.66, FLOOR_Y, FLOOR_Y + 0.004, 96),
    annularWall(1.82, 1.82, 1.74, 1.74, FLOOR_Y, FLOOR_Y + 0.004, 96),
  );
  walkwayGeos.push(
    annularWall(2.96, 2.96, 2.74, 2.74, FLOOR_Y, FLOOR_Y + 0.018, 96, 0, Math.PI * 2, 1.0, 1.0),
    annularWall(2.66, 2.66, 2.46, 2.46, FLOOR_Y, FLOOR_Y + 0.018, 96, 0, Math.PI * 2, 1.0, 1.0),
    annularWall(1.92, 1.92, 1.82, 1.82, FLOOR_Y, FLOOR_Y + 0.018, 96, 0, Math.PI * 2, 1.0, 1.0),
    annularWall(1.74, 1.74, 1.60, 1.60, FLOOR_Y, FLOOR_Y + 0.018, 96, 0, Math.PI * 2, 1.0, 1.0),
    box(0.36, 0.014, 1.86, 0, FLOOR_Y + 0.007, 1.98),
    box(0.28, 0.014, 1.72, 0, FLOOR_Y + 0.007, -2.02),
    box(1.72, 0.014, 0.26, 2.02, FLOOR_Y + 0.007, 0),
    box(1.72, 0.014, 0.26, -2.02, FLOOR_Y + 0.007, 0),
  );
  // Flush trough cross-slabs seated cleanly on 2.66..2.74 and 1.74..1.82 curbs (zero overhang shadow!)
  for (let i = 0; i < 36; i++) walkwayGeos.push(radialBox(0.085, 0.020, 0.098, 2.70, (i / 36) * Math.PI * 2, FLOOR_Y + 0.011));
  for (let i = 0; i < 20; i++) walkwayGeos.push(radialBox(0.075, 0.020, 0.092, 1.78, (i / 20) * Math.PI * 2, FLOOR_Y + 0.011));

  const gatePlinthCuts = [
    { center: 0, halfAngle: SOUTH_GATE_HALF_W / OUTER_R },
    { center: Math.PI / 2, halfAngle: SIDE_GATE_HALF_W / OUTER_R },
    { center: Math.PI * 1.5, halfAngle: SIDE_GATE_HALF_W / OUTER_R },
  ];
  buildSmoothBandWithCuts(cobbleGeos, OUTER_R + 0.018, OUTER_R + 0.010, WALL_INNER_BOT - 0.01, WALL_INNER_BOT - 0.01, FLOOR_Y, PLINTH_TOP, gatePlinthCuts, 144, 3.8, 3.8, true, false, true, false);

  // Twin monolithic dark-stone wells per A03 p.176: EAST (phi=1.22 -> +X/+Z) & SOUTHWEST (phi=-0.82 -> -X/+Z)!
  for (const [wx, wz] of [
    [1.76 * Math.sin(1.22), 1.76 * Math.cos(1.22)],
    [1.76 * Math.sin(-0.82), 1.76 * Math.cos(-0.82)],
  ] as [number, number][]) {
    wellGeos.push(annularWall(0.046, 0.045, 0.034, 0.035, FLOOR_Y, FLOOR_Y + 0.062, 18).translate(wx, 0, wz));
    wellWaterGeos.push(cylinder(0.035, 0.035, 0.032, wx, FLOOR_Y, wz, 14));
  }

  add('c01-courtyard-paving-plinth', baseGeos, courtyardStone, 'foundation', [0, -0.42, 0]);
  add('c01-base-stone-rim', baseRimGeos, granite, 'foundation', [0, -0.40, 0]);
  add('c01-courtyard-drain-troughs', troughGeos, drainTrough, 'foundation', [0, -0.35, 0]);
  add('c01-courtyard-stone-walkways', walkwayGeos, granite, 'foundation', [0, -0.32, 0]);
  add('c01-stone-flood-foundation', cobbleGeos, cobbleStone, 'foundation', [0, -0.28, 0]);
  const wellsMesh = add('c01-twin-historic-courtyard-wells', wellGeos, darkStone, 'foundation', [0, -0.26, 0]);
  if (wellsMesh) wellsMesh.userData.wellCount = 2;
  add('c01-well-water', wellWaterGeos, wellWater, 'foundation', [0, -0.26, 0], 'glazing');

  // ── 2. Ring 1: Outer 4-Story Rammed-Earth Wall ──
  const earthGeos: Batch = [];
  const exteriorWindowGeos: Batch = [];
  const windowSurroundGeos: Batch = [];
  const darkWoodDetailGeos: Batch = [];

  const win3Phis: number[] = [];
  const win4Phis: number[] = [];
  for (let i = 0; i < 36; i++) {
    const phi = THREE.MathUtils.euclideanModulo((i / 36) * Math.PI * 2, Math.PI * 2);
    const dSouth = Math.min(phi, Math.PI * 2 - phi);
    const dEast = Math.abs(phi - Math.PI / 2);
    const dWest = Math.abs(phi - Math.PI * 1.5);
    const jitter = ((i * 7) % 5 - 2) * 0.004;
    if (dSouth > 0.16 && dEast > 0.06 && dWest > 0.06) {
      win3Phis.push(THREE.MathUtils.euclideanModulo(phi + jitter, Math.PI * 2));
      win4Phis.push(THREE.MathUtils.euclideanModulo(phi - jitter * 0.7, Math.PI * 2));
    }
  }
  win4Phis.push(0.056, Math.PI * 2 - 0.056);

  const f3Y = 1.07; const f3HW = 0.058; const f3HH = 0.064;
  const f4Y = 1.43; const f4HW = 0.045; const f4HH = 0.048;

  const earthCourses: { y0: number; y1: number; cuts: { center: number; halfAngle: number }[]; capTop?: boolean; addSills?: boolean }[] = [
    {
      y0: PLINTH_TOP, y1: SIDE_GATE_HEAD_Y,
      cuts: [
        { center: 0, halfAngle: SOUTH_GATE_HALF_W / wallOutR(0.30) },
        { center: Math.PI / 2, halfAngle: SIDE_GATE_HALF_W / wallOutR(0.30) },
        { center: Math.PI * 1.5, halfAngle: SIDE_GATE_HALF_W / wallOutR(0.30) },
      ],
      addSills: false,
    },
    { y0: SIDE_GATE_HEAD_Y, y1: SOUTH_GATE_APEX_Y, cuts: [{ center: 0, halfAngle: SOUTH_GATE_HALF_W / wallOutR(0.44) }], addSills: false },
    { y0: SOUTH_GATE_APEX_Y, y1: f3Y - f3HH, cuts: [], addSills: false },
    { y0: f3Y - f3HH, y1: f3Y + f3HH, cuts: win3Phis.map((p) => ({ center: p, halfAngle: f3HW / wallOutR(f3Y) })), addSills: true },
    { y0: f3Y + f3HH, y1: f4Y - f4HH, cuts: [], addSills: false },
    { y0: f4Y - f4HH, y1: f4Y + f4HH, cuts: win4Phis.map((p) => ({ center: p, halfAngle: f4HW / wallOutR(f4Y) })), addSills: true },
    { y0: f4Y + f4HH, y1: OUTER_H, cuts: [], capTop: true, addSills: false },
  ];
  for (const c of earthCourses) {
    buildSmoothBandWithCuts(earthGeos, wallOutR(c.y0), wallOutR(c.y1), wallInR(c.y0), wallInR(c.y1), c.y0, c.y1, c.cuts, 144, 0.55, 0.72, Boolean(c.capTop), false, true, Boolean(c.addSills));
  }

  const addExteriorWindow = (phi: number, wy: number, halfW: number, halfH: number) => {
    const rOut = wallOutR(wy); const rIn = wallInR(wy); const thick = rOut - rIn;
    exteriorWindowGeos.push(radialBox(halfW * 2 + 0.016, halfH * 2 + 0.014, 0.036, rOut - thick * 0.56, phi, wy));
    const frameDepth = thick * 0.74; const rFrame = rOut - frameDepth * 0.52;
    darkWoodDetailGeos.push(
      radialBox(halfW * 2 + 0.018, 0.015, frameDepth, rFrame, phi, wy + halfH + 0.002),
      radialBox(halfW * 2 + 0.018, 0.015, frameDepth, rFrame, phi, wy - halfH - 0.002),
      placeRadial(box(0.014, halfH * 2 + 0.004, frameDepth, -(halfW + 0.002), 0, 0), rFrame, phi, wy),
      placeRadial(box(0.014, halfH * 2 + 0.004, frameDepth, halfW + 0.002, 0, 0), rFrame, phi, wy),
      placeRadial(box(0.008, halfH * 2 + 0.002, 0.020, -halfW * 0.36, 0, 0.012), rOut - 0.032, phi, wy),
      placeRadial(box(0.008, halfH * 2 + 0.002, 0.020, halfW * 0.36, 0, 0.012), rOut - 0.032, phi, wy),
      placeRadial(box(halfW * 2 + 0.004, 0.008, 0.018, 0, 0, 0.012), rOut - 0.032, phi, wy),
    );
    const rim = 0.014; const surD = 0.040; const rSur = rOut - 0.012; const ow = halfW + rim;
    windowSurroundGeos.push(
      placeRadial(box(ow * 2, rim, surD, 0, halfH + rim * 0.5, 0), rSur, phi, wy),
      placeRadial(box(ow * 2, rim, surD, 0, -(halfH + rim * 0.5), 0), rSur, phi, wy),
      placeRadial(box(rim, halfH * 2 + 0.001, surD, -(halfW + rim * 0.5), 0, 0), rSur, phi, wy),
      placeRadial(box(rim, halfH * 2 + 0.001, surD, halfW + rim * 0.5, 0, 0), rSur, phi, wy),
    );
  };
  for (const p of win3Phis) addExteriorWindow(p, f3Y, f3HW, f3HH);
  for (const p of win4Phis) addExteriorWindow(p, f4Y, f4HW, f4HH);

  // ── 3. Outer Ring Interior Rooms, 4F Galleries, Waist Eaves, Stairs & Soffit Roof ──
  const galleryWoodGeos: Batch = [];
  const roomWallGeos: Batch = [];
  const roomDoorGeos: Batch = [];
  const balustradeLightGeos: Batch = [];
  const waistEaveGeos: Batch = [];
  const stairGeos: Batch = [];
  const roofOuterGeos: Batch = [];
  const roofSoffitGeos: Batch = [];
  const outerRidgeGeos: Batch = [];
  const lanternGeos: Batch = [];
  const lanternWireGeos: Batch = [];
  const lanternTrimGeos: Batch = [];

  // Delicate TWIN vertical hanger wires per spec.md!
  const addLanternAttached = (r: number, phi: number, yCenter: number, yAttach: number, radius = 0.025) => {
    const [lx, , lz] = radialPt(r, phi, yCenter);
    lanternGeos.push(new THREE.SphereGeometry(radius, 10, 8).scale(1, 1.06, 1).translate(lx, yCenter, lz));
    lanternTrimGeos.push(
      cylinder(radius * 0.34, radius * 0.34, 0.007, lx, yCenter + radius * 0.99, lz, 8),
      cylinder(radius * 0.28, radius * 0.28, 0.007, lx, yCenter - radius * 1.04, lz, 8),
    );
    lanternGeos.push(cylinder(0.0022, 0.0008, 0.020, lx, yCenter - radius * 1.04 - 0.020, lz, 5));
    const rodH = Math.max(0.015, yAttach - (yCenter + radius * 0.96));
    for (const sx of [-0.0055, 0.0055]) {
      const [rx, , rz] = radialPt(r, phi + sx / Math.max(0.5, r), yCenter);
      lanternWireGeos.push(cylinder(0.0011, 0.0011, rodH + 0.008, rx, yCenter + radius * 0.96, rz, 4));
    }
  };

  for (let floor = 0; floor < 4; floor++) {
    const fy = FLOOR_Y + floor * STOREY_H;
    const rDeckOut = wallInR(fy + 0.02) + 0.016;
    galleryWoodGeos.push(annularWall(rDeckOut, rDeckOut, GALLERY_INNER, GALLERY_INNER, fy, fy + 0.036, 96));
    const roomCuts = floor === 0 ? [{ center: 0, halfAngle: 0.068 }] : [];
    buildSmoothBandWithCuts(roomWallGeos, ROOM_FRONT_R + 0.022, ROOM_FRONT_R + 0.022, ROOM_FRONT_R - 0.014, ROOM_FRONT_R - 0.014, fy + 0.034, fy + STOREY_H + 0.004, roomCuts, 72, 1.0, 1.0, true, false, true, false);
    if (floor >= 1) {
      const bMat = floor >= 2 ? balustradeLightGeos : galleryWoodGeos;
      bMat.push(
        annularWall(GALLERY_INNER + 0.018, GALLERY_INNER + 0.018, GALLERY_INNER - 0.010, GALLERY_INNER - 0.010, fy + 0.118, fy + 0.136, 96),
        annularWall(GALLERY_INNER + 0.014, GALLERY_INNER + 0.014, GALLERY_INNER - 0.006, GALLERY_INNER - 0.006, fy + 0.036, fy + 0.050, 96),
      );
      darkWoodDetailGeos.push(annularWall(GALLERY_INNER + 0.04, GALLERY_INNER + 0.04, GALLERY_INNER - 0.020, GALLERY_INNER - 0.020, fy - 0.018, fy + 0.010, 96));
    }
    if (floor === 2 || floor === 3) {
      waistEaveGeos.push(annularSkirtRoof(GALLERY_INNER + 0.025, GALLERY_INNER - 0.155, fy + 0.010, fy - 0.068, 0.022, 96));
      darkWoodDetailGeos.push(annularWall(GALLERY_INNER - 0.145, GALLERY_INNER - 0.145, GALLERY_INNER - 0.160, GALLERY_INNER - 0.160, fy - 0.094, fy - 0.068, 96));
    }
  }

  let outerLanternCount = 0;
  for (let i = 0; i < BAYS_OUTER; i++) {
    const phi = (i / BAYS_OUTER) * Math.PI * 2;
    const isSouthAxis = i === 0;
    const colPhi = isSouthAxis ? phi + 0.043 : phi;
    const [cx, , cz] = radialPt(GALLERY_INNER + 0.012, colPhi, FLOOR_Y);
    galleryWoodGeos.push(cylinder(0.015, 0.014, OUTER_H - FLOOR_Y - 0.03, cx, FLOOR_Y, cz, 6));
    if (i % 2 === 0 && !isSouthAxis) {
      roomWallGeos.push(radialBox(0.018, OUTER_H - FLOOR_Y - 0.04, wallInR(0.9) - ROOM_FRONT_R + 0.04, (ROOM_FRONT_R + wallInR(0.9)) / 2, phi, (FLOOR_Y + OUTER_H) / 2));
    }
    for (let floor = 1; floor < 4; floor++) {
      const fy = FLOOR_Y + floor * STOREY_H;
      const bMat = floor >= 2 ? balustradeLightGeos : galleryWoodGeos;
      for (const frac of [0.28, 0.52, 0.76]) {
        bMat.push(radialBox(0.009, 0.082, 0.010, GALLERY_INNER + 0.004, phi + (frac / BAYS_OUTER) * Math.PI * 2, fy + 0.084));
      }
      darkWoodDetailGeos.push(radialBox(0.018, 0.026, ROOM_FRONT_R - GALLERY_INNER + 0.05, (GALLERY_INNER + ROOM_FRONT_R) / 2, colPhi, fy + 0.012));
    }
    const midPhi = phi + (0.5 / BAYS_OUTER) * Math.PI * 2;
    for (let floor = 0; floor < 4; floor++) {
      if (floor === 0 && isSouthAxis) continue;
      const fy = FLOOR_Y + floor * STOREY_H;
      roomDoorGeos.push(radialBox(0.095, 0.215, 0.026, ROOM_FRONT_R - 0.010, midPhi, fy + 0.145));
      darkWoodDetailGeos.push(radialBox(0.115, 0.016, 0.032, ROOM_FRONT_R - 0.012, midPhi, fy + 0.258));
      if (floor >= 1) roomDoorGeos.push(radialBox(0.068, 0.078, 0.022, ROOM_FRONT_R - 0.010, midPhi + 0.030, fy + 0.21));
    }
    for (const floor of [2, 3]) {
      const fy = FLOOR_Y + floor * STOREY_H;
      darkWoodDetailGeos.push(bar(radialPt(GALLERY_INNER + 0.01, phi, fy - 0.016), radialPt(GALLERY_INNER - 0.145, phi, fy - 0.088), 0.014, 0.015));
    }
    // Neat radial perpendicular outrigger beams & pier-aligned vertical wall corbels + knee braces
    const rWallOut = wallOutR(OUTER_H - 0.10);
    darkWoodDetailGeos.push(
      radialBox(0.018, 0.024, 0.24, rWallOut + 0.08, phi, OUTER_H - 0.090),
      bar(radialPt(GALLERY_INNER - 0.01, phi, OUTER_H - 0.062), radialPt(2.74, phi, OUTER_H - 0.100), 0.013, 0.015),
    );
    if (i % 2 === 1) {
      // Uniform radial bracket + corbel seated solidly on wall pier between windows
      const yCorbelBot = OUTER_H - 0.195;
      const rCorbel = wallOutR(yCorbelBot);
      darkWoodDetailGeos.push(
        radialBox(0.024, 0.042, 0.032, rCorbel + 0.006, phi, yCorbelBot + 0.012),
        bar(radialPt(rCorbel + 0.006, phi, yCorbelBot + 0.012), radialPt(OUTER_R + 0.11, phi, OUTER_H - 0.095), 0.014, 0.016),
      );
    }
    if (i % 2 === 0 && !isSouthAxis) {
      addLanternAttached(GALLERY_INNER - 0.025, midPhi, FLOOR_Y + STOREY_H * 0.72, FLOOR_Y + STOREY_H + 0.002, 0.023);
      addLanternAttached(GALLERY_INNER - 0.025, midPhi, FLOOR_Y + STOREY_H * 1.72, FLOOR_Y + STOREY_H * 2 + 0.002, 0.023);
      outerLanternCount += 2;
    }
    if (i % 3 === 0 && !isSouthAxis) {
      addLanternAttached(GALLERY_INNER - 0.025, midPhi, FLOOR_Y + STOREY_H * 2.72, FLOOR_Y + STOREY_H * 3 + 0.002, 0.022);
      addLanternAttached(GALLERY_INNER - 0.025, midPhi, OUTER_H - 0.160, OUTER_H - 0.062, 0.022);
      outerLanternCount += 2;
    }
  }
  darkWoodDetailGeos.push(annularWall(OUTER_R + 0.19, OUTER_R + 0.19, OUTER_R + 0.16, OUTER_R + 0.16, OUTER_H - 0.100, OUTER_H - 0.080, 96));

  for (let q = 0; q < 4; q++) {
    const basePhi = (q * Math.PI) / 2 + Math.PI / 4;
    const stairR = (GALLERY_INNER + ROOM_FRONT_R) / 2 + 0.025;
    for (let floor = 0; floor < 3; floor++) {
      const y0 = FLOOR_Y + floor * STOREY_H + 0.036;
      const y1 = FLOOR_Y + (floor + 1) * STOREY_H + 0.004;
      const phi0 = basePhi - 0.045; const phi1 = basePhi + 0.045;
      for (const dr of [-0.042, 0.042]) stairGeos.push(bar(radialPt(stairR + dr, phi0, y0 - 0.01), radialPt(stairR + dr, phi1, y1 + 0.01), 0.014, 0.022));
      for (let s = 1; s <= 8; s++) {
        const t = s / 9;
        stairGeos.push(radialBox(0.036, 0.012, 0.092, stairR, THREE.MathUtils.lerp(phi0, phi1, t), THREE.MathUtils.lerp(y0, y1, t)));
      }
      stairGeos.push(
        bar(radialPt(stairR - 0.044, phi0, y0 + 0.075), radialPt(stairR - 0.044, phi1, y1 + 0.075), 0.010, 0.010),
        bar(radialPt(stairR - 0.044, phi0, y0), radialPt(stairR - 0.044, phi0, y0 + 0.078), 0.009, 0.009),
        bar(radialPt(stairR - 0.044, phi1, y1), radialPt(stairR - 0.044, phi1, y1 + 0.078), 0.009, 0.009),
      );
    }
  }

  const outerRidgeY = 1.98; const outerCurve = 0.022;
  roofOuterGeos.push(annularCurvedRoof(OUTER_R + 0.24, 3.26, 2.72, OUTER_H - 0.030, outerRidgeY, OUTER_H - 0.042, 0.044, 144, outerCurve));
  roofSoffitGeos.push(annularRoofSoffit(OUTER_R + 0.23, 3.26, 2.73, OUTER_H - 0.030, outerRidgeY, OUTER_H - 0.042, 0.044, 144, outerCurve));
  outerRidgeGeos.push(annularWall(3.288, 3.278, 3.232, 3.242, outerRidgeY + 0.002, outerRidgeY + 0.032, 144));
  for (let i = 0; i < 144; i++) {
    addCurvedRoofRibs(roofOuterGeos, OUTER_R + 0.23, 3.26, 2.73, OUTER_H - 0.030, outerRidgeY, OUTER_H - 0.042, outerCurve, (i / 144) * Math.PI * 2, 0.009, 0.009);
  }

  // ── 4. South Gate "包框墙" (NO sculpted drum piers, NO tiny arch-shoulder floating lanterns!) ──
  const baokuangBrickGeos: Batch = [];
  const baokuangPlasterGeos: Batch = [];
  const scrollGeos: Batch = [];
  const portalStoneGeos: Batch = [];
  const vestibuleBrickGeos: Batch = [];
  const vestibuleDoorGeos: Batch = [];
  const vestibuleRoofGeos: Batch = [];
  const vestibuleRidgeGeos: Batch = [];
  const mainPlaqueGeos: Batch = [];
  const subPlaqueGeos: Batch = [];
  const coupletRightGeos: Batch = [];
  const coupletLeftGeos: Batch = [];

  const bkTop = 1.25; const bkHalfPhi = 0.145; const bkInnerPhi = 0.120;
  const bkFace = (y: number, off: number) => wallOutR(y) + off;
  baokuangBrickGeos.push(
    annularWall(bkFace(FLOOR_Y, 0.024), bkFace(bkTop, 0.024), bkFace(FLOOR_Y, -0.016), bkFace(bkTop, -0.016), FLOOR_Y, bkTop, 8, bkInnerPhi, bkHalfPhi - bkInnerPhi, 2.2, 2.2),
    annularWall(bkFace(FLOOR_Y, 0.024), bkFace(bkTop, 0.024), bkFace(FLOOR_Y, -0.016), bkFace(bkTop, -0.016), FLOOR_Y, bkTop, 8, -bkHalfPhi, bkHalfPhi - bkInnerPhi, 2.2, 2.2),
    annularWall(bkFace(1.16, 0.024), bkFace(bkTop, 0.024), bkFace(1.16, -0.016), bkFace(bkTop, -0.016), 1.16, bkTop, 20, -bkInnerPhi, bkInnerPhi * 2, 2.2, 2.2),
  );
  const plOpenPhi = (SOUTH_GATE_HALF_W + 0.072) / wallOutR(0.35);
  baokuangPlasterGeos.push(
    annularWall(bkFace(0.62, 0.016), bkFace(1.162, 0.016), bkFace(0.62, -0.014), bkFace(1.162, -0.014), 0.62, 1.162, 20, -bkInnerPhi - 0.002, (bkInnerPhi + 0.002) * 2),
    annularWall(bkFace(0.24, 0.016), bkFace(0.62, 0.016), bkFace(0.24, -0.014), bkFace(0.62, -0.014), 0.24, 0.62, 8, plOpenPhi, bkInnerPhi - plOpenPhi + 0.002),
    annularWall(bkFace(0.24, 0.016), bkFace(0.62, 0.016), bkFace(0.24, -0.014), bkFace(0.62, -0.014), 0.24, 0.62, 8, -bkInnerPhi - 0.002, bkInnerPhi - plOpenPhi + 0.002),
  );
  portalStoneGeos.push(
    annularWall(bkFace(FLOOR_Y, 0.020), bkFace(0.24, 0.020), bkFace(FLOOR_Y, -0.014), bkFace(0.24, -0.014), FLOOR_Y, 0.24, 8, plOpenPhi, bkInnerPhi - plOpenPhi + 0.002, 1.5, 1.5),
    annularWall(bkFace(FLOOR_Y, 0.020), bkFace(0.24, 0.020), bkFace(FLOOR_Y, -0.014), bkFace(0.24, -0.014), FLOOR_Y, 0.24, 8, -bkInnerPhi - 0.002, bkInnerPhi - plOpenPhi + 0.002, 1.5, 1.5),
  );

  for (const sx of [-1, 1]) {
    const zOnPlaster = (x: number, y: number) => Math.sqrt(Math.max(0.01, bkFace(y, 0.014) ** 2 - x * x));
    const drawCurve = (pts: [number, number][], w = 0.0085) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i]; const [x1, y1] = pts[i + 1];
        scrollGeos.push(bar([x0, y0, zOnPlaster(x0, y0)], [x1, y1, zOnPlaster(x1, y1)], w, 0.016));
      }
    };
    const topArc: [number, number][] = [];
    for (let k = 0; k <= 14; k++) { const t = k / 14; topArc.push([sx * (0.426 - t * 0.140), 1.158 - Math.sin(t * Math.PI * 0.62) * 0.044 + t * 0.004]); }
    drawCurve(topArc, 0.009);
    const sideArc: [number, number][] = [];
    for (let k = 0; k <= 14; k++) { const t = k / 14; sideArc.push([sx * (0.426 - Math.sin(t * Math.PI * 0.68) * 0.044), 1.158 - t * 0.132]); }
    drawCurve(sideArc, 0.009);
    const curl: [number, number][] = [];
    for (let k = 0; k <= 18; k++) { const t = k / 18; const ang = t * Math.PI * 2.4; const rad = 0.032 * (1 - 0.65 * t); curl.push([sx * (0.382 - Math.cos(ang) * rad), 1.112 + Math.sin(ang) * rad]); }
    drawCurve(curl, 0.008);
  }

  const pY = 0.99; const pZ = bkFace(pY, 0.025);
  mainPlaqueGeos.push(box(0.42, 0.165, 0.024, 0, pY, pZ));
  const subY = 0.77; const subZ = bkFace(subY, 0.023);
  subPlaqueGeos.push(box(0.19, 0.072, 0.020, 0, subY, subZ));
  const cY = 0.44; const cZ = bkFace(cY, 0.024);
  coupletRightGeos.push(box(0.062, 0.34, 0.016, 0.308, cY, cZ));
  coupletLeftGeos.push(box(0.062, 0.34, 0.016, -0.308, cY, cZ));

  const archR = SOUTH_GATE_HALF_W; const outerLintelY = 0.560; const sgOutZ = bkFace(0.32, 0.020);
  portalStoneGeos.push(
    applyBoxMetricUV(box(0.068, outerLintelY - FLOOR_Y, 0.11, -(archR + 0.056), (outerLintelY + FLOOR_Y) / 2, sgOutZ - 0.025), 1.2, 1.2),
    applyBoxMetricUV(box(0.068, outerLintelY - FLOOR_Y, 0.11, archR + 0.056, (outerLintelY + FLOOR_Y) / 2, sgOutZ - 0.025), 1.2, 1.2),
    applyBoxMetricUV(box(archR * 2 + 0.180, 0.068, 0.125, 0, outerLintelY + 0.032, sgOutZ - 0.020), 1.2, 1.2),
    makeArchPortalExtrusion(archR + 0.032, archR, FLOOR_Y, SOUTH_GATE_SPRING_Y, outerLintelY, 0.22, 24).translate(0, 0, sgOutZ - 0.225),
    // Low flat rectangular stone kerb blocks per spec & real photo (NO sculpted cylindrical drum piers!)
    box(0.11, 0.044, 0.09, -(archR + 0.145), FLOOR_Y + 0.022, sgOutZ + 0.03),
    box(0.11, 0.044, 0.09, archR + 0.145, FLOOR_Y + 0.022, sgOutZ + 0.03),
    box(0.60, 0.030, 0.20, 0, FLOOR_Y + 0.015, sgOutZ + 0.08),
    box(0.74, 0.016, 0.32, 0, FLOOR_Y + 0.008, sgOutZ + 0.12),
  );

  for (const sx of [-1, 1]) {
    vestibuleBrickGeos.push(applyBoxMetricUV(box(0.055, STOREY_H + 0.02, 0.48, sx * (SOUTH_GATE_HALF_W + 0.032), FLOOR_Y + STOREY_H / 2 + 0.01, 3.30), 1.4, 1.4));
    vestibuleDoorGeos.push(new THREE.BoxGeometry(0.125, 0.35, 0.022).translate(-sx * 0.062, 0, 0).rotateY(-sx * 1.24).translate(sx * SOUTH_GATE_HALF_W, FLOOR_Y + 0.185, 3.43));
  }
  vestibuleBrickGeos.push(applyBoxMetricUV(box(0.36, 0.04, 0.50, 0, SOUTH_GATE_APEX_Y + 0.02, 3.30), 1.4, 1.4));
  vestibuleRoofGeos.push(new THREE.BoxGeometry(0.42, 0.026, 0.22).rotateX(-0.28).translate(0, FLOOR_Y + 0.38, 3.03));
  vestibuleRidgeGeos.push(box(0.44, 0.022, 0.030, 0, FLOOR_Y + 0.415, 3.12));
  portalStoneGeos.push(box(0.32, 0.024, 0.06, 0, FLOOR_Y + 0.012, 3.08));
  addLanternAttached(2.99, 0.052, FLOOR_Y + 0.28, FLOOR_Y + 0.365, 0.022);
  addLanternAttached(2.99, -0.052, FLOOR_Y + 0.28, FLOOR_Y + 0.365, 0.022);

  // ── 5. East (+X) & West (-X) Flush Side Gates (clean proud granite frame + subtle flush adobe patch!) ──
  const sideGateStone: { east: Batch; west: Batch } = { east: [], west: [] };
  const sideGateDoors: Batch = [];
  const sideGatePatchGeos: Batch = [];
  const makeSideGate = (side: 1 | -1) => {
    const phi = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    const target = side === 1 ? sideGateStone.east : sideGateStone.west;
    const rOuter = wallOutR(0.24) + 0.016; // cleanly proud of curved battered earth surface!
    const rInner = wallInR(0.24) - 0.008;
    const frameDepth = rOuter - rInner;
    const rMid = (rOuter + rInner) * 0.5;
    target.push(
      placeRadial(applyBoxMetricUV(box(0.052, SIDE_GATE_HEAD_Y - FLOOR_Y, frameDepth, -(SIDE_GATE_HALF_W + 0.016), 0, 0), 1.5, 1.5), rMid, phi, (SIDE_GATE_HEAD_Y + FLOOR_Y) / 2),
      placeRadial(applyBoxMetricUV(box(0.052, SIDE_GATE_HEAD_Y - FLOOR_Y, frameDepth, SIDE_GATE_HALF_W + 0.016, 0, 0), 1.5, 1.5), rMid, phi, (SIDE_GATE_HEAD_Y + FLOOR_Y) / 2),
      radialBox(SIDE_GATE_HALF_W * 2 + 0.104, 0.048, frameDepth + 0.008, rMid + 0.002, phi, SIDE_GATE_HEAD_Y + 0.016),
      radialBox(0.32, 0.028, 0.14, rOuter + 0.022, phi, FLOOR_Y + 0.014),
      radialBox(0.38, 0.016, 0.22, rOuter + 0.052, phi, FLOOR_Y + 0.008),
    );
    sideGateDoors.push(
      placeRadial(box(SIDE_GATE_HALF_W * 0.94, SIDE_GATE_HEAD_Y - FLOOR_Y - 0.014, 0.026, -SIDE_GATE_HALF_W * 0.50, 0, 0), rOuter - frameDepth * 0.62, phi, (SIDE_GATE_HEAD_Y + FLOOR_Y) / 2),
      placeRadial(box(SIDE_GATE_HALF_W * 0.94, SIDE_GATE_HEAD_Y - FLOOR_Y - 0.014, 0.026, SIDE_GATE_HALF_W * 0.50, 0, 0), rOuter - frameDepth * 0.62, phi, (SIDE_GATE_HEAD_Y + FLOOR_Y) / 2),
    );
    // Subtle flush curved adobe masonry patch directly above side gate lintel per side-exterior.jpg & spec!
    sideGatePatchGeos.push(
      annularWall(wallOutR(0.41) + 0.004, wallOutR(0.54) + 0.004, wallOutR(0.41) - 0.012, wallOutR(0.54) - 0.012, 0.41, 0.54, 6, phi - 0.036, 0.072, 1.0, 1.0),
    );
  };
  makeSideGate(1);
  makeSideGate(-1);

  // ── 6. 8 Trigram Grey-Brick Arched Partitions with visible pitched clay-tile cap across Outer–Ring2 Lane ──
  const partitionGeos: Batch = [];
  const partitionCapGeos: Batch = [];
  for (let k = 0; k < 8; k++) {
    const phi = Math.PI / 8 + (k * Math.PI) / 4;
    partitionGeos.push(radialArchedWall(2.44, 2.98, FLOOR_Y, 0.415, 0.048, 0.24, 0.165, phi));
    // Double-sloped overhanging clay-tile coping roof sitting cleanly beneath outer F2 floor deck
    partitionCapGeos.push(
      placeRadial(new THREE.BoxGeometry(0.056, 0.016, 0.56).rotateZ(-0.42).translate(0.022, 0.426, 0), 2.71, phi, 0),
      placeRadial(new THREE.BoxGeometry(0.056, 0.016, 0.56).rotateZ(0.42).translate(-0.022, 0.426, 0), 2.71, phi, 0),
      radialBox(0.024, 0.016, 0.56, 2.71, phi, 0.440),
    );
  }

  // ── 7. Ring 2 (2F, 40 bays, FULL 2F interior deck/balustrade/doors!) & Ring 3 (1F, 32 bays) ──
  const innerRingsWall: Batch = [];
  const innerRingsWood: Batch = [];
  const innerRingsRoof: Batch = [];
  const innerRingsRibs: Batch = [];
  const innerRingsLime: Batch = [];
  const innerRingDoorGeos: Batch = [];
  const gatehouseRoofGeos: Batch = [];
  const gatehouseWallGeos: Batch = [];
  const plinthColBaseGeos: Batch = [];

  const ringDoorPhis = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
  const r2H = 0.82; const r2SkirtTopY = 0.45;
  const r2Out = 2.46; const r2In = 2.04;
  const r2DoorHalfW = 0.125; const r2DoorTop = 0.42;

  buildSmoothBandWithCuts(
    innerRingsWall, r2Out, r2Out - 0.01, r2In, r2In, FLOOR_Y, r2DoorTop,
    ringDoorPhis.map((p) => ({ center: p, halfAngle: r2DoorHalfW / ((r2Out + r2In) / 2) })),
    72, 1.1, 1.1, false, false, true, false,
  );
  innerRingsWall.push(
    annularSmoothShell(r2Out - 0.01, r2Out - 0.015, r2In, r2In, r2DoorTop, r2SkirtTopY, 72, 0, Math.PI * 2, 1.1, 1.1, true, false, false),
    annularSmoothShell(r2Out - 0.03, r2Out - 0.04, r2In, r2In, r2SkirtTopY, r2H, 72, 0, Math.PI * 2, 1.1, 1.1, true, false, false),
  );
  for (let i = 0; i < 4; i++) {
    const start = i * (Math.PI / 2) + 0.068;
    const sweep = Math.PI / 2 - 0.136;
    innerRingsRoof.push(annularSkirtRoof(r2Out - 0.01, r2Out + 0.13, r2SkirtTopY + 0.028, r2SkirtTopY - 0.040, 0.024, 20, start, sweep));
    // Clean timber end-cap fascia tightly meeting doorway reveals!
    for (const endPhi of [start, start + sweep]) {
      darkWoodDetailGeos.push(radialBox(0.020, 0.030, 0.145, r2Out + 0.06, endPhi, r2SkirtTopY - 0.010, 0.44));
    }
  }
  // FULL Ring 2 second-floor solid timber corridor deck + top/bottom balustrade rails!
  innerRingsWood.push(
    annularWall(r2In + 0.02, r2In + 0.02, 1.91, 1.91, 0.44, 0.472, 72),
    annularWall(1.94, 1.94, 1.91, 1.91, 0.562, 0.584, 72),
    annularWall(1.94, 1.94, 1.91, 1.91, 0.474, 0.490, 72),
  );
  for (let i = 0; i < BAYS_RING2; i++) {
    const phi = (i / BAYS_RING2) * Math.PI * 2;
    const isGate = i % 10 === 0;
    const colPhi = isGate ? phi + 0.072 : phi;
    const [cx, , cz] = radialPt(1.93, colPhi, FLOOR_Y);
    plinthColBaseGeos.push(cylinder(0.024, 0.020, 0.026, cx, FLOOR_Y, cz, 6));
    innerRingsWood.push(cylinder(0.014, 0.013, r2H - FLOOR_Y - 0.095, cx, FLOOR_Y + 0.024, cz, 6));
    // Beam shortened inside r2Out - 0.055 so ZERO beam ends poke out of grey-brick wall!
    innerRingsWood.push(bar(radialPt(r2Out - 0.06, phi, r2H - 0.078), radialPt(1.91, phi, r2H - 0.078), 0.012, 0.014));
    // Vertical balustrade pickets on Ring 2 second-floor gallery
    for (const frac of [0.30, 0.65]) {
      innerRingsWood.push(radialBox(0.008, 0.076, 0.009, 1.925, phi + (frac / BAYS_RING2) * Math.PI * 2, 0.526));
    }
    if (!isGate) {
      // Flush-seated doors tucked tightly into curved grey-brick wall (corners never detach!)
      innerRingDoorGeos.push(radialBox(0.106, 0.226, 0.014, r2Out - 0.005, phi, FLOOR_Y + 0.125));
      darkWoodDetailGeos.push(
        radialBox(0.122, 0.012, 0.012, r2Out - 0.002, phi, FLOOR_Y + 0.240),
        placeRadial(box(0.010, 0.226, 0.012, -0.056, 0, 0), r2Out - 0.002, phi, FLOOR_Y + 0.125),
        placeRadial(box(0.010, 0.226, 0.012, 0.056, 0, 0), r2Out - 0.002, phi, FLOOR_Y + 0.125),
      );
      plinthColBaseGeos.push(radialBox(0.128, 0.016, 0.024, r2Out + 0.002, phi, FLOOR_Y + 0.008));
      const inPhi = phi + (0.5 / BAYS_RING2) * Math.PI * 2;
      innerRingDoorGeos.push(radialBox(0.092, 0.198, 0.014, r2In + 0.004, inPhi, 0.58));
      darkWoodDetailGeos.push(radialBox(0.106, 0.012, 0.012, r2In + 0.002, inPhi, 0.680));
    }
    if (i % 5 === 2) addLanternAttached(r2Out + 0.055, phi, r2SkirtTopY - 0.088, r2SkirtTopY - 0.022, 0.019);
  }

  const ghHalfW = 0.255;
  const ghHalfAngle = Math.asin((ghHalfW + 0.008) / 2.22); // clean gap with zero ridge/roof collision
  for (let i = 0; i < 4; i++) {
    const start = i * (Math.PI / 2) + ghHalfAngle;
    const sweep = Math.PI / 2 - ghHalfAngle * 2;
    innerRingsRoof.push(annularCurvedRoof(2.52, 2.22, 1.88, r2H - 0.022, 1.025, r2H - 0.032, 0.036, 24, 0.012, start, sweep));
    roofSoffitGeos.push(annularRoofSoffit(2.51, 2.22, 1.89, r2H - 0.022, 1.025, r2H - 0.032, 0.036, 24, 0.012, start, sweep));
    innerRingsLime.push(annularWall(2.238, 2.231, 2.202, 2.209, 1.022, 1.040, 24, start, sweep));
    for (let j = 1; j < 8; j++) {
      addCurvedRoofRibs(innerRingsRibs, 2.51, 2.22, 1.89, r2H - 0.022, 1.025, r2H - 0.032, 0.012, start + (j / 8) * sweep, 0.008, 0.008);
    }
  }
  for (const phi of ringDoorPhis) {
    const isSouth = Math.abs(phi) < 0.01;
    const hw = ghHalfW + 0.018; const hd = isSouth ? 0.305 : 0.295;
    const yE = isSouth ? 0.805 : 0.800; const yR = isSouth ? 1.08 : 1.05;
    const { slopes, ribs, ridge } = gabledRoofWithRibs(hw, hd, yE, yR, 0.024, 0, 0, 0.056);
    for (const s of slopes) gatehouseRoofGeos.push(placeRadial(s, 2.22, phi, 0));
    for (const rb of ribs) innerRingsRibs.push(placeRadial(rb, 2.22, phi, 0));
    gatehouseRoofGeos.push(placeRadial(ridge, 2.22, phi, 0));
    innerRingsLime.push(placeRadial(box(hw * 2 + 0.008, 0.018, 0.026, 0, yR + 0.015, 0), 2.22, phi, 0));
    gatehouseWallGeos.push(
      placeRadial(gableEndTriangle(-hw + 0.020, 0, hd - 0.016, r2H - 0.04, yR - 0.006, 0.042), 2.22, phi, 0),
      placeRadial(gableEndTriangle(hw - 0.020, 0, hd - 0.016, r2H - 0.04, yR - 0.006, 0.042), 2.22, phi, 0),
    );
  }

  // Ring 3 (1F, 32 bays)
  const r3Out = 1.60; const r3In = 1.24; const r3H = 0.44;
  const r3DoorHalfW = 0.115; const r3DoorTop = 0.38;
  const ring3PlasterGeos: Batch = [];
  buildSmoothBandWithCuts(
    innerRingsWall, r3Out, r3Out - 0.01, r3In + 0.04, r3In + 0.04, FLOOR_Y, r3DoorTop,
    ringDoorPhis.map((p) => ({ center: p, halfAngle: r3DoorHalfW / ((r3Out + r3In) / 2) })),
    64, 1.1, 1.1, false, false, true, false,
  );
  innerRingsWall.push(annularSmoothShell(r3Out - 0.01, r3Out - 0.01, r3In + 0.04, r3In + 0.04, r3DoorTop, r3H, 64, 0, Math.PI * 2, 1.1, 1.1, true, false, false));
  buildSmoothBandWithCuts(
    ring3PlasterGeos, r3In + 0.045, r3In + 0.045, r3In, r3In, FLOOR_Y, r3DoorTop,
    ringDoorPhis.map((p) => ({ center: p, halfAngle: r3DoorHalfW / r3In })),
    64, 1.0, 1.0, false, false, false, false,
  );
  ring3PlasterGeos.push(annularSmoothShell(r3In + 0.045, r3In + 0.045, r3In, r3In, r3DoorTop, r3H, 64, 0, Math.PI * 2, 1.0, 1.0, true, false, false));

  for (let i = 0; i < BAYS_RING3; i++) {
    const phi = (i / BAYS_RING3) * Math.PI * 2;
    const isGate = i % 8 === 0;
    const colPhi = isGate ? phi + 0.098 : phi;
    const [cx, , cz] = radialPt(1.13, colPhi, FLOOR_Y);
    plinthColBaseGeos.push(cylinder(0.022, 0.018, 0.022, cx, FLOOR_Y, cz, 6));
    innerRingsWood.push(cylinder(0.012, 0.012, r3H - FLOOR_Y - 0.068, cx, FLOOR_Y + 0.022, cz, 6));
    if (!isGate) {
      innerRingDoorGeos.push(radialBox(0.096, 0.204, 0.014, r3Out - 0.005, phi, FLOOR_Y + 0.115));
      darkWoodDetailGeos.push(
        radialBox(0.110, 0.012, 0.012, r3Out - 0.002, phi, FLOOR_Y + 0.218),
        placeRadial(box(0.009, 0.204, 0.012, -0.051, 0, 0), r3Out - 0.002, phi, FLOOR_Y + 0.115),
        placeRadial(box(0.009, 0.204, 0.012, 0.051, 0, 0), r3Out - 0.002, phi, FLOOR_Y + 0.115),
      );
      plinthColBaseGeos.push(radialBox(0.116, 0.015, 0.022, r3Out + 0.002, phi, FLOOR_Y + 0.008));
    }
    addCurvedRoofRibs(innerRingsRibs, 1.67, 1.38, 1.09, r3H - 0.018, 0.612, r3H - 0.024, 0.008, phi, 0.008, 0.008);
  }
  innerRingsRoof.push(annularCurvedRoof(1.68, 1.38, 1.08, r3H - 0.018, 0.612, r3H - 0.024, 0.032, 72, 0.008));
  roofSoffitGeos.push(annularRoofSoffit(1.67, 1.38, 1.09, r3H - 0.018, 0.612, r3H - 0.024, 0.032, 72, 0.008));
  innerRingsLime.push(annularWall(1.396, 1.390, 1.364, 1.370, 0.608, 0.625, 72));

  const axialPassages: Batch = [];
  for (const phi of ringDoorPhis) {
    for (const [rIn, rOut, hTop] of [[r2In, r2Out, r2DoorTop], [r3In, r3Out, r3DoorTop]] as const) {
      const midR = (rIn + rOut) / 2; const d = Math.max(0.1, rOut - rIn - 0.012);
      axialPassages.push(radialBox(0.25, 0.026, d, midR, phi, hTop - 0.008), radialBox(0.25, 0.014, d, midR, phi, FLOOR_Y + 0.007));
    }
  }

  // ── 8. Central Ancestral Hall ("筆花廬") — visible ridgeGrey ribs on BOTH gabled roofs! ──
  const hallMainGeos: Batch = [];
  const hallWoodGeos: Batch = [];
  const hallRoofGeos: Batch = [];
  const hallRidgeGeos: Batch = [];
  const hallPorcelainGeos: Batch = [];
  const hallPlaqueGeos: Batch = [];
  const hallPaintRightGeos: Batch = [];
  const hallPaintLeftGeos: Batch = [];
  const hallWhiteTrimGeos: Batch = [];

  const fhZ = 0.56; const fhHalfW = 0.40; const fhH = 0.47;
  hallMainGeos.push(
    applyBoxMetricUV(box(0.28, fhH - FLOOR_Y, 0.046, -0.26, (FLOOR_Y + fhH) / 2, fhZ), 1.4, 1.4),
    applyBoxMetricUV(box(0.28, fhH - FLOOR_Y, 0.046, 0.26, (FLOOR_Y + fhH) / 2, fhZ), 1.4, 1.4),
    applyBoxMetricUV(box(0.24, fhH - (FLOOR_Y + 0.26), 0.046, 0, (FLOOR_Y + 0.26 + fhH) / 2, fhZ), 1.4, 1.4),
    applyBoxMetricUV(box(0.044, fhH - FLOOR_Y, 0.30, -(fhHalfW - 0.022), (FLOOR_Y + fhH) / 2, fhZ - 0.15), 1.4, 1.4),
    applyBoxMetricUV(box(0.044, fhH - FLOOR_Y, 0.30, fhHalfW - 0.022, (FLOOR_Y + fhH) / 2, fhZ - 0.15), 1.4, 1.4),
    box(0.74, 0.022, 0.30, 0, FLOOR_Y + 0.011, fhZ - 0.15),
  );
  hallWoodGeos.push(
    box(0.022, 0.26, 0.056, -0.115, FLOOR_Y + 0.13, fhZ + 0.004),
    box(0.022, 0.26, 0.056, 0.115, FLOOR_Y + 0.13, fhZ + 0.004),
    box(0.26, 0.018, 0.058, 0, FLOOR_Y + 0.26, fhZ + 0.004),
    box(0.18, 0.014, 0.068, 0, FLOOR_Y + 0.095, fhZ - 0.16),
    box(0.014, 0.088, 0.014, -0.075, FLOOR_Y + 0.048, fhZ - 0.135),
    box(0.014, 0.088, 0.014, 0.075, FLOOR_Y + 0.048, fhZ - 0.135),
    box(0.014, 0.088, 0.014, -0.075, FLOOR_Y + 0.048, fhZ - 0.185),
    box(0.014, 0.088, 0.014, 0.075, FLOOR_Y + 0.048, fhZ - 0.185),
  );
  portalStoneGeos.push(box(0.28, 0.014, 0.070, 0, FLOOR_Y + 0.007, fhZ + 0.006));
  hallWoodGeos.push(box(0.28, 0.018, 0.022, 0, fhH - 0.035, fhZ - 0.15));
  addLanternAttached(fhZ - 0.15, 0, FLOOR_Y + 0.20, fhH - 0.035, 0.017);

  hallPaintRightGeos.push(box(0.145, 0.235, 0.012, 0.255, FLOOR_Y + 0.185, fhZ + 0.025));
  hallPaintLeftGeos.push(box(0.145, 0.235, 0.012, -0.255, FLOOR_Y + 0.185, fhZ + 0.025));
  hallWhiteTrimGeos.push(
    box(0.145, 0.005, 0.012, 0.255, FLOOR_Y + 0.304, fhZ + 0.024),
    box(0.145, 0.005, 0.012, -0.255, FLOOR_Y + 0.304, fhZ + 0.024),
  );
  hallPlaqueGeos.push(box(0.23, 0.076, 0.016, 0, FLOOR_Y + 0.305, fhZ + 0.026));
  hallPorcelainGeos.push(box(0.80, 0.046, 0.016, 0, fhH - 0.020, fhZ + 0.024));

  const fhRoof = gabledRoofWithRibs(0.45, 0.20, fhH + 0.014, fhH + 0.125, 0.018, 0, fhZ - 0.15, 0.046);
  hallRoofGeos.push(
    ...fhRoof.slopes,
    gableEndTriangle(-0.42, fhZ - 0.15, 0.18, fhH - 0.01, fhH + 0.12, 0.026),
    gableEndTriangle(0.42, fhZ - 0.15, 0.18, fhH - 0.01, fhH + 0.12, 0.026),
  );
  // Put ancestral hall tile ribs onto lighter ridgeGrey mesh so they read clearly matching ring roofs!
  innerRingsRibs.push(...fhRoof.ribs);
  hallRidgeGeos.push(
    fhRoof.ridge,
    bar([-0.44, fhH + 0.126, fhZ - 0.15], [-0.485, fhH + 0.145, fhZ - 0.15], 0.018, 0.026),
    bar([0.44, fhH + 0.126, fhZ - 0.15], [0.485, fhH + 0.145, fhZ - 0.15], 0.018, 0.026),
  );

  const drumR = 0.43; const phiFront = Math.acos(0.26 / drumR); const phiBack = Math.acos(-0.20 / drumR); const drumSweep = phiBack - phiFront;
  for (const phiStart of [phiFront, Math.PI * 2 - phiBack]) {
    hallMainGeos.push(annularWall(drumR + 0.035, drumR + 0.035, drumR - 0.035, drumR - 0.035, FLOOR_Y, 0.40, 18, phiStart, drumSweep, 1.4, 1.4));
    hallRoofGeos.push(annularCurvedRoof(drumR + 0.085, drumR, drumR - 0.080, 0.38, 0.475, 0.38, 0.022, 18, 0.006, phiStart, drumSweep));
    innerRingsLime.push(annularWall(drumR + 0.014, drumR + 0.010, drumR - 0.014, drumR - 0.010, 0.470, 0.486, 18, phiStart, drumSweep));
    for (let j = 1; j < 7; j++) addCurvedRoofRibs(innerRingsRibs, drumR + 0.082, drumR, drumR - 0.076, 0.38, 0.475, 0.38, 0.006, phiStart + (j / 7) * drumSweep, 0.007, 0.007);
  }

  const nhZ = -0.42; const nhHalfW = 0.48; const nhHalfD = 0.22; const nhEaveY = 0.50; const nhRidgeY = 0.67;
  hallMainGeos.push(applyBoxMetricUV(box(nhHalfW * 2, nhEaveY - FLOOR_Y, nhHalfD * 2, 0, (FLOOR_Y + nhEaveY) / 2, nhZ), 1.4, 1.4));
  for (const sx of [-0.28, -0.10, 0.10, 0.28]) hallWoodGeos.push(cylinder(0.012, 0.011, nhEaveY - FLOOR_Y - 0.04, sx, FLOOR_Y, nhZ + nhHalfD + 0.022, 6));
  for (const sx of [-0.19, 0, 0.19]) {
    hallWoodGeos.push(box(0.14, 0.28, 0.026, sx, FLOOR_Y + 0.145, nhZ + nhHalfD + 0.005));
    for (let m = 0; m < 4; m++) hallWoodGeos.push(box(0.13, 0.008, 0.032, sx, FLOOR_Y + 0.08 + m * 0.055, nhZ + nhHalfD + 0.008));
  }
  const nhRoof = gabledRoofWithRibs(nhHalfW + 0.05, nhHalfD + 0.07, nhEaveY - 0.01, nhRidgeY, 0.026, 0, nhZ, 0.048);
  hallRoofGeos.push(
    ...nhRoof.slopes,
    gableEndTriangle(-nhHalfW + 0.012, nhZ, nhHalfD + 0.02, nhEaveY - 0.02, nhRidgeY - 0.004, 0.032),
    gableEndTriangle(nhHalfW - 0.012, nhZ, nhHalfD + 0.02, nhEaveY - 0.02, nhRidgeY - 0.004, 0.032),
  );
  innerRingsRibs.push(...nhRoof.ribs);
  hallRidgeGeos.push(
    nhRoof.ridge,
    bar([-(nhHalfW + 0.05), nhRidgeY + 0.004, nhZ], [-(nhHalfW + 0.09), nhRidgeY + 0.022, nhZ], 0.018, 0.026),
    bar([nhHalfW + 0.05, nhRidgeY + 0.004, nhZ], [nhHalfW + 0.09, nhRidgeY + 0.022, nhZ], 0.018, 0.026),
  );
  innerRingsLime.push(
    box((nhHalfW + 0.052) * 2, 0.018, 0.028, 0, nhRidgeY + 0.016, nhZ),
    bar([-nhHalfW - 0.035, nhEaveY - 0.01, nhZ + nhHalfD + 0.065], [-nhHalfW - 0.035, nhRidgeY + 0.006, nhZ], 0.018, 0.018),
    bar([-nhHalfW - 0.035, nhEaveY - 0.01, nhZ - nhHalfD - 0.065], [-nhHalfW - 0.035, nhRidgeY + 0.006, nhZ], 0.018, 0.018),
    bar([nhHalfW + 0.035, nhEaveY - 0.01, nhZ + nhHalfD + 0.065], [nhHalfW + 0.035, nhRidgeY + 0.006, nhZ], 0.018, 0.018),
    bar([nhHalfW + 0.035, nhEaveY - 0.01, nhZ - nhHalfD - 0.065], [nhHalfW + 0.035, nhRidgeY + 0.006, nhZ], 0.018, 0.018),
  );

  // ── Register meshes ──
  const earthMesh = add('c02-outer-rammed-earth-wall', earthGeos, rammedEarth, 'structure', [0, 0.15, 0]);
  if (earthMesh) {
    earthMesh.userData.wallThicknessBottom = OUTER_R - WALL_INNER_BOT;
    earthMesh.userData.wallThicknessTop = OUTER_R_TOP - WALL_INNER_TOP;
  }
  const galleryMesh = add('c04-outer-four-story-timber-galleries', galleryWoodGeos, timberCorridor, 'facade', [0, 0.30, 0]);
  if (galleryMesh) {
    galleryMesh.userData.outerBayCount = BAYS_OUTER;
    galleryMesh.userData.galleryStoreys = 4;
    galleryMesh.userData.galleryInnerRadius = GALLERY_INNER;
    galleryMesh.userData.corridorClearWidthGroundM = (ROOM_FRONT_R - GALLERY_INNER) / UNIT;
  }
  add('c04-outer-balustrades-upper', balustradeLightGeos, timberLight, 'facade', [0, 0.34, 0]);
  add('c04-outer-room-timber-walls', roomWallGeos, timberCorridor, 'facade', [0, 0.28, 0]);
  add('c04-outer-room-doors', roomDoorGeos, darkTimber, 'facade', [0, 0.28, 0]);
  add('c04-interior-waist-tile-eaves', waistEaveGeos, clayTile, 'crown', [0, 0.55, 0]);
  add('c04-timber-rafters-and-window-frames', darkWoodDetailGeos, darkTimber, 'facade', [0, 0.36, 0]);
  const stairMesh = add('c04-four-symmetric-timber-staircases', stairGeos, darkTimber, 'facade', [0, 0.34, 0]);
  if (stairMesh) stairMesh.userData.stairCount = 4;

  const exteriorWindowMesh = add('c04-exterior-defensive-windows', exteriorWindowGeos, warmWindow, 'facade', [0, 0.22, 0], 'glazing');
  if (exteriorWindowMesh) {
    exteriorWindowMesh.userData.windowCount = win3Phis.length + win4Phis.length;
    exteriorWindowMesh.userData.windowFloor3Count = win3Phis.length;
    exteriorWindowMesh.userData.windowFloor4Count = win4Phis.length;
    exteriorWindowMesh.userData.windowStoreys = [3, 4];
  }
  const windowSurroundMesh = add('c04-lime-window-surrounds', windowSurroundGeos, limeMortar, 'facade', [0, 0.22, 0]);
  if (windowSurroundMesh) windowSurroundMesh.userData.surroundCount = win3Phis.length + win4Phis.length;
  ctx.registerNightGlow(warmWindow, 0xffcc80, 1.0, 0.05);

  add('c05-outer-annular-tile-roof', roofOuterGeos, clayTile, 'crown', [0, 1.05, 0]);
  add('c05-roof-timber-soffits', roofSoffitGeos, darkTimber, 'crown', [0, 1.02, 0]);
  add('c05-outer-roof-ridge-and-ribs', outerRidgeGeos, weatheredOuterRidge, 'crown', [0, 1.12, 0]);

  add('c03-south-gate-baokuang-frame', baokuangBrickGeos, redBrick, 'facade', [0, 0.14, 0.30]);
  add('c03-south-gate-baokuang-plaster', baokuangPlasterGeos, pinkWhitePlaster, 'facade', [0, 0.14, 0.31]);
  add('c03-south-gate-scroll-ornaments', scrollGeos, scrollRose, 'facade', [0, 0.14, 0.32]);
  const portalMesh = add('c03-south-granite-portal', portalStoneGeos, granite, 'facade', [0, 0.12, 0.32]);
  if (portalMesh) portalMesh.userData.archStyle = 'outer-flat-lintel-inner-semicircular-arch';
  add('c03-south-gate-plaque-field', mainPlaqueGeos, mainPlaqueMat, 'facade', [0, 0.15, 0.34]);
  add('c03-south-gate-sub-plaque-field', subPlaqueGeos, subPlaqueMat, 'facade', [0, 0.15, 0.34]);
  add('c03-south-gate-couplet-right', coupletRightGeos, coupletRightMat, 'facade', [0, 0.15, 0.34]);
  add('c03-south-gate-couplet-left', coupletLeftGeos, coupletLeftMat, 'facade', [0, 0.15, 0.34]);
  add('c03-vestibule-brick-walls', vestibuleBrickGeos, greyBrick, 'facade', [0, 0.14, 0.25]);
  const gateDoorMesh = add('c03-portal-door-recess', vestibuleDoorGeos, darkTimber, 'facade', [0, 0.12, 0.28], 'dark');
  if (gateDoorMesh) {
    gateDoorMesh.userData.doorLeafCount = 2;
    gateDoorMesh.userData.passageThroughWall = true;
  }
  add('c03-vestibule-tile-canopy', vestibuleRoofGeos, clayTile, 'crown', [0, 0.28, 0.22]);
  add('c03-vestibule-ridge-crest', vestibuleRidgeGeos, weatheredWhiteRidge, 'crown', [0, 0.30, 0.22]);

  add('c03-east-side-gate', sideGateStone.east, granite, 'facade', [0.22, 0.12, 0]);
  add('c03-west-side-gate', sideGateStone.west, granite, 'facade', [-0.22, 0.12, 0]);
  add('c03-side-gate-doors', sideGateDoors, darkTimber, 'facade', [0, 0.12, 0]);
  add('c03-side-gate-adobe-patches', sideGatePatchGeos, adobePatch, 'facade', [0, 0.12, 0]);

  const partitionMesh = add('c04-trigram-arched-brick-partitions', partitionGeos, greyBrick, 'facade', [0, 0.20, 0]);
  if (partitionMesh) partitionMesh.userData.partitionCount = 8;
  add('c04-trigram-partition-caps', partitionCapGeos, clayTile, 'crown', [0, 0.25, 0]);

  const innerWallMesh = add('c06-second-and-third-ring-walls', innerRingsWall, greyBrick, 'structure', [0, 0.36, 0]);
  if (innerWallMesh) {
    innerWallMesh.userData.secondRingBays = BAYS_RING2;
    innerWallMesh.userData.thirdRingBays = BAYS_RING3;
    innerWallMesh.userData.secondRingStoreys = 2;
    innerWallMesh.userData.thirdRingStoreys = 1;
  }
  add('c06-ring3-lime-plaster-inner', ring3PlasterGeos, limeMortar, 'facade', [0, 0.36, 0]);
  add('c06-inner-column-bases', plinthColBaseGeos, granite, 'foundation', [0, 0.30, 0]);
  const innerDoorMesh = add('c06-inner-ring-timber-doors', innerRingDoorGeos, timberCorridor, 'facade', [0, 0.42, 0]);
  if (innerDoorMesh) {
    innerDoorMesh.userData.secondRingDoors = 36;
    innerDoorMesh.userData.thirdRingDoors = 28;
    innerDoorMesh.userData.doorCount = 64;
  }
  add('c06-inner-ring-timber-corridors', innerRingsWood, timberCorridor, 'facade', [0, 0.42, 0]);
  const axialPassageMesh = add('c06-axial-courtyard-passages', axialPassages, darkTimber, 'facade', [0, 0.36, 0], 'dark');
  if (axialPassageMesh) axialPassageMesh.userData.axialPassageCount = 4;
  add('c07-second-and-third-ring-roofs', innerRingsRoof, clayTile, 'crown', [0, 0.85, 0]);
  add('c07-inner-ring-tile-ribs', innerRingsRibs, ridgeGrey, 'crown', [0, 0.88, 0]);
  add('c07-limewashed-ring-ridge-crests', innerRingsLime, weatheredWhiteRidge, 'crown', [0, 0.90, 0]);
  add('c07-axis-gatehouse-walls', gatehouseWallGeos, greyBrick, 'structure', [0, 0.86, 0]);
  const gatehouseMesh = add('c07-axis-gatehouse-roofs', gatehouseRoofGeos, clayTile, 'crown', [0, 0.92, 0]);
  if (gatehouseMesh) gatehouseMesh.userData.gatehouseCount = 4;

  const hallMainMesh = add('c08-central-ancestral-hall', hallMainGeos, greyBrick, 'structure', [0, 0.55, 0]);
  if (hallMainMesh) {
    hallMainMesh.userData.hallStyle = 'bihualu-front-curved-court-north-gable';
    hallMainMesh.userData.plaqueText = '筆花廬';
  }
  add('c08-ancestral-hall-timber', hallWoodGeos, darkTimber, 'facade', [0, 0.55, 0]);
  add('c08-ancestral-hall-plaque', hallPlaqueGeos, hallPlaqueMat, 'facade', [0, 0.58, 0]);
  add('c08-ancestral-hall-painting-right', hallPaintRightGeos, paintingRightMat, 'facade', [0, 0.58, 0]);
  add('c08-ancestral-hall-painting-left', hallPaintLeftGeos, paintingLeftMat, 'facade', [0, 0.58, 0]);
  add('c08-ancestral-hall-white-trim', hallWhiteTrimGeos, limeMortar, 'facade', [0, 0.58, 0]);
  add('c08-ancestral-hall-porcelain-frieze', hallPorcelainGeos, porcelainFriezeMat, 'facade', [0, 0.60, 0]);
  add('c08-ancestral-hall-tile-roof', hallRoofGeos, clayTile, 'crown', [0, 1.05, 0]);
  add('c08-ancestral-swallowtail-ridge', hallRidgeGeos, weatheredWhiteRidge, 'crown', [0, 1.12, 0]);

  const lanternMesh = add('c04-hanging-red-lanterns', lanternGeos, lanternRed, 'facade', [0, 0.40, 0]);
  if (lanternMesh) {
    lanternMesh.userData.outerRingLanterns = outerLanternCount;
    lanternMesh.userData.lanternCount = lanternGeos.length;
  }
  add('c04-lantern-wires', lanternWireGeos, lanternWire, 'facade', [0, 0.40, 0], 'dark');
  add('c04-lantern-gold-trims', lanternTrimGeos, plaqueGold, 'facade', [0, 0.41, 0], 'accent');
  ctx.registerNightGlow(lanternRed, 0xff5a36, 0.95, 0.14);
}
