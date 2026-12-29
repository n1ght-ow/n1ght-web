import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { petrieNorthEastCourseTopsInches } from './gizaCourseLevels';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  gridSurface,
  lathe,
  pbrMat,
  relief,
  shape,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

const TAU = Math.PI * 2;

// This helper is used only by buildTajMahal. The 2014 portal photographs show
// a broad four-centred profile with nearly vertical haunches and a blunter
// apex, not a Gothic lancet. A wider, lower control point produces that fuller
// shoulder while keeping the springing line, width and height unchanged.
function pointedArch(width: number, height: number, base: number, x = 0): Plan[] {
  const left = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(x - width / 2, base + height * 0.52),
    new THREE.Vector2(x - width * 0.60, base + height * 0.74),
    new THREE.Vector2(x, base + height),
  );
  const right = left
    .getPoints(12)
    .slice(0, -1)
    .map((p) => [2 * x - p.x, p.y] as Plan)
    .reverse();
  return [
    [x - width / 2, base],
    ...left.getPoints(12).map((p) => [p.x, p.y] as Plan),
    ...right,
    [x + width / 2, base],
  ];
}

export function buildTajMahal(ctx: ArchitectureBuilderContext) {
  const unit = 6.62 / 95.65;
  const top = 73 * unit;
  const halfPlinth = 95.65 * unit / 2;
  const baseY = 6.7 * unit;
  const marble = pbrMat(ctx, {
    color: 0xcfc4ae, roughness: .68, metalness: 0, surface: 'masonry',
    scale: 8.4, bumpStrength: .0018, envMapIntensity: .90,
  });
  const brightMarble = pbrMat(ctx, {
    color: 0xe1d7c5, roughness: .60, metalness: 0, surface: 'masonry',
    scale: 8.8, bumpStrength: .0016, envMapIntensity: .94,
  });
  // Smooth variants: carved jali screens and their deep backing should not
  // inherit the ashlar joint pattern (which reads as horizontal seams through
  // the honeycomb openings).
  const jaliFront = pbrMat(ctx, {
    color: 0xe8dfcc, roughness: .62, metalness: 0, surface: 'plaster',
    scale: 6.8, bumpStrength: .0018, envMapIntensity: .90, side: THREE.DoubleSide,
  });
  const recessShadow = pbrMat(ctx, {
    color: 0xb7aa92, roughness: .88, metalness: 0, surface: 'plaster',
    scale: 5.2, bumpStrength: .0024, envMapIntensity: .85,
  });
  const jaliBacking = pbrMat(ctx, {
    color: 0x554c3f, roughness: .92, metalness: 0, surface: 'plaster',
    scale: 7.0, bumpStrength: .0018, envMapIntensity: .72,
  });
  const drumBandInlay = pbrMat(ctx, {
    color: 0x665b4c, roughness: .70, metalness: 0, surface: 'plaster',
    scale: 8.0, bumpStrength: .0030, envMapIntensity: .80,
  });
  const sandstone = stone(ctx, 0xa4664f, .86, 0, 'sandstone');
  const shadowInset = stone(ctx, 0xa59880, .85, 0, 'masonry');
  const inlay = stone(ctx, 0x493c32, .57, 0, 'masonry');
  const guldastaInlay = stone(ctx, 0x574c3f, .66, 0, 'masonry');
  const goldBronze = stone(ctx, 0x947553, .34, .82, 'gildedMetal');
  // The 2014 portal photo shows red-orange blossoms and dark green leaves
  // inside the dark vine arabesques of the pishtaq spandrels.
  const floralRed = stone(ctx, 0x984b3a, .64, 0, 'masonry');
  const floralGreen = stone(ctx, 0x4c5944, .66, 0, 'masonry');
  const floralSlate = stone(ctx, 0x374a4d, .65, 0, 'masonry');
  const mark = (mesh: THREE.Object3D | undefined, label: string) => {
    if (mesh) mesh.name = `taj-mahal:${label}`;
  };
  // Simplified pointed kangura merlon used along roof parapets and pishtaq crowns.
  const simpleMerlon = (width: number, height: number): Plan[] => [
    [-width / 2, 0],
    [-width * .30, height * .82],
    [0, height],
    [width * .30, height * .82],
    [width / 2, 0],
  ];
  // Coarse pointed-arch outline for the small rear-wall blind panels; keeps
  // the vertex cost low while retaining the pointed silhouette.
  const coarseArch = (width: number, height: number, base: number, x = 0): Plan[] => [
    [x - width / 2, base],
    [x - width / 2, base + height * .56],
    [x - width * .30, base + height * .82],
    [x, base + height],
    [x + width * .30, base + height * .82],
    [x + width / 2, base + height * .56],
    [x + width / 2, base],
  ];
  // A flat inlay stroke between two points in a facade plane. Used by the
  // thuluth-like script and the small chevron frieze, both flush stone inlays.
  const flatStroke = (x1: number, y1: number, x2: number, y2: number, width: number) =>
    new THREE.PlaneGeometry(Math.hypot(x2 - x1, y2 - y1), width)
      .rotateZ(Math.atan2(y2 - y1, x2 - x1))
      .translate((x1 + x2) / 2, (y1 + y2) / 2, 0);
  // Dense Thuluth-style row filling the full 0.058-high inlay field. Each
  // unit is a ligature-like group of tall ascenders, teeth, bowls, des-
  // cenders and slanted diacritics drawn on a shared baseline; the units
  // vary in width and silhouette so the band reads as flowing script rather
  // than a repeated stitch pattern.
  const tajScriptRow = (length: number, seed: number) => {
    const strokes: THREE.BufferGeometry[] = [];
    const bandH = .058;
    const base = .006;
    const baseline = base + bandH * .34;
    strokes.push(flatStroke(0, baseline, length, baseline, .0032));
    const ink = (x1: number, y1: number, x2: number, y2: number, width: number) => {
      if (Math.hypot(x2 - x1, y2 - y1) < 1e-4) return;
      strokes.push(flatStroke(x1, y1, x2, y2, width * 1.45));
    };
    const dot = (x: number, y: number, size = .0030, angle = .16, aspect = 1.9) => strokes.push(
      new THREE.PlaneGeometry(size * 1.3 * aspect, size * 1.3 * .72).rotateZ(angle).translate(x, y, 0),
    );
    const path = (points: Array<[number, number]>, width: number) => {
      const smooth = points.length >= 3
        ? new THREE.CatmullRomCurve3(
          points.map(([px, py]) => new THREE.Vector3(px, py, 0)),
          false,
          'centripetal',
        ).getPoints(points.length * 2 - 1).map((p) => [p.x, p.y] as [number, number])
        : points;
      for (let k = 1; k < smooth.length; k++) {
        ink(smooth[k - 1][0], smooth[k - 1][1], smooth[k][0], smooth[k][1], width);
      }
    };
    let x = .002;
    let i = 0;
    while (x < length - .042) {
      const kind = Math.floor(variation(seed * 7 + i * 19 + 5) * 8);
      const unit = .034 + variation(seed + i * 29) * .016 + ((kind === 1 || kind === 4 || kind === 7) ? .007 : 0);
      if (x + unit > length - .002) break;
      const X = (t: number) => x + unit * t;
      const Y = (v: number) => base + v * bandH;
      if (kind === 0) {
        ink(X(.18), Y(.34), X(.23), Y(.98), .0054);
        path([
          [X(.03), Y(.34)], [X(.12), Y(.31)], [X(.19), Y(.36)], [X(.30), Y(.24)],
          [X(.38), Y(.10)], [X(.55), Y(.04)], [X(.70), Y(.10)], [X(.76), Y(.26)],
          [X(.68), Y(.38)], [X(.55), Y(.36)], [X(.48), Y(.24)], [X(.54), Y(.14)],
          [X(.66), Y(.16)], [X(.77), Y(.32)], [X(.90), Y(.37)], [X(1), Y(.34)],
        ], .0046);
        dot(X(.32), Y(.88), .0028, .08, 2.0);
        dot(X(.38), Y(.92), .0025, .08, 2.0);
      } else if (kind === 1) {
        ink(X(.13), Y(.32), X(.18), Y(.97), .0052);
        ink(X(.30), Y(.36), X(.29), Y(.84), .0052);
        path([
          [X(.03), Y(.34)], [X(.13), Y(.28)], [X(.23), Y(.12)], [X(.35), Y(.04)],
          [X(.47), Y(.10)], [X(.50), Y(.24)], [X(.46), Y(.36)], [X(.62), Y(.39)],
          [X(.80), Y(.33)], [X(.92), Y(.36)], [X(1), Y(.34)],
        ], .0044);
        dot(X(.42), Y(.82), .0028, .12, 2.1);
        dot(X(.48), Y(.88), .0025, .12, 2.1);
      } else if (kind === 2) {
        ink(X(.42), Y(.34), X(.46), Y(.96), .0048);
        path([
          [X(.02), Y(.34)], [X(.09), Y(.46)], [X(.14), Y(.68)], [X(.20), Y(.48)],
          [X(.28), Y(.30)], [X(.36), Y(.52)], [X(.42), Y(.84)], [X(.49), Y(.56)],
          [X(.57), Y(.33)], [X(.66), Y(.46)], [X(.72), Y(.66)], [X(.79), Y(.44)],
          [X(.88), Y(.34)], [X(1), Y(.34)],
        ], .0044);
        dot(X(.38), Y(.95), .0024, .2, 1.8);
        dot(X(.45), Y(.96), .0022, .2, 1.8);
      } else if (kind === 3) {
        ink(X(.68), Y(.38), X(.73), Y(.94), .0046);
        path([
          [X(.03), Y(.34)], [X(.12), Y(.38)], [X(.22), Y(.55)], [X(.32), Y(.40)],
          [X(.42), Y(.16)], [X(.56), Y(.02)], [X(.70), Y(.08)], [X(.76), Y(.26)],
          [X(.68), Y(.40)], [X(.54), Y(.42)], [X(.46), Y(.30)], [X(.50), Y(.20)],
          [X(.62), Y(.20)], [X(.74), Y(.34)], [X(.88), Y(.38)], [X(1), Y(.34)],
        ], .0046);
        dot(X(.26), Y(.78), .0028, .15, 2.0);
        dot(X(.32), Y(.84), .0026, .15, 2.0);
      } else if (kind === 4) {
        ink(X(.72), Y(.34), X(.78), Y(.96), .0052);
        path([
          [X(.02), Y(.34)], [X(.12), Y(.37)], [X(.30), Y(.31)], [X(.50), Y(.36)],
          [X(.64), Y(.33)], [X(.72), Y(.38)], [X(.84), Y(.36)], [X(1), Y(.34)],
        ], .0050);
        path([
          [X(.82), Y(.62)], [X(.90), Y(.72)], [X(.96), Y(.62)], [X(.90), Y(.50)], [X(.84), Y(.58)],
        ], .0036);
        dot(X(.58), Y(.72), .0026, .1, 2.0);
        dot(X(.64), Y(.76), .0024, .1, 2.0);
      } else if (kind === 5) {
        ink(X(.34), Y(.34), X(.37), Y(.90), .0046);
        path([
          [X(.02), Y(.34)], [X(.10), Y(.30)], [X(.20), Y(.44)], [X(.26), Y(.72)],
          [X(.34), Y(.88)], [X(.42), Y(.70)], [X(.38), Y(.48)], [X(.30), Y(.40)],
          [X(.34), Y(.28)], [X(.46), Y(.32)], [X(.56), Y(.58)], [X(.66), Y(.76)],
          [X(.75), Y(.52)], [X(.70), Y(.34)], [X(.82), Y(.32)], [X(1), Y(.34)],
        ], .0044);
        dot(X(.52), Y(.22), .0028, .1, 1.8);
        dot(X(.60), Y(.16), .0025, .1, 1.8);
      } else if (kind === 6) {
        ink(X(.40), Y(.36), X(.46), Y(.94), .0050);
        ink(X(.62), Y(.36), X(.67), Y(.88), .0046);
        path([
          [X(.02), Y(.34)], [X(.12), Y(.36)], [X(.22), Y(.30)], [X(.34), Y(.38)],
          [X(.44), Y(.62)], [X(.56), Y(.36)], [X(.68), Y(.18)], [X(.82), Y(.12)],
          [X(.94), Y(.22)], [X(.98), Y(.36)],
        ], .0043);
        dot(X(.62), Y(.66), .0027, .16, 2.0);
      } else {
        path([
          [X(.02), Y(.34)], [X(.08), Y(.30)], [X(.14), Y(.68)], [X(.20), Y(.72)],
          [X(.25), Y(.34)], [X(.33), Y(.66)], [X(.40), Y(.72)], [X(.45), Y(.34)],
          [X(.54), Y(.56)], [X(.62), Y(.88)], [X(.69), Y(.62)], [X(.74), Y(.34)],
          [X(.86), Y(.28)], [X(1), Y(.34)],
        ], .0045);
        dot(X(.14), Y(.86), .0024, .1, 1.8);
        dot(X(.20), Y(.90), .0022, .1, 1.8);
        dot(X(.70), Y(.20), .0024, .1, 1.8);
      }
      x += unit * .88;
      i++;
    }
    return strokes;
  };
  const lowerY = .019;
  mark(bunch(ctx, sandstone, [
    box(7.18, .030, 7.28, 0, .016, -.05),
    box(7.26, .17, .16, 0, .086, -3.65),
  ], 'foundation'), 'c01-river-terrace-crop');
  const plinthCore: THREE.BufferGeometry[] = [
    box(6.44, baseY - lowerY, 6.14, 0, (baseY + lowerY) / 2, -.16),
    box(2.96, baseY - lowerY, .55, -1.79, (baseY + lowerY) / 2, 3.015),
    box(2.96, baseY - lowerY, .55, 1.79, (baseY + lowerY) / 2, 3.015),
  ];
  const plinthFront: THREE.BufferGeometry[] = [];
  const plinthNiches: THREE.BufferGeometry[] = [];
  const plinthBorders: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const bays = 17;
    const pitch = 2 * halfPlinth / bays;
    for (let i = 0; i < bays; i++) {
      const x = (i + .5 - bays / 2) * pitch;
      if (side === 0 && Math.abs(i - 8) <= 1) continue;
      const outer: Plan[] = [[x - pitch / 2, lowerY], [x + pitch / 2, lowerY],
        [x + pitch / 2, baseY], [x - pitch / 2, baseY]];
      const opening = pointedArch(.25, .345, .050, x);
      plinthFront.push(frameWithHole(outer, opening, .075).translate(0, 0, halfPlinth - .075).rotateY(a));
      plinthNiches.push(
        // Keep the blind-arch backing embedded through the frame's rear lip
        // so it reads as a recessed bay rather than a disconnected plane.
        relief(opening, .012).translate(0, 0, halfPlinth - .082).rotateY(a),
        box(.22, .024, .016, x, lowerY + .012, halfPlinth + .005).rotateY(a),
      );
      // Each blind-arch bay sits inside a sunk rectangular frame (south-2011).
      plinthBorders.push(
        frameWithHole(
          [
            [x - pitch / 2 + .020, lowerY + .014],
            [x + pitch / 2 - .020, lowerY + .014],
            [x + pitch / 2 - .020, baseY - .018],
            [x - pitch / 2 + .020, baseY - .018],
          ],
          [
            [x - pitch / 2 + .035, lowerY + .029],
            [x + pitch / 2 - .035, lowerY + .029],
            [x + pitch / 2 - .035, baseY - .033],
            [x - pitch / 2 + .035, baseY - .033],
          ],
          .010,
        ).translate(0, 0, halfPlinth - .004).rotateY(a),
      );
    }
    if (side !== 0) plinthCore.push(box(6.62, .052, .088, 0, baseY - .025, halfPlinth - .015).rotateY(a));
  }
  mark(bunch(ctx, marble, plinthCore, 'foundation'), 'c02-plinth-core');
  const plinthArcadeMesh = bunch(ctx, brightMarble, plinthFront, 'foundation');
  mark(plinthArcadeMesh, 'c02-plinth-arcade');
  if (plinthArcadeMesh) {
    plinthArcadeMesh.userData = { ...plinthArcadeMesh.userData, bayCount: 17, southStairBays: 3 };
  }
  mark(bunch(ctx, shadowInset, plinthNiches, 'foundation', [0, 0, 0], 'recess'), 'c02-blind-arch-backs');
  const plinthBorderMesh = bunch(ctx, brightMarble, plinthBorders, 'foundation');
  mark(plinthBorderMesh, 'c02-plinth-arcade-borders');
  if (plinthBorderMesh) {
    plinthBorderMesh.userData = { ...plinthBorderMesh.userData, bayCount: plinthBorders.length };
  }

  // Low marble balustrade around the plinth top. The 2014 portal photo and the
  // 2009 south-east oblique both show sunk panels between bud-capped posts;
  // the south side opens in the middle for the double stair.
  {
    const balustradeBays = 17;
    const balustradePitch = 2 * halfPlinth / balustradeBays;
    const balZ = halfPlinth - .034;
    const balPanels: THREE.BufferGeometry[] = [];
    const balPosts: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      for (let i = 0; i < balustradeBays; i++) {
        if (side === 0 && Math.abs(i - 8) <= 1) continue;
        if (i === 0 || i === balustradeBays - 1) continue; // 宣礼塔在台基四角占据了最外开间
        const x = (i + .5 - balustradeBays / 2) * balustradePitch;
        balPanels.push(
          box(balustradePitch - .050, .051, .014, x, baseY + .036, balZ - .004).rotateY(a),
          frameWithHole(
            [
              [x - balustradePitch * .42, baseY + .011],
              [x + balustradePitch * .42, baseY + .011],
              [x + balustradePitch * .42, baseY + .0615],
              [x - balustradePitch * .42, baseY + .0615],
            ],
            [
              [x - balustradePitch * .42 + .012, baseY + .027],
              [x + balustradePitch * .42 - .012, baseY + .027],
              [x + balustradePitch * .42 - .012, baseY + .050],
              [x - balustradePitch * .42 + .012, baseY + .050],
            ],
            .012,
          ).translate(0, 0, balZ - .002).rotateY(a),
          box(balustradePitch - .021, .011, .040, x, baseY + .064, balZ).rotateY(a),
          box(balustradePitch - .021, .010, .040, x, baseY + .006, balZ).rotateY(a),
        );
      }
      for (let i = 0; i <= balustradeBays; i++) {
        if (side === 0 && (i === 8 || i === 9)) continue;
        const x = -halfPlinth + i * balustradePitch;
        balPosts.push(
          box(.021, .079, .044, x, baseY + .0405, balZ).rotateY(a),
          new THREE.ConeGeometry(.013, .032, 6).translate(x, baseY + .096, balZ).rotateY(a),
        );
      }
    }
    const balustradeMesh = bunch(ctx, brightMarble, balPanels, 'foundation');
    mark(balustradeMesh, 'c02-plinth-balustrade');
    if (balustradeMesh) {
      balustradeMesh.userData = { ...balustradeMesh.userData, panelCount: 57, interruptedSouthBays: 3 };
    }
    const balustradePosts = bunch(ctx, marble, balPosts, 'foundation');
    mark(balustradePosts, 'c02-plinth-balustrade-posts');
    if (balustradePosts) {
      balustradePosts.userData = { ...balustradePosts.userData, postCount: 70 };
    }
  }

  const southStairs: THREE.BufferGeometry[] = [];
  const vaults: THREE.BufferGeometry[] = [];
  const tunnelLining: THREE.BufferGeometry[] = [];
  const tunnelRibs: THREE.BufferGeometry[] = [];
  const portalArch = (width: number, height: number, base: number, cx: number): Plan[] => {
    const pts: Plan[] = [[cx - width / 2, base]];
    const left = new THREE.CubicBezierCurve(
      new THREE.Vector2(cx - width / 2, base + height * .48),
      new THREE.Vector2(cx - width * .50, base + height * .84),
      new THREE.Vector2(cx - width * .12, base + height * .985),
      new THREE.Vector2(cx - width * .030, base + height),
    );
    const cap = new THREE.QuadraticBezierCurve(
      new THREE.Vector2(cx - width * .030, base + height),
      new THREE.Vector2(cx, base + height * 1.012),
      new THREE.Vector2(cx + width * .030, base + height),
    );
    for (const p of left.getPoints(28)) pts.push([p.x, p.y]);
    for (const p of cap.getPoints(8).slice(1)) pts.push([p.x, p.y]);
    const mirrored = left.getPoints(28)
      .map((p) => new THREE.Vector2(2 * cx - p.x, p.y))
      .reverse()
      .slice(1);
    for (const p of mirrored) pts.push([p.x, p.y]);
    pts.push([cx + width / 2, base]);
    return pts;
  };
  const southSpandrelWall = shape([
    [-.584, lowerY - .004], [.584, lowerY - .004], [.584, baseY], [-.584, baseY],
  ]);
  for (const s of [-1, 1]) {
    const x = s * .179;
    const z0 = 3.585;
    const z1 = 2.91;
    const steps = 21;
    for (let i = 0; i < steps; i++) {
      const h = (baseY - lowerY) * (i + 1) / steps;
      southStairs.push(box(.145, h, (z0 - z1) / steps + .002, x, lowerY + h * .5, z0 - (i + .5) * (z0 - z1) / steps));
    }
    const outerArch = portalArch(.345, .435, lowerY - .002, x);
    const innerArch = portalArch(.300, .400, lowerY, x);
    const archHole = new THREE.Path();
    outerArch.forEach(([px, py], index) => {
      if (index === 0) archHole.moveTo(px, py);
      else archHole.lineTo(px, py);
    });
    archHole.closePath();
    southSpandrelWall.holes.push(archHole);
    // The arch passes through the plinth facade thickness (z 3.235–3.31)
    // instead of projecting out as a separate barrel hood. Its taller
    // opening leaves shadowed headroom above the mid-flight steps.
    vaults.push(frameWithHole(outerArch, innerArch, .075).translate(0, 0, 3.235));
    // Segmented barrel lining following the stair slope in depth: the arch
    // section rises from the portal so its soffit clears the upper treads,
    // then 4 transverse ribs articulate the vault interior.
    tunnelLining.push(gridSurface(10, innerArch.length - 1, (u, v) => {
      const q = v * (innerArch.length - 1);
      const i = Math.min(innerArch.length - 2, Math.floor(q));
      const f = q - i;
      const px = THREE.MathUtils.lerp(innerArch[i][0], innerArch[i + 1][0], f);
      const py = THREE.MathUtils.lerp(innerArch[i][1], innerArch[i + 1][1], f);
      const baseOff = (baseY - lowerY) * .105 * u;
      return [px, py + baseOff, 3.235 - u * .305] as Point;
    }));
    tunnelLining.push(new THREE.ShapeGeometry(shape(
      innerArch.map(([px, py]) => [px, py + .046] as Plan),
    )).translate(0, 0, 2.9108));
    for (const u of [.22, .44, .66, .88]) {
      const baseOff = (baseY - lowerY) * .105 * u;
      const z = 3.235 - u * .305;
      const ribPts = innerArch.map(([px, py]) => new THREE.Vector3(px, py + baseOff, z));
      tunnelRibs.push(new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(ribPts, false, 'centripetal'), 36, .0045, 5,
      ));
    }
  }
  vaults.push(new THREE.ExtrudeGeometry(southSpandrelWall, { depth: .075, bevelEnabled: false }).translate(0, 0, 3.235));
  const stairMesh = bunch(ctx, marble, southStairs, 'foundation', [0, -.10, .16]);
  mark(stairMesh, 'c03-south-stair-treads');
  if (stairMesh) {
    stairMesh.userData = {
      ...stairMesh.userData,
      flightCount: 2,
      treadsPerFlight: 21,
      hasTunnelVaults: true,
    };
  }
  mark(bunch(ctx, brightMarble, vaults, 'foundation', [0, -.10, .16]), 'c03-south-vaults');
  const tunnelInterior = pbrMat(ctx, {
    color: 0xb9ad98, roughness: .90, metalness: 0, surface: 'masonry',
    scale: 8.0, bumpStrength: .002, envMapIntensity: .85, side: THREE.DoubleSide,
  });
  mark(bunch(ctx, tunnelInterior, tunnelLining, 'foundation', [0, -.10, .16]), 'c03-south-tunnel-linings');
  mark(bunch(ctx, drumBandInlay, tunnelRibs, 'foundation', [0, -.10, .16], 'recess'), 'c03-south-tunnel-ribs');

  const hw = 57.3 * unit / 2;
  const ch = 1.40;
  const plan: Plan[] = [
    [-ch, -hw],
    [ch, -hw],
    [hw, -ch],
    [hw, ch],
    [ch, hw],
    [-ch, hw],
    [-hw, ch],
    [-hw, -ch],
  ];
  // S01 gives 44.4 m from the drum base to the main finial tip. Keeping the
  // published 73 m total height puts the roof/drum base at 28.60 m (before the
  // actual finial top overshoot: 73.1156 - 44.4).
  const roofY = 28.60 * unit;
  const wallH = roofY - baseY;
  const pishtaqTopY = 31.80 * unit;

  bunch(
    ctx,
    marble,
    [
      footprint(
        plan.map(([x, z]) => [x * 0.72, z * 0.72]),
        baseY,
        wallH,
      ),
    ],
    'structure',
  );
  bunch(
    ctx,
    brightMarble,
    [
      footprint(
        plan.map(([x, z]) => [x * 1.008, z * 1.008]),
        baseY,
        0.09,
      ),
      footprint(
        plan.map(([x, z]) => [x * 1.008, z * 1.008]),
        roofY - 0.06,
        0.09,
      ),
    ],
    'structure',
  );

  // 4 Cardinal Facades (deeply recessed vaulted central Pishtaq + twin 2-story flanking alcoves + Guldasta pinnacles)
  const walls: THREE.BufferGeometry[] = [];
  const recesses: THREE.BufferGeometry[] = [];
  const mouldings: THREE.BufferGeometry[] = [];
  const inlays: THREE.BufferGeometry[] = [];
  const screens: THREE.BufferGeometry[] = [];
  const mainJaliBacks: THREE.BufferGeometry[] = [];
  const setting: THREE.BufferGeometry[] = [];
  const soffits: THREE.BufferGeometry[] = [];
  const vaultRibs: THREE.BufferGeometry[] = [];
  const lotusFlutes: THREE.BufferGeometry[] = [];
  const vines: THREE.BufferGeometry[] = [];
  const calligraphyGlyphs: THREE.BufferGeometry[] = [];
  const calligraphyFrameRails: THREE.BufferGeometry[] = [];
  const floralPetals: THREE.BufferGeometry[] = [];
  const floralLeaves: THREE.BufferGeometry[] = [];
  const floralAccent: THREE.BufferGeometry[] = [];
  const iwanPanels: THREE.BufferGeometry[] = [];
  const iwanPanelBorders: THREE.BufferGeometry[] = [];
  const secondaryJali: THREE.BufferGeometry[] = [];
  const secondaryJaliBacks: THREE.BufferGeometry[] = [];
  const jaliReveal: THREE.BufferGeometry[] = [];
  const nicheFrameShadows: THREE.BufferGeometry[] = [];
  const nichePanelOutlines: THREE.BufferGeometry[] = [];
  const archBeads: THREE.BufferGeometry[] = [];
  const pishtaqCresting: THREE.BufferGeometry[] = [];
  const guldastaChevrons: THREE.BufferGeometry[] = [];
  const guldastaBands: THREE.BufferGeometry[] = [];
  const guldastaCaps: THREE.BufferGeometry[] = [];
  const frameChevrons: THREE.BufferGeometry[] = [];
  let blossomCount = 0;
  let leafCount = 0;
  let chevronRingCount = 0;
  let chevronPairCount = 0;

  const polygonContains = (polygon: Plan[], x: number, y: number) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [ax, ay] = polygon[i];
      const [bx, by] = polygon[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
  const outsetRect = (rect: Plan[], d: number): Plan[] => {
    const xs = rect.map((p) => p[0]);
    const ys = rect.map((p) => p[1]);
    const x0 = Math.min(...xs) - d;
    const x1 = Math.max(...xs) + d;
    const y0 = Math.min(...ys) - d;
    const y1 = Math.max(...ys) + d;
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  };

  // Square marble lattice jali: horizontal and vertical bars are clipped to
  // the arched (or rectangular) opening. The 2014 portal close-up shows square
  // panes, not honeycomb cells: about 17 columns across the great windows and
  // 7 across the small rectangular niche windows.
  function squareGridInArch(
    polygon: Plan[],
    lower: number,
    width: number,
    centerX: number,
    pitch: number,
    barWidth: number,
    bottomInset: number,
    door?: { halfWidth: number; top: number },
  ) {
    const bars: THREE.BufferGeometry[] = [];
    const bottom = lower + bottomInset;
    const top = Math.max(...polygon.map((p) => p[1]));
    const cols = Math.max(2, Math.round(width / pitch));
    const rows = Math.max(2, Math.round((top - bottom) / pitch));
    const scan = .0045;
    for (let i = 1; i < cols; i++) {
      const x = centerX - width / 2 + (i / cols) * width;
      let y0: number | null = null;
      let y1: number | null = null;
      for (let y = bottom; y <= top + 1e-4; y += scan) {
        if (polygonContains(polygon, x, Math.min(y, top))) {
          if (y0 === null) y0 = y;
          y1 = y;
        }
      }
      if (door && y0 !== null && Math.abs(x - centerX) < door.halfWidth) y0 = Math.max(y0, door.top);
      if (y0 !== null && y1 !== null && y1 - y0 > .012) {
        bars.push(new THREE.PlaneGeometry(barWidth, y1 - y0 + barWidth * .2)
          .translate(x, (y0 + y1) / 2, 0));
      }
    }
    for (let j = 1; j < rows; j++) {
      const y = bottom + (j / rows) * (top - bottom);
      let x0: number | null = null;
      let x1: number | null = null;
      for (let x = centerX - width / 2; x <= centerX + width / 2 + 1e-4; x += scan) {
        if (polygonContains(polygon, x, y)) {
          if (x0 === null) x0 = x;
          x1 = x;
        }
      }
      if (x0 !== null && x1 !== null && x1 - x0 > .012) {
        if (door && y < door.top && x0 < centerX - door.halfWidth && x1 > centerX + door.halfWidth) {
          const left = centerX - door.halfWidth;
          const right = centerX + door.halfWidth;
          if (left - x0 > .012) {
            bars.push(new THREE.PlaneGeometry(left - x0 + barWidth * .2, barWidth)
              .translate((x0 + left) / 2, y, 0));
          }
          if (x1 - right > .012) {
            bars.push(new THREE.PlaneGeometry(x1 - right + barWidth * .2, barWidth)
              .translate((right + x1) / 2, y, 0));
          }
        } else {
          bars.push(new THREE.PlaneGeometry(x1 - x0 + barWidth * .2, barWidth)
            .translate((x0 + x1) / 2, y, 0));
        }
      }
    }
    return bars;
  }

  function gridInArch(
    polygon: Plan[],
    lower: number,
    width: number,
    openDoor: boolean,
    centerX = 0,
    pitch = .034,
    barWidth = .0052,
  ) {
    return squareGridInArch(
      polygon, lower, width, centerX, pitch, barWidth, .018,
      openDoor ? { halfWidth: .125, top: lower + .225 } : undefined,
    );
  }

  // Flat square lattice bars for the rectangular secondary niche windows.
  function flatGridInArch(
    polygon: Plan[],
    lower: number,
    width: number,
    centerX: number,
    pitch: number,
    barWidth: number,
  ) {
    return squareGridInArch(polygon, lower, width, centerX, pitch, barWidth, .004);
  }

  // V-shaped stone inlay wrapped around a guldasta shaft. Thin flat strips are
  // enough here because the pattern is a flush inlay on the column surface.
  const addChevronRing = (
    cx: number,
    radius: number,
    y: number,
    count: number,
    height: number,
    zOffset: number,
    angle: number,
    cz = 0,
    strokeWidth = .0042,
  ) => {
    const arc = TAU / count;
    const half = arc * (count <= 4 ? .32 : .42);
    const d = Math.tan(half) * radius;
    const len = Math.hypot(d, height * .5);
    const slope = Math.atan2(height * .5, d);
    for (let i = 0; i < count; i++) {
      const centre = i * arc;
      for (const sign of [-1, 1]) {
        guldastaChevrons.push(
          new THREE.PlaneGeometry(len, strokeWidth)
            .rotateZ(-sign * slope)
            .translate(sign * d * .5, 0, 0)
            .rotateY(centre)
            .translate(cx + Math.sin(centre) * radius, y, cz + Math.cos(centre) * radius + zOffset)
            .rotateY(angle),
        );
      }
    }
    chevronRingCount++;
    chevronPairCount += count;
  };

  const addNicheShoulder = (
    place: (g: THREE.BufferGeometry, z: number) => THREE.BufferGeometry,
    z: number,
    fx: number,
    fy: number,
    inward: number,
    level: number,
    scale = 1,
  ) => {
    const P = (ix: number, iy: number) => new THREE.Vector3(
      fx + inward * ix * scale,
      fy + iy * 1.22 * scale,
      0,
    );
    const stem = new THREE.CatmullRomCurve3([
      P(.052, -.088), P(.030, -.068), P(.038, -.044), P(.018, -.020),
      P(0, 0), P(-.020, .018), P(-.038, .010), P(-.036, -.008), P(-.020, -.010),
    ], false, 'centripetal');
    vines.push(place(new THREE.TubeGeometry(stem, 22, .0012 * scale, 4), z + .0009));
    const twig = (points: THREE.Vector3[]) => {
      const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
      vines.push(place(new THREE.TubeGeometry(curve, 9, .0010 * scale, 4), z + .0009));
    };
    const blossom = (
      cx: number, cy: number, petals: number, petalLen: number,
      petalWid: number, orbit: number, phase: number, accent = false,
    ) => {
      const target = accent ? floralAccent : floralPetals;
      for (let k = 0; k < petals; k++) {
        const angle = k * TAU / petals + phase;
        target.push(place(
          new THREE.CircleGeometry(1, 7)
            .scale(petalLen * scale, petalWid * scale, 1)
            .rotateZ(angle)
            .translate(cx + Math.cos(angle) * orbit * scale, cy + Math.sin(angle) * orbit * scale, 0),
          z + (accent ? .0016 : .0012),
        ));
      }
      if (!accent) {
        vines.push(place(new THREE.CircleGeometry(.0022 * scale, 7).translate(cx, cy, 0), z + .0015));
        blossomCount++;
      }
    };
    const leafOutline: Plan[] = [
      [0, 0], [.14, .42], [.38, .92], [.66, 1], [.90, .46], [1, 0],
      [.90, -.46], [.66, -1], [.38, -.92], [.14, -.42],
    ];
    const leaf = (x: number, y: number, angle: number, length: number, width: number, accent = false) => {
      const geo = relief(
        leafOutline.map(([lx, ly]) => [lx * length * scale, ly * width * scale] as Plan),
        .0008,
      ).rotateZ(angle).translate(x, y, 0);
      if (accent) floralAccent.push(place(geo, z + .0013));
      else {
        floralLeaves.push(place(geo, z + .0010));
        leafCount++;
      }
    };
    const phase = .58 + level * 1.3 + (inward > 0 ? .37 : 0);
    blossom(fx, fy, 6, .0078, .0034, .0066, phase);
    const budA = P(.036, -.046);
    twig([P(.020, -.030), P(.030, -.042), budA]);
    blossom(budA.x, budA.y, 5, .0062, .0029, .0051, phase + .5);
    const budB = P(-.030, .034);
    twig([P(-.018, .016), P(-.026, .026), budB]);
    blossom(budB.x, budB.y, 5, .0064, .0029, .0053, phase + 1.1);
    const budC = P(.034, .026);
    twig([P(.022, .014), P(.030, .020), budC]);
    blossom(budC.x, budC.y, 5, .0060, .0027, .0048, phase + .9);
    const budD = P(-.026, -.040);
    twig([P(-.016, -.024), P(-.022, -.034), budD]);
    blossom(budD.x, budD.y, 3, .0054, .0026, .0044, phase + 1.6);
    const budE = P(.006, .056);
    twig([P(-.004, .020), P(.000, .040), budE]);
    blossom(budE.x, budE.y, 5, .0060, .0028, .0048, phase + 2.1);
    const budF = P(-.024, .050);
    twig([P(-.015, .024), P(-.020, .038), budF]);
    blossom(budF.x, budF.y, 3, .0052, .0025, .0042, phase + 2.5);
    leaf(fx + inward * .014 * scale, fy - .012 * scale, phase + .5, .018, .0070);
    leaf(fx + inward * .014 * scale, fy + .012 * scale, phase - .4, .017, .0068);
    leaf(fx - inward * .012 * scale, fy + .010 * scale, phase + 2.1, .017, .0068);
    leaf(fx - inward * .012 * scale, fy - .010 * scale, phase + 3.6, .017, .0064);
    leaf(budA.x + inward * .004 * scale, budA.y - .008 * scale, phase + 2.7, .016, .0062);
    leaf(budB.x - inward * .004 * scale, budB.y + .007 * scale, phase + .9, .016, .0062);
    leaf(budC.x + inward * .003 * scale, budC.y + .007 * scale, phase + 1.8, .015, .0058);
    leaf(budD.x - inward * .003 * scale, budD.y - .007 * scale, phase + 2.9, .015, .0058);
    leaf(fx + inward * .004 * scale, fy - .024 * scale, phase + 3.9, .014, .0056, true);
    leaf(fx - inward * .004 * scale, fy + .026 * scale, phase + 2.3, .014, .0056, true);
    leaf(budA.x, budA.y - .004 * scale, phase + .2, .014, .0056, true);
    leaf(budC.x, budC.y + .004 * scale, phase + 1.4, .013, .0052, true);
    leaf(budB.x, budB.y - .004 * scale, phase + .6, .013, .0052, true);
    leaf(budE.x + inward * .002 * scale, budE.y + .006 * scale, phase + 1.2, .014, .0056);
    leaf(budF.x - inward * .002 * scale, budF.y + .006 * scale, phase + 2.2, .013, .0052);
    leaf(budE.x, budE.y - .004 * scale, phase + 2.0, .012, .0048, true);
    leaf(budF.x, budF.y - .004 * scale, phase + 1.6, .011, .0044, true);
  };

  const buildGuldastaCap = (cx: number, baseTop: number, scale = 1) => {
    const parts: THREE.BufferGeometry[] = [];
    const profile: Plan[] = [
      [.030, 0], [.038, .010], [.032, .022], [.024, .034], [.022, .048],
      [.030, .064], [.040, .082], [.038, .098], [.026, .112], [.020, .126],
      [.027, .136], [.030, .144], [.020, .154], [.011, .164], [.004, .178],
    ];
    parts.push(lathe(
      profile.map(([r, h]) => [r * scale, h * scale] as Plan),
      cx, baseTop, 0, 20,
    ));
    parts.push(cylinder(.031 * scale, .025 * scale, .014 * scale, cx, baseTop + .004 * scale, 0, 18));
    parts.push(new THREE.TorusGeometry(.030 * scale, .0034 * scale, 6, 20)
      .rotateX(Math.PI / 2).translate(cx, baseTop + .018 * scale, 0));
    parts.push(new THREE.TorusGeometry(.024 * scale, .0028 * scale, 6, 20)
      .rotateX(Math.PI / 2).translate(cx, baseTop + .071 * scale, 0));
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 10 : 8;
      const orbit = (ring === 0 ? .032 : .026) * scale;
      const y = (ring === 0 ? .044 : .076) * scale;
      const petalScale = (ring === 0 ? 1.0 : .82) * scale;
      for (let k = 0; k < count; k++) {
        const angle = k * TAU / count + (ring ? Math.PI / count : 0);
        parts.push(new THREE.SphereGeometry(.018 * petalScale, 8, 6)
          .scale(.62, 1.65, .40)
          .rotateX(ring === 0 ? .22 : .10)
          .translate(0, y, orbit)
          .rotateY(angle)
          .translate(cx, baseTop, 0));
      }
    }
    return parts;
  };

  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const orient = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, z).rotateY(a);

    // Projecting central Pishtaq frame rising proudly above the roof parapet.
    // A modest 0.035 forward step keeps the 57.3 m plan envelope. The iwan
    // gains most of its extra depth by moving its carved rear wall back 0.075
    // (the outer facade width stays inside the published plan square).
    const iwanFront = 2.025 + .035;
    const iwanRearWall = 1.62 - .075;
    const iwanArch = pointedArch(1.20, 1.49, baseY + 0.024);
    const pishtaqFrame = frameWithHole(
      [
        [-0.86, baseY],
        [0.86, baseY],
        [0.86, pishtaqTopY],
        [-0.86, pishtaqTopY],
      ],
      iwanArch,
      iwanFront - 1.625,
    );
    walls.push(orient(pishtaqFrame, 1.625));
    const curve = iwanArch.slice(1, -1);
    // Close only the tympanum above the rear wall. The earlier fan reached
    // down toward the arch spring and crossed in front of the upper jali and
    // its blind panels, cutting their tops. This cap meets the rear wall top
    // (baseY + 1.39) and the arch curve above it, leaving the window clear.
    const iwanRearTop = baseY + 1.24;
    const iwanSpline = new THREE.CatmullRomCurve3(
      curve.map(([x, y]) => new THREE.Vector3(x, y, 0)),
      false,
      'centripetal',
    );
    const capCurve = iwanSpline.getPoints(96)
      .filter((p) => p.y >= iwanRearTop - 1e-5)
      .map((p) => [p.x, p.y] as Plan);
    const capSpline = new THREE.CatmullRomCurve3(
      capCurve.map(([x, y]) => new THREE.Vector3(x, y, 0)),
      false,
      'centripetal',
    );
    const sampleCapCurve = (v: number) => {
      const point = capSpline.getPoint(THREE.MathUtils.clamp(v, 0, 1));
      return [point.x, point.y] as Plan;
    };
    const sampleVault = (t: number, v: number, lift = 0) => {
      const [x, y] = sampleCapCurve(v);
      return [
        x,
        THREE.MathUtils.lerp(iwanRearTop, y, t) - lift * .75,
        THREE.MathUtils.lerp(iwanRearWall + .063, 1.80, t) + lift,
      ] as Point;
    };
    const rearSoffit = gridSurface(44, 56, (t, v) => {
      return sampleVault(t, v);
    }).rotateY(a);
    soffits.push(rearSoffit);
    for (let rib = 0; rib <= 12; rib++) {
      const vEnd = THREE.MathUtils.lerp(.05, .95, rib / 12);
      const points: THREE.Vector3[] = [];
      for (let step = 0; step <= 12; step++) {
        const t = step / 12;
        const v = THREE.MathUtils.lerp(.5, vEnd, t);
        points.push(new THREE.Vector3(...sampleVault(t, v, .006)));
      }
      vaultRibs.push(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points, false, 'centripetal'), 20, .0022, 5,
        ).rotateY(a),
      );
    }
    // Pishtaq crown parapet & crenellation band (deepened to the new front).
    mouldings.push(orient(box(1.78, 0.035, iwanFront - 1.625, 0, pishtaqTopY + 0.012, 0), (iwanFront + 1.625) / 2));
    // Raised bead border following the great iwan arch (2014 portal close-up).
    archBeads.push(
      orient(frameWithHole(pointedArch(1.246, 1.524, baseY + .006), iwanArch, .012), iwanFront - .0005),
    );
    // Kangura cresting along both faces of the pishtaq crown slab.
      for (let px = -.822; px <= .8221; px += .054) {
      pishtaqCresting.push(
        orient(relief(simpleMerlon(.044, .034), .022).translate(px, pishtaqTopY + .024, iwanFront - .022), 0),
      );
    }
    // Fine dark border rules frame the outer margin; the broad band itself is
    // filled by the floral rinceau below rather than geometric lozenges.
    frameChevrons.push(
      orient(flatStroke(-.785, pishtaqTopY - .055, .785, pishtaqTopY - .055, .0018), iwanFront + .002),
      orient(flatStroke(-.785, pishtaqTopY - .006, .785, pishtaqTopY - .006, .0018), iwanFront + .002),
    );
    // Two openings pierce the rear wall of the main vault. Four outer jambs
    // remain visible in a grazing view; the south lower opening is the entrance.
    const innerDoorways = [[baseY + .05, .48, .63], [baseY + .85, .42, .34]];
    for (const [level, [y, width, height]] of innerDoorways.entries()) {
      const win = pointedArch(width, height, y);
      const surround: Plan[] = [[-.59, level ? baseY + .80 : baseY + .026], [.59, level ? baseY + .80 : baseY + .026],
        [.59, level ? baseY + 1.24 : baseY + .80], [-.59, level ? baseY + 1.24 : baseY + .80]];
      setting.push(orient(frameWithHole(surround, win, .060), iwanRearWall));
      mouldings.push(orient(frameWithHole(pointedArch(width + .076, height + .043, y - .014), win, .026), iwanRearWall + .053));
      const opening = level === 0 && side === 0;
      screens.push(...gridInArch(win, y, width, opening, 0, .028, .0048)
        .map((g) => orient(g, iwanRearWall - .018)));
      jaliReveal.push(orient(
        frameWithHole(
          pointedArch(width + .028, height + .024, y - .004),
          win,
          .006,
        ),
        iwanRearWall - .021,
      ));
      mainJaliBacks.push(orient(relief(win, .004), iwanRearWall - .025));
      if (opening) {
        for (const x of [-.181, .181]) {
          const g = box(.097, .207, .025, 0, y + .1035, 0).rotateY(Math.sign(x) * -.72);
          setting.push(orient(g.translate(x, 0, 0), iwanRearWall - .053));
        }
      }
      recesses.push(orient(relief(win, .021), iwanRearWall - .095));
    }
    // Blind arched panels flanking both jali windows on the iwan rear wall
    // (2014 lower portal photograph: two columns of panels on each side).
    for (const [y0, h, top, xInner, xOuter, w] of [
      [baseY + .095, .33, baseY + .755, .335, .465, .100],
      [baseY + .862, .20, baseY + 1.22, .325, .455, .090],
    ] as const) {
      for (const sign of [-1, 1]) {
        for (const panelX of [sign * xInner, sign * xOuter]) {
          const panelArch = coarseArch(w, h, y0, panelX);
          iwanPanels.push(orient(relief(panelArch, .010), iwanRearWall + .061));
          iwanPanelBorders.push(orient(frameWithHole(
            coarseArch(w + .026, h + .020, y0 - .010, panelX), panelArch, .006,
          ), iwanRearWall + .061));
          iwanPanels.push(orient(relief([
            [panelX - w * .33, y0 + h + .050],
            [panelX + w * .33, y0 + h + .050],
            [panelX + w * .33, top],
            [panelX - w * .33, top],
          ], .008), iwanRearWall + .061));
        }
      }
    }
    // Two interwoven scrolling vines per side fill each spandrel from spring
    // to apex, with cross-scrolls, curled offshoots, rounded blossoms and
    // pointed leaves. Both scroll ends join a central stem carrying the apex
    // rosette, so no vine or flower floats free.
    {
      const archCurve = iwanArch.slice(1, -1);
      const last = archCurve.length - 1;
      const frameLimit = (x: number, y: number) =>
        Math.abs(x) <= .708 && y <= pishtaqTopY - .142 && y >= baseY + .80;
      const archYAt = (x: number) => {
        let highest = baseY + .80;
        for (let i = 0; i < last; i++) {
          const [ax, ay] = archCurve[i];
          const [bx, by] = archCurve[i + 1];
          if ((x - ax) * (x - bx) <= 0 && Math.abs(bx - ax) > 1e-5) {
            const t = (x - ax) / (bx - ax);
            highest = Math.max(highest, THREE.MathUtils.lerp(ay, by, t));
          }
        }
        return highest;
      };
      const inSpandrel = (x: number, y: number) =>
        frameLimit(x, y) && Math.abs(x) > .008 && y > archYAt(x) + .032;
      const frameAt = (index: number) => {
        const point = archCurve[index];
        const prev = archCurve[Math.max(0, index - 1)];
        const next = archCurve[Math.min(last, index + 1)];
        const tx = next[0] - prev[0];
        const ty = next[1] - prev[1];
        const inv = 1 / Math.max(1e-6, Math.hypot(tx, ty));
        return {
          x: point[0], y: point[1],
          tx: tx * inv, ty: ty * inv,
          nx: -ty * inv, ny: tx * inv,
        };
      };
      const scrollOffset = (step: number, outer: boolean) =>
        (outer ? .132 : .066) + Math.sin(step * (outer ? 1.52 : 1.92) + (outer ? 1.0 : .32)) * .018;
      const sitePoint = (mirrorSide: boolean, step: number, outer: boolean, extra = 0) => {
        const index = mirrorSide ? last - step : step;
        const frame = frameAt(index);
        return {
          x: frame.x + frame.nx * (scrollOffset(step, outer) + extra),
          y: frame.y + frame.ny * (scrollOffset(step, outer) + extra),
          tx: frame.tx, ty: frame.ty, nx: frame.nx, ny: frame.ny,
        };
      };
      const leafOutline: Plan[] = [
        [0, 0], [.14, .42], [.38, .92], [.66, 1], [.90, .46], [1, 0],
        [.90, -.46], [.66, -1], [.38, -.92], [.14, -.42],
      ];
      const addLeaf = (x: number, y: number, angle: number, length = .026, width = .0088) => {
        const outline = leafOutline.map(([lx, ly]) => [lx * length, ly * width] as Plan);
        floralLeaves.push(orient(
          relief(outline, .0008).rotateZ(angle).translate(x, y, 0),
          iwanFront + .0048,
        ));
        leafCount++;
        if (leafCount % 4 === 0) {
          floralAccent.push(orient(
            relief(outline.map(([lx, ly]) => [lx * .72, ly * .68] as Plan), .0007)
              .rotateZ(angle + .62).translate(x, y, 0),
            iwanFront + .0051,
          ));
        }
      };
      const placedBlossoms: Array<[number, number]> = [];
      const seedForFill = (sign: number, y: number, x: number, salt: number) =>
        Math.round((sign + 2) * 1100 + y * 970 + x * 1390 + salt * 71);
      const addBlossom = (cx: number, cy: number, seed: number, scale = 1) => {
        if (!frameLimit(cx, cy)) return false;
        const petalCount = seed % 7 === 0 ? 8 : seed % 4 === 0 ? 6 : seed % 5 === 0 ? 3 : 5;
        const rosette = petalCount === 8;
        const petalLen = (rosette ? .0074 : petalCount === 3 ? .0056 : .0063) * scale;
        const petalWid = (rosette ? .0028 : petalCount === 3 ? .0027 : .0033) * scale;
        const orbit = (rosette ? .0070 : petalCount === 3 ? .0044 : .0058) * scale;
        for (let petal = 0; petal < petalCount; petal++) {
          const angle = (petal * TAU) / petalCount + seed * .71;
          floralPetals.push(orient(
            new THREE.CircleGeometry(1, 8)
              .scale(petalLen, petalWid, 1)
              .rotateZ(angle)
              .translate(cx + Math.cos(angle) * orbit, cy + Math.sin(angle) * orbit, 0),
            iwanFront + .0072,
          ));
        }
        vines.push(orient(
          new THREE.CircleGeometry(.0022 * scale, 8).translate(cx, cy, 0),
          iwanFront + .0075,
        ));
        if (rosette) {
          for (let k = 0; k < 4; k++) {
            const angle = k * TAU / 4 + seed * .21;
            floralAccent.push(orient(
              new THREE.CircleGeometry(1, 6).scale(.0031 * scale, .0013 * scale, 1)
                .rotateZ(angle + .45)
                .translate(cx + Math.cos(angle) * .0094 * scale, cy + Math.sin(angle) * .0094 * scale, 0),
              iwanFront + .0070,
            ));
          }
        }
        blossomCount++;
        placedBlossoms.push([cx, cy]);
        const leafAngle = seed * .25;
        addLeaf(cx - .010 * scale, cy - .008 * scale, leafAngle + 2.25, .025 * scale, .0084 * scale);
        addLeaf(cx + .009 * scale, cy - .009 * scale, leafAngle + .86, .025 * scale, .0084 * scale);
        addLeaf(cx + .001 * scale, cy - .011 * scale, leafAngle + .26, .022 * scale, .0074 * scale);
        return true;
      };
      const apexFrame = frameAt(12);
      const apexY = apexFrame.y + .066;
      for (const mirrorSide of [false, true]) {
        placedBlossoms.length = 0;
        const sideSign = mirrorSide ? 1 : -1;
        const sideGuide: THREE.Vector3[] = [];
        for (const outer of [false, true]) {
          for (let step = 1; step <= 11; step++) {
            const first = sitePoint(mirrorSide, step, outer, 0);
            if (!frameLimit(first.x, first.y)) continue;
            const anchorIndex = mirrorSide ? last - step : step;
            const archAnchor = frameAt(anchorIndex);
            const anchor = new THREE.CatmullRomCurve3([
              new THREE.Vector3(archAnchor.x, archAnchor.y, 0),
              new THREE.Vector3(
                THREE.MathUtils.lerp(archAnchor.x, first.x, .5) + first.nx * .015,
                THREE.MathUtils.lerp(archAnchor.y, first.y, .5) + first.ny * .015,
                0,
              ),
              new THREE.Vector3(first.x, first.y, 0),
            ]);
            vines.push(orient(new THREE.TubeGeometry(anchor, 10, .0018, 4), iwanFront + .0058));
            break;
          }
        }
        for (const outer of [false, true]) {
          const scrollPoints: THREE.Vector3[] = [];
          for (let step = 1; step <= 11; step++) {
            const p = sitePoint(mirrorSide, step, outer);
            if (frameLimit(p.x, p.y)) scrollPoints.push(new THREE.Vector3(p.x, p.y, 0));
          }
          if (scrollPoints.length >= 3) {
            sideGuide.push(...scrollPoints);
            vines.push(orient(
              new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scrollPoints, false, 'centripetal'),
                Math.max(20, scrollPoints.length * 3), outer ? .0020 : .0024, 4),
              iwanFront + .0056,
            ));
          }
          for (const step of [2, 6, 10]) {
            const p = sitePoint(mirrorSide, step, outer, .008);
            if (!frameLimit(p.x, p.y)) continue;
            for (const sign of [-1, 1]) {
              addLeaf(
                p.x + p.tx * sign * .006,
                p.y + p.ty * sign * .006,
                Math.atan2(p.ty, p.tx) + sign * 1.1,
                .026,
                .0088,
              );
            }
          }
          for (const step of [1, 4, 7, 11]) {
            const p = sitePoint(mirrorSide, step, outer, .012);
            if (!frameLimit(p.x, p.y)) continue;
            const sign = step % 2 ? 1 : -1;
            addLeaf(
              p.x + p.nx * .006,
              p.y + p.ny * .006,
              Math.atan2(p.ty, p.tx) + sign * 1.05,
              .025,
              .0084,
            );
          }
        }
        for (const step of [2, 3, 5, 6, 8, 9, 10]) {
          const p = sitePoint(mirrorSide, step, false, .004);
          addBlossom(p.x, p.y, step + (mirrorSide ? 3 : 0), 1.0);
        }
        for (const step of [1, 4, 7, 11]) {
          const p = sitePoint(mirrorSide, step, false, .010);
          addBlossom(p.x, p.y, step + 31 + (mirrorSide ? 2 : 0), .82);
        }
        for (const step of [3, 5, 7, 9]) {
          const p = sitePoint(mirrorSide, step, true, .004);
          addBlossom(p.x, p.y, step + 11 + (mirrorSide ? 2 : 0), .94);
        }
        for (const step of [2, 4, 6, 8, 10, 11]) {
          const p = sitePoint(mirrorSide, step, true, .010);
          addBlossom(p.x, p.y, step + 41 + (mirrorSide ? 2 : 0), .82);
        }
        for (const step of [4, 7]) {
          const inner = sitePoint(mirrorSide, step, false, 0);
          const outer = sitePoint(mirrorSide, step, true, 0);
          const midX = (inner.x + outer.x) / 2 + (inner.nx + outer.nx) * .016 + inner.tx * .010;
          const midY = (inner.y + outer.y) / 2 + (inner.ny + outer.ny) * .016 + inner.ty * .010;
          const bridge = new THREE.CatmullRomCurve3([
            new THREE.Vector3(inner.x, inner.y, 0),
            new THREE.Vector3(midX, midY, 0),
            new THREE.Vector3(outer.x, outer.y, 0),
          ]);
          vines.push(orient(new THREE.TubeGeometry(bridge, 14, .0018, 4), iwanFront + .0058));
          addBlossom(midX, midY, step + 21 + (mirrorSide ? 1 : 0), .82);
        }
        let innerTop = sitePoint(mirrorSide, 8, false, 0);
        for (let step = 11; step >= 2; step--) {
          const candidate = sitePoint(mirrorSide, step, false, 0);
          if (frameLimit(candidate.x, candidate.y)) {
            innerTop = candidate;
            break;
          }
        }
        if (frameLimit(innerTop.x, innerTop.y)) {
          const join = new THREE.CatmullRomCurve3([
            new THREE.Vector3(innerTop.x, innerTop.y, 0),
            new THREE.Vector3(innerTop.x * .60, innerTop.y + .030, 0),
            new THREE.Vector3(innerTop.x * .30, innerTop.y + .050, 0),
            new THREE.Vector3(0, archCurve[12][1] + .060, 0),
          ]);
          vines.push(orient(new THREE.TubeGeometry(join, 16, .0019, 4), iwanFront + .0059));
        }
        let outerTop = sitePoint(mirrorSide, 8, true, 0);
        for (let step = 11; step >= 2; step--) {
          const candidate = sitePoint(mirrorSide, step, true, 0);
          if (frameLimit(candidate.x, candidate.y)) {
            outerTop = candidate;
            break;
          }
        }
        if (frameLimit(outerTop.x, outerTop.y)) {
          const outerJoin = new THREE.CatmullRomCurve3([
            new THREE.Vector3(outerTop.x, outerTop.y, 0),
            new THREE.Vector3(
              outerTop.x * .70 + outerTop.tx * .010 + outerTop.nx * .014,
              THREE.MathUtils.lerp(outerTop.y, apexY, .45) + .012,
              0,
            ),
            new THREE.Vector3(
              outerTop.x * .32 + outerTop.tx * .006,
              THREE.MathUtils.lerp(outerTop.y, apexY, .82) + .006,
              0,
            ),
            new THREE.Vector3(0, apexY - .012, 0),
          ]);
          vines.push(orient(new THREE.TubeGeometry(outerJoin, 16, .0018, 4), iwanFront + .0059));
        }
        const addGuideBranch = (controls: Array<[number, number]>, radius = .0019) => {
          const branch = new THREE.CatmullRomCurve3(
            controls.map(([px, py]) => new THREE.Vector3(sideSign * px, py, 0)),
            false,
            'centripetal',
          ).getPoints(30);
          const runs: THREE.Vector3[][] = [];
          let run: THREE.Vector3[] = [];
          for (const p of branch) {
            if (inSpandrel(p.x, p.y)) run.push(p);
            else if (run.length > 1) { runs.push(run); run = []; } else run = [];
          }
          if (run.length > 1) runs.push(run);
          for (const points of runs) {
            if (points.length < 3) continue;
            sideGuide.push(...points);
            vines.push(orient(
              new THREE.TubeGeometry(
                new THREE.CatmullRomCurve3(points, false, 'centripetal'),
                Math.max(18, points.length * 2),
                radius,
                4,
              ),
              iwanFront + .0058,
            ));
            for (let k = 2; k < points.length - 1; k += 4) {
              const p = points[k];
              const q = points[k + 1];
              addLeaf(
                p.x + (k % 2 ? .008 : -.008),
                p.y + (k % 2 ? .005 : -.005),
                Math.atan2(q.y - p.y, q.x - p.x) + (k % 2 ? 1.15 : -1.15),
                .025,
                .0084,
              );
            }
          }
        };
        addGuideBranch([
          [.664, baseY + .845], [.682, baseY + .985], [.632, baseY + 1.12],
          [.685, baseY + 1.27], [.648, baseY + 1.425], [.575, baseY + 1.52],
          [.43, baseY + 1.55], [.29, baseY + 1.565],
        ]);
        addGuideBranch([
          [.655, baseY + 1.09], [.56, baseY + 1.29], [.46, baseY + 1.40],
          [.44, baseY + 1.525], [.27, baseY + 1.55], [.15, baseY + 1.54],
        ], .0018);
        addGuideBranch([
          [.62, baseY + 1.375], [.54, baseY + 1.46], [.39, baseY + 1.44],
          [.30, baseY + 1.50], [.20, baseY + 1.54],
        ], .0018);
        let added = 0;
        for (let gy = baseY + .870; gy <= pishtaqTopY - .168 && added < 58; gy += .042) {
          const row = Math.round((gy - baseY - .870) / .042);
          for (let gx = .100 + (row % 2) * .025; gx <= .668 && added < 58; gx += .050) {
            const wx = sideSign * (gx + (variation(seedForFill(sideSign, gy, gx, 1)) - .5) * .024);
            const wy = gy + (variation(seedForFill(sideSign, gy, gx, 2)) - .5) * .020;
            if (!inSpandrel(wx, wy)) continue;
            if (placedBlossoms.some(([bx, by]) => Math.hypot(wx - bx, wy - by) < .038)) continue;
            if (!sideGuide.length) continue;
            let nearest = sideGuide[0];
            let nearestDistance = Infinity;
            for (const point of sideGuide) {
              const distance = Math.hypot(point.x - wx, point.y - wy);
              if (distance < nearestDistance) { nearestDistance = distance; nearest = point; }
            }
            if (nearestDistance > .30) continue;
            const dx = wx - nearest.x;
            const dy = wy - nearest.y;
            const inv = 1 / Math.max(1e-5, Math.hypot(dx, dy));
            const mid = new THREE.Vector3(
              (nearest.x + wx) / 2 - dy * inv * .014,
              (nearest.y + wy) / 2 + dx * inv * .014,
              0,
            );
            vines.push(orient(
              new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
                nearest.clone(), mid, new THREE.Vector3(wx, wy, 0),
              ], false, 'centripetal'), 10, .0016, 4),
              iwanFront + .0057,
            ));
            sideGuide.push(new THREE.Vector3(wx, wy, 0));
            addLeaf(mid.x, mid.y, Math.atan2(dy, dx) + 1.1, .023, .0078);
            addBlossom(wx, wy, 300 + row * 17 + Math.round(gx * 100), .78 + variation(seedForFill(sideSign, gy, gx, 3)) * .16);
            added++;
          }
        }
      }
      const apexStem = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, apexFrame.y + .004, 0),
        new THREE.Vector3(.012, apexFrame.y + .036, 0),
        new THREE.Vector3(-.010, apexFrame.y + .062, 0),
        new THREE.Vector3(0, apexY, 0),
      ]);
      vines.push(orient(new THREE.TubeGeometry(apexStem, 12, .0019, 4), iwanFront + .0058));
      addBlossom(apexFrame.x, apexY, 31, 1.12);
    }
    // Dark inlaid Quranic calligraphy border framing the Pishtaq arch
    inlays.push(
      orient(
        frameWithHole(
          [
            [-0.812, baseY + 0.02],
            [0.812, baseY + 0.02],
            [0.812, pishtaqTopY - 0.06],
            [-0.812, pishtaqTopY - 0.06],
          ],
          [
            [-0.712, baseY + 0.06],
            [0.712, baseY + 0.06],
            [0.712, pishtaqTopY - 0.13],
            [-0.712, pishtaqTopY - 0.13],
          ],
          0.006,
        ),
        iwanFront + .001,
      ),
    );
    // Thin dark double-rail outlines make the calligraphy read as a framed
    // inscription panel on all four sides of the pishtaq.
    calligraphyFrameRails.push(
      orient(
        frameWithHole(
          [
            [-0.819, baseY + 0.012], [0.819, baseY + 0.012],
            [0.819, pishtaqTopY - 0.052], [-0.819, pishtaqTopY - 0.052],
          ],
          [
            [-0.812, baseY + 0.020], [0.812, baseY + 0.020],
            [0.812, pishtaqTopY - 0.060], [-0.812, pishtaqTopY - 0.060],
          ],
          .0022,
        ),
        iwanFront + .0076,
      ),
      orient(
        frameWithHole(
          [
            [-0.712, baseY + 0.060], [0.712, baseY + 0.060],
            [0.712, pishtaqTopY - 0.130], [-0.712, pishtaqTopY - 0.130],
          ],
          [
            [-0.704, baseY + 0.069], [0.704, baseY + 0.069],
            [0.704, pishtaqTopY - 0.139], [-0.704, pishtaqTopY - 0.139],
          ],
          .0022,
        ),
        iwanFront + .0076,
      ),
    );
    // Floral rinceau bands occupy both the bottom arm of the white frame and
    // the upper margin outside it, replacing the former geometric lozenges.
    const addBandScroll = (yCenter: number, halfWidth: number, amp: number, seed: number) => {
      const steps = 24;
      const leafOutline: Plan[] = [
        [0, 0], [.16, .40], [.42, .88], [.70, .92], [.92, .42], [1, 0],
        [.92, -.42], [.70, -.92], [.42, -.88], [.16, -.40],
      ];
      for (let strand = 0; strand < 2; strand++) {
        const phase = seed + strand * Math.PI;
        const chain: THREE.Vector3[] = [];
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          chain.push(new THREE.Vector3(
            -halfWidth + 2 * halfWidth * t,
            yCenter + Math.sin(k * 1.38 + phase) * amp,
            0,
          ));
        }
        vines.push(orient(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chain, false, 'centripetal'), 48, .0019, 4),
          iwanFront + .0078,
        ));
        for (let k = 1; k < steps; k++) {
          const point = chain[k];
          const next = chain[k + 1];
          const tangent = Math.atan2(next.y - point.y, next.x - point.x);
          const side = (k + strand) % 2 === 0 ? 1 : 4.2;
          const leafLength = .021 + (k % 3) * .002;
          const leafGeo = relief(
            leafOutline.map(([px, py]) => [px * leafLength, py * .0080] as Plan),
            .0007,
          ).rotateZ(tangent + side + .35).translate(point.x, point.y, 0);
          if ((k + strand) % 5 === 0) {
            floralAccent.push(orient(leafGeo, iwanFront + .0080));
          } else {
            floralLeaves.push(orient(leafGeo, iwanFront + .0079));
            leafCount++;
          }
        }
        for (let k = 2; k <= steps - 2; k += 2) {
          const point = chain[k];
          const petalCount = (k + strand) % 2 === 0 ? 5 : 6;
          const blossomPhase = seed * .4 + k * .77 + strand;
          for (let petal = 0; petal < petalCount; petal++) {
            const angle = petal * TAU / petalCount + blossomPhase;
            floralPetals.push(orient(
              new THREE.CircleGeometry(1, 7).scale(.0058, .0031, 1)
                .rotateZ(angle)
                .translate(
                  point.x + Math.cos(angle) * .0052,
                  point.y + Math.sin(angle) * .0052,
                  0,
                ),
              iwanFront + .0083,
            ));
          }
          vines.push(orient(
            new THREE.CircleGeometry(.0021, 7).translate(point.x, point.y, 0),
            iwanFront + .0085,
          ));
          blossomCount++;
        }
      }
    };
    addBandScroll(baseY + .040, .684, .0065, side * 1.1);
    addBandScroll(pishtaqTopY - .031, .686, .0095, side * 1.7 + 2.0);
    // Flowing inlaid script fills the band height: a π-shaped inscription
    // across the top and down both jambs. The strokes sit 8.5 mm in front of
    // the white band face, which itself stands 1 mm proud of the frame — three
    // separately measurable layers (frame, white band, dark stone script).
    {
      const scriptZ = iwanFront + .0085;
      for (const g of tajScriptRow(1.424, 1000 + side * 97)) {
        calligraphyGlyphs.push(orient(g.translate(-.712, pishtaqTopY - .131, 0), scriptZ));
      }
      const rowBottom = baseY + .045;
      const rowLength = pishtaqTopY - .066 - rowBottom;
      for (const jambSign of [-1, 1]) {
        const row = tajScriptRow(rowLength, 4000 + side * 131 + (jambSign > 0 ? 17 : 0));
        for (const g of row) {
          calligraphyGlyphs.push(orient(
            g.rotateZ(-Math.PI / 2).translate(jambSign * .762 - .030, rowBottom + rowLength, 0),
            scriptZ,
          ));
        }
      }
    }
    // Solid Guldasta shafts: single cylinder drums separated by carved lotus
    // collars, with a continuous herringbone inlay wrapping each drum.
    for (const gx of [-0.84, 0.84]) {
      const shaftHeight = pishtaqTopY - baseY + .085;
      mouldings.push(
        orient(cylinder(.030, .026, shaftHeight, gx, baseY, 0, 24), iwanFront - .013),
      );
      for (const bandT of [.20, .42, .64, .85]) {
        const bandY = baseY + bandT * shaftHeight;
        const bandR = THREE.MathUtils.lerp(.030, .026, bandT) + .006;
        guldastaBands.push(
          orient(cylinder(bandR, bandR + .001, .020, gx, bandY - .010, 0, 24), iwanFront - .013),
          orient(new THREE.TorusGeometry(bandR + .003, .0038, 6, 24)
            .rotateX(Math.PI / 2).translate(gx, bandY, 0), iwanFront - .013),
        );
      }
      for (const part of buildGuldastaCap(gx, pishtaqTopY + .030, 1.12)) {
        guldastaCaps.push(orient(part, iwanFront - .013));
      }
      const shaftTop = pishtaqTopY + .085;
      const ringPitch = (shaftTop - .055 - (baseY + .075)) / 25;
      for (let k = 0; k < 26; k++) {
        const t = k / 25;
        const cy = baseY + .075 + t * (shaftTop - .055 - (baseY + .075));
        addChevronRing(
          gx,
          THREE.MathUtils.lerp(.030, .026, t) + .0022,
          cy,
          8,
          ringPitch * 2.02,
          iwanFront - .013,
          a,
          0,
          .0044,
        );
      }
    }

    for (const sx of [-1.125, 1.125]) {
      for (const [level, ny] of [baseY + .045, baseY + .79].entries()) {
        const height = level ? .57 : .65;
        const nook = pointedArch(.409, height, ny, sx);
        const bottom = level ? baseY + .75 : baseY;
        const wallTop = level ? roofY : baseY + .75;
        const wall: Plan[] = [[sx - .275, bottom], [sx + .275, bottom],
          [sx + .275, wallTop], [sx - .275, wallTop]];
        walls.push(orient(frameWithHole(wall, nook, .215), hw - .215));
        recesses.push(orient(relief(nook, .018), hw - .208));
        mouldings.push(orient(
          frameWithHole(pointedArch(.464, height + .038, ny - .016, sx), nook, .018),
          hw - .002,
        ));
        const rectOuter: Plan[] = [
          [sx - .322, bottom - .022], [sx + .322, bottom - .022],
          [sx + .322, wallTop + .026], [sx - .322, wallTop + .026],
        ];
        mouldings.push(orient(
          frameWithHole(rectOuter, wall, .024),
          hw - .005,
        ));
        nichePanelOutlines.push(orient(
          frameWithHole(outsetRect(rectOuter, .030), rectOuter, .016),
          hw + .002,
        ));
        mouldings.push(orient(
          frameWithHole(
            pointedArch(.438, height + .020, ny - .006, sx),
            pointedArch(.365, height - .045, ny + .024, sx),
            .022,
          ),
          hw - .186,
        ));
        nicheFrameShadows.push(
          orient(
            frameWithHole([
              [sx - .336, bottom - .036], [sx + .336, bottom - .036],
              [sx + .336, wallTop + .040], [sx - .336, wallTop + .040],
            ], rectOuter, .008),
            hw + .006,
          ),
          orient(
            frameWithHole(
              pointedArch(.486, height + .052, ny - .023, sx),
              pointedArch(.464, height + .038, ny - .016, sx),
              .007,
            ),
            hw + .004,
          ),
          orient(
            frameWithHole(
              pointedArch(.460, height + .034, ny - .013, sx),
              pointedArch(.438, height + .020, ny - .006, sx),
              .008,
            ),
            hw - .190,
          ),
        );
        // A small jali window sits at the sill of every two-storey flanking niche.
        const jaliW = level ? .132 : .156;
        const jaliH = level ? .176 : .205;
        const jaliY = ny + .020;
        const jaliRect: Plan[] = [
          [sx - jaliW / 2, jaliY], [sx + jaliW / 2, jaliY],
          [sx + jaliW / 2, jaliY + jaliH], [sx - jaliW / 2, jaliY + jaliH],
        ];
        secondaryJaliBacks.push(orient(relief(jaliRect, .004), hw - .187));
        jaliReveal.push(orient(
          frameWithHole(
            [
              [sx - jaliW / 2 - .014, jaliY - .008], [sx + jaliW / 2 + .014, jaliY - .008],
              [sx + jaliW / 2 + .014, jaliY + jaliH + .014], [sx - jaliW / 2 - .014, jaliY + jaliH + .014],
            ],
            jaliRect,
            .007,
          ),
          hw - .186,
        ));
        secondaryJali.push(...flatGridInArch(jaliRect, jaliY, jaliW, sx, .022, .0035)
          .map((g) => orient(g, hw - .180)));
        for (const spandrelSign of [-1, 1]) {
          const fx = sx + spandrelSign * .247;
          const fy = ny + height * .87;
          addNicheShoulder(orient, hw, fx, fy, -spandrelSign, level, 1.22);
          addNicheShoulder(orient, hw, fx - spandrelSign * .020, fy + .045, -spandrelSign, level + 2, .82);
          addNicheShoulder(orient, hw, fx - spandrelSign * .032, fy + .084, -spandrelSign, level + 4, .68);
        }
      }
      // Corner Guldasta pinnacles at chamfer junctions
      const cornerX = Math.sign(sx) * ch;
      mouldings.push(
        orient(cylinder(.028, .024, wallH + .15, cornerX, baseY, 0, 24), hw),
      );
      for (const bandT of [.22, .48, .74]) {
        const bandY = baseY + bandT * (wallH + .15);
        const bandR = THREE.MathUtils.lerp(.028, .024, bandT) + .006;
        guldastaBands.push(
          orient(cylinder(bandR, bandR + .001, .018, cornerX, bandY - .009, 0, 24), hw),
          orient(new THREE.TorusGeometry(bandR + .0028, .0034, 6, 24)
            .rotateX(Math.PI / 2).translate(cornerX, bandY, 0), hw),
        );
      }
      for (const part of buildGuldastaCap(cornerX, roofY + .105, 1.0)) {
        guldastaCaps.push(orient(part, hw));
      }
      const cornerRingPitch = (roofY + .035 - (baseY + .075)) / 23;
      for (let k = 0; k < 24; k++) {
        const t = k / 23;
        const cy = baseY + .075 + t * (roofY + .035 - (baseY + .075));
        addChevronRing(
          cornerX,
          THREE.MathUtils.lerp(.028, .024, t) + .0020,
          cy,
          8,
          cornerRingPitch * 2.02,
          hw,
          a,
          0,
          .0040,
        );
      }
    }
  }

  // 4 Chamfered Diagonal Corner Facades (2-story recessed arches)
  const diagDist = (hw + ch) * Math.SQRT1_2;
  for (let side = 0; side < 4; side++) {
    const a = Math.PI / 4 + (side * Math.PI) / 2;
    const orient = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, z).rotateY(a);
    const width = (hw - ch) * Math.SQRT2;
    for (const [level, ny] of [baseY + .045, baseY + .79].entries()) {
      const height = level ? .57 : .65;
      const bottom = level ? baseY + .75 : baseY;
      const upper = level ? roofY : baseY + .75;
      const arch = pointedArch(.507, height, ny);
      const wall = [
        [-width / 2, bottom], [width / 2, bottom],
        [width / 2, upper], [-width / 2, upper],
      ] as Plan[];
      walls.push(orient(frameWithHole([[-width / 2, bottom], [width / 2, bottom],
        [width / 2, upper], [-width / 2, upper]], arch, .240), diagDist - .24));
      recesses.push(orient(relief(arch, .018), diagDist - .233));
      mouldings.push(orient(
        frameWithHole(pointedArch(.558, height + .026, ny - .007), arch, .018),
        diagDist - .003,
      ));
      const rectOuter: Plan[] = [
        [-width / 2 - .020, bottom - .020], [width / 2 + .020, bottom - .020],
        [width / 2 + .020, upper + .024], [-width / 2 - .020, upper + .024],
      ];
      mouldings.push(orient(
        frameWithHole(rectOuter, wall, .022),
        diagDist - .004,
      ));
      nichePanelOutlines.push(orient(
        frameWithHole(outsetRect(rectOuter, .030), rectOuter, .016),
        diagDist + .002,
      ));
      mouldings.push(orient(
        frameWithHole(
          pointedArch(.538, height + .020, ny - .006),
          pointedArch(.462, height - .045, ny + .024),
          .022,
        ),
        diagDist - .212,
      ));
      nicheFrameShadows.push(
        orient(
          frameWithHole([
            [-width / 2 - .034, bottom - .034], [width / 2 + .034, bottom - .034],
            [width / 2 + .034, upper + .038], [-width / 2 - .034, upper + .038],
          ], rectOuter, .008),
          diagDist + .005,
        ),
        orient(
          frameWithHole(
            pointedArch(.582, height + .046, ny - .017),
            pointedArch(.558, height + .026, ny - .007),
            .007,
          ),
          diagDist + .003,
        ),
        orient(
          frameWithHole(
            pointedArch(.562, height + .036, ny - .016),
            pointedArch(.538, height + .020, ny - .006),
            .008,
          ),
          diagDist - .216,
        ),
      );
      // Chamfer faces carry the same two-tier jali windows at the niche sills.
      const jaliW = level ? .160 : .186;
      const jaliH = level ? .198 : .230;
      const jaliY = ny + .020;
      const jaliRect: Plan[] = [
        [-jaliW / 2, jaliY], [jaliW / 2, jaliY],
        [jaliW / 2, jaliY + jaliH], [-jaliW / 2, jaliY + jaliH],
      ];
      secondaryJaliBacks.push(orient(relief(jaliRect, .004), diagDist - .212));
      jaliReveal.push(orient(
        frameWithHole(
          [
            [-jaliW / 2 - .015, jaliY - .008], [jaliW / 2 + .015, jaliY - .008],
            [jaliW / 2 + .015, jaliY + jaliH + .015], [-jaliW / 2 - .015, jaliY + jaliH + .015],
          ],
          jaliRect,
          .007,
        ),
        diagDist - .211,
      ));
      secondaryJali.push(...flatGridInArch(jaliRect, jaliY, jaliW, 0, .023, .0036)
        .map((g) => orient(g, diagDist - .205)));
      for (const spandrelSign of [-1, 1]) {
        const fx = spandrelSign * .325;
        const fy = ny + height * .88;
        addNicheShoulder(orient, diagDist, fx, fy, -spandrelSign, level, 1.36);
        addNicheShoulder(orient, diagDist, fx - spandrelSign * .022, fy + .048, -spandrelSign, level + 2, .86);
        addNicheShoulder(orient, diagDist, fx - spandrelSign * .034, fy + .088, -spandrelSign, level + 4, .72);
      }
    }
  }

  mark(bunch(ctx, marble, walls, 'facade', [0, .42, 0]), 'c05-deep-facade-and-chamfers');
  mark(bunch(ctx, recessShadow, recesses, 'facade', [0, .42, 0], 'recess'), 'c06-recess-backs');
  mark(bunch(ctx, brightMarble, mouldings, 'facade', [0, .42, 0]), 'c05-arch-mouldings-and-pinnacles');
  mark(bunch(ctx, marble, setting, 'facade', [0, .42, 0]), 'c05-inner-door-jambs');
  const vaultMaterial = brightMarble.clone();
  vaultMaterial.side = THREE.DoubleSide;
  vaultMaterial.color.setHex(0xf1e8d6);
  vaultMaterial.emissive = new THREE.Color(0x352e24);
  vaultMaterial.emissiveIntensity = .28;
  const doubleSidedMarble = ctx.mat(vaultMaterial, 'masonry');
  mark(bunch(ctx, doubleSidedMarble, soffits, 'facade', [0, .42, 0]), 'c05-curved-vault-soffits');
  mark(bunch(ctx, shadowInset, vaultRibs, 'facade', [0, .42, 0]), 'c05-vault-ribs');
  // The band itself is white marble; the dark inlaid script supplies the contrast.
  mark(bunch(ctx, brightMarble, inlays, 'facade', [0, .42, 0]), 'c11-calligraphy-band-outline');
  mark(bunch(ctx, drumBandInlay, calligraphyFrameRails, 'facade', [0, .42, 0], 'recess'), 'c11-calligraphy-frame-rails');
  mark(bunch(ctx, inlay, vines, 'facade', [0, .42, 0], 'recess'), 'c11-spandrel-inlay');
  const mainJaliMesh = bunch(ctx, jaliFront, screens, 'facade', [0, .42, 0]);
  mark(mainJaliMesh, 'c12-perforated-jali');
  if (mainJaliMesh) {
    mainJaliMesh.userData = {
      ...mainJaliMesh.userData,
      screenCount: 8,
      lattice: 'square',
      minColumnsAcross: Math.round(.42 / .028),
    };
  }
  const mainJaliBackMesh = bunch(ctx, jaliBacking, mainJaliBacks, 'facade', [0, .42, 0], 'recess');
  mark(mainJaliBackMesh, 'c06-main-jali-backs');
  if (mainJaliBackMesh) {
    mainJaliBackMesh.userData = { ...mainJaliBackMesh.userData, screenCount: 8 };
  }

  // Pointed kangura merlons along the roof parapet (2009/2011 silhouettes).
  const roofCresting: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2;
    for (let x = -ch + .06; x <= ch - .06 + 1e-6; x += .068) {
      roofCresting.push(relief(simpleMerlon(.044, .050), .022)
        .translate(x, roofY + .029, hw * 1.008 - .022).rotateY(a));
    }
    for (let x = -.30; x <= .3001; x += .068) {
      roofCresting.push(relief(simpleMerlon(.044, .050), .022)
        .translate(x, roofY + .029, diagDist * 1.008 - .022).rotateY(Math.PI / 4 + a));
    }
  }
  const roofCrestingMesh = bunch(ctx, brightMarble, roofCresting, 'structure', [0, .1, 0]);
  mark(roofCrestingMesh, 'c13-roof-parapet-cresting');
  if (roofCrestingMesh) {
    roofCrestingMesh.userData = { ...roofCrestingMesh.userData, merlonCount: roofCresting.length };
  }
  const pishtaqCrestingMesh = bunch(ctx, brightMarble, pishtaqCresting, 'facade', [0, .42, 0]);
  mark(pishtaqCrestingMesh, 'c05-pishtaq-cresting');
  if (pishtaqCrestingMesh) {
    pishtaqCrestingMesh.userData = { ...pishtaqCrestingMesh.userData, merlonCount: pishtaqCresting.length };
  }
  const beadMesh = bunch(ctx, brightMarble, archBeads, 'facade', [0, .42, 0]);
  mark(beadMesh, 'c05-pishtaq-arch-beads');
  if (beadMesh) beadMesh.userData = { ...beadMesh.userData, borderCount: archBeads.length };
  const glyphMesh = bunch(ctx, inlay, calligraphyGlyphs, 'facade', [0, .42, 0], 'recess');
  mark(glyphMesh, 'c11-calligraphy-script');
  if (glyphMesh) {
    glyphMesh.userData = { ...glyphMesh.userData, strokeCount: calligraphyGlyphs.length };
  }
  const flowerMesh = bunch(ctx, floralRed, floralPetals, 'facade', [0, .42, 0], 'recess');
  mark(flowerMesh, 'c11-spandrel-flowers');
  if (flowerMesh) {
    flowerMesh.userData = { ...flowerMesh.userData, blossomCount, petalCount: floralPetals.length };
  }
  const leafMesh = bunch(ctx, floralGreen, floralLeaves, 'facade', [0, .42, 0], 'recess');
  mark(leafMesh, 'c11-spandrel-leaves');
  if (leafMesh) leafMesh.userData = { ...leafMesh.userData, leafCount };
  const accentLeafMesh = bunch(ctx, floralSlate, floralAccent, 'facade', [0, .42, 0], 'recess');
  mark(accentLeafMesh, 'c11-spandrel-accent-leaves');
  const iwanPanelMesh = bunch(ctx, shadowInset, iwanPanels, 'facade', [0, .42, 0], 'recess');
  mark(iwanPanelMesh, 'c06-iwan-back-panels');
  if (iwanPanelMesh) {
    iwanPanelMesh.userData = {
      ...iwanPanelMesh.userData,
      blindArchCount: 32,
      perFacade: 8,
    };
  }
  const iwanBorderMesh = bunch(ctx, brightMarble, iwanPanelBorders, 'facade', [0, .42, 0]);
  mark(iwanBorderMesh, 'c06-iwan-back-panel-borders');
  if (iwanBorderMesh) {
    iwanBorderMesh.userData = { ...iwanBorderMesh.userData, blindArchCount: 32 };
  }
  const secondaryJaliMesh = bunch(ctx, jaliFront, secondaryJali, 'facade', [0, .42, 0]);
  mark(secondaryJaliMesh, 'c12-secondary-niche-jali');
  if (secondaryJaliMesh) {
    secondaryJaliMesh.userData = {
      ...secondaryJaliMesh.userData,
      screenCount: 24,
      lattice: 'square',
      windowShape: 'rectangular',
      minColumnsAcross: Math.round(.132 / .022),
    };
  }
  const secondaryJaliBackMesh = bunch(ctx, jaliBacking, secondaryJaliBacks, 'facade', [0, .42, 0], 'recess');
  mark(secondaryJaliBackMesh, 'c06-secondary-niche-jali-backs');
  if (secondaryJaliBackMesh) {
    secondaryJaliBackMesh.userData = { ...secondaryJaliBackMesh.userData, screenCount: 24 };
  }
  const jaliRevealMesh = bunch(ctx, shadowInset, jaliReveal, 'facade', [0, .42, 0], 'recess');
  mark(jaliRevealMesh, 'c06-jali-reveal-frames');
  const nicheFrameShadowMesh = bunch(ctx, jaliBacking, nicheFrameShadows, 'facade', [0, .42, 0], 'recess');
  mark(nicheFrameShadowMesh, 'c06-niche-frame-shadows');
  if (nicheFrameShadowMesh) {
    nicheFrameShadowMesh.userData = { ...nicheFrameShadowMesh.userData, nicheCount: 24 };
  }
  const nichePanelOutlineMesh = bunch(ctx, brightMarble, nichePanelOutlines, 'facade', [0, .42, 0]);
  mark(nichePanelOutlineMesh, 'c06-niche-panel-outlines');
  if (nichePanelOutlineMesh) {
    nichePanelOutlineMesh.userData = { ...nichePanelOutlineMesh.userData, nicheCount: 24 };
  }
  const frameFriezeMesh = bunch(ctx, inlay, frameChevrons, 'facade', [0, .42, 0], 'recess');
  mark(frameFriezeMesh, 'c05-pishtaq-chevron-frieze');
  if (frameFriezeMesh) {
    frameFriezeMesh.userData = { ...frameFriezeMesh.userData, borderCount: frameChevrons.length };
  }
  const chevronMesh = bunch(ctx, guldastaInlay, guldastaChevrons, 'facade', [0, .42, 0], 'recess');
  mark(chevronMesh, 'c05-guldasta-chevron-inlay');
  if (chevronMesh) {
    chevronMesh.userData = {
      ...chevronMesh.userData,
      ringCount: chevronRingCount,
      chevronCount: chevronPairCount,
    };
  }
  const guldastaBandMesh = bunch(ctx, drumBandInlay, guldastaBands, 'facade', [0, .42, 0], 'recess');
  mark(guldastaBandMesh, 'c05-guldasta-segment-bands');
  const guldastaCapMesh = bunch(ctx, brightMarble, guldastaCaps, 'facade', [0, .42, 0]);
  mark(guldastaCapMesh, 'c05-guldasta-lotus-caps');
  if (guldastaCapMesh) {
    guldastaCapMesh.userData = { ...guldastaCapMesh.userData, capCount: 16 };
  }

  // A06's single-photo measurement gives a 31.91 m drum top and a 33.62 m
  // outer bulb whose maximum sits 9.24 m above drum top. A02 puts the drum
  // base-to-finial height at 44.4 m; together these require a broad, low
  // onion shell and a much taller lotus / gilded finial than the old egg.
  const drumY = roofY;
  const drumH = 7.01 * unit;
  const domeBaseY = drumY + drumH;
  const domeTopY = 59.60 * unit;
  const domeH = domeTopY - domeBaseY;
  const domeRadiusU = 16.81 * unit;
  const drumRadiusU = 15.955 * unit;
  const bulbShape: Plan[] = [
    [.949, 0], [.965, .035], [.987, .09], [.998, .18], [1.0, .30], [1.0, .385],
    [.989, .47], [.955, .56], [.892, .64], [.795, .72], [.665, .80], [.515, .865],
    [.360, .918], [.215, .961], [.095, .987], [.018, 1.0],
  ];
  const bulbProfile: Plan[] = bulbShape.map(
    ([radius, y]) => [radius * domeRadiusU, y * domeH] as Plan,
  );
  mark(bunch(ctx, brightMarble, [
    cylinder(drumRadiusU * 1.012, drumRadiusU, drumH, 0, drumY, 0, 96),
    lathe(bulbProfile, 0, domeBaseY, 0, 96),
  ], 'crown', [0, 1.12, 0]), 'c07-drum-and-bulb');
  const drumBand: THREE.BufferGeometry[] = [];
  const drumBandMotifs: THREE.BufferGeometry[] = [];
  const bandHeight = .175;
  const bandBase = domeBaseY - .190;
  const drumBandBacks: THREE.BufferGeometry[] = [
    cylinder(drumRadiusU + .002, drumRadiusU + .002, bandHeight, 0, bandBase, 0, 96),
  ];
  for (let i = 0; i < 50; i++) {
    const a = i * TAU / 50;
    const niche = pointedArch(.104, .132, bandBase + .014);
    const outer = pointedArch(.120, .152, bandBase + .006);
    drumBand.push(
      frameWithHole(outer, niche, .014).translate(0, 0, drumRadiusU + .006).rotateY(a),
    );
    drumBandMotifs.push(
      relief([[0, bandBase + .046], [.018, bandBase + .070], [0, bandBase + .094], [-.018, bandBase + .070]], .009)
        .translate(0, 0, drumRadiusU + .010).rotateY(a),
      new THREE.CircleGeometry(.0065, 8).translate(0, bandBase + .112, drumRadiusU + .011).rotateY(a),
      new THREE.CircleGeometry(.0055, 8).translate(0, bandBase + .006, drumRadiusU + .011).rotateY(a),
    );
    drumBandBacks.push(relief(niche, .006).translate(0, 0, drumRadiusU + .001).rotateY(a));
  }
  for (let i = 0; i < 100; i++) {
    const a = i * TAU / 100;
    drumBandMotifs.push(relief([
      [0, bandBase + .157], [.010, bandBase + .166], [0, bandBase + .175], [-.010, bandBase + .166],
    ], .008).translate(0, 0, drumRadiusU + .005).rotateY(a));
  }
  const drumBandMesh = bunch(ctx, brightMarble, drumBand, 'crown', [0, 1.12, 0]);
  mark(drumBandMesh, 'c07-drum-inlay-band');
  if (drumBandMesh) {
    drumBandMesh.userData = { ...drumBandMesh.userData, archCount: drumBand.length };
  }
  const drumBandBackMesh = bunch(ctx, marble, drumBandBacks, 'crown', [0, 1.12, 0]);
  mark(drumBandBackMesh, 'c07-drum-arch-backs');
  if (drumBandBackMesh) drumBandBackMesh.userData = { ...drumBandBackMesh.userData, archCount: drumBandBacks.length };
  const drumBandMotifMesh = bunch(ctx, drumBandInlay, drumBandMotifs, 'crown', [0, 1.12, 0], 'recess');
  mark(drumBandMotifMesh, 'c07-drum-band-motifs');
  if (drumBandMotifMesh) drumBandMotifMesh.userData = { ...drumBandMotifMesh.userData, motifCount: 50 * 3 + 100 };
  // Raised marble twisted-rope moulding over a thin darker groove at the
  // drum / dome transition (official text "a moulding with a twisted rope
  // design in inlay").
  const ropeInlay: THREE.BufferGeometry[] = [];
  const ropeGroove: THREE.BufferGeometry[] = [];
  const ropeTwistCount = 64;
  {
    const ropeY = bandBase - .012;
    const ropeRadius = drumRadiusU + .013;
    ropeGroove.push(
      new THREE.TorusGeometry(ropeRadius - .003, .018, 10, 128)
        .rotateX(Math.PI / 2)
        .translate(0, ropeY, 0),
    );
    // Two interleaved helical strands over a darker recessed torus:
    // the strands separate and cross 64 times around the drum, so the
    // rounded marble rope reads as a real braided moulding instead of a
    // thin zig-zag line.
    for (const phase of [0, Math.PI]) {
      const helix: THREE.Vector3[] = [];
      for (let i = 0; i < 512; i++) {
        const theta = (i / 512) * TAU;
        helix.push(new THREE.Vector3(
          Math.sin(theta) * ropeRadius,
          ropeY + Math.sin(ropeTwistCount * theta + phase) * .018,
          Math.cos(theta) * ropeRadius,
        ));
      }
      ropeInlay.push(new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(helix, true, 'centripetal'),
        512,
        .013,
        8,
        true,
      ));
    }
  }
  const ropeGrooveMesh = bunch(ctx, drumBandInlay, ropeGroove, 'crown', [0, 1.12, 0], 'recess');
  mark(ropeGrooveMesh, 'c07-drum-rope-groove');
  const ropeMesh = bunch(ctx, marble, ropeInlay, 'crown', [0, 1.12, 0]);
  mark(ropeMesh, 'c07-drum-rope-inlay');
  if (ropeMesh) ropeMesh.userData = { ...ropeMesh.userData, twistCount: ropeTwistCount };
  mark(bunch(ctx, marble, [
    cylinder(drumRadiusU + .048, drumRadiusU + .004, .050, 0, drumY, 0, 96),
    cylinder(drumRadiusU + .028, drumRadiusU + .004, .040, 0, bandBase - .026, 0, 96),
    cylinder(drumRadiusU + .028, drumRadiusU + .004, .040, 0, bandBase + bandHeight - .004, 0, 96),
  ], 'crown', [0, 1.12, 0]), 'c07-drum-mouldings');
  // Wide shallow inverted-lotus skirt: the 0.500 base radius meets the dome
  // surface 0.176 below the apex, and the 0.326-high flared profile tops out
  // at domeTop+0.150, where a short plain neck carries it to the finial seat.
  const lotusBaseY = domeTopY - .176;
  const lotusProfile: Plan[] = [
    [.500, 0], [.512, .018], [.494, .048], [.452, .084], [.392, .122],
    [.322, .158], [.245, .193], [.168, .228], [.104, .262], [.058, .296], [.030, .326],
  ];
  const lotusCurve = new THREE.CatmullRomCurve3(
    lotusProfile.map(([r, h]) => new THREE.Vector3(r, h, 0)),
    false,
    'centripetal',
  );
  const lotusSteps = 24;
  const lotusSamples = lotusCurve.getPoints(lotusSteps);
  const petalsAround = 28;
  const columnsPerPetal = 8;
  const petalCols = petalsAround * columnsPerPetal;
  const petalPositions: number[] = [];
  const petalIndices: number[] = [];
  for (let ti = 0; ti <= lotusSteps; ti++) {
    const sample = lotusSamples[ti];
    const envelope = Math.pow(Math.sin(Math.PI * ti / lotusSteps), .62);
    for (let ai = 0; ai < petalCols; ai++) {
      const theta = ai * TAU / petalCols;
      const phase = ((theta * petalsAround / TAU) % 1) - .5;
      const ridge = Math.pow(Math.max(0, Math.cos(Math.PI * phase)), 1.25);
      const radius = sample.x + ridge * envelope * .027;
      petalPositions.push(
        Math.sin(theta) * radius,
        lotusBaseY + sample.y,
        Math.cos(theta) * radius,
      );
    }
  }
  for (let ti = 0; ti < lotusSteps; ti++) {
    for (let ai = 0; ai < petalCols; ai++) {
      const a = ti * petalCols + ai;
      const b = ti * petalCols + ((ai + 1) % petalCols);
      const c = a + petalCols;
      const d = b + petalCols;
      petalIndices.push(a, b, c, b, d, c);
    }
  }
  const petalGeometry = new THREE.BufferGeometry();
  petalGeometry.setAttribute('position', new THREE.Float32BufferAttribute(petalPositions, 3));
  petalGeometry.setIndex(petalIndices);
  petalGeometry.computeVertexNormals();
  const lotus: THREE.BufferGeometry[] = [
    lathe(lotusProfile, 0, lotusBaseY, 0, 96),
    lathe([[.072, 0], [.064, .05], [.056, .10], [.048, .15], [.045, .156], [.006, .156]], 0, domeTopY + .148, 0, 24),
    petalGeometry,
  ];
  for (let i = 0; i < 28; i++) {
    const a = i * TAU / 28;
    lotus.push(sphere(.019, Math.sin(a) * .502, lotusBaseY + .016, Math.cos(a) * .502, 10, 6));
    for (let k = 1; k < lotusSteps; k++) {
      const p0 = lotusSamples[k - 1];
      const p1 = lotusSamples[k];
      const r0 = p0.x + .0030;
      const r1 = p1.x + .0030;
      lotusFlutes.push(bar(
        [Math.sin(a) * r0, lotusBaseY + p0.y, Math.cos(a) * r0],
        [Math.sin(a) * r1, lotusBaseY + p1.y, Math.cos(a) * r1],
        .0064,
        .0052,
      ));
    }
  }
  mark(bunch(ctx, brightMarble, lotus, 'crown', [0, 1.12, 0]), 'c10-lotus-collar');
  mark(bunch(ctx, drumBandInlay, lotusFlutes, 'crown', [0, 1.12, 0], 'recess'), 'c10-lotus-flutes');
  const finialBaseY = domeTopY + .30;
  const goldH = top - finialBaseY;
  mark(bunch(
    ctx,
    goldBronze,
    [
      lathe([
        [.014, 0], [.060, .004], [.086, .02], [.078, .055], [.050, .085],
        [.048, .13], [.078, .18], [.114, .25], [.119, .31], [.096, .37],
        [.060, .41], [.042, .46], [.072, .48], [.076, .51], [.056, .535],
      ].map(([r, y]) => [r * .68, y * goldH] as Plan), 0, finialBaseY, 0, 32),
      sphere(.048, 0, finialBaseY + goldH * .605, 0, 16, 12),
      sphere(.033, 0, finialBaseY + goldH * .755, 0, 14, 10),
      cylinder(.014, .019, goldH * .14, 0, finialBaseY + goldH * .825, 0, 12),
      sphere(.021, 0, finialBaseY + goldH * .925, 0, 12, 8),
      new THREE.TorusGeometry(.058, .010, 8, 22, Math.PI * 1.25)
        .rotateZ(-Math.PI * 1.125)
        .translate(0, top - .036, 0),
      cylinder(.0045, .0045, goldH * .24, 0, finialBaseY + goldH * .72, 0, 10),
    ],
    'crown',
    [0, 1.56, 0],
    'accent',
  ), 'c10-finial-and-crescent');

  // 4. Four Open Octagonal Chhatris (8 slender columns + overhanging Chhajja eaves + onion cupolas + finials).
  const cupolaProfile: Plan[] = new THREE.CatmullRomCurve3(
    [
      [.78, 0], [.90, .04], [.98, .12], [1.0, .24], [.995, .36],
      [.955, .48], [.88, .60], [.76, .72], [.60, .83], [.42, .92],
      [.25, .975], [.10, .998], [.012, 1.0],
    ].map(([r, h]) => new THREE.Vector3(r, h, 0)),
    false,
    'centripetal',
  ).getPoints(32).map((p) => [
    Math.max(.005, p.x),
    THREE.MathUtils.clamp(p.y, 0, 1),
  ] as Plan);
  const roofPaving: THREE.BufferGeometry[] = [];
  for (const x of [-1.12, 1.12]) {
    for (const z of [-1.12, 1.12]) {
      roofPaving.push(box(.88, .012, .88, x, roofY + .034, z));
      const fitChhatri = (part: THREE.BufferGeometry) =>
        part.translate(0, -roofY, 0).scale(1, .86, 1).translate(0, roofY, 0);
      const cupolaR = .290;
      const cupolaH = .560;
      const cupolaBaseY = roofY + .700;
      const chhatri: THREE.BufferGeometry[] = [
        cylinder(0.36, 0.345, 0.08, x, roofY, z, 16),
        // Projecting chhajja, eight jambs and arch spandrels each cast their own shadows.
        cylinder(0.400, 0.340, .040, x, roofY + .638, z, 8),
        cylinder(0.314, 0.330, .040, x, roofY + .678, z, 32),
        // Lotus seat + short drum neck closed onto the eave and overlapping the cupola foot.
        new THREE.TorusGeometry(.320, .0075, 8, 32).rotateX(Math.PI / 2).translate(x, roofY + .716, z),
        cylinder(.324, .252, .030, x, roofY + .714, z, 32),
        lathe(
          cupolaProfile.map(([r, h]) => [r * cupolaR, h * cupolaH]),
          x,
          cupolaBaseY,
          z,
          72,
        ),
        lathe([
          [.020, 0], [.060, .010], [.050, .022], [.028, .034], [.008, .043],
        ], x, cupolaBaseY + cupolaH - .020, z, 24),
      ];
      for (let k = 0; k < 14; k++) {
        const angle = k * TAU / 14;
        chhatri.push(new THREE.SphereGeometry(.032, 8, 6)
          .scale(1.05, 1.55, .45)
          .rotateX(.72)
          .translate(0, .018, cupolaR)
          .rotateY(angle)
          .translate(x, cupolaBaseY, z));
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        const cx = x + Math.sin(a) * .250;
        const cz = z + Math.cos(a) * .250;
        chhatri.push(
          cylinder(.019, .016, .575, cx, roofY + .060, cz, 16),
          cylinder(.024, .018, .014, cx, roofY + .620, cz, 16),
        );
        const opening = pointedArch(.164, .420, roofY + .190);
        const frame: Plan[] = [[-.0925, roofY + .150], [.0925, roofY + .150], [.0925, roofY + .632], [-.0925, roofY + .632]];
        chhatri.push(frameWithHole(frame, opening, .030)
          .translate(0, 0, .231).rotateY(a + Math.PI / 8).translate(x, 0, z));
      }
      const chhatriMesh = bunch(ctx, brightMarble, chhatri.map(fitChhatri), 'crown', [x * .18, .83, z * .18]);
      mark(chhatriMesh, `c08-roof-chhatri-${x}-${z}`);
      if (chhatriMesh) {
        chhatriMesh.userData = { ...chhatriMesh.userData, columnCount: 8, archCount: 8 };
      }
      // Bulb-and-crescent finial on the chhatri cupola (2009/2011 photos).
      const finial = bunch(
        ctx,
        goldBronze,
        [
          fitChhatri(cylinder(.004, .006, .090, x, roofY + 1.215, z, 10)),
          fitChhatri(lathe([[.007, 0], [.015, .014], [.021, .038], [.018, .064], [.011, .090], [.008, .108], [.016, .118], [.012, .132], [.006, .140]],
            x, roofY + 1.228, z, 18)),
          fitChhatri(sphere(.016, x, roofY + 1.380, z, 14, 10)),
          fitChhatri(cylinder(.007, .005, .036, x, roofY + 1.398, z, 10)),
          fitChhatri(sphere(.011, x, roofY + 1.442, z, 12, 8)),
          fitChhatri(cylinder(.004, .003, .052, x, roofY + 1.450, z, 8)),
          fitChhatri(new THREE.TorusGeometry(.016, .0044, 6, 16, Math.PI * 1.25)
            .rotateZ(-Math.PI * 1.125).translate(x, roofY + 1.525, z)),
        ],
        'crown',
        [x * .18, .83, z * .18],
        'accent',
      );
      mark(finial, `c08-chhatri-finial-${x}-${z}`);
      if (finial) finial.userData = { ...finial.userData, bulbCount: 2 };
    }
  }
  for (const sign of [-1, 1]) {
    roofPaving.push(
      box(2 * ch + .12, .012, .11, 0, roofY + .034, sign * (hw - .10)),
      box(.11, .012, 2 * ch + .12, sign * (hw - .10), roofY + .034, 0),
    );
  }
  mark(bunch(ctx, sandstone, roofPaving, 'structure', [0, .35, 0]), 'c08-roof-sandstone-paving');

  // A02's 1965 maximum axis displacement (21.65 cm) over the 137 ft tower
  // height gives atan(0.2165 / 41.7576) ≈ 0.29°. This is an order-of-magnitude
  // estimate, not a survey angle; direction remains deferred (taj-mahal:48),
  // so the existing outward sign is kept only as a provisional convention.
  const minaretHeight = 137 * .3048 * unit;
  const minaretScale = minaretHeight / 3.33;
  const minaretLean = THREE.MathUtils.degToRad(0.29);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = sx * 44.4 * unit;
      const mz = sz * 44.4 * unit;
      const placeMinaret = (g: THREE.BufferGeometry) =>
        g.scale(1, minaretScale, 1)
          .rotateZ(-sx * minaretLean * Math.SQRT1_2)
          .rotateX(sz * minaretLean * Math.SQRT1_2)
          .translate(mx, baseY, mz);

      const segs: THREE.BufferGeometry[] = [
        placeMinaret(cylinder(.196, .218, .124, 0, 0, 0, 8)),
      ];
      const stoneJoints: THREE.BufferGeometry[] = [];
      const levels = [.124, .965, 1.796, 2.625];
      const diameters = [.325, .296, .272, .246];
      for (let i = 0; i < 3; i++) {
        const height = levels[i + 1] - levels[i];
        segs.push(placeMinaret(cylinder(diameters[i + 1] / 2, diameters[i] / 2, height, 0, levels[i], 0, 48)));
        for (let j = 1; j < 17; j++) {
          const t = j / 17;
          const ringR = THREE.MathUtils.lerp(diameters[i], diameters[i + 1], t) / 2;
          stoneJoints.push(placeMinaret(lathe([[ringR + .001, 0], [ringR + .001, .002]],
            0, levels[i] + height * t, 0, 48)));
        }
      }
      for (const [bi, by] of levels.slice(1).entries()) {
        const br = .217 - bi * .013;
        segs.push(
          placeMinaret(cylinder(br * .67, br, .077, 0, by - .073, 0, 40)),
          placeMinaret(lathe([[br * .95, 0], [br, 0], [br, .039], [br * .95, .039], [br * .95, 0]], 0, by, 0, 40)),
        );
        for (let i = 0; i < 18; i++) {
          segs.push(placeMinaret(box(.022, .048, .031, 0, by - .053, br * .81).rotateY(i * TAU / 18)));
        }
      }
      // 8-column open Chhatri crown atop each minaret
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        const cx = Math.sin(a) * .118;
        const cz = Math.cos(a) * .118;
        segs.push(
          placeMinaret(cylinder(.0120, .0110, .012, cx, 2.620, cz, 20)),
          placeMinaret(cylinder(.0105, .0090, .236, cx, 2.632, cz, 20)),
          placeMinaret(cylinder(.0155, .0110, .010, cx, 2.866, cz, 20)),
        );
        const win = pointedArch(.066, .100, 2.754);
        const surround: Plan[] = [[-.047, 2.742], [.047, 2.742], [.047, 2.862], [-.047, 2.862]];
        segs.push(placeMinaret(frameWithHole(surround, win, .014).translate(0, 0, .109).rotateY(a + Math.PI / 8)));
      }
      segs.push(
        placeMinaret(cylinder(0.188, 0.15, 0.016, 0, 2.876, 0, 16)),
        placeMinaret(
          lathe(
            bulbShape.map(([r, h]) => [r * .158, h * .230]),
            0,
            2.892,
            0,
            28,
          ),
        ),
        // White lotus / kalash pedestal crowns the stone body; the gilded
        // finial then starts higher. This keeps the full tower at 41.76 m
        // while the stone body itself reads at the correct height.
        placeMinaret(
          lathe([[.042, 0], [.056, .010], [.048, .022], [.032, .034], [.016, .042], [.008, .046]],
            0, 3.098, 0, 20),
        ),
      );
      for (let k = 0; k < 12; k++) {
        segs.push(placeMinaret(new THREE.SphereGeometry(.020, 8, 6)
          .scale(.62, 1.15, .40)
          .rotateX(.30)
          .translate(0, .012, .050)
          .rotateY(k * TAU / 12)
          .translate(0, 3.104, 0)));
      }
      const minaretMesh = bunch(ctx, brightMarble, segs, 'structure', [sx * .52, .32, sz * .52]);
      mark(minaretMesh, `c09-minaret-${sx}-${sz}`);
      if (minaretMesh) {
        minaretMesh.userData = {
          ...minaretMesh.userData,
          segmentCount: 3,
          balconyCount: 3,
          balconyHeights: levels.slice(1).map((level) => baseY + level * minaretScale),
          leanDegrees: 0.29,
        };
      }
      mark(bunch(ctx, marble, stoneJoints, 'structure', [sx * .52, .32, sz * .52]), `c09-shaft-seams-${sx}-${sz}`);
      // Gilded kalash finial on the minaret chhatri; total remains 137 ft.
      const finial = bunch(
        ctx,
        goldBronze,
        [
          placeMinaret(cylinder(.0025, .0040, .040, 0, 3.138, 0, 8)),
          placeMinaret(lathe([[.0035, 0], [.0075, .010], [.0105, .026], [.008, .044], [.005, .060], [.009, .072], [.0065, .086], [.0035, .100], [.007, .108], [.004, .118]],
            0, 3.172, 0, 18)),
          placeMinaret(sphere(.0075, 0, 3.295, 0, 10, 8)),
          placeMinaret(cylinder(.003, .002, .018, 0, 3.304, 0, 8)),
          placeMinaret(new THREE.TorusGeometry(.0115, .0032, 6, 14, Math.PI * 1.25)
            .rotateZ(-Math.PI * 1.125).translate(0, 3.306, 0)),
          placeMinaret(cylinder(.0035, .0012, .024, 0, 3.306, 0, 10)),
        ],
        'structure',
        [sx * 0.52, 0.32, sz * 0.52],
        'accent',
      );
      mark(finial, `c09-minaret-finial-${sx}-${sz}`);
      if (finial) finial.userData = { ...finial.userData, bulbCount: 2 };
    }
  }
}

export function buildGizaPyramid(ctx: ArchitectureBuilderContext) {
  const shells = [0xa48765, 0xaf9473, 0xb59b78, 0xa38a6d, 0xaf9779].map((color) => stone(ctx, color, .92, 0, 'masonry'));
  const turaCasing = stone(ctx, 0xe0d6c2, 0.72, 0.0, 'masonry');
  const pavementStone = stone(ctx, 0xcdc0a8, 0.9, 0.0, 'masonry');
  const desertPlateau = stone(ctx, 0xb09470, 0.95, 0.0, 'sandstone');
  const innerLimestone = stone(ctx, 0xb0987e, 0.90, 0.0, 'masonry');
  const granite = stone(ctx, 0x7e6862, 0.72, 0.0, 'masonry');
  const erosionShadow = stone(ctx, 0x9f896a, 0.97, 0.0, 'sandstone');
  const caveDark = stone(ctx, 0x3a3026, 0.98, 0.0, 'masonry');
  const chamberGlow = ctx.registerNightGlow(stone(ctx, 0x524035, 0.84, 0.0, 'masonry'), 0xf0ad69, 0.52, 0);
  const unit = 3.89 / 138.5;
  const datum = .075;
  const fullCourses = 201;
  const courseTop = [0, ...petrieNorthEastCourseTopsInches].map((inches) => datum + inches * .0254 * unit);
  const casingEdges = [230.329, 230.407, 230.384, 230.334];
  const azimuth = THREE.MathUtils.degToRad(-3.9 / 60);
  const summitX = 11.9 * unit / 2;
  const summitZ = 11.7 * unit / 2;
  const summitY = courseTop[fullCourses];
  const attach = (object: THREE.Object3D | undefined, part: string) => {
    if (object) object.name = `giza-pyramid:${part}`;
  };
  const entranceX = -7.29 * unit;
  const breachX = 4.25 * unit;
  const slope = Math.tan(THREE.MathUtils.degToRad(51 + 52 / 60));
  // Kawae's 2016–17 drone survey of the summit (Ritsumeikan 2025): the
  // exposed 201st course is not a plane. Only the outer row of backing
  // stones behaves like a level frame; the interior steps up and down like
  // coarse LEGO blocks, with the 202nd course surviving as scattered stones.
  // A shallow recess below the frame lets the uneven interior read from above.
  const summitRecess = .011;
  // Course numbers are 1-based below: the 104th course lies about 80 m above
  // the pavement and carries the corner notch, roughly 18 ft wide on each
  // face and 20 ft high (Brier 2009; Yasumuro et al. 2013; Kawae 2025).
  // Rows 101..109 are courses 102..110 (≈78.5–84.6 m).
  const notchFirstRow = 101;
  const notchLastRow = 109;
  const notchWidth = 5.49 * unit;
  const notchWidthAt = (row: number) => notchWidth + (variation(row * 73 + 17) - .5) * .018;
  const recess = (row: number) => {
    if (row >= 16 && row <= 27) {
      const widths = [.058, .074, .092, .110, .117, .114, .101, .093, .079, .070, .055, .039];
      return { center: entranceX, half: widths[row - 16], depth: .245 };
    }
    if (row >= 5 && row <= 9) {
      return { center: breachX, half: [.047, .054, .045, .039, .019][row - 5], depth: .233 };
    }
    return undefined;
  };

  // The rock apron sits about 0.4 m below the surviving Tura pavement: the
  // north-base photo shows the paved foot standing above the sand with a
  // visible curb edge (Bodsworth, casing-bodsworth.jpg).
  const apronTop = datum - .012;
  attach(bunch(ctx, desertPlateau, [
    footprint(
      [
        [-3.72, -3.55],
        [3.65, -3.6],
        [3.88, -2.92],
        [3.92, 3.12],
        [3.35, 3.62],
        [-3.68, 3.55],
      ],
      0,
      apronTop,
    ),
  ], 'foundation'), 'c01-desert-apron');
  const platformHalf = 231.202 * unit / 2;
  attach(bunch(ctx, innerLimestone, [
    box(2 * platformHalf, .030, 2 * platformHalf, 0, datum - .021, 0).rotateY(azimuth),
  ], 'foundation'), 'c01-cut-platform');

  // Surviving Tura slabs around the platform edge, plus two to three rows of
  // paving in front of the north face where the Bodsworth photo shows them.
  const slabGap = .0014;
  const slabDepth = .022;
  const slabThickness = .012;
  const edgeSlabs: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const longSide = side % 2 === 0;
    const length = longSide ? 2 * platformHalf : 2 * (platformHalf - slabDepth);
    const pieces = longSide ? 52 : 46;
    const piece = (length - (pieces - 1) * slabGap) / pieces;
    for (let i = 0; i < pieces; i++) {
      const seed = 9109 + side * 977 + i * 37;
      edgeSlabs.push(
        box(piece, slabThickness, slabDepth, -length / 2 + piece / 2 + i * (piece + slabGap),
          datum - slabThickness / 2 + (variation(seed) - .5) * .0014,
          platformHalf - slabDepth / 2).rotateY(angle + azimuth),
      );
    }
  }
  attach(bunch(ctx, pavementStone, edgeSlabs, 'foundation'), 'c01-platform-edge-slabs');

  const northPavement: THREE.BufferGeometry[] = [];
  const pavementFromX = -2.15;
  const pavementToX = 1.28;
  const pavementOuterZ = platformHalf + .135;
  let pavementZ = platformHalf + .0015;
  for (let row = 0; row < 3 && pavementZ < pavementOuterZ - .012; row++) {
    const depth = Math.min(.042 + variation(row * 509 + 31) * .030, pavementOuterZ - pavementZ);
    let pavementX = pavementFromX;
    let col = 0;
    while (pavementX < pavementToX - .02) {
      const seed = 6101 + row * 271 + col * 53;
      const width = Math.min(.048 + variation(seed) * .072, pavementToX - pavementX);
      northPavement.push(
        box(width - slabGap, slabThickness, depth - slabGap,
          pavementX + width / 2,
          datum - slabThickness / 2 + (variation(seed + 9) - .5) * .0012,
          pavementZ + depth / 2).rotateY(azimuth),
      );
      pavementX += width;
      col++;
    }
    pavementZ += depth;
  }
  attach(bunch(ctx, pavementStone, northPavement, 'foundation'), 'c01-north-pavement');

  // Casing footprint narrows to the observed core platform. The mid-face
  // hollow and the uneven exposed blocks are interpolated between the anchors.
  const coreBlocks: THREE.BufferGeometry[] = [];
  const spanAt = (y: number, side: number) => {
    const half = casingEdges[side] * unit / 2;
    const summit = side % 2 === 0 ? summitZ : summitX;
    const theoreticalTop = half - (summitY - datum) / slope;
    return half - (y - datum) / slope - THREE.MathUtils.lerp(.022, theoreticalTop - summit, (y - datum) / (summitY - datum));
  };
  // Queen's Chamber (A01 §40–42): its centreline is 287 in east of the N–S axis,
  // its roof ridge is on the E–W mid-plane, its gable apex is 1080.1 in above
  // the pavement, and the floor is 1080.1 − 245.1 = 835 in above the pavement.
  // (Petrie's 852.6 in in §40 is the gallery-door passage floor, not the chamber.)
  const queenX = -7.29 * unit;
  // Petrie p.66: "205.85 wide, and 226.47 long, 184.47 high on N. and S. walls,
  // and 245.1 high to the top of the roof ridge on E. and W. walls." Width is
  // the N–S dimension (z), length the E–W dimension (x); the roof slope angles
  // 30°10′–30°48′ only close with run=205.85/2 in.
  const queenHalfWidth = 5.23 * unit / 2;   // N–S half width (205.85 in)
  const queenHalfLength = 5.75 * unit / 2;  // E–W half length (226.47 in)
  const queenFloorY = datum + 21.21 * unit;
  const queenWallY = datum + 25.90 * unit;
  const queenApexY = datum + 27.43 * unit;
  const queenWallT = .012;
  const queenCutX0 = queenX - queenHalfLength - queenWallT;
  const queenCutX1 = queenX + queenHalfLength + queenWallT;
  const queenCutZ0 = -queenHalfWidth - queenWallT;
  const queenCutZ1 = queenHalfWidth + queenWallT;
  const queenCutY0 = queenFloorY - queenWallT;
  const queenCutY1 = queenApexY + queenWallT;
  for (let row = 0; row < fullCourses; row++) {
    const y = courseTop[row];
    const h = courseTop[row + 1] - y;
    const isSummitCourse = row === fullCourses - 1;
    // 11.9 × 11.7 m is the surviving top platform measured by Kawae's drone
    // survey. Trim the last course to that outline instead of letting the
    // wider base of a vertical block overhang it.
    const x = spanAt(isSummitCourse ? courseTop[row + 1] : y, 1);
    const z = spanAt(isSummitCourse ? courseTop[row + 1] : y, 0);
    const inset = Math.min(.115, x * .52);
    const opening = recess(row);
    const coreZ = z - (opening ? opening.depth + .016 : inset);
    const fullCoreZ = z - inset;
    const left = -z + inset;
    const solidH = h + .0006 - (isSummitCourse ? summitRecess : 0);
    const xMin = -(x - inset);
    const xMax = x - inset;
    // Cut the empty Queen's Chamber volume out of the solid core (rows 23–31)
    // so the interior local-extra views can see the rebuilt c07 room shell.
    const breachOpening = row >= 5 && row <= 9 ? opening : undefined;
    if (breachOpening) {
      const leftEnd = breachOpening.center - breachOpening.half + .025;
      const rightStart = breachOpening.center + breachOpening.half - .025;
      const cy = y + solidH / 2;
      for (const part of [
        box(leftEnd + x + .01, solidH, fullCoreZ - left, (-(x + .01) + leftEnd) / 2, cy, (left + fullCoreZ) / 2),
        box(x + .01 - rightStart, solidH, fullCoreZ - left, (rightStart + x + .01) / 2, cy, (left + fullCoreZ) / 2),
        box(rightStart - leftEnd, solidH, coreZ - left, (leftEnd + rightStart) / 2, cy, (left + coreZ) / 2),
      ]) coreBlocks.push(part.rotateY(azimuth));
    } else if (y + solidH > queenCutY0 && y < queenCutY1
      && queenCutX0 > xMin && queenCutX1 < xMax
      && queenCutZ0 > left && queenCutZ1 < coreZ) {
      const cy = y + solidH / 2;
      const cutParts = [
        box(queenCutX0 - xMin, solidH, coreZ - left, (xMin + queenCutX0) / 2, cy, (left + coreZ) / 2),
        box(xMax - queenCutX1, solidH, coreZ - left, (queenCutX1 + xMax) / 2, cy, (left + coreZ) / 2),
        box(queenCutX1 - queenCutX0, solidH, queenCutZ0 - left, (queenCutX0 + queenCutX1) / 2, cy, (left + queenCutZ0) / 2),
        box(queenCutX1 - queenCutX0, solidH, coreZ - queenCutZ1, (queenCutX0 + queenCutX1) / 2, cy, (queenCutZ1 + coreZ) / 2),
      ];
      for (const part of cutParts) coreBlocks.push(part.rotateY(azimuth));
    } else {
      coreBlocks.push(box(2 * (x - inset), solidH, coreZ - left, 0, y + solidH / 2,
        (left + coreZ) / 2).rotateY(azimuth));
    }
  }
  attach(bunch(ctx, shells[0], coreBlocks, 'foundation', [0, -2.6, 0]), 'c02-stepped-core');

  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const stoneCourses: THREE.BufferGeometry[][] = shells.map(() => []);
    const courseShadows: THREE.BufferGeometry[] = [];
    for (let row = 0; row < fullCourses; row++) {
      const y = courseTop[row];
      const nextY = courseTop[row + 1];
      const h = nextY - y;
      const usableH = h - (row === fullCourses - 1 ? summitRecess : 0);
      const span = spanAt(row === fullCourses - 1 ? nextY : y, side);
      const blockDepth = Math.min(.142, span * .64);
      const edge = spanAt(row === fullCourses - 1 ? nextY : y, (side + 1) % 4)
        - (side % 2 === 0 ? 0 : blockDepth * .85);
      const opening = side === 0 ? recess(row) : undefined;
      let runs = opening ? [[-edge, opening.center - opening.half], [opening.center + opening.half, edge]] : [[-edge, edge]];
      // The 18 ft × 18 ft × 20 ft notch at the north-east edge (north face 0,
      // east face 3) removes the corner of these ten courses. The exposed
      // core block behind supplies the notch back; its irregular edge comes
      // from the course seed, not a perfectly square cut.
      if ((side === 0 || side === 3) && row >= notchFirstRow && row <= notchLastRow) {
        const cut = notchWidthAt(row);
        runs = side === 0 ? [[-edge + cut, edge]] : [[-edge, edge - cut]];
      }
      // AERA 13.2 (p. 11) stresses that the stripped monument no longer has
      // true corners; the north-east ground photos show chipped, ragged
      // ridges rather than ruled edges. Cut a short end segment off the outer
      // north/south layer on selected courses so the silhouette reads as
      // broken stone. The NE ridge close to the measured notch is left intact.
      if (row > 1) {
        const chipSeed = row * 733 + side * 149;
        // Keep the measured NE corner intact beside the 18 ft notch so the
        // 102–110 course ranges still bound the cut.
        const protectStart = side === 0 && row >= 95 && row <= 120;
        const protectEnd = side === 3 && row >= 95 && row <= 120;
        const rate = side % 2 === 0 ? .24 : .20;
        if (!protectStart && variation(chipSeed) < rate) {
          runs[0][0] += .008 + variation(chipSeed + 7) * .030;
        }
        if (!protectEnd && variation(chipSeed + 3) < rate) {
          runs[runs.length - 1][1] -= .008 + variation(chipSeed + 11) * .030;
        }
      }
      // The exposed core is coursed, not a smooth plane. Leave narrow,
      // discontinuous shelves at the top of selected courses so the stepped
      // masonry remains readable at both aerial and facade distance.
      for (const [start, end] of runs) {
        let x = start;
        let n = 0;
        while (x < end - .003) {
          const seed = row * 383 + n * 31 + side * 9157;
          const step = row < 32 ? .062 : .102;
          const length = Math.min(end - x, step + variation(seed) * .085);
          const joint = Math.min(length * .27, .0021 + variation(seed + 19) * .0015);
          const middle = x + length / 2;
          // Weathering is coherent across a course: the stepped core should
          // read as continuous ledges, with only small block-to-block relief.
          const courseWeathering = row > 118
            ? (variation(row * 619 + side * 173) - .48) * Math.min(.012, h * .72)
            : 0;
          const blockWeathering = (variation(seed + 37) - .5) * Math.min(.002, h * .14);
          const erosion = blockWeathering + courseWeathering;
          const hollow = .023 * (1 - Math.min(1, Math.abs(middle / edge)));
          const tone = Math.floor(variation(seed + 81) * shells.length);
          const block = box(length - joint, usableH - .0008, blockDepth, middle, y + usableH / 2,
            span - blockDepth / 2 - hollow + erosion);
          if (row < 32) {
            const pos = block.getAttribute('position');
            for (let k = 0; k < pos.count; k++) {
              const p = pos.getX(k);
              const q = pos.getY(k);
              const r = pos.getZ(k);
              pos.setXYZ(k, p + (variation(p * 901 + q * 350 + r * 472) - .5) * joint,
                q + (variation(q * 625 + r * 273) - .5) * h * .09, r);
            }
            block.computeVertexNormals();
          }
          // Each shelf is cut across its own block's actual outer face, so
          // its back is embedded in that masonry unit instead of hovering at
          // a separate nominal slope.
          if (!opening && row > 2 && row % (row < 48 ? 7 : 4) === (side % 3)) {
            const shelfOuter = span - hollow + erosion;
            courseShadows.push(
              box((length - joint) * .68, .0012, .008, middle, y + usableH - .0008, shelfOuter)
                .rotateY(angle + azimuth),
            );
          }
          stoneCourses[tone].push(block.rotateY(angle + azimuth));
          x += length;
          n++;
        }
      }
    }

    const move: Point = [Math.sin(angle) * 1.85, 0.16 + side * 0.14, Math.cos(angle) * 1.85];
    if (side === 0) {
      const chevrons: THREE.BufferGeometry[] = [];
      for (const [index, yOff] of [.548, .612].entries()) {
        for (const sign of [-1, 1]) {
          chevrons.push(
            bar(
              [entranceX + sign * (.067 + index * .012), yOff, spanAt(.58, 0) - .093 - index * .018],
              [entranceX + sign * .0015, yOff + .054, spanAt(.58, 0) - .116 - index * .018],
              .049, .064,
            ),
          );
        }
      }
      // The 2009 north-entrance photo (Tausch) shows the two relieving tiers
      // are broad paired slabs, not four thin strips: the upper pair is a
      // closed triangle and the lower pair only leaves a narrow triangular
      // mouth for the descending passage. Build those four leaves behind the
      // existing edge bars; the bars stay as the slabs' raised arrises/joints.
      const chevronLeaves: THREE.BufferGeometry[] = [];
      for (const [index, yOff] of [.548, .612].entries()) {
        const halfWidth = .067 + index * .012;
        const apexY = yOff + .054;
        const leaf: Plan[] = index === 0
          ? [[0, apexY], [-halfWidth, yOff], [-.020, yOff], [0, yOff + .030]]
          : [[0, apexY], [-halfWidth, yOff], [0, yOff]];
        const leafDepth = .050;
        const z = spanAt(.58, 0) - .093 - index * .018 + .032 - .004 - leafDepth;
        chevronLeaves.push(relief(leaf, leafDepth).translate(entranceX, 0, z));
        chevronLeaves.push(
          relief(leaf.map(([px, py]) => [-px, py] as Plan).reverse(), leafDepth)
            .translate(entranceX, 0, z),
        );
      }
      const casing: THREE.BufferGeometry[] = [];
      const widths = [.055, .071, .086, .069, .041, .083, .066];
      let x = -.59;
      for (const [i, w] of widths.entries()) {
        const h = [.031, .038, .041, .042, .034, .026, .020][i];
        const z = casingEdges[0] * unit / 2;
        // A01 §26: top-edge thickness averages 71±5 in, measured horizontally
        // from the core back to the outer top edge. The inner face is vertical,
        // so bottom thickness = top thickness + h/slope (mean ≈2.73 m here,
        // matching the 108±8 in north-base bottom thickness).
        const outerTop = -z + h / slope;
        const innerBack = outerTop + 1.80 * unit;
        const cross: Plan[] = [[-z, datum], [outerTop, datum + h], [innerBack, datum + h], [innerBack, datum]];
        casing.push(relief(cross, w - .0015).rotateY(Math.PI / 2).translate(x, 0, 0));
        x += w + (i === 4 ? .025 : .0015);
      }
      const entranceWalls: THREE.BufferGeometry[] = [
        box(.161, .051, .191, entranceX, .528, spanAt(.535, 0) - .133),
        box(.043, .102, .127, entranceX - .072, .592, spanAt(.57, 0) - .151),
        box(.038, .114, .129, entranceX + .071, .596, spanAt(.57, 0) - .153),
        box(.023, .046, .154, breachX - .047, .292, spanAt(.292, 0) - .134),
        box(.026, .052, .149, breachX + .044, .295, spanAt(.292, 0) - .135),
      ];
      const voidBacks = [
        box(.165, .153, .019, entranceX, .612, spanAt(.60, 0) - .202),
        box(.10, .12, .018, breachX, .293, spanAt(.293, 0) - .193),
      ];
      attach(bunch(ctx, innerLimestone, chevrons.map((g) => g.rotateY(azimuth)), 'facade', move), 'c04-original-chevron');
      attach(bunch(ctx, innerLimestone, chevronLeaves.map((g) => g.rotateY(azimuth)), 'facade', move), 'c04-chevron-relief-slabs');
      attach(bunch(ctx, turaCasing, casing.map((g) => g.rotateY(azimuth)), 'facade', move), 'c03-casing-survivors');
      attach(bunch(ctx, shells[2], entranceWalls.map((g) => g.rotateY(azimuth)), 'facade', move), 'c04-c05-entrance-jambs');
      attach(bunch(ctx, chamberGlow, voidBacks.map((g) => g.rotateY(azimuth)), 'facade', move, 'recess'), 'c04-c05-recess-backs');
    }
    for (const [i, geometries] of stoneCourses.entries()) {
      attach(bunch(ctx, shells[i], geometries, 'facade', move), `c02-face-${side}-stone-${i}`);
    }
    attach(bunch(ctx, erosionShadow, courseShadows, 'facade', move), `c02-face-${side}-course-shelves`);
  }
  // 201st-course summit: a ring of nearly level backing stones frames an
  // uneven field of surviving blocks. This is deliberately not a flat plate:
  // Kawae's drone model shows distinct heights across the exposed top stones.
  const summitGeometry: THREE.BufferGeometry[] = [];
  const rimWidth = .024;   // ≈0.85 m backing-stone frame
  const rimHeight = .022;
  const rimGap = .0006;
  const rimY = summitY - rimHeight / 2;
  for (const sign of [-1, 1]) {
    const count = 4;
    const w = (2 * summitX - (count - 1) * rimGap) / count;
    for (let i = 0; i < count; i++) {
      summitGeometry.push(
        box(w, rimHeight, rimWidth, -summitX + w / 2 + i * (w + rimGap), rimY,
          sign * (summitZ - rimWidth / 2)).rotateY(azimuth),
      );
    }
    const innerRun = summitZ - rimWidth - rimGap;
    const segment = (2 * innerRun - (count - 1) * rimGap) / count;
    for (let i = 0; i < count; i++) {
      summitGeometry.push(
        box(rimWidth, rimHeight, segment, sign * (summitX - rimWidth / 2), rimY,
          -innerRun + segment / 2 + i * (segment + rimGap)).rotateY(azimuth),
      );
    }
  }
  // Inside the frame the 201st course is no longer level: blocks step up and
  // down, with a few robbed cells exposing the lower bed.
  const summitInnerX = summitX - rimWidth - rimGap;
  const summitInnerZ = summitZ - rimWidth - rimGap;
  // A02/A03 count 86 exposed stones of the 201st course: 16 frame stones plus
  // the whole 10×7 interior field (the earlier 5×5 grid dropped ~17%).
  const summitCols = 10;
  const summitRows = 7;
  const summitGap = .0006;
  const summitCellW = (2 * summitInnerX - (summitCols - 1) * summitGap) / summitCols;
  const summitCellD = (2 * summitInnerZ - (summitRows - 1) * summitGap) / summitRows;
  let summitInteriorBlocks = 0;
  const summitCells: Array<{ x: number; z: number; w: number; d: number; top: number }> = [];
  for (let row = 0; row < summitRows; row++) {
    for (let col = 0; col < summitCols; col++) {
      const seed = 4099 + row * 131 + col * 59;
      const x = -summitInnerX + summitCellW / 2 + col * (summitCellW + summitGap);
      const z = -summitInnerZ + summitCellD / 2 + row * (summitCellD + summitGap);
      const top = summitY - .001 + variation(seed + 13) * .008;
      const bottom = summitY - .013;
      summitGeometry.push(
        box(summitCellW, top - bottom, summitCellD, x, (top + bottom) / 2, z).rotateY(azimuth),
      );
      summitCells.push({ x, z, w: summitCellW, d: summitCellD, top });
      summitInteriorBlocks++;
    }
  }
  // The 202nd course survives only as scattered, uneven blocks (not a grid).
  const residualY = courseTop[202];
  const residualH = residualY - summitY;
  const placedRemnants: Array<[number, number, number, number]> = [];
  let summitRemnants = 0;
  // A02/A03: 18 stones of the 202nd course remain. The tighter footprint lets
  // the same inner field hold all 18 (the previous 0.018–0.042 range stalled at 13).
  for (let attempt = 0; attempt < 700 && summitRemnants < 18; attempt++) {
    const seed = 7001 + attempt * 89;
    const w = .012 + variation(seed) * .016;
    const d = .012 + variation(seed + 3) * .016;
    const x = (variation(seed + 5) - .5) * 2 * (summitInnerX - w / 2 - .004);
    const z = (variation(seed + 7) - .5) * 2 * (summitInnerZ - d / 2 - .004);
    if (placedRemnants.some(([px, pz, pw, pd]) =>
      Math.abs(px - x) < (pw + w) / 2 + .003 && Math.abs(pz - z) < (pd + d) / 2 + .003)) continue;
    const h = residualH * (.34 + variation(seed + 11) * .66);
    let supportTop = -Infinity;
    for (const cell of summitCells) {
      if (Math.abs(cell.x - x) < (cell.w + w) / 2 && Math.abs(cell.z - z) < (cell.d + d) / 2) {
        supportTop = Math.max(supportTop, cell.top);
      }
    }
    const base = Number.isFinite(supportTop) ? supportTop - .0008 : summitY - .006;
    summitGeometry.push(box(w, h, d, x, base + h / 2, z).rotateY(azimuth));
    placedRemnants.push([x, z, w, d]);
    summitRemnants++;
  }
  const summitMesh = bunch(ctx, shells[2], summitGeometry, 'crown', [0, .65, 0]);
  attach(summitMesh, 'c12-summit-platform-and-remnants');
  if (summitMesh) {
    summitMesh.userData = {
      ...summitMesh.userData,
      summitCourse: 201,
      remnantCourse: 202,
      summitInteriorBlocks,
      summitRemnants,
      summitFrameWidthMetres: rimWidth / unit,
      summitTopMetres: (summitY - datum) / unit,
    };
  }

  // At the back of the north-east notch a crevice about 18 in wide and 5 ft
  // high opens into the rough L-shaped cave (Brier 2009). Model it as a dark
  // mouth on the exposed face of the 104th-course core block.
  const notchMidY = (courseTop[notchFirstRow] + courseTop[notchLastRow + 1]) / 2;
  const notchCoreInset = Math.min(.115, spanAt(notchMidY, 1) * .52);
  const notchCoreZ = spanAt(notchMidY, 0) - notchCoreInset;
  // The back wall left inside the cut is the strip between the core corner
  // (spanAt − inset) and the cut edge (spanAt − notchWidth): put the mouth in it.
  const notchMouthX = -spanAt(notchMidY, 1) + notchCoreInset + (notchWidth - notchCoreInset) / 2;
  attach(bunch(ctx, caveDark, [
    box(.013, .042, .002, notchMouthX, notchMidY + .004,
      notchCoreZ + .0012).rotateY(azimuth),
  ], 'facade', [0, .16, 1.85]), 'c14-ne-corner-cave-mouth');
  // The crevice is a passage through roughly three irregular stone layers,
  // not a dark sticker. Add the broken-core reveals around the mouth so the
  // aperture has thickness and reads as a real hole from oblique angles
  // (Brier 2009; Kawae 2025).
  const caveMouthW = .013;
  const caveMouthH = .042;
  const caveMouthY = notchMidY + .004;
  const caveRevealDepth = .020;
  const caveRevealWidth = .0024;
  const caveRevealZ = notchCoreZ + .0012 + caveRevealDepth / 2;
  const caveReveals = [
    box(caveRevealWidth, caveMouthH + caveRevealWidth * 2, caveRevealDepth,
      notchMouthX - caveMouthW / 2 - caveRevealWidth / 2, caveMouthY, caveRevealZ),
    box(caveRevealWidth, caveMouthH + caveRevealWidth * 2, caveRevealDepth,
      notchMouthX + caveMouthW / 2 + caveRevealWidth / 2, caveMouthY, caveRevealZ),
    box(caveMouthW + caveRevealWidth * 2, caveRevealWidth, caveRevealDepth,
      notchMouthX, caveMouthY + caveMouthH / 2 + caveRevealWidth / 2, caveRevealZ),
    box(caveMouthW + caveRevealWidth * 2, caveRevealWidth, caveRevealDepth,
      notchMouthX, caveMouthY - caveMouthH / 2 - caveRevealWidth / 2, caveRevealZ),
  ];
  const caveRevealMesh = bunch(
    ctx, shells[0], caveReveals.map((g) => g.rotateY(azimuth)), 'facade', [0, .16, 1.85],
  );
  attach(caveRevealMesh, 'c14-ne-cave-mouth-reveals');
  if (caveRevealMesh) {
    caveRevealMesh.userData = { ...caveRevealMesh.userData, caveMouthRevealDepth: caveRevealDepth };
  }

  // Brier found the floor of the 18 ft notch "quite uneven" with surviving
  // pavement blocks. Keep eight uneven remnants of the robbed 102nd-course
  // bed on the exposed L-shaped floor around the core corner, instead of the
  // single flat plane left by the cut.
  const notchFloor = courseTop[notchFirstRow];
  const notchFloorEdge = spanAt(notchFloor, 0);
  const notchFloorCut = notchWidthAt(notchFirstRow);
  const notchFloorCore = notchFloorEdge - notchCoreInset;
  const notchFloorStones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const seed = 8111 + i * 47;
    const w = .024 + variation(seed) * .014;
    const d = .026 + variation(seed + 5) * .022;
    const x = -notchFloorEdge + notchFloorCut * (i + .5) / 4 + (variation(seed + 3) - .5) * .012;
    const z = (notchFloorCore + notchFloorEdge) / 2 + (variation(seed + 9) - .5) * .05;
    const h = .006 + variation(seed + 13) * .020;
    notchFloorStones.push(box(w, h, d, x, notchFloor + h / 2, z).rotateY(azimuth));
    const seed2 = 8211 + i * 53;
    const w2 = .026 + variation(seed2 + 5) * .022;
    const d2 = .024 + variation(seed2) * .014;
    const z2 = notchFloorEdge - notchFloorCut * (i + .5) / 4 + (variation(seed2 + 3) - .5) * .012;
    const x2 = -(notchFloorCore + notchFloorEdge) / 2 + (variation(seed2 + 9) - .5) * .05;
    const h2 = .006 + variation(seed2 + 13) * .020;
    notchFloorStones.push(box(w2, h2, d2, x2, notchFloor + h2 / 2, z2).rotateY(azimuth));
  }
  const notchFloorMesh = bunch(ctx, shells[0], notchFloorStones, 'facade', [0, .16, 1.85]);
  attach(notchFloorMesh, 'c15-ne-notch-floor-remnants');
  if (notchFloorMesh) {
    notchFloorMesh.userData = { ...notchFloorMesh.userData, notchFloorRemnants: notchFloorStones.length };
  }

  // Authentic Interior Passage & Chamber System (revealed when Explode slider opens the 4 faces!).
  const internalStone: THREE.BufferGeometry[] = [];
  // Descending Passage -> Subterranean Chamber
  internalStone.push(
    bar([entranceX, .54, 2.70], [entranceX, .08, .22], .10, .11),
    box(0.46, 0.16, 0.32, 0.05, 0.09, -0.02),
    // Ascending Passage -> Horizontal Passage (Queen's Chamber is rebuilt below)
    bar([entranceX, .36, 1.56], [entranceX, .78, .72], .10, .11),
    bar([entranceX, .78, .72], [.06, .78, -.02], .09, .09),
    // Tall corbelled Grand Gallery rising from (0.2, 0.78, 0.72) to Antechamber (0.14, 1.38, -0.18)
    // 4 slender angled "star/air shafts" radiating from King's and Queen's chambers
    bar([-0.16, 1.46, -0.28], [-0.16, 2.42, 1.28], 0.032, 0.032),
    bar([-0.16, 1.46, -0.28], [-0.16, 2.52, -1.35], 0.032, 0.032),
    bar([0.04, 0.88, -0.10], [0.04, 1.72, 1.15], 0.026, 0.026),
    bar([0.04, 0.88, -0.10], [0.04, 1.72, -1.25], 0.026, 0.026),
  );
  for (let i = 0; i < 7; i++) {
    const halfWidth = .086 - i * .008;
    const p = i * .039;
    for (const side of [-1, 1]) {
      internalStone.push(bar([entranceX + side * halfWidth, .81 + p, .72],
        [entranceX + side * halfWidth, 1.39 + p, -.18], .026, .048));
    }
  }
  attach(bunch(ctx, innerLimestone, internalStone, 'structure', [0, .36, 0]), 'c06-c08-schematic-passages');

  // Queen's Chamber (A01 §40–42): rebuild the old schematic box at the measured
  // position, 7.29 m east of the N–S axis, with its ridge on z=0. The core rows
  // around it are cut empty above; the thin room shell supplies the walls/roof.
  const queenFloor = box(
    queenHalfLength * 2, queenWallT, queenHalfWidth * 2,
    queenX, queenFloorY - queenWallT / 2, 0,
  );
  attach(bunch(ctx, innerLimestone, [queenFloor], 'structure', [0, .36, 0]), 'c07-queens-chamber-floor');
  const queenWallH = queenWallY - queenFloorY;
  const queenShell: THREE.BufferGeometry[] = [
    box(queenHalfLength * 2, queenWallH, queenWallT, queenX, queenFloorY + queenWallH / 2,
      queenHalfWidth + queenWallT / 2),
    box(queenHalfLength * 2, queenWallH, queenWallT, queenX, queenFloorY + queenWallH / 2,
      -queenHalfWidth - queenWallT / 2),
    box(queenWallT, queenWallH, queenHalfWidth * 2, queenX + queenHalfLength + queenWallT / 2,
      queenFloorY + queenWallH / 2, 0),
    box(queenWallT, queenWallH, queenHalfWidth * 2, queenX - queenHalfLength - queenWallT / 2,
      queenFloorY + queenWallH / 2, 0),
  ];
  // East and west gable ends: the ridge runs E–W (x) on the mid-plane z=0 at
  // 27.43 m; the eaves sit on the N and S walls at 25.90 m (A01 §41: 245.1 in
  // above the floor at the E/W walls, 184.47 in on the N/S walls).
  const queenGable: Plan[] = [
    [-queenHalfWidth, queenWallY],
    [queenHalfWidth, queenWallY],
    [0, queenApexY],
  ];
  const roofAngle = Math.atan2(queenApexY - queenWallY, queenHalfWidth);
  const roofLength = Math.hypot(queenHalfWidth, queenApexY - queenWallY);
  const roofMidY = (queenWallY + queenApexY) / 2;
  for (const side of [-1, 1]) {
    queenShell.push(
      relief(queenGable, queenWallT).rotateY(Math.PI / 2)
        .translate(side < 0 ? queenX - queenHalfLength - queenWallT : queenX + queenHalfLength, 0, 0),
    );
    const theta = side * roofAngle;
    const midZ = side * queenHalfWidth / 2;
    // Put the top face on the eave–ridge line, with thickness below it.
    queenShell.push(
      box(queenHalfLength * 2, queenWallT, roofLength, 0, 0, 0)
        .rotateX(theta)
        .translate(queenX, roofMidY - Math.cos(theta) * queenWallT / 2,
          midZ - Math.sin(theta) * queenWallT / 2),
    );
  }
  attach(bunch(ctx, innerLimestone, queenShell, 'structure', [0, .36, 0]), 'c07-queens-chamber');

  // King's Chamber (red Aswan granite) + 5 Granite Relieving Chambers + pitched limestone gable cap!
  const kingsGranite: THREE.BufferGeometry[] = [
    box(0.84, 0.06, 0.42, -0.18, 1.34, -0.30),
    box(0.84, 0.30, 0.06, -0.18, 1.52, -0.48),
    box(0.06, 0.30, 0.40, -0.57, 1.52, -0.30),
    box(0.06, 0.30, 0.40, 0.21, 1.52, -0.30),
    box(0.84, 0.055, 0.42, -0.18, 1.68, -0.30),
  ];
  // 5 stacked granite relieving beams + pitched gable roof
  for (let i = 0; i < 5; i++) {
    kingsGranite.push(box(0.84 - i * 0.04, 0.042, 0.40, -0.18, 1.76 + i * 0.072, -0.30));
  }
  kingsGranite.push(
    bar([-0.54, 2.10, -0.30], [-0.18, 2.34, -0.30], 0.08, 0.42),
    bar([0.18, 2.10, -0.30], [-0.18, 2.34, -0.30], 0.08, 0.42),
  );
  bunch(ctx, granite, kingsGranite, 'structure', [0, 0.36, 0]);
  // Granite sarcophagus inside King's Chamber
  bunch(
    ctx,
    chamberGlow,
    [box(0.24, 0.11, 0.10, -0.40, 1.42, -0.30)],
    'structure',
    [0, 0.36, 0],
    'recess',
  );
}

function ellipseRing(
  rx: number,
  rz: number,
  width: number,
  a0: number,
  a1: number,
  y: number,
  height: number,
) {
  const count = Math.max(8, Math.ceil(Math.abs(a1 - a0) * 18));
  const trace = (r: number, s: number, reverse: boolean): Plan[] =>
    Array.from({ length: count + 1 }, (_, i) => {
      const a = THREE.MathUtils.lerp(a0, a1, reverse ? (count - i) / count : i / count);
      return [r * Math.cos(a), s * Math.sin(a)];
    });
  return footprint([...trace(rx, rz, false), ...trace(rx - width, rz - width, true)], y, height);
}

// The Colosseum uses Roman semicircular arches. Bricked-up, restored and small
// attic openings had been drawn with pointed profiles; keep one local outline
// helper so every non-arcade opening follows the same Roman geometry.
function colosseumRoundArch(width: number, height: number, base: number, x = 0): Plan[] {
  const radius = width / 2;
  const spring = base + Math.max(0, height - radius);
  const outline: Plan[] = [[x - radius, base], [x - radius, spring]];
  for (let i = 0; i <= 12; i++) {
    const angle = Math.PI - (i / 12) * Math.PI;
    outline.push([x + Math.cos(angle) * radius, spring + Math.sin(angle) * radius]);
  }
  outline.push([x + radius, base]);
  return outline;
}

export function buildColosseum(ctx: ArchitectureBuilderContext) {
  const travertine = [0xc9ae8b, 0xd4ba96, 0xbc9d7c, 0xc3a685].map((color) => stone(ctx, color, 0.86, 0.0, 'masonry'));
  const brick = stone(ctx, 0x9b6e55, 0.89, 0.0, 'masonry');
  const darkBrick = stone(ctx, 0x7a5440, 0.91, 0.0, 'masonry');
  const floor = stone(ctx, 0x9d8a73, 0.93, 0.0, 'sandstone');
  const timber = stone(ctx, 0xb89c78, 0.80, 0.0, 'timber');
  const patchStone = stone(ctx, 0xd6b991, .85, 0, 'masonry');
  const masonryShadow = stone(ctx, 0x8a755e, .92, 0, 'masonry');
  // A05 p.8: the attic intercolumniations that have no window carry bronze
  // clipea. A single bronze shader keeps the new disc + rim on the PBR path.
  const bronze = stone(ctx, 0x8a7346, .48, .72, 'bronze');

  const unit = 3.94 / 94.5;
  const rx = 3.94;
  const rz = 78 * unit;
  const bays = 80;
  const dTheta = TAU / bays;
  const levelHeights = [10.45, 11.65, 11.65, 14.75].map((h) => h * unit);
  const outerStart = 44;
  const outerEnd = 76;
  const datum = .055;
  // A05 p.8: the second wall sits 5.80 m inside the outer wall's inner face;
  // the third wall is 4.50 m further in. The model already has the outer and
  // second rings (0.42 apart, 0.17 deep). Insert the missing third ring so
  // the radial walls are cut into three sections by two annular corridors.
  const thirdRingInset = .42 + .17 / 2 + 4.5 * unit + .17 / 2;
  const attach = (mesh: THREE.Object3D | undefined, name: string) => {
    if (mesh) mesh.name = `colosseum:${name}`;
  };
  const annotate = (mesh: THREE.Object3D | undefined, data: Record<string, unknown>) => {
    if (mesh) mesh.userData = { ...mesh.userData, ...data };
    return mesh;
  };

  attach(bunch(ctx, floor, [cylinder(1, 1, .032, 0, 0, 0, 128).scale(rx + .15, 1, rz + .15)], 'foundation'), 'c01-ground');
  attach(bunch(ctx, travertine[1], [
    ellipseRing(rx + .045, rz + .045, .130, 0, TAU, .032, .013),
    ellipseRing(rx + .022, rz + .022, .110, 0, TAU, .045, .010),
  ], 'foundation'), 'c01-crepidoma-steps');
  const newPaving: THREE.BufferGeometry[] = [];
  const pierBases: THREE.BufferGeometry[] = [];
  let newPavingBays = 0;
  for (let i = outerEnd + 1; i < outerStart + bays; i++) {
    const a = i * dTheta;
    newPavingBays++;
    newPaving.push(ellipseRing(rx + .015, rz + .015, .48, a + .0012, a + dTheta - .0012, .032, .009));
    const tangent = Math.atan2(-rz * Math.cos(a), -rx * Math.sin(a));
    for (const offset of [.09, .30]) {
      pierBases.push(box(.12, .028, .085, 0, .055, 0).rotateY(tangent)
        .translate((rx - offset) * Math.cos(a), 0, (rz - offset) * Math.sin(a)));
    }
  }
  attach(annotate(bunch(ctx, patchStone, newPaving, 'foundation'), {
    bays: newPavingBays,
    kind: '2026-southern-ambulatory-paving',
  }), 'c13-southern-2026-travertine-paving');
  attach(annotate(bunch(ctx, patchStone, pierBases, 'foundation'), {
    rowsPerBay: 2,
    pierFootprints: newPavingBays * 2,
  }), 'c13-southern-2026-pier-footprints');

  // Travertine cippi (boundary bollards) stand in the plaza outside the
  // southern steps, as seen in the 2023 photograph of the Stern buttress.
  const cippi: THREE.BufferGeometry[] = [];
  const cippiCount = 12;
  for (let k = 0; k < cippiCount; k++) {
    const a = THREE.MathUtils.degToRad(16 + (148 * k) / (cippiCount - 1));
    cippi.push(lathe([[.026, 0], [.026, .048], [.024, .066], [.018, .078], [.009, .084], [.0005, .086]],
      (rx + .10) * Math.cos(a), .032, (rz + .10) * Math.sin(a), 10));
  }
  attach(annotate(bunch(ctx, travertine[2], cippi, 'foundation'), {
    count: cippiCount,
    arcDegrees: [16, 164],
  }), 'c01-travertine-cippi');

  // Helper to build a single arched travertine bay cleanly (solid spandrel + voussoirs + engaged half-column).
  const addArchedRing = (
    ringRx: number,
    ringRz: number,
    ringDepth: number,
    tier: number,
    y: number,
    h: number,
    bayPredicate: (i: number) => boolean,
    withAttic: boolean,
    explodeY: number,
    nameSuffix = '',
  ) => {
    const batches: THREE.BufferGeometry[][] = travertine.map(() => []);
    const masonry: THREE.BufferGeometry[] = [];
    const stonework: THREE.BufferGeometry[] = [];
    const attachmentRecesses: THREE.BufferGeometry[] = [];
    const filled: THREE.BufferGeometry[] = [];
    const dentils: THREE.BufferGeometry[] = [];
    const corbels: THREE.BufferGeometry[] = [];
    const clipea: THREE.BufferGeometry[] = [];
    let includedBays = 0;
    let windowBays = 0;
    let blankBays = 0;

    for (let i = 0; i < bays; i++) {
      if (!bayPredicate(i)) continue;
      includedBays++;
      const a = (i + 0.5) * dTheta;
      const x = ringRx * Math.cos(a);
      const z = ringRz * Math.sin(a);
      const tx = -ringRx * Math.sin(a);
      const tz = ringRz * Math.cos(a);
      const width = Math.hypot(tx, tz) * dTheta * 1.015;
      const yaw = Math.atan2(-tz, tx);
      const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, y, z);

      if (withAttic && tier === 3) {
        // Properly tall 4th-story solid Corinthian pilaster attic with alternating windows, shields & velarium corbels!
        const outerRect: Plan[] = [
          [-width / 2, 0],
          [width / 2, 0],
          [width / 2, h - 0.03],
          [-width / 2, h - 0.03],
        ];
        if (i % 2 === 0) {
          windowBays++;
          masonry.push(
            place(
              frameWithHole(
                outerRect,
                [
                  [-width * 0.22, h * 0.24],
                  [-width * 0.22, h * 0.54],
                  [width * 0.22, h * 0.54],
                  [width * 0.22, h * 0.24],
                ],
                ringDepth,
              ).translate(0, 0, -ringDepth / 2),
            ),
          );
        } else {
          blankBays++;
          masonry.push(place(relief(outerRect, ringDepth).translate(0, 0, -ringDepth / 2)));
          // A05 p.8 and n.6: the remaining intercolumniations above the
          // windows held bronze clipea. No measured diameter survives, so
          // use the width of the alternating window as a schematic disc.
          const shieldRadius = width * .22;
          const shieldY = h * .39;
          const shieldZ = -ringDepth * .5 - .004;
          clipea.push(place(new THREE.CylinderGeometry(shieldRadius, shieldRadius, .006, 24)
            .rotateX(Math.PI / 2).translate(0, shieldY, shieldZ)));
          clipea.push(place(new THREE.TorusGeometry(shieldRadius * 1.03, .003, 6, 24)
            .translate(0, shieldY, shieldZ - .004)));
        }
        batches[i % travertine.length].push(
          place(box(0.05, h - 0.05, 0.045, -width * 0.46, h * 0.48, -ringDepth * 0.52)),
          place(box(.062, .027, .052, -width * .46, h - .064, -ringDepth * .52)),
        );
        masonry.push(place(box(width + .012, .036, ringDepth + .029, 0, h - .034, 0)));
        masonry.push(place(box(width + .012, .018, ringDepth + .068, 0, h - .009, 0)));
        for (const cx of [-0.28, 0, 0.28]) {
          const x0 = cx * width;
          for (const sign of [-1, 1]) {
            corbels.push(place(box(.007, .026, .048, x0 + sign * .011, h * .786, -ringDepth * .60)));
            corbels.push(place(box(.015, .026, .008, x0, h * .786, -ringDepth * .60 + sign * .021)));
          }
          corbels.push(place(box(.029, .014, .046, x0, h * .756, -ringDepth * .58)));
        }
        // Deep tie holes and weathered pockets continue across the attic
        // storey as they do over the three arcaded tiers.
        for (let k = 0; k < 3; k++) {
          const hx = (variation(i * 173 + k * 59 + 7) - .5) * width * .66;
          const holeWidth = .007 + .004 * variation(i * 43 + k * 17 + 3);
          const holeY = [.10, .68, .86][k] * h;
          attachmentRecesses.push(place(box(holeWidth, .011, .0022, hx, holeY, -ringDepth * .5 - .0016)));
        }
        continue;
      }

      const archR = width * 0.31;
      // Platner & Ashby (1929, pp.7-8) record uniform clear heights for the
      // three arcades: 7.05 m, 6.45 m and 6.40 m, against storeys of
      // 10.45 m, 11.65 m and 11.65 m. Keep the opening crown at that
      // measured height instead of springing the arch at a fixed 54% of
      // the storey, which made tiers 2-3 about two metres too tall.
      const archClearHeights = [7.05, 6.45, 6.40];
      const archSpring = archClearHeights[tier] * unit - archR;
      if (withAttic && i >= outerEnd - 1) {
        filled.push(place(relief(colosseumRoundArch(archR * 2.03, archSpring + archR * 1.04, 0), .113)
          .translate(0, 0, -ringDepth * .38)));
      }
      const pier = (width - 2 * archR) / 2;
      masonry.push(
        place(box(pier + 0.008, archSpring, ringDepth, (-width + pier) / 2, archSpring / 2, 0)),
        place(box(pier + 0.008, archSpring, ringDepth, (width - pier) / 2, archSpring / 2, 0)),
      );
      // Solid spandrel above semicircular arch
      const spandrel: Plan[] = [
        [-width / 2, archSpring],
        [-width / 2, h - 0.024],
        [width / 2, h - 0.024],
        [width / 2, archSpring],
      ];
      for (let k = 0; k <= 12; k++) {
        const p = (k * Math.PI) / 12;
        spandrel.push([Math.cos(p) * archR, archSpring + Math.sin(p) * archR]);
      }
      masonry.push(place(relief(spandrel, ringDepth).translate(0, 0, -ringDepth / 2)));
      masonry.push(place(box(width + .010, .023, ringDepth + .043, 0, h - .028, 0)));
      masonry.push(place(box(width + .010, .018, ringDepth + .062, 0, h - .009, 0)));
      if (withAttic) {
        // Dentil course tucked beneath the projecting cornice of the three
        // arcaded storeys, visible on close views of the surviving north ring.
        for (let d = 0; d < 7; d++) {
          const dx = ((d + .5) / 7 - .5) * width * .84;
          dentils.push(place(box(.014, .015, .038, dx, h - .0455, -ringDepth * .63)));
        }
      }
      if (!withAttic) continue;
      const px = -width * .46;
      const zoomZ = -ringDepth * .52;
      batches[(i + tier) % travertine.length].push(
        place(cylinder(.022, .025, h - .092, px, .034, zoomZ, 16)),
        place(box(.061, .015, .055, px, .025, zoomZ)),
        place(lathe([[.022, 0], [.027, .005], [.031, .012], [.032, .024]], px, h - .061, zoomZ, 18)),
        place(box(.063, .013, .059, px, h - .023, zoomZ)),
      );
      if (tier === 1) {
        for (const sign of [-1, 1]) {
          stonework.push(place(cylinder(.014, .014, .011, 0, 0, 0, 12)
            .rotateX(Math.PI / 2).translate(px + sign * .024, h - .045, zoomZ - .026)));
        }
      }
      if (tier === 2) {
        for (const sign of [-1, 1]) {
          stonework.push(place(relief([[0, 0], [sign * .014, .020], [sign * .022, .028],
            [sign * .006, .023]], .005).translate(px, h - .076, zoomZ - .027)));
        }
      }
      const archOuterR = archR + .023;
      for (let k = 0; k < 11; k++) {
        const a0 = k * Math.PI / 11 + .014;
        const a1 = (k + 1) * Math.PI / 11 - .014;
        const ring: Plan[] = [];
        for (const [r, begin, end] of [[archR, a0, a1], [archOuterR, a1, a0]]) {
          for (let j = 0; j <= 2; j++) {
            const p = THREE.MathUtils.lerp(begin, end, j / 2);
            ring.push([r * Math.cos(p), archSpring + r * Math.sin(p)]);
          }
        }
        stonework.push(place(relief(ring, .015).translate(0, 0, -ringDepth / 2 - .009)));
      }
      for (let k = 0; k < 3; k++) {
        const x0 = (k % 2 ? 1 : -1) * (archR + .018 + variation(i * 101 + k * 71 + tier) * .033);
        const atY = .075 + .086 * k + variation(i * 61 + k * 19) * .028;
        const side = .010 + variation(k * 74 + i * 37) * .009;
        attachmentRecesses.push(place(box(side, side * .75, .0018, x0, atY, -ringDepth / 2 - .0014)));
      }
    }
    const move: Point = [0, explodeY, 0];
    const ring = withAttic ? 'outer' : 'inner';
    attach(annotate(bunch(ctx, travertine[0], masonry, 'structure', move), {
      tier: tier + 1,
      bayCount: includedBays,
      archProfile: 'semicircular',
      ...(withAttic && tier < 3 ? { columnOrder: ['Doric', 'Ionic', 'Corinthian'][tier] } : {}),
      ...(withAttic && tier === 3 ? { windowBays, blankBays, windowShieldRhythm: 2 } : {}),
    }), `c02-${ring}-tier-${tier + 1}${nameSuffix}`);
    for (const [k, pieces] of batches.entries()) attach(bunch(ctx, travertine[k], pieces, 'structure', move),
      `c02-${ring}-order-${tier + 1}-${k}${nameSuffix}`);
    attach(bunch(ctx, travertine[1], stonework, 'facade', move), `c04-${ring}-dressed-stone-${tier + 1}${nameSuffix}`);
    attach(bunch(ctx, brick, filled, 'structure', move), `c06-stern-infilled-bays-${tier + 1}${nameSuffix}`);
    if (dentils.length) attach(annotate(bunch(ctx, travertine[1], dentils, 'facade', move), {
      dentilsPerBay: 7,
      bayCount: includedBays,
    }), `c04-${ring}-dentil-course-${tier + 1}${nameSuffix}`);
    if (corbels.length) attach(annotate(bunch(ctx, travertine[1], corbels, 'facade', move), {
      corbelGroupsPerBay: 3,
      bayCount: includedBays,
    }), `c04-${ring}-velarium-corbels-${tier + 1}${nameSuffix}`);
    if (clipea.length) attach(annotate(bunch(ctx, bronze, clipea, 'facade', move), {
      clipeaCount: blankBays,
      windowBays,
      blankBays,
    }), `c03-outer-clipea${nameSuffix}`);
    const sockets = bunch(ctx, masonryShadow, attachmentRecesses, 'facade', move, 'recess');
    if (sockets) {
      sockets.castShadow = false;
      attach(sockets, `c02-tie-hole-marks-${tier + 1}${nameSuffix}`);
    }
  };

  // The surviving presentation follows the park's count including the unnumbered portal.
  const atticSurvivalFactors = [1, .96, .88, .78];
  const atticBand = (i: number) => {
    if (i === outerStart || i === outerEnd) return 0;
    const phase = ((i - outerStart) * 5) % 23;
    if (phase < 11) return 0;
    if (phase < 16) return 1;
    if (phase < 20) return 2;
    return 3;
  };
  for (let tier = 0, y = datum; tier < 4; y += levelHeights[tier++]) {
    if (tier === 3) {
      for (const [band, factor] of atticSurvivalFactors.entries()) {
        addArchedRing(
          rx,
          rz,
          0.19,
          tier,
          y,
          levelHeights[tier] * factor,
          (i) => i >= outerStart && i <= outerEnd && atticBand(i) === band,
          true,
          0.14 + tier * 0.58,
          `-broken-${band + 1}`,
        );
      }
    } else {
      addArchedRing(
        rx,
        rz,
        0.19,
        tier,
        y,
        levelHeights[tier],
        (i) => i >= outerStart && i <= outerEnd,
        true,
        0.14 + tier * 0.58,
      );
    }
  }

  // Iconic Valadier (West end, bay 40) & Stern (East end, bay 70) massive triangular brick buttresses propping up the cut edges!
  const buttresses: THREE.BufferGeometry[] = [];
  const westRestoration: THREE.BufferGeometry[] = [];
  const blockedArches: THREE.BufferGeometry[] = [];
  const sternPlaque: THREE.BufferGeometry[] = [];
  const sternInscription: THREE.BufferGeometry[] = [];
  const totalWallH = levelHeights.reduce((s, v) => s + v, 0);
  const atticStone: THREE.BufferGeometry[] = [];
  const atticBrick: THREE.BufferGeometry[] = [];
  for (let i = outerStart; i <= outerEnd; i++) {
    const a = (i + .5) * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const y = datum + totalWallH
      - levelHeights[3] * (1 - atticSurvivalFactors[atticBand(i)]);
    const notch = variation(i * 47 + 11);
    if (notch < .13) continue;
    const segments = 2 + (i % 2);
    for (let segment = 0; segment < segments; segment++) {
      if (variation(i * 193 + segment * 67) < .12) continue;
      const local = (segment + .5) / segments - .5;
      const segmentWidth = width / segments * (.78 + .18 * variation(i * 89 + segment));
      const height = (.018 + .075 * variation(i * 131 + segment * 29)) * (1 - Math.abs(local) * .35);
      const geometry = box(segmentWidth, height, .172 + .025 * variation(i * 311 + segment),
        local * width, y - height / 2 - .001, 0).rotateY(yaw).translate(x, 0, z);
      (variation(i * 233 + segment * 41) > .68 ? atticBrick : atticStone).push(geometry);
    }
  }
  attach(bunch(ctx, travertine[3], atticStone, 'facade', [0, .72, 0]), 'c12-outer-attic-broken-crown');
  attach(bunch(ctx, brick, atticBrick, 'facade', [0, .72, 0]), 'c12-outer-attic-exposed-brick-crown');
  for (const [bayEdge, dirSign] of [
    [outerStart, -1],
    [outerEnd + 1, 1],
  ] as const) {
    const a = bayEdge * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const yaw = Math.atan2(-tz, tx);
    const oriented = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    if (dirSign > 0) {
      const wedge: Plan[] = [[-.025, datum], [.47, datum], [.41, .37], [.40, .66], [.33, .66],
        [.31, 1.12], [.20, 1.19], [.19, 1.73], [.066, datum + totalWallH * .96], [-.025, datum + totalWallH * .96]];
      buttresses.push(oriented(relief(wedge, .25).translate(0, 0, -.104)));
      for (let tier = 0, y = datum; tier < 3; y += levelHeights[tier++]) {
        blockedArches.push(oriented(relief(colosseumRoundArch(.138, levelHeights[tier] * .72, y, -.128), .07)
          .translate(0, 0, -.083)));
      }
      // Pius VII's restoration plaque (PIVS VII P M ANNO VII) on the brick
      // face of the Stern buttress, with its three lines of lettering.
      const plaqueX = .135;
      const plaqueY = datum + totalWallH * .52;
      sternPlaque.push(oriented(box(.088, .104, .022, plaqueX, plaqueY, -.113)));
      const inscriptionWidths = [.056, .032, .046];
      for (let line = 0; line < inscriptionWidths.length; line++) {
        sternInscription.push(oriented(box(inscriptionWidths[line], .0065, .0024,
          plaqueX, plaqueY + .030 - line * .029, -.1262)));
      }
      continue;
    }
    for (let tier = 0, y = datum; tier < 4; y += levelHeights[tier++]) {
      const count = [3, 2, 1, 0][tier];
      const h = levelHeights[tier];
      for (let i = 0; i < count; i++) {
        const start = -(i + 1) * .202;
        const end = -.202 * i;
        const pane: Plan[] = [[start, y], [end + .007, y], [end + .007, y + h], [start, y + h]];
        const hole = colosseumRoundArch(.123, h * .71, y + .014, (start + end) / 2);
        westRestoration.push(oriented(frameWithHole(pane, hole, .207).translate(0, 0, -.098)));
        westRestoration.push(oriented(box(.210, .019, .256, (start + end) / 2, y + h - .014, 0)));
      }
    }
    const slope: Plan[] = [[-.630, datum], [-.025, datum], [-.025, datum + totalWallH * .92], [-.115, datum + totalWallH * .85]];
    buttresses.push(oriented(relief(slope, .099).translate(0, 0, .091)));
  }
  attach(bunch(ctx, brick, buttresses, 'structure', [0, .72, 0]), 'c06-end-buttresses');
  attach(annotate(bunch(ctx, brick, blockedArches, 'structure', [0, .72, 0]), {
    archProfile: 'semicircular',
  }), 'c06-stern-blocked-arches');
  attach(annotate(bunch(ctx, patchStone, westRestoration, 'structure', [0, .72, 0]), {
    archProfile: 'semicircular',
  }), 'c06-valadier-receding-arches');
  attach(annotate(bunch(ctx, patchStone, sternPlaque, 'structure', [0, .72, 0]), {
    inscription: 'PIVS VII P M ANNO VII',
    inscriptionLines: 3,
  }), 'c06-stern-restoration-plaque');
  attach(annotate(bunch(ctx, masonryShadow, sternInscription, 'structure', [0, .72, 0], 'recess'), {
    inscriptionLines: 3,
  }), 'c06-stern-restoration-inscription');

  // The exposed ring survives at different heights along the south.
  const innerHeight = (i: number) => {
    if (i >= 42) return 3;
    // Two low gaps expose the cavea and the surviving recession of the
    // southern outer wall instead of an unnaturally continuous second tier.
    if ((i >= 7 && i <= 12) || (i >= 28 && i <= 34)) return 1;
    return 2;
  };
  for (let tier = 0, y = datum; tier < 3; y += levelHeights[tier++]) {
    addArchedRing(
      rx - 0.42,
      rz - 0.42,
      0.17,
      tier,
      y,
      levelHeights[tier],
      (i) => tier < innerHeight(i),
      false,
      0.10 + tier * 0.45,
    );
    addArchedRing(
      rx - thirdRingInset,
      rz - thirdRingInset,
      0.17,
      tier,
      y,
      levelHeights[tier],
      (i) => tier < innerHeight(i),
      false,
      0.10 + tier * 0.45,
      '-third-ring',
    );
    // Ambulatory gallery floor slab between outer wall and inner ring along the surviving North arc
    attach(annotate(bunch(
      ctx,
      travertine[2],
      [ellipseRing(rx - 0.08, rz - 0.08, 0.38, outerStart * dTheta, (outerEnd + 1) * dTheta, y + levelHeights[tier] - 0.04, 0.045)],
      'structure',
      [0, 0.14 + tier * 0.58, 0],
    ), { tier: tier + 1, arc: 'north' }), `c02-ambulatory-gallery-floor-${tier + 1}`);
  }
  const breakEdges: THREE.BufferGeometry[] = [];
  const southernSpandrels: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 42; i++) {
    const count = innerHeight(i);
    const y = datum + levelHeights.slice(0, count).reduce((a, b) => a + b, 0);
    const a = i * dTheta;
    const angle = Math.atan2(-rz * Math.cos(a), -rx * Math.sin(a));
    const center = a + dTheta / 2;
    const rise = (i >= 6 && i <= 15) || (i >= 24 && i <= 41) ? .30 : .085;
    const width = Math.hypot((rx - .42) * Math.sin(center), (rz - .42) * Math.cos(center)) * dTheta;
    const x = (rx - .42) * Math.cos(center);
    const z = (rz - .42) * Math.sin(center);
    const place = (g: THREE.BufferGeometry) => g.rotateY(angle).translate(x, 0, z);
    if (rise >= .30 && i % 4 === 2) {
      const outer: Plan[] = [[-width / 2, y], [width / 2, y], [width / 2, y + rise], [-width / 2, y + rise]];
      // Break sections keep the full 0.17-unit depth of the inner ring wall
      // (Platner & Ashby 1929 p.8 gives 4.50 m between the second and third
      // walls). A 0.125-deep patch read as a thin sheet at the ragged top.
      southernSpandrels.push(place(frameWithHole(outer, colosseumRoundArch(width * .46, .13, y + .055), .17)
        .translate(0, 0, -.085)));
    } else {
      southernSpandrels.push(place(box(width + .004, rise, .17, 0, y + rise / 2, 0)));
    }
    for (let j = 0; j < 3; j++) {
      const r = .030 + .024 * variation(i * 31 + j * 113);
      breakEdges.push(box(.062 - j * .009, r, .17 - j * .012, 0, y + rise + r / 2 - .008, 0).rotateY(angle)
        .translate((rx - .42) * Math.cos(a + dTheta * (j + .5) / 3), 0,
          (rz - .42) * Math.sin(a + dTheta * (j + .5) / 3)));
    }
  }
  attach(annotate(bunch(ctx, brick, southernSpandrels, 'structure', [0, .55, 0]), {
    archProfile: 'semicircular',
  }), 'c12-south-partial-third-storey');
  attach(bunch(ctx, brick, breakEdges, 'structure', [0, .55, 0]), 'c12-broken-inner-wall-crown');

  const cavea: THREE.BufferGeometry[] = [];
  const radialWalls: THREE.BufferGeometry[] = [];
  const passages: THREE.BufferGeometry[] = [];
  let vomitoriaCount = 0;
  for (let i = 0; i < bays; i++) {
    const a = i * dTheta;
    const lower = (i < 14 || i >= 68) ? 9 : (i >= 40 && i < 68) ? 4 : 2;
    const upper = (i >= 40) ? 7 : (i % 8 <= 3 ? 4 : 1);
    const ends = [lower, upper];
    const inlet = i % 8 === 4;
    for (const [row, limit] of ends.entries()) {
      for (let step = 0; step < limit; step++) {
        if (inlet && step < 4) continue;
        const offset = row ? .46 + step * .055 : step * .044;
        const y = row ? .65 + step * .035 : .26 + step * .035;
        cavea.push(ellipseRing(1.90 + offset, 1.22 + offset, row ? .059 : .048,
          a + .0022, a + dTheta - .0022, y, .035));
      }
    }
    const x0 = 1.92 * Math.cos(a);
    const z0 = 1.26 * Math.sin(a);
    const x1 = (rx - .46) * Math.cos(a);
    const z1 = (rz - .46) * Math.sin(a);
    const y = .35 + .29 * (innerHeight(i) - 1);
    radialWalls.push(bar([x0, .23, z0], [x1, y, z1], .046, .162));
    radialWalls.push(box(.050, .115, .085, 0, .126, 0)
      .rotateY(Math.atan2(-rz * Math.sin(a), rx * Math.cos(a)))
      .translate(x1, 0, z1));
    if (i >= outerStart && i <= outerEnd + 1) {
      // Platner & Ashby (1929, p.8): the radial walls match the 80 ground
      // arcade piers and run through BOTH annular corridors. The outer
      // ambulatory had been an empty ring between the two shells, so carry
      // the radial wall from the inner ring's outer face to the inner face
      // of the surviving outer ring. This gives the arcade openings real
      // corridor depth instead of a single flat facade pierced to the
      // inner ring.
      const ambulatoryTop = datum + levelHeights[0] + levelHeights[1] + levelHeights[2];
      const wallHeight = ambulatoryTop - datum;
      // Measure the gap along the ray through the bay boundary so the box
      // always bridges the inner ring's outer face and the outer ring's
      // inner face on this non-circular plan.
      const edgeLength = Math.hypot(rx * Math.cos(a), rz * Math.sin(a));
      const dx = rx * Math.cos(a) / edgeLength;
      const dz = rz * Math.sin(a) / edgeLength;
      const gapInner = 1 / Math.hypot(dx / (rx - .42), dz / (rz - .42));
      const gapOuter = 1 / Math.hypot(dx / (rx - .19), dz / (rz - .19));
      const gapMid = (gapInner + gapOuter) / 2;
      radialWalls.push(box(.044, wallHeight, gapOuter - gapInner, 0, datum + wallHeight / 2, 0)
        .rotateY(Math.atan2(-dx, -dz))
        .translate(gapMid * dx, 0, gapMid * dz));
    }
    if (inlet) {
      vomitoriaCount++;
      const center = a + dTheta / 2;
      const yaw = Math.atan2(-rz * Math.cos(center), -rx * Math.sin(center));
      const outside: Plan[] = [[-.076, .274], [.076, .274], [.076, .435], [-.076, .435]];
      const lintel = frameWithHole(outside, colosseumRoundArch(.103, .123, .276), .094)
        .rotateY(yaw).translate(2.06 * Math.cos(center), 0, 1.39 * Math.sin(center));
      passages.push(lintel);
    }
  }
  attach(bunch(ctx, travertine[1], cavea, 'structure', [0, .62, 0]), 'c09-fragmentary-cavea-and-east-seats');
  attach(annotate(bunch(ctx, brick, radialWalls, 'structure', [0, .38, 0]), {
    radialAxes: bays,
  }), 'c08-radial-walls');
  attach(annotate(bunch(ctx, brick, passages, 'structure', [0, .38, 0]), {
    vomitoriaCount,
    archProfile: 'semicircular',
  }), 'c10-vomitoria-vaults');

  // The park describes seven corridors on either side of the central spine.
  const hypogeum: THREE.BufferGeometry[] = [];
  const arenaX = 86 * unit / 2;
  const arenaZ = 1.16;
  hypogeum.push(ellipseRing(arenaX + .09, arenaZ + .084, .085, 0, TAU, datum, .248));
  const platformSlots: THREE.BufferGeometry[] = [];
  let crossingWalls = 0;
  for (const sign of [-1, 1]) {
    // Seven parallel corridors on each side of the central spine (14 in all).
    for (let i = 0; i < 7; i++) {
      const z = sign * (.085 + .139 * i);
      const half = arenaX * Math.sqrt(1 - (z / (arenaZ + .04)) ** 2) - .045;
      const openings = [-half + .16, -.50 + (i % 2) * .14, .54 + (i % 2) * .12, half - .11];
      for (let j = 0; j < openings.length - 1; j++) {
        const left = openings[j];
        const right = openings[j + 1] - .075;
        if (right <= left) continue;
        const height = .094 + .053 * variation(71 * i + 39 * j);
        hypogeum.push(box(right - left, height, .031 + .003 * (i % 3), (left + right) / 2, datum + height / 2, z));
      }
      for (const x of openings.slice(1, -1)) {
        crossingWalls++;
        platformSlots.push(box(.049, .091, .115, x, datum + .046, z + .040 * sign));
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (const z of [-.29, .29]) {
      hypogeum.push(box(.27, .108, .044, sign * 1.54, datum + .054, z));
    }
  }
  attach(annotate(bunch(ctx, darkBrick, hypogeum, 'foundation', [0, -.22, 0]), {
    centralSpine: 1,
    sideCorridorsPerSide: 7,
    sideCorridors: 14,
  }), 'c11-axial-and-paired-hypogeum-corridors');
  attach(annotate(bunch(ctx, brick, platformSlots, 'foundation', [0, -.22, 0]), {
    crossingWalls,
  }), 'c11-lift-walls-and-crossings');

  const arenaDeckPts: Plan[] = [];
  const deckArcSteps = 22;
  for (let i = 0; i <= deckArcSteps; i++) {
    const a = THREE.MathUtils.lerp(-Math.acos(.58), Math.acos(.58), i / deckArcSteps);
    arenaDeckPts.push([arenaX * Math.cos(a), arenaZ * Math.sin(a)]);
  }
  attach(annotate(bunch(ctx, timber, [footprint(arenaDeckPts, .263, .042)], 'foundation', [0, -.14, 0]), {
    arenaMainAxisMetres: 86,
    deckSide: 'east',
  }), 'c13-east-modern-arena-deck');
}
