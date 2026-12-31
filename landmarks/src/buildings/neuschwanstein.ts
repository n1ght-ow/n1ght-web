import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, lathe, loftPlans, pbrMat, relief, semicircularArch, shape, sphere,
  stone, type Plan, type Point } from '../engine/architecturalGeometry';

const UNIT = 20;
type Geometry = THREE.BufferGeometry;
type Aperture = [center: number, sill: number, width: number, stem: number, lights?: boolean | 3];

function frameProfile(width: number, top: number, bottom = 0): Plan[] {
  return [[-width / 2, bottom], [width / 2, bottom], [width / 2, top], [-width / 2, top]];
}

export function buildNeuschwanstein(ctx: ArchitectureBuilderContext) {
  const dolomite = stone(ctx, 0x595b52, .97, 0, 'sandstone');
  const shadedStone = stone(ctx, 0x777063, .96, 0, 'sandstone');
  const recessStone = stone(ctx, 0x615a50, .98, 0, 'sandstone');
  const recesses: Geometry[] = [];
  const limestone = stone(ctx, 0xc3b9a5, .83, 0, 'sandstone');
  const trimStone = stone(ctx, 0xeee2cf, .86, 0, 'sandstone');
  const brick = stone(ctx, 0xa75440, .88, 0, 'masonry');
  const paving = stone(ctx, 0xaba18e, .88, 0, 'masonry');
  const slate = pbrMat(ctx, { color: 0x3c444d, roughness: .63, metalness: .09, surface: 'masonry' });
  const sheet = pbrMat(ctx, { color: 0x383f49, roughness: .54, metalness: .28 });
  const iron = stone(ctx, 0x443e36, .64, .55, 'wroughtIron');
  const glass = ctx.registerNightGlow(stone(ctx, 0x4d4e51, .32, .07, 'architecturalGlass'), 0xffc987, .57, 0);
  // The weathered copper dormer scrolls and the tower-tier ashlar bands read
  // separately from the pale limestone plaster of the upper storeys.
  const bronze = pbrMat(ctx, { color: 0x4b4540, roughness: .54, metalness: .3, surface: 'bronze' });
  // The courtyard fronts of the gatehouse are pale yellow limestone while the
  // east, approach-facing front is cased in the only red brick of the castle.
  const agedCopper = pbrMat(ctx, { color: 0x945936, roughness: .54, metalness: .3, surface: 'bronze' });
  const courtyardLimestone = stone(ctx, 0xd8bb9a, .86, 0, 'sandstone');
  const add = (id: string, material: THREE.Material, geometries: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, material, geometries.map(g => g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT)), layer, lift, role);
    if (mesh) mesh.name = 'neuschwanstein:' + id;
    return mesh;
  };

  // Castle grid follows the gate and courtyard wing. The upper Palas turns
  // away from this axis, as surveyed in the site's longitudinal plan.
  const ridge: Plan[] = [[-72, 1], [-69, -13], [-47, -21], [-23, -17], [5, -26], [34, -21],
    [65, -25], [74, -12], [75, 10], [60, 30], [38, 29], [16, 17], [-12, 16], [-38, 17], [-65, 20]];
  const slope: Plan[] = [[-65, 0], [-64, -9], [-46, -16], [-22, -14], [5, -21], [34, -18],
    [63, -20], [67, -10], [66, 10], [59, 23], [36, 22], [15, 14.2], [-12, 14.1], [-39, 11], [-62, 14]];
  const bed = slope.map(([x, z]): Plan => [x * .995, z * .985]);
  const ledge = slope.map(([x, z], i): Plan => [x + Math.sin(i * 2.3) * 2.3, z * (1.12 + .12 * Math.cos(i * 3.8))]);
  const talus = ridge.map(([x, z], i): Plan => [x - Math.cos(i * 2.3) * 2, z * (1.04 + .09 * Math.sin(i * 1.6))]);
  add('c01-pollat-ridge-and-bed', dolomite, [loftPlans(talus, ledge, 0, 5.75), loftPlans(ledge, slope, 5.75, 12.3),
    loftPlans(slope, bed, 12.3, 14.2), footprint(bed, 14.10, .18)], 'foundation', [0, -.32, 0]);

  const masonry: Geometry[] = [];
  const trim: Geometry[] = [];
  const panes: Geometry[] = [];
  const slates: Geometry[] = [];
  const flashings: Geometry[] = [];
  const rails: Geometry[] = [];
  const roofWindows: Geometry[] = [];
  const biforiumProbes: Array<{ center: [number, number, number]; outward: [number, number, number] }> = [];
  let biforiumMullions = 0;
  // Transform a point through the same place() closure a wall uses, so probes
  // and geometry can never drift apart when a block is rotated or translated.
  const placedPoint = (place: (g: Geometry) => Geometry, x: number, y: number, z: number) => {
    const probe = new THREE.BoxGeometry(.002, .002, .002).translate(x, y, z);
    place(probe);
    probe.computeBoundingBox();
    const point = probe.boundingBox!.getCenter(new THREE.Vector3());
    probe.dispose();
    return point;
  };
  const wall = (into: Geometry[], profile: Plan[], apertures: Aperture[], depth: number,
    place: (g: Geometry) => Geometry, open = false) => {
    const large = shape(profile);
    for (const [u, y, width, stem, lights] of apertures) {
      const hole = semicircularArch(width, stem, y, u, 12);
      large.holes.push(shape(hole));
      const outer = semicircularArch(width + .42, stem + .10, y - .13, u, 12);
      const casing = shape(outer);
      casing.holes.push(shape(hole));
      trim.push(place(new THREE.ExtrudeGeometry(casing, { depth: .22, bevelEnabled: false })
        .translate(0, 0, depth - .03)));
      trim.push(place(box(width + .43, .17, .46, u, y - .08, depth - .04)));
      if (!open) panes.push(place(relief(hole, .10).translate(0, 0, .09)));
      if (lights) {
        const count = lights === 3 ? 3 : 2;
        const spacing = width / count;
        const face = depth + .035;
        const arcade = shape(hole);
        for (let k = 0; k < count; k++) {
          const center = u + (k - (count - 1) / 2) * spacing;
          const opening = semicircularArch(spacing - .18, stem - .05, y + .04, center, 8);
          arcade.holes.push(shape(opening));
          if (!open) {
            rails.push(place(box(.048, stem + spacing * .31, .08, center, y + stem * .5, .19)),
              place(box(spacing - .18, .068, .08, center, y + stem * .77, .19)));
          }
        }
        trim.push(place(new THREE.ExtrudeGeometry(arcade, { depth: .32, bevelEnabled: false })
          .translate(0, 0, depth - .34)));
        const column = stem + .08;
        for (let k = 1; k < count; k++) {
          const center = u - width / 2 + k * spacing;
          trim.push(place(cylinder(.115, .105, column, center, y, face, 12)),
            place(box(.36, .18, .36, center, y + .08, face - .05)),
            place(box(.33, .14, .34, center, y + column - .08, face - .05)));
          biforiumMullions++;
        }
        if (count === 2 && biforiumProbes.length < 8) {
          const mid = y + column * .5;
          const center = placedPoint(place, u, mid, face).multiplyScalar(1 / UNIT);
          const ahead = placedPoint(place, u, mid, face + .4).multiplyScalar(1 / UNIT);
          biforiumProbes.push({
            center: center.toArray() as [number, number, number],
            outward: ahead.sub(center).normalize().toArray() as [number, number, number],
          });
        }
      }
    }
    into.push(place(new THREE.ExtrudeGeometry(large, { depth, bevelEnabled: false })));
  };

  const transform = (x: number, z: number, yaw = 0) => (g: Geometry) => g.rotateY(yaw).translate(x, 0, z);
  type DormerTargets = { stone: Geometry[]; glazing: Geometry[]; caps: Geometry[]; bronze: Geometry[] };
  const wingDormerTargets: DormerTargets = { stone: masonry, glazing: roofWindows, caps: slates, bronze: [] };
  const wingRoof = (length: number, width: number, y: number, rise: number, place: (g: Geometry) => Geometry,
    dormers: [number, number] = [0, 0], tileRoof = slates, targets: DormerTargets = wingDormerTargets) => {
    const half = width / 2 + .47;
    const breadth = Math.hypot(half, rise);
    const pitch = Math.atan2(rise, half);
    const full = length + .94;
    for (const sign of [-1, 1]) {
      const angle = sign * pitch;
      tileRoof.push(place(box(full, .22, breadth, 0, 0, 0).rotateX(angle).translate(0, y + rise / 2, sign * half / 2)));
      flashings.push(place(box(full, .25, .22, 0, y - .04, sign * half)));
      const count = dormers[sign < 0 ? 0 : 1];
      for (let i = 0; i < count; i++) {
        const x = ((i + .5) / count - .5) * length * .89;
        const z = sign * half * .72;
        // The photograph shows a dense row of small white stone gablets with
        // aged copper scroll crests, not four undifferentiated roof barns.
        const lower = y + rise * .275;
        const placeDormer = (g: Geometry) => place(g.rotateY(sign < 0 ? Math.PI : 0).translate(x, 0, z));
        const shoulder = lower + 1.32;
        const peak = lower + 2.46;
        const aperture = semicircularArch(1.02, .70, lower + .36, 0, 10);
        const ds = shape([[-.82, lower], [.82, lower], [.82, shoulder - .30], [.72, shoulder],
          [.88, shoulder + .12], [0, peak], [-.88, shoulder + .12], [-.72, shoulder],
          [-.82, shoulder - .30]]);
        ds.holes.push(shape(aperture));
        targets.stone.push(placeDormer(new THREE.ExtrudeGeometry(ds, { depth: .24, bevelEnabled: false })));
        targets.stone.push(placeDormer(box(1.68, .15, .42, 0, lower + .05, .11)));
        targets.glazing.push(placeDormer(relief(aperture, .09)));
        targets.caps.push(placeDormer(relief([[-.98, shoulder + .08], [0, peak + .14], [.98, shoulder + .08],
          [.72, shoulder - .06], [0, peak - .18], [-.72, shoulder - .06]], 1.13).translate(0, 0, -.79)));
        targets.bronze.push(placeDormer(new THREE.TorusGeometry(.225, .052, 6, 14)
          .translate(0, peak - .34, .30)));
        targets.bronze.push(placeDormer(sphere(.10, 0, peak + .02, .27, 8, 6)));
      }
    }
    flashings.push(place(bar([-length / 2 - .48, y + rise + .07, 0], [length / 2 + .48, y + rise + .07, 0], .16)));
  };

  const palas = [{ id: 'throne', x: -53, z: .7, w: 20.8, l: 22.8, yaw: .205, top: 43.7, rise: 12.9,
    lengths: [4, 4, 4, 4, 4], dormers: [4, 3] as [number, number] },
  { id: 'residence', x: -25.6, z: -.85, w: 20.8, l: 33.6, yaw: .01, top: 43.1, rise: 12.1,
    lengths: [6, 6, 6, 6, 6], dormers: [5, 5] as [number, number] }];
  const palasRoofPlanes: Geometry[] = [];
  const palasRoofDormerBodies: Geometry[] = [];
  const palasRoofDormerGlazing: Geometry[] = [];
  const palasRoofDormerHoods: Geometry[] = [];
  const palasRoofDormerCrests: Geometry[] = [];
  const palasDormerInfo: Array<{ block: string; count: number; width: number; peak: number }> = [];
  const palasRidgeCresting: Geometry[] = [];
  const palasRidgeTurrets: Geometry[] = [];
  const palasTurretSlates: Geometry[] = [];
  const palasChimneys: Geometry[] = [];
  const eaveStacks: Geometry[] = [];
  const palasChimneyCaps: Geometry[] = [];
  const palasChimneyFlues: Geometry[] = [];
  const palasChimneyInfo: Array<{ block: string; x: number; z: number; top: number }> = [];
  const palasCorbels: Geometry[] = [];
  const palasFriezeInfo: Array<{ block: string; side: number; count: number }> = [];
  const palasSeams: Geometry[] = [];
  const palasGableKnight: Geometry[] = [];
  const palasGableLion: Geometry[] = [];
  const southWindowGroups = [
    [1, 1, 1, 1, 1, 1], [1, 1, 1, 2, 2, 2], [3, 2, 2, 3, 3, 2],
    [2, 2, 2, 2, 0, 2], [3, 3, 3, 3, 3, 2],
  ];
  for (const { id, x, z, w, l, yaw, top, rise, lengths, dormers } of palas) {
    const place = transform(x, z, yaw);
    const shell: Geometry[] = [];
    for (const sign of [-1, 1]) {
      const panel = (g: Geometry) => place(g.rotateY(sign < 0 ? Math.PI : 0).translate(0, 0, sign * (w / 2 - 1.20)));
      const holes: Aperture[] = [];
      for (const [index, n] of lengths.entries()) {
        const count = sign < 0 && index === 2 && id === 'throne' ? n - 1 : n;
        for (let i = 0; i < count; i++) {
          const u = ((i + .5) / count - .5) * (l - 1.7);
          const southFace = sign > 0 && id === 'residence';
          if (southFace && index === 0 && i === 1) {
            holes.push([u, 16.92, 1.94, 1.93]);
            continue;
          }
          let lights = 1;
          if (index > 0 && (index > 1 || i % 2 === 0)) lights = 2;
          if (index > 1 && (i % 3 === 0 || index === 4)) lights = 3;
          if (southFace) lights = southWindowGroups[index][i];
          if (!lights) continue;
          const width = lights === 3 ? 2.85 : lights === 2 ? 2.1 : 1.24;
          const sill = southFace && index === 4 && i === 4 ? 39.58 : 17.65 + index * 4.85;
          holes.push([u, sill, width, index > 1 ? 1.45 : 1.15, lights === 3 ? 3 : lights === 2]);
        }
        trim.push(place(box(l + .35, .24, .33, 0, 16.87 + index * 4.85, sign * (w / 2 - .04))));
      }
      wall(shell, frameProfile(l, top, 12.3), holes, 1.2, panel);
      shell.push(place(box(l - .3, .79, .83, 0, top - .41, sign * (w / 2 - .31))));
    }
    for (const side of [-1, 1]) {
      const panel = (g: Geometry) => place(g.rotateY(side * Math.PI / 2).translate(side * (l / 2 - 1.27), 0, 0));
      const outline: Plan[] = [[-w / 2, 12.35], [w / 2, 12.35], [w / 2, top], [0, top + rise - .54], [-w / 2, top]];
      const holes: Aperture[] = [];
      if (side < 0 && id === 'throne') {
        for (const s of [-1, 1]) {
          holes.push([s * 7.78, 27.4, 1.14, 1.01], [s * 7.78, 32.1, 2.04, 1.35, true],
            [s * 7.78, 36.5, 2.04, 1.35, true], [s * 5.83, 40.86, 2.54, 1.45, 3]);
        }
        holes.push([0, 44.8, 2.68, 1.22, 3], [0, 40.86, 2.54, 1.45, 3]);
        for (const u of [-7.1, -3.55, 0]) holes.push([u, 21.48, 2.02, 1.32, true]);
        holes.push([3.65, 20.96, 2.36, 2.44]);
        rails.push(panel(relief(semicircularArch(2.36, 2.44, 20.96, 3.65), .15).translate(0, 0, .63)));
        for (const y of [21.39, 22.42, 23.37]) {
          trim.push(panel(box(2.25, .1, .15, 3.65, y, .82)));
        }
        trim.push(panel(box(.12, 3.31, .1, 3.65, 22.61, .8)));
        trim.push(panel(box(3.2, .29, .75, 3.65, 20.78, 1.52)));
        for (const y of [31.85, 36.3]) {
          holes.push([0, y, 3, 1.65, 3]);
        }
      } else if (side > 0 && id === 'residence') {
        for (const y of [23.1, 28.3, 33.3, 38.2]) {
          for (const u of [-5.85, 0, 5.85]) {
            if (y === 38.2 && u === 0) continue;
            if (y === 23.1 && u === 5.85) {
              holes.push([6.55, 23.1, 2.13, 2.36]);
              continue;
            }
            holes.push([u, y, 2.74, 1.42, 3]);
          }
        }
        holes.push([0, 41.98, 3.25, 1.83, 3], [0, 45.96, 3.25, 1.56, 3]);
        trim.push(panel(new THREE.TorusGeometry(.6, .13, 10, 32).translate(0, 49.96, 1.37)));
        recesses.push(panel(new THREE.CircleGeometry(.52, 32).translate(0, 49.96, 1.32)));
      }
      wall(shell, outline, holes, 1.27, panel);
      if (side > 0 && id === 'residence') {
        const door = semicircularArch(2.13, 2.36, 23.1, 6.55);
        const timber = relief(door, .14).translate(0, 0, .53);
        rails.push(panel(timber));
        for (const y of [23.45, 24.46, 25.41]) {
          trim.push(panel(box(2.07, .1, .12, 6.55, y, .68)));
        }
        trim.push(panel(box(.085, 2.97, .11, 6.55, 24.58, .68)));
      }
    }
    // The eastern and western walls meet in a shallow oblique return.
    // Recess the full floor plates behind the exterior apertures.
    for (const floor of [16.6, 21.5, 26.4, 31.3, 36.2, 41.1]) shell.push(place(box(l - 1.4, .34, w - 1.4, 0, floor, 0)));
    add('c02-palas-' + id + '-walls-and-floors', limestone, shell, 'structure', [-.29, .44, 0]);
    const roofPlanes: Geometry[] = [];
    wingRoof(l, w, top, rise, place, dormers, roofPlanes, {
      stone: palasRoofDormerBodies,
      glazing: palasRoofDormerGlazing,
      caps: palasRoofDormerHoods,
      bronze: palasRoofDormerCrests,
    });
    palasRoofPlanes.push(...roofPlanes);
    palasDormerInfo.push({
      block: id,
      count: dormers[0] + dormers[1],
      width: 1.96 / UNIT,
      peak: (rise * .275 + 2.46) / UNIT,
    });

    // Larger chimney stacks emerge from the eaves below the dormer row.
    for (const fraction of [-.24, .24]) {
      const cx = fraction * l;
      const z = w / 2 - 1.35;
      eaveStacks.push(place(box(1.75, 4.65, 1.85, cx, top + 1.68, z)));
      for (const dy of [2.95, 3.77]) {
        eaveStacks.push(place(box(1.98, .19, 2.1, cx, top + dy, z)));
      }
      for (const side of [-1, 1]) {
        eaveStacks.push(place(cylinder(.23, .2, 1.62, cx + side * .46, top + 3.95, z, 10)));
      }
    }
    const ridgeY = top + rise;
    const crestCount = Math.max(9, Math.round(l / 2.15));
    for (let index = 0; index < crestCount; index++) {
      const crestX = THREE.MathUtils.lerp(-l / 2 + .50, l / 2 - .50, index / (crestCount - 1));
      palasRidgeCresting.push(
        place(bar([crestX, ridgeY + .04, 0], [crestX, ridgeY + .48, 0], .052, .048)),
      );
      if (index % 3 === 0) {
        palasRidgeCresting.push(place(sphere(.085, crestX, ridgeY + .53, 0, 8, 6)));
      }
    }

    if (id === 'residence') {
      const turretX = -l * .38;
      const turretBase = ridgeY - 1.05;
      palasRidgeTurrets.push(
        place(cylinder(1.27, 1.11, 1.52, turretX, turretBase, 0, 8)),
        place(cylinder(.93, .78, 1.05, turretX, turretBase + 1.47, 0, 8)),
        place(box(.16, .50, .16, turretX, turretBase + 2.77, 0)),
      );
      palasTurretSlates.push(place(cylinder(.84, .055, 4.58, turretX, turretBase + 2.51, 0, 8)),
        place(sphere(.10, turretX, turretBase + 7.18, 0, 8, 6)));
    }

    // Stone chimneys stand on the ridge of both palace blocks. The south
    // elevation shows banded shafts with moulded caps and paired iron flues.
    const chimneyFractions = id === 'throne' ? [-.24, .18] : [-.32, .02, .30];
    for (const fraction of chimneyFractions) {
      const cx = fraction * l;
      palasChimneys.push(place(box(.82, 2.35, .68, cx, ridgeY + 1.0, 0)),
        place(box(1.0, .2, .86, cx, ridgeY + 2.15, 0)));
      palasChimneyCaps.push(place(box(1.12, .2, .98, cx, ridgeY + 2.4, 0)),
        place(box(.64, .46, .56, cx, ridgeY + 2.74, 0)));
      for (const offset of [-.18, .18]) {
        palasChimneyFlues.push(place(cylinder(.12, .10, .62, cx + offset, ridgeY + 2.95, 0, 8)));
      }
      const chimneyPoint = placedPoint(place, cx, ridgeY + 2.5, 0);
      palasChimneyInfo.push({
        block: id, x: chimneyPoint.x / UNIT, z: chimneyPoint.z / UNIT, top: (ridgeY + 3.57) / UNIT,
      });
    }

    // Romanesque arcaded corbel frieze under the eave and the thin standing
    // seams of the slate roof both run the whole length of each long facade.
    for (const sign of [-1, 1]) {
      const corbelCount = Math.max(14, Math.round(l / 1.05));
      for (let i = 0; i < corbelCount; i++) {
        const cx = THREE.MathUtils.lerp(-l / 2 + .32, l / 2 - .32, i / (corbelCount - 1));
        const face = (g: Geometry) => place(g.rotateY(sign < 0 ? Math.PI : 0).translate(cx, 0, sign * w / 2));
        const band = shape(frameProfile(.99, top - .39, top - 1.32));
        band.holes.push(shape(semicircularArch(.72, .13, top - 1.30, 0, 8)));
        palasCorbels.push(face(new THREE.ExtrudeGeometry(band, {depth: .24, bevelEnabled: false})),
          face(box(.34, .35, .38, 0, top - 1.4, .08)));
      }
      palasFriezeInfo.push({ block: id, side: sign, count: corbelCount });
      const seamCount = Math.max(12, Math.round(l / .81));
      for (let i = 0; i < seamCount; i++) {
        const sx = THREE.MathUtils.lerp(-l / 2 + .55, l / 2 - .55, i / (seamCount - 1));
        palasSeams.push(place(bar([sx, ridgeY + .14, 0], [sx, top + .16, sign * (w / 2 + .47)], .05, .045)));
      }
    }

    // The west gable of the throne block carries a spear-armed knight and the
    // east gable of the residence a lion, the two silhouettes of the roof ends.
    if (id === 'throne') {
      const gx = -l / 2 + .05;
      const apex = top + rise - .54;
      palasGableKnight.push(
        place(box(.92, .5, .98, gx, apex + .31, 0)),
        place(box(.52, .86, .46, gx, apex + .99, 0)),
        place(cylinder(.34, .26, 1.0, gx, apex + 1.30, 0, 12)),
        place(sphere(.23, gx, apex + 2.52, 0, 10, 8)),
        place(bar([gx - .28, apex + .4, .34], [gx - .28, apex + 3.9, .34], .06)),
        place(new THREE.CylinderGeometry(.30, .30, .10, 14).rotateZ(Math.PI / 2).translate(gx - .30, apex + 1.42, .24)),
      );
    }
    if (id === 'residence') {
      const gx = l / 2 - .05;
      const apex = top + rise - .54;
      palasGableLion.push(
        place(box(.92, .5, .98, gx, apex + .31, 0)),
        place(box(.50, .58, 1.0, gx, apex + .9, 0)),
        place(sphere(.27, gx + .10, apex + 1.28, .44, 10, 8)),
        place(box(.28, .42, .30, gx + .10, apex + 1.22, .70)),
        place(bar([gx + .14, apex + .95, -.50], [gx + .14, apex + 1.3, -.72], .09)),
      );
    }
  }
  // A01 p.137: the 1958-1964 repair record names the Palas roof copper while the
  // gateway roof stays slate, so the main Palas planes take the existing bronze material.
  const palasRoofs = add('c08-palas-steep-roofs', bronze, palasRoofPlanes, 'crown', [0, 1.12, 0], 'dark');
  if (palasRoofs) {
    palasRoofs.userData.palasRoofs = palas.map(({ id, w, top, rise, l, yaw }) => ({ id, width: w, length: l, eave: top, rise, yaw }));
  }
  const palasDormers = add('c08-palas-roof-wall-dormers', limestone, palasRoofDormerBodies, 'crown', [0, 1.12, 0]);
  if (palasDormers) palasDormers.userData.dormers = palasDormerInfo;
  add('c08-palas-dormer-glazing', glass, palasRoofDormerGlazing, 'crown', [0, 1.12, 0], 'glazing');
  add('c08-palas-dormer-copper-hoods', agedCopper, palasRoofDormerHoods, 'crown', [0, 1.12, 0], 'dark');
  const palasCrestMesh = add('c08-palas-dormer-scroll-crests', agedCopper, palasRoofDormerCrests, 'crown', [0, 1.12, 0], 'dark');
  if (palasCrestMesh) palasCrestMesh.userData.ornaments = palasRoofDormerCrests.length;
  add('c08-palas-ridge-cresting', iron, palasRidgeCresting, 'crown', [0, 1.12, 0], 'dark');
  add('c08-palas-ridge-turret', limestone, palasRidgeTurrets, 'crown', [0, 1.12, 0]);
  add('c08-palas-ridge-turret-slate-spire', slate, palasTurretSlates, 'crown', [0, 1.12, 0], 'dark');
  add('c08-palas-eave-stacks', limestone, eaveStacks, 'crown', [0, 1.12, 0]);
  const palasChimneyMesh = add('c08-palas-roof-chimneys', limestone, palasChimneys, 'crown', [0, 1.12, 0]);
  if (palasChimneyMesh) palasChimneyMesh.userData.chimneys = palasChimneyInfo;
  add('c08-palas-chimney-caps', trimStone, palasChimneyCaps, 'crown', [0, 1.12, 0]);
  add('c08-palas-chimney-flues', iron, palasChimneyFlues, 'crown', [0, 1.12, 0], 'dark');
  const palasFriezeMesh = add('c08-palas-eave-corbel-arcade', trimStone, palasCorbels, 'facade', [0, .9, 0]);
  if (palasFriezeMesh) palasFriezeMesh.userData.friezes = palasFriezeInfo;
  add('c08-palas-standing-seams', sheet, palasSeams, 'crown', [0, 1.12, 0], 'dark');
  const palasKnightMesh = add('c08-palas-west-gable-knight', bronze, palasGableKnight, 'crown', [0, 1.12, 0], 'dark');
  if (palasKnightMesh) palasKnightMesh.userData.gable = { block: 'throne', side: -1, apex: (palas[0].top + palas[0].rise - .54) / UNIT };
  const palasLionMesh = add('c08-palas-east-gable-lion', bronze, palasGableLion, 'crown', [0, 1.12, 0], 'dark');
  if (palasLionMesh) palasLionMesh.userData.gable = { block: 'residence', side: 1, apex: (palas[1].top + palas[1].rise - .54) / UNIT };
  add('c02-palas-oblique-junction', limestone, [footprint([[-44.5, -11.2], [-41.6, -12.1], [-39, -11.2],
    [-39, 9.4], [-43.4, 9.6]], 12.3, 30.7)], 'structure', [-.29, .44, 0]);

  const palaceDetails: Geometry[] = [];
  const west = transform(-64.15, 3.02, .205 - Math.PI / 2);
  // Stepped blind arcade follows the triangular west gable.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = s * (.91 + i * 1.84);
      const top = 53.2 - i * 2.1;
      const arch = semicircularArch(1.65, .42, top - 1.35, u, 12);
      const border = shape(semicircularArch(2.14, .48, top - 1.42, u, 12));
      border.holes.push(shape(arch));
      palaceDetails.push(west(new THREE.ExtrudeGeometry(border, {depth: .26, bevelEnabled: false})));
      palaceDetails.push(west(box(.23, top - 44.1, .28, u + s * .99, (top + 43.1) / 2, .13)));
    }
  }
  const south = transform(-25.6, -.85, .01);
  for (const sign of [-1, 1]) {
    const side = (g: Geometry) => south(g.rotateY(sign < 0 ? Math.PI : 0).translate(0, 0, sign * 10.4));
    // Set the piers between the window axes and terminate them at the sill bands.
    for (const x of [-10.63, -5.32, 0, 5.32, 10.63]) {
      palaceDetails.push(side(box(.38, 23.5, .47, x, 29.1, .12)));
      palaceDetails.push(side(box(.58, .29, .63, x, 40.88, .16)));
    }
  }
  const north = (g: Geometry) => south(g.rotateY(Math.PI).translate(0, 0, -10.4));
  const northWing: Geometry[] = [];
  const northBay = (g: Geometry) => north(g.translate(-10.63, 0, 2.85));
  wall(northWing, frameProfile(5.05, 42.9, 12.3), [
    [0, 17.7, 1.12, 1.12], [0, 22.8, 1.54, 1.35], [0, 28.1, 2.35, 1.44, true],
    [0, 33.3, 2.42, 1.44, true], [0, 38.5, 2.65, 1.37, 3],
  ], .8, northBay);
  for (const sign of [-1, 1]) {
    northWing.push(northBay(box(.58, 30.6, 2.9, sign * 2.23, 27.6, -1.38)));
  }
  for (const y of [16.8, 21.7, 26.4, 31.3, 36.2, 41.1]) {
    palaceDetails.push(northBay(box(5.22, .24, .54, 0, y, .76)));
  }
  slates.push(northBay(box(5.48, .32, 3.2, 0, 0, 0).rotateX(.28).translate(0, 43.36, -.68)));
  add('c02-north-projecting-bay', limestone, northWing, 'structure', [-.29, .44, 0]);
  // The terrace spans the south return below the projecting window bay.
  const terrace: Geometry[] = [];
  const terraceFace = (g: Geometry) => south(g.translate(0, 0, 10.4));
  terrace.push(terraceFace(box(24.4, .44, 2.12, 2.7, 16.65, .91)));
  terrace.push(terraceFace(box(24.4, .18, .24, 2.7, 17.89, 1.88)));
  for (let i = 0; i < 33; i++) {
    terrace.push(terraceFace(box(.14, 1.01, .19, -9.15 + i * .74, 17.35, 1.88)));
  }
  for (let i = 0; i < 10; i++) {
    const x = -8.3 + i * 2.45;
    terrace.push(terraceFace(box(.6, 2.1, .7, 0, 0, 0).rotateX(.62).translate(x, 15.77, .79)));
  }
  add('c02-south-terrace', limestone, terrace, 'structure', [-.29, .44, 0]);
  const oriel = (g: Geometry) => south(g.translate(8.95, 0, 12.48));
  const bay: Geometry[] = [];
  wall(bay, frameProfile(6.05, 37.85, 32.3), [[0, 33.05, 3.92, 1.88, 3]], .62, oriel);
  for (const sign of [-1, 1]) {
    bay.push(oriel(box(.6, 5.49, 2.72, sign * 2.66, 35.06, -1.05)));
    bay.push(oriel(box(.43, 3.2, 1.32, sign * 2.1, 31.06, -.97)));
  }
  bay.push(oriel(box(6.07, .46, 2.75, 0, 32.11, -.99)));
  bay.push(oriel(box(6.14, .44, .44, 0, 32.61, .66)));
  for (const x of [-2.1, -.7, .7, 2.1]) {
    bay.push(oriel(box(.36, 2.4, .61, 0, 0, 0).rotateX(.82).translate(x, 31.14, -.65)));
  }
  slates.push(oriel(box(6.36, .24, 2.94, 0, 0, 0).rotateX(.24).translate(0, 38.17, -.89)));
  const returnBay = (g: Geometry) => south(g.translate(14.1, 0, 11.34));
  wall(bay, frameProfile(4.82, 42.94, 17.1), [[0, 19.4, 1.4, 1.5], [0, 24.4, 1.78, 1.45, true],
    [0, 29.4, 1.93, 1.4, true], [0, 34.2, 1.62, 1.55], [0, 39.03, 1.36, 1.36]], .82, returnBay);
  for (const s of [-1, 1]) {
    bay.push(returnBay(box(.51, 25.8, 1.38, s * 2.14, 30, -.59)));
  }
  for (const y of [22.98, 27.88, 32.87, 37.72, 42.83]) {
    palaceDetails.push(returnBay(box(5.1, .24, .51, 0, y, .82)));
  }
  slates.push(returnBay(box(5.15, .27, 1.86, 0, 0, 0).rotateX(.24).translate(0, 43.16, -.06)));
  add('c02-south-oriel', limestone, bay, 'structure', [-.29, .44, 0]);
  add('c02-gable-and-wall-bands', trimStone, palaceDetails, 'facade', [-.29, .44, 0]);

  const loggia: Geometry[] = [];
  const loggiaColumns: Geometry[] = [];
  const loggiaVaults: Geometry[] = [];
  const loggiaOpenProbes: Array<{ center: number[]; outward: number[] }> = [];
  const loggiaPierProbes: Array<{ center: number[]; outward: number[] }> = [];
  const loggiaPlace = transform(-67.09, 3.63, .205 - Math.PI / 2);
  const arcade: Aperture[] = [];
  for (const [sill, count, width] of [[31.7, 5, 2.15], [36.1, 5, 2.15]]) {
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * 2.42;
      arcade.push([u, sill, width, 1.76]);
      const rear = (g: Geometry) => loggiaPlace(g.translate(0, 0, -2.93));
      loggiaVaults.push(rear(relief(semicircularArch(2.32, 1.84, sill, u, 16), .11)));
      loggiaVaults.push(rear(box(2.4, .18, 2.92, u, sill + 2.98, 1.42)));
      trim.push(loggiaPlace(box(2.22, .12, .24, u, sill + .55, 1.23)));
      for (let j = 0; j < 6; j++) {
        const x = u + (j - 2.5) * .34;
        trim.push(loggiaPlace(box(.15, .32, .14, x, sill + .28, 1.24)));
      }
      // Each opening spans the distance between two columns.
      const center = placedPoint(loggiaPlace, u, sill + .55, .48).multiplyScalar(1 / UNIT);
      const ahead = placedPoint(loggiaPlace, u, sill + .55, 1.0).multiplyScalar(1 / UNIT);
      loggiaOpenProbes.push({
        center: center.toArray() as [number, number, number],
        outward: ahead.sub(center).normalize().toArray() as [number, number, number],
      });
    }
    for (const u of [-6.05, -3.63, -1.21, 1.21, 3.63, 6.05]) {
      const offsets = sill < 34 && Math.abs(u) < 6 ? [-.14, .14] : [0];
      for (const offset of offsets) {
        loggiaColumns.push(loggiaPlace(cylinder(.105, .085, 1.73, u + offset, sill, 1.04, 10)));
      }
      loggiaColumns.push(loggiaPlace(box(.52, .15, .38, u, sill + 1.73, 1.04)),
        loggiaPlace(box(.48, .15, .36, u, sill + .06, 1.04)));
    }
    for (const u of [-1.21, 1.21]) {
      const center = placedPoint(loggiaPlace, u, sill + .55, .48).multiplyScalar(1 / UNIT);
      const ahead = placedPoint(loggiaPlace, u, sill + .55, 1.0).multiplyScalar(1 / UNIT);
      loggiaPierProbes.push({
        center: center.toArray() as [number, number, number],
        outward: ahead.sub(center).normalize().toArray() as [number, number, number],
      });
    }
    loggia.push(loggiaPlace(box(12.6, .49, 4.46, 0, sill - .19, -1.26)));
    loggiaVaults.push(loggiaPlace(box(12.24, .09, 3.76, 0, sill + .06, -1.14)));
    for (const x of [-3.63, -1.21, 1.21, 3.63]) {
      loggiaVaults.push(loggiaPlace(box(.24, 2.98, 2.9, x, sill + 1.5, -1.45)));
    }
    loggia.push(loggiaPlace(box(12.72, .53, .45, 0, sill + .14, 1.02)));
    trim.push(loggiaPlace(box(12.81, .15, .51, 0, sill + .42, 1.02)));
    for (const s of [-1, 1]) {
      loggia.push(loggiaPlace(box(.34, 3.74, 3.8, s * 6.17, sill + 1.87, -1.8)));
    }
  }
  wall(loggia, frameProfile(12.8, 39.9, 31.33), arcade, .97, loggiaPlace, true);
  loggia.push(loggiaPlace(box(12.8, .42, 4.13, 0, 31.05, -1.36)));
  for (const x of [-6.05, -3.63, -1.21, 1.21, 3.63, 6.05]) {
    const bracket: Plan[] = [[-3.5, 26.8], [-2.65, 26.8], [-2.28, 27.9], [-1.44, 28.8],
      [-.37, 29.47], [.53, 29.83], [1.04, 30.21], [1.04, 31.25], [-3.5, 31.25]];
    loggia.push(loggiaPlace(relief(bracket, .74).rotateY(-Math.PI / 2).translate(x + .37, 0, 0)));
    trim.push(loggiaPlace(box(.91, .23, .91, x, 30.16, .58)));
    trim.push(loggiaPlace(sphere(.32, x, 27.26, -1.92, 10, 7)));
  }
  const soffit = shape(frameProfile(12.78, 31.15, 28.87));
  for (const u of [-4.84, -2.42, 0, 2.42, 4.84]) {
    const vault = semicircularArch(1.78, .63, 28.96, u, 16);
    soffit.holes.push(shape(vault));
    const reveal = shape(semicircularArch(2.09, .64, 28.89, u, 16));
    reveal.holes.push(shape(vault));
    trim.push(loggiaPlace(new THREE.ExtrudeGeometry(reveal, {depth: .2, bevelEnabled: false})
      .translate(0, 0, .95)));
    loggiaVaults.push(loggiaPlace(relief(semicircularArch(1.24, 1.36, 26.8, u, 16), .13)
      .translate(0, 0, -2.91)));
    for (const s of [-1, 1]) {
      loggia.push(loggiaPlace(box(.27, 2.1, .54, u + s * .75, 27.79, -2.74)));
    }
    trim.push(loggiaPlace(box(1.8, .23, .65, u, 26.75, -2.74)));
    loggiaVaults.push(loggiaPlace(box(1.81, .14, 3.66, u, 30.71, -1.08)));
  }
  loggia.push(loggiaPlace(new THREE.ExtrudeGeometry(soffit, {depth: .38, bevelEnabled: false})
    .translate(0, 0, .59)));
  add('c09-loggia-recessed-vaults', recessStone, loggiaVaults, 'facade', [-.52, .52, 0]);
  // The loggia roof sheds towards the valley and seats on its cornice.
  slates.push(loggiaPlace(box(13.2, .26, 4.26, 0, 0, 0).rotateX(.08).translate(0, 40.14, -1.01)));
  const loggiaCornice: Geometry[] = [loggiaPlace(box(13.2, .30, 1.28, 0, 39.7, .57))];
  const loggiaMesh = add('c09-west-two-storey-open-loggia', limestone, loggia, 'structure', [-.52, .52, 0]);
  if (loggiaMesh) {
    loggiaMesh.userData.bays = { storeys: 2, perStorey: 5 };
    loggiaMesh.userData.openProbes = loggiaOpenProbes;
    loggiaMesh.userData.pierProbes = loggiaPierProbes;
  }
  const loggiaColumnMesh = add('c09-loggia-pier-colonettes', trimStone, loggiaColumns, 'facade', [-.52, .52, 0]);
  if (loggiaColumnMesh) loggiaColumnMesh.userData.count = 16;
  const loggiaCorniceMesh = add('c09-loggia-roof-cornice', trimStone, loggiaCornice, 'facade', [-.52, .52, 0]);
  if (loggiaCorniceMesh) {
    loggiaCorniceMesh.userData.joint = {
      wallTop: 39.9 / UNIT,
      roofEave: 39.84 / UNIT,
      eave: placedPoint(loggiaPlace, 0, 39.84, 1.05).multiplyScalar(1 / UNIT).toArray(),
      inner: placedPoint(loggiaPlace, 0, 39.90, .50).multiplyScalar(1 / UNIT).toArray(),
    };
  }

  // The south wing stands on a deep stone abutment over the valley.
  const retaining: Geometry[] = [];
  const retainingFace = transform(1, 15.1);
  const archBase = 1.12;
  const archWidth = 4.15;
  const archStem = 10.1;
  const opening = semicircularArch(archWidth, archStem, archBase, 1, 20);
  const abutment = shape(frameProfile(27.8, 18.34, 1.1));
  abutment.holes.push(shape(opening));
  retaining.push(retainingFace(new THREE.ExtrudeGeometry(abutment, {depth: 3.93, bevelEnabled: false})));
  recesses.push(retainingFace(relief(opening, .1)));
  // A deep vault runs behind the dressed voussoirs and meets the exposed rock at its foot.
  const crown = archBase + archStem;
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * i / 15;
    const b = Math.PI * (i + 1) / 15 - .008;
    const point = (r: number, angle: number): Plan => [1 + r * Math.cos(angle), crown + r * Math.sin(angle)];
    const ring = [point(2.04, a), point(2.65, a), point(2.65, b), point(2.04, b)];
    retaining.push(retainingFace(relief(ring, .27).translate(0, 0, 3.87)));
  }
  for (const s of [-1, 1]) {
    retaining.push(box(.62, archStem, .28, 2 + s * 2.34, archBase + archStem / 2, 19.1));
    retaining.push(box(1.12, .26, .56, 2 + s * 2.38, crown, 19.15));
  }
  for (let row = 0; row < 23; row++) {
    const y = 1.48 + row * .74;
    const spans = y < 13.96 ? [[-12.9, -.56], [4.56, 14.9]] : [[-12.9, 14.9]];
    for (const [start, end] of spans) {
      const length = end - start;
      retaining.push(box(length, .07, .17, (end + start) / 2, y, 19.03));
      for (let x = start + 1.12 + (row % 2) * .83; x < end - .6; x += 2.04) {
        recesses.push(box(.035, .68, .025, x, y + .37, 19.031));
      }
    }
  }
  for (const x of [-11, -8.3, -2.4, 6.2, 8.6, 13.9]) {
    retaining.push(box(1.14, 17.2, 1.71, x, 9.72, 19.12));
    retaining.push(box(1.52, .36, 2.02, x, 17.98, 19.19));
    retaining.push(box(1.75, 3.15, 2.39, x, 2.72, 19.3));
  }
  retaining.push(box(28.1, .4, .74, 1, 18.16, 19.11));
  for (const [x, width] of [[-7.3, 4.2], [6.8, 4.3]]) {
    retaining.push(box(width, 17.16, 2.45, x, 9.74, 18.87));
    retaining.push(box(width + .38, .38, 2.82, x, 18.2, 18.92));
    for (let i = 0; i < 22; i++) {
      retaining.push(box(width + .08, .068, .16, x, 1.48 + i * .74, 20.1));
    }
  }
  const foothold: Plan[] = [[-.38, 16.3], [3.45, 16.65], [4.1, 18.18], [3.7, 19.6],
    [1.8, 20.4], [.5, 19.85], [-.72, 18.78]];
  const outcrop = foothold.map(([x, z], i): Plan => [x * .64 + .64, z - 1.18 + .42 * Math.cos(i)]);
  const rock = loftPlans(foothold, outcrop, .35, 4.26);
  const vertices = rock.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getY(i) > 1) vertices.setY(i, 4.26 + .95 * Math.cos(vertices.getX(i) * 2));
  }
  rock.computeVertexNormals();
  add('c01-south-outcrop', dolomite, [rock, footprint(outcrop, 3.13, .26)], 'foundation', [0, -.32, 0]);
  for (const x of [-61, -56, -49, -42, -35, -25, -16]) {
    const z = x < -42 ? 11.3 - (x + 53) * .205 : 9.57;
    retaining.push(box(1.46, 15, 1.97, x, 13.5, z));
  }
  add('c01-south-retaining-wall', shadedStone, retaining, 'foundation', [0, -.32, 0]);

  const court: Geometry[] = [footprint([[-10, -11], [36.6, -11], [36.6, -6], [40, -2.7],
    [40, 2.7], [36.6, 6], [36.6, 9.1], [32.4, 9.1], [32.4, 17.4], [27, 17.4], [25, 15.8],
    [-10, 15.8]], 13.94, 4.4),
  footprint([[36.5, -15.7], [58.6, -15.7], [58.6, 22.2], [36.5, 22.2]], 12.2, 2.22)];
  // The southern flight turns north at its square landing.
  const landingY = 16.26;
  for (let i = 0; i < 11; i++) {
    const y = 14.42 + (i + 1) * (landingY - 14.42) / 11;
    court.push(box(.39, y - 14.4, 4.2, 40.84 - i * .39, (14.4 + y) / 2, 19.5));
  }
  court.push(box(4.2, landingY - 13.9, 4.2, 34.5, (landingY + 13.9) / 2, 19.5));
  for (let i = 0; i < 13; i++) {
    const y = landingY + (i + 1) * (18.34 - landingY) / 13;
    court.push(box(4.2, y - 13.9, .64, 34.5, (13.9 + y) / 2, 17.08 - i * .64));
  }
  const courtRails: Geometry[] = [];
  for (const [x1, z1, x2, z2] of [[36.6, -9, 36.6, -6], [36.6, -6, 40, -2.7],
    [40, -2.7, 40, 2.7], [40, 2.7, 36.6, 6], [36.6, 6, 36.6, 9.1],
    [32.4, 9.1, 32.4, 17.4], [32.4, 17.4, 27, 17.4], [27, 17.4, 25, 15.8],
    [25, 15.8, 15, 15.8]]) {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const angle = -Math.atan2(z2 - z1, x2 - x1);
    const place = (g: Geometry) => g.rotateY(angle).translate((x1 + x2) / 2, 18.34, (z1 + z2) / 2);
    courtRails.push(place(box(length + .1, .79, .33, 0, .39, 0)),
      place(box(length + .15, .16, .47, 0, .87, 0)));
  }
  courtRails.push(box(4.7, .82, .32, 0, 0, 0).rotateZ(-.405).translate(38.74, 15.8, 21.52));
  courtRails.push(box(4.18, .82, .32, 34.5, 16.67, 21.52));
  courtRails.push(box(.32, .82, 4.32, 32.4, 16.67, 19.5));
  courtRails.push(box(.32, .82, 8.55, 0, 0, 0).rotateX(.245).translate(36.6, 17.71, 13.26));
  add('c07-court-parapets', trimStone, courtRails, 'foundation', [0, -.2, 0]);
  add('c07-upper-and-lower-courts', paving, court, 'foundation', [0, -.20, 0]);
  const enclosure: Geometry[] = [];
  for (const [x, z, length, depth, h] of [[12.5, -11.2, 43.5, 4, 14.9], [45.8, -17.65, 18.2, 3.12, 8.5],
    [6.5, -15.6, 24.5, 8.3, 20.2], [1.1, 13.1, 27.8, 9.6, 15.7], [5.8, 17.4, 5.2, 5.4, 16.5],
    [-7.3, 16.1, 4.2, 6.4, 18.4], [-2.9, 13.65, 5.4, 9.5, 21.4]]) {
    const place = transform(x, z);
    const base = z > 0 ? 18.34 : 11.9;
    for (const s of [-1, 1]) {
      const openings: Aperture[] = [];
      const rows = Math.round(h / 5.5);
      const count = Math.max(2, Math.round(length / 4.5));
      for (let floor = 0; floor < rows; floor++) {
        for (let k = 0; k < count; k++) openings.push([((k + .5) / count - .5) * length * .9,
          (z > 0 ? 19.6 : 16.0) + floor * 4.27, 1.27, 1.0, floor === rows - 1 && depth > 8]);
      }
      if (x === 1.1 && s < 0) {
        const door = semicircularArch(2.35, 2.56, 18.63, 0);
        const entry = (g: Geometry) => place(g.rotateY(Math.PI).translate(0, 0, -depth / 2 + .81));
        openings.splice(0, openings.length,
          [0, 18.63, 2.35, 2.56], [0, 23.56, 3.24, 1.64, true],
          [0, 27.16, 2.28, 1.32, true], [-10, 21.86, 1.74, 2.02]);
        for (const u of [-7, -4, 4, 7, 10]) {
          openings.push([u, 19.25, 1.1, 1.32], [u, 23.53, 1.94, 1.44, true], [u, 27.25, 1.15, 1.2]);
        }
        rails.push(entry(relief(door, .12).translate(0, 0, .38)));
        rails.push(entry(relief(semicircularArch(1.74, 2.02, 21.86, -10), .12).translate(0, 0, .38)));
        for (const y of [19.33, 20.42, 21.27]) {
          trim.push(entry(box(2.28, .1, .12, 0, y, .51)));
        }
      }
      if (x === 12.5 && s > 0) {
        for (const [u, y, width, stem] of openings) {
          recesses.push(place(relief(semicircularArch(width, stem, y, u), .12).translate(0, 0, 1.39)));
        }
      }
      wall(enclosure, frameProfile(length, 14 + h, base), openings, .81,
        (g) => place(g.rotateY(s < 0 ? Math.PI : 0).translate(0, 0, s * (depth / 2 - .81))));
    }
    for (const side of [-1, 1]) {
      const end = (g: Geometry) => place(g.rotateY(side * Math.PI / 2).translate(side * (length / 2 - .76), 0, 0));
      const profile: Plan[] = [[-depth / 2, base], [depth / 2, base], [depth / 2, 14 + h],
        [0, 14 + h + depth * .43 - .3], [-depth / 2, 14 + h]];
      const holes: Aperture[] = depth > 7 ? [[0, 20, 1.54, 1.38], [0, 25, 1.85, 1.29, true]] : [];
      wall(enclosure, profile, holes, .76, end);
    }
    if (z > 0) {
      for (const y of [18.5, 23.14, 27.41]) {
        trim.push(place(box(length + .15, .19, .36, 0, y, depth / 2 + .09)));
      }
    }
    if (x === 5.8) {
      slates.push(place(cylinder(3.92, .08, 3.24, 0, 30.5, 0, 4).rotateY(Math.PI / 4)));
    } else {
      wingRoof(length, depth, 14 + h, depth * .43, place, depth > 8 ? [2, 3] : [0, 0]);
    }
  }
  add('c07-knights-bower-and-connecting-wings', limestone, enclosure, 'structure', [.26, .40, 0]);
  const bower: Geometry[] = [];
  const southTower = transform(5.8, 19.85);
  for (const sign of [-1, 1]) {
    bower.push(southTower(box(.64, 12.2, 2.58, 0, 0, 0).rotateY(sign * .62).translate(sign * 2.08, 24.4, .39)));
  }
  const towerFront = (g: Geometry) => southTower(g.translate(0, 0, 1.48));
  wall(bower, frameProfile(2.96, 30.5, 18.34),
    [[0, 19.55, 1.56, 1.29, true], [0, 23.8, 1.68, 1.38, true], [0, 27.76, 1.64, 1.22, true]], .53, towerFront);
  for (const y of [18.49, 23.28, 27.41, 30.42]) {
    trim.push(towerFront(box(3.21, .24, .49, 0, y, .49)));
  }
  slates.push(southTower(cylinder(3.4, .09, 3.94, 0, 30.44, .17, 8)));
  bower.push(southTower(box(3.16, 1.04, 2.6, 0, 18.08, .62)));
  bower.push(southTower(box(2.84, 3.46, 2.24, 0, 0, 0).rotateX(.68).translate(0, 16.5, .1)));
  const entry = transform(1.1, 8.33, Math.PI);
  for (const s of [-1, 1]) {
    bower.push(entry(box(.52, 11.16, .87, s * 2.48, 23.94, .27)));
    trim.push(entry(box(.92, .35, 1.04, s * 2.48, 29.47, .36)));
  }
  bower.push(entry(relief([[-2.7, 29.58], [2.7, 29.58], [0, 32.42]], .67)));
  for (const s of [-1, 1]) {
    slates.push(entry(bar([0, 32.45, .57], [s * 2.76, 29.6, .57], .23)));
  }
  const gallery = shape(frameProfile(4.71, 26.84, 23.44));
  for (const u of [-1.03, 1.03]) {
    gallery.holes.push(shape(semicircularArch(1.73, 1.55, 23.89, u, 16)));
  }
  bower.push(entry(new THREE.ExtrudeGeometry(gallery, {depth: .32, bevelEnabled: false}).translate(0, 0, 1.58)));
  bower.push(entry(box(4.84, .3, 2, 0, 23.34, .93)));
  slates.push(entry(box(4.93, .23, 2.17, 0, 0, 0).rotateX(.17).translate(0, 27.01, .96)));
  for (const u of [-2.06, 0, 2.06]) {
    bower.push(entry(cylinder(.13, .11, 1.7, u, 23.85, 1.97, 12)));
    bower.push(entry(box(.56, 1.91, .58, 0, 0, 0).rotateX(.73).translate(u, 22.53, .76)));
  }
  for (let i = 0; i < 3; i++) {
    bower.push(entry(box(3.08, .3, .38, 0, 18.48 - i * .1, .17 + i * .36)));
  }
  for (let i = 0; i < 21; i++) {
    const y = 18.34 + (i + 1) * .167;
    bower.push(entry(box(.33, y - 18.31, 2.46, -2.9 - i * .31, (y + 18.31) / 2, 1.29)));
  }
  bower.push(entry(box(1.13, 3.53, 2.46, -9.67, 20.1, 1.29)));
  bower.push(entry(box(7.28, .71, .28, 0, 0, 0).rotateZ(.49).translate(-6, 20.55, 2.56)));
  add('c07-bower-entrance', limestone, bower, 'structure', [.26, .4, 0]);
  // Upper court stair and a sheltered landing at the east end of the Palas.
  const stair: Geometry[] = [];
  for (let i = 0; i < 28; i++) {
    const y = 18.34 + (i + 1) * .17;
    stair.push(box(.35, y - 18.28, 3.05, 1.1 - i * .34, (18.28 + y) / 2, -7.4));
  }
  for (const z of [-5.77, -9.03]) {
    stair.push(box(9.85, .85, .32, 0, 0, 0).rotateZ(-.47).translate(-3.5, 21.22, z));
  }
  stair.push(box(1.3, 4.8, 3.5, -8.4, 20.7, -7.4));
  add('c07-court-stair-and-landing', trimStone, stair, 'structure', [.26, .4, 0]);
  const unbuilt: Plan[] = [[19, -5.7], [36.6, -5.7], [40, -2.7], [40, 2.7], [36.6, 5.7], [19, 5.7]];
  const chapelTrace = unbuilt.map(([x, z], i) => {
    const [nx, nz] = unbuilt[(i + 1) % unbuilt.length];
    return bar([x, 18.37, z], [nx, 18.37, nz], .085);
  });
  add('c10-unbuilt-chapel-paving-trace', trimStone, chapelTrace, 'foundation', [0, -.20, 0]);

  const gate: Geometry[] = [];
  const gateDetails: Geometry[] = [];
  const gateCourtyard: Geometry[] = [];
  const gateDepth = 8.42;
  const gateOuter = 63.1;
  const gateLower = 14.30;
  const gateTop = 26.8;
  const gateWidth = 32.6;
  const gateZ = -.22;
  const shoulder = 24.7;
  const gateProfile: Plan[] = [[-gateWidth / 2, gateLower], [gateWidth / 2, gateLower],
    [gateWidth / 2, shoulder], [5.85, shoulder], [5.85, gateTop],
    [-5.85, gateTop], [-5.85, shoulder], [-gateWidth / 2, shoulder]];
  const gateHoles: Aperture[] = [[0, gateLower + .06, 4.55, 2.56]];
  for (const sign of [-1, 1]) {
    for (const u of [8.5, 12.5]) {
      gateHoles.push([sign * u, 17.12, 1.18, 1.15], [sign * u, 21.12, 2.12, 1.22, true]);
    }
    gateHoles.push([sign * 4.3, 17.2, .79, 1.06], [sign * 4.3, 22.2, .78, 1.06]);
  }
  const exterior = transform(gateOuter - 1.03, gateZ, Math.PI / 2);
  const interior = transform(gateOuter - gateDepth + 1.03, gateZ, -Math.PI / 2);
  const outerHoles: Aperture[] = [...gateHoles, [-1.18, 24.15, 1.17, 1.26], [1.18, 24.15, 1.17, 1.26]];
  wall(gate, gateProfile, outerHoles, 1.03, exterior, true);
  const courtHoles: Aperture[] = [];
  const baseHoles: Aperture[] = [gateHoles[0]];
  const courtBase: Geometry[] = [];
  const baseY = 19.49;
  const wingTop = 23.12;
  const courtProfile: Plan[] = [[-gateWidth / 2, baseY], [gateWidth / 2, baseY],
    [gateWidth / 2, wingTop], [7.06, wingTop], [7.06, gateTop], ...gateProfile.slice(4, 6),
    [-7.06, gateTop], [-7.06, wingTop], [-gateWidth / 2, wingTop]];
  for (const sign of [-1, 1]) {
    baseHoles.push([sign * 5.02, 16.08, 1.02, 1.56]);
    courtHoles.push([sign * 5.02, 20.14, 1.08, 1.35], [sign * 5.02, 23.7, 1.08, 1.35]);
    for (const u of [8.54, 11.52, 14.5]) {
      baseHoles.push([sign * u, 16.11, 1.05, 1.54]);
      if (sign < 0 && u === 14.5) {
        courtHoles.push([-14.5, 19.53, 2.14, 1.83]);
        continue;
      }
      courtHoles.push([sign * u, 20.06, 2.14, .99, true]);
      const center = sign * u;
      gateDetails.push(interior(box(2.78, .14, .29, center, 19.72, 1.12)));
      gateDetails.push(interior(box(2.74, .12, .25, center, 22.78, 1.12)));
      gateDetails.push(interior(box(.13, 3.13, .24, center + sign * 1.4, 21.25, 1.12)));
      gateDetails.push(interior(new THREE.TorusGeometry(.19, .055, 8, 24).translate(center, 22.4, 1.09)));
      recesses.push(interior(new THREE.CircleGeometry(.17, 24).translate(center, 22.4, 1.015)));
    }
    gateDetails.push(interior(box(9.28, .25, .49, sign * 11.68, wingTop, 1.15)));
    gateDetails.push(interior(box(9.3, .14, .54, sign * 11.68, wingTop + .18, 1.15)));
    for (let i = 0; i < 14; i++) {
      const x = sign * (7.46 + i * .63);
      const band = shape(frameProfile(.63, 22.99, 22.58));
      band.holes.push(shape(semicircularArch(.46, .05, 22.62, 0, 10)));
      gateDetails.push(interior(new THREE.ExtrudeGeometry(band, {depth: .23, bevelEnabled: false})
        .translate(x, 0, 1.01)));
    }
    gateDetails.push(interior(box(1.95, .21, .37, sign * 5, 23.14, 1.14)));
  }
  for (const u of [-1.9, 0, 1.9]) {
    courtHoles.push([u, 19.85, 1.3, 1.17], [u, 23.45, 1.54, 1.54]);
  }
  wall(courtBase, frameProfile(gateWidth, baseY, gateLower), baseHoles, 1.03, interior, true);
  wall(gateCourtyard, courtProfile, courtHoles, 1.03, interior, true);
  const sideStair: Geometry[] = [];
  const landing = gateOuter - gateDepth;
  const sideDoorZ = gateZ - 14.5;
  sideStair.push(box(1.8, 5.11, 2.97, landing - .85, 16.97, sideDoorZ));
  for (let i = 0; i < 30; i++) {
    const y = 14.42 + (i + 1) * .17;
    sideStair.push(box(.32, y - 14.38, 2.79, landing - 10.64 + i * .31, (y + 14.38) / 2, sideDoorZ));
  }
  const stairRail = sideDoorZ + 1.52;
  sideStair.push(box(10.6, .87, .28, 0, 0, 0).rotateZ(.502).translate(landing - 6.14, 17.44, stairRail));
  sideStair.push(box(1.8, .88, .28, landing - .85, 19.96, stairRail));
  for (let i = 0; i < 30; i++) {
    const y = 14.42 + (i + 1) * .17;
    sideStair.push(box(.32, y - 14.38, .28, landing - 10.64 + i * .31, (y + 14.38) / 2, stairRail));
  }
  add('c06-north-side-stair', limestone, sideStair, 'structure', [.60, .36, 0]);
  const sideDoor = semicircularArch(2.14, 1.83, 19.53, -14.5);
  rails.push(interior(relief(sideDoor, .18).translate(0, 0, .53)));
  for (const y of [19.96, 20.98, 21.42]) {
    trim.push(interior(box(2.04, .09, .1, -14.5, y, .73)));
  }
  gateDetails.push(interior(box(gateWidth, .24, .43, 0, baseY, 1.1)));
  gateDetails.push(interior(box(5.94, .25, .6, 0, 19.72, 1.1)));
  add('c06-gatehouse-court-plinth', limestone, courtBase, 'structure', [.60, .36, 0]);
  // Separate stone courses avoid triangulating across aligned stair corners.
  const gableWindow: Aperture = [0, 27.14, .79, .76];
  wall(gate, frameProfile(9, gateTop + 1.82, gateTop), [gableWindow], 1.03, exterior);
  for (const sign of [-1, 1]) {
    gate.push(exterior(box(.91, .91, 1.03, sign * 4.955, gateTop + .455, .515)));
  }
  gateCourtyard.push(interior(box(10.82, .91, 1.03, 0, gateTop + .455, .515)));
  for (let i = 1; i < 6; i++) {
    const width = 2 * (.86 + (5 - i) * .91);
    const y = gateTop + (i + .5) * .91;
    if (i > 1) gate.push(exterior(box(width, .91, 1.03, 0, y, .515)));
    gateCourtyard.push(interior(box(width, .91, 1.03, 0, y, .515)));
    for (const face of [interior, exterior]) {
      for (const sign of [-1, 1]) {
        gateDetails.push(face(box(.91, .12, 1.17, sign * (width / 2 + .455), y - .455, .515)));
      }
    }
  }
  for (const [u, y, w, stem] of outerHoles.slice(1)) {
    panes.push(exterior(relief(semicircularArch(w, stem, y, u), .11).translate(0, 0, .37)));
  }
  for (const [u, y, w, stem] of [...baseHoles.slice(1), ...courtHoles]) {
    if (u === -14.5 && y === 19.53) continue;
    panes.push(interior(relief(semicircularArch(w, stem, y, u), .11).translate(0, 0, .19)));
    rails.push(interior(box(.07, stem + .28, .09, u, y + stem / 2 + .1, .4)));
    rails.push(interior(box(w - .14, .07, .09, u, y + stem, .4)));
  }
  for (const sign of [-1, 1]) {
    gate.push(box(gateDepth - 2.06, wingTop - gateLower, .95, gateOuter - gateDepth / 2,
      (wingTop + gateLower) / 2, gateZ + sign * (gateWidth / 2 - .45)));
    gate.push(box(1.65, shoulder - wingTop, .95, gateOuter - 1.84,
      (shoulder + wingTop) / 2, gateZ + sign * (gateWidth / 2 - .45)));
    gate.push(box(gateDepth - 2.06, gateTop - shoulder, .48, gateOuter - gateDepth / 2,
      (gateTop + shoulder) / 2, gateZ + sign * 5.6));
    slates.push(box(gateDepth - 1.75, .32, 10.7, 0, 0, 0).rotateZ(.23)
      .translate(gateOuter - gateDepth / 2, (wingTop + shoulder) / 2 - .2, gateZ + sign * 10.9));
  }
  const passage = shape(frameProfile(6.3, 20.45, gateLower));
  passage.holes.push(shape(semicircularArch(4.55, 2.56, gateLower + .06)));
  gate.push(new THREE.ExtrudeGeometry(passage, {depth: gateDepth - 1.8, bevelEnabled: false})
    .rotateY(Math.PI / 2).translate(gateOuter - gateDepth + .9, 0, gateZ));
  wingRoof(10.4, gateDepth - 2.6, gateTop, 4.85,
    transform(gateOuter - gateDepth / 2, gateZ, Math.PI / 2));
  const steps: Plan[] = [[gateOuter - .03, 3.3], [gateOuter + 7.7, 3.3], [gateOuter + 9.5, 1.5],
    [gateOuter + 10, -1.1], [gateOuter + 9.2, -4.2], [gateOuter + 7.2, -7.4], [gateOuter + 6.5, -16.2],
    [gateOuter + 4.5, -21.4], [gateOuter - 1.3, -23.3], [gateOuter - 7.8, -22.6],
    [gateOuter - 7.8, -18.3], [gateOuter - 2.2, -18.9], [gateOuter + .1, -14.2], [gateOuter - .03, -3.2]];
  const gateMesh = add('c06-gatehouse-open-passage', brick, gate, 'structure', [.60, .36, 0]);
  if (gateMesh) gateMesh.userData.eave = shoulder / UNIT;
  add('c06-gatehouse-courtyard-limestone', courtyardLimestone, gateCourtyard, 'structure', [.60, .36, 0]);
  const inner = transform(gateOuter - gateDepth, gateZ, -Math.PI / 2);
  const outer = transform(gateOuter, gateZ, Math.PI / 2);
  // Chamfered entrance surround and a patterned grille above the clear passage.
  const portal = shape(frameProfile(5.9, 20.13, gateLower));
  portal.holes.push(shape(semicircularArch(4.55, 2.56, gateLower + .06)));
  gateDetails.push(outer(new THREE.ExtrudeGeometry(portal, {depth: .96, bevelEnabled: false})));
  for (let i = -4; i <= 4; i++) {
    const u = i * .47;
    const rise = Math.sqrt(2.27 ** 2 - u ** 2);
    rails.push(outer(box(.064, rise, .072, u, 16.91 + rise / 2, .17)));
  }
  for (const y of [17.04, 17.54, 18.05, 18.56]) {
    const half = Math.sqrt(2.27 ** 2 - (y - 16.91) ** 2);
    rails.push(outer(box(2 * half, .065, .07, 0, y, .17)));
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 11; k++) {
      const u = s * (6.48 + k * .83);
      const panel = shape(frameProfile(.83, shoulder, shoulder - .8));
      panel.holes.push(shape(semicircularArch(.59, .14, shoulder - .74, 0, 8)));
      gateDetails.push(outer(new THREE.ExtrudeGeometry(panel, {depth: .32, bevelEnabled: false})
        .translate(u, 0, 0)));
    }
  }
  for (const s of [-1, 1]) {
    for (const face of [outer, inner]) {
      gateDetails.push(face(box(.48, 12.4, .44, s * 5.7, 20.56, .2)));
      for (let i = 0; i < 10; i++) {
        gateDetails.push(face(box(.76, .47, .6, s * 5.7, 15.2 + i * 1.12, .25)));
      }
    }
    for (const u of [7.4, 10, 12.6, 14.9]) {
      rails.push(outer(box(.54, .13, .12, s * u, 20.2, .07)),
        outer(box(.13, .55, .12, s * u, 20.2, .07)));
    }
    gateDetails.push(outer(box(1.05, 6.15, 1.3, s * 3.24, 17.44, .6)));
    gateDetails.push(outer(cylinder(.68, 1.13, 1.45, s * 3.24, 20.5, .76, 12)));
    gateDetails.push(outer(cylinder(1.13, 1.13, 1.63, s * 3.24, 21.88, .76, 12)));
    for (let j = 0; j < 8; j++) {
      gateDetails.push(outer(box(.45, .59, .33, 0, 0, 1.01)
        .rotateY(j * Math.PI / 4).translate(s * 3.24, 23.72, .76)));
    }
  }
  gateDetails.push(outer(box(5.3, .46, 1.62, 0, 20.18, .69)),
    outer(box(2.2, 2.02, .27, 0, 21.32, .16)),
    inner(box(6.25, .36, 3.12, 0, 23.26, 1.52)),
    inner(box(6.05, .62, .22, 0, 23.68, 2.96)),
    inner(box(6.3, .34, 3.42, 0, 26.42, 1.52)));
  const balcony = (g: Geometry) => inner(g.translate(0, 0, 1.14));
  recesses.push(inner(box(6.27, .14, 3.1, 0, 23.04, 1.52)));
  recesses.push(inner(box(5.8, .09, 2.95, 0, 23.45, 1.47)));
  recesses.push(inner(box(5.8, .08, 2.95, 0, 26.23, 1.47)));
  for (const s of [-1, 1]) {
    gateDetails.push(inner(box(.24, 2.98, 2.96, s * 2.93, 24.89, 1.47)));
  }
  const balconyRoof = box(6.54, .19, 3.58, 0, 0, 0).rotateX(.12).translate(0, 26.79, 1.54);
  slates.push(inner(balconyRoof));
  // Carved shield and supporters over the entrance.
  const shield: Plan[] = [[-.52, 21.78], [.52, 21.78], [.46, 21.16], [0, 20.79], [-.46, 21.16]];
  gateDetails.push(outer(relief(shield, .15).translate(0, 0, .29)));
  for (const s of [-1, 1]) {
    gateDetails.push(outer(sphere(.18, s * .72, 21.63, .36, 10, 7)),
      outer(bar([s * .76, 20.77, .36], [s * .74, 21.52, .36], .12, .17)),
      outer(bar([s * .76, 21.4, .36], [s * .48, 21.31, .43], .08)),
      outer(bar([s * .73, 20.9, .36], [s * .48, 20.65, .36], .1)),
      outer(bar([s * .72, 21.15, .36], [s * .97, 21.51, .36], .046)));
  }
  for (let i = -1; i <= 1; i++) {
    gateDetails.push(outer(box(.15, .27, .17, i * .22, 21.95, .36)));
  }
  const courtArcade = shape(frameProfile(6.05, 26.25, 23.84));
  for (const u of [-1.97, 0, 1.97]) {
    courtArcade.holes.push(shape(semicircularArch(1.69, 1.2, 23.9, u, 16)));
  }
  gateDetails.push(balcony(new THREE.ExtrudeGeometry(courtArcade, {depth: .25, bevelEnabled: false})
    .translate(0, 0, 1.65)));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = s * (1.05 + i * .93);
      const y = 31.05 - i * .96;
      const arch = shape(semicircularArch(.79, .62, y - 1.18, u, 12));
      arch.holes.push(shape(semicircularArch(.53, .55, y - 1.12, u, 12)));
      gateDetails.push(inner(new THREE.ExtrudeGeometry(arch, {depth: .19, bevelEnabled: false})));
    }
  }
  for (const u of [-1.97, 0, 1.97]) {
    gateDetails.push(balcony(box(1.72, .14, .32, u, 23.96, 1.89)));
    for (let i = 0; i < 5; i++) {
      const x = u + (i - 2) * .31;
      gateDetails.push(balcony(box(.14, .36, .13, x, 23.68, 1.94)));
    }
  }
  for (const u of [-2.95, -.99, .99, 2.95]) {
    gateDetails.push(balcony(cylinder(.19, .16, .13, u, 24.02, 1.94, 12)),
      balcony(cylinder(.135, .1, 1.04, u, 24.14, 1.94, 12)),
      balcony(box(.34, .18, .39, u, 25.2, 1.94)));
  }
  for (const u of [-2.95, -.99, .99, 2.95]) {
    gateDetails.push(balcony(cylinder(.16, .13, 2.72, u, 23.42, 1.8, 12)),
      balcony(box(.45, .26, .47, u, 26.1, 1.8)));
    const bracket: Plan[] = [[-.1, 21.48], [.85, 21.48], [1.57, 21.92], [2.38, 22.25],
      [2.9, 22.53], [2.9, 23.14], [-.1, 23.14]];
    gateDetails.push(inner(relief(bracket, .52).rotateY(-Math.PI / 2).translate(u + .26, 0, 0)));
  }
  for (const u of [-1.97, 0, 1.97]) {
    const front = shape(semicircularArch(1.94, .14, 25.02, u, 16));
    front.holes.push(shape(semicircularArch(1.69, .08, 25.02, u, 16)));
    gateDetails.push(balcony(new THREE.ExtrudeGeometry(front, {depth: .12, bevelEnabled: false})
      .translate(0, 0, 1.89)));
  }
  add('c06-gate-porch-and-court-balcony', trimStone, gateDetails, 'facade', [.6, .36, 0]);
  // The clock faces the lower court.
  const clockY = gateTop + 1.65;
  const gateClockFace = new THREE.CircleGeometry(.68, 32).rotateY(-Math.PI / 2)
    .translate(gateOuter - gateDepth - .03, clockY, gateZ);
  const gateClockMetal: Geometry[] = [
    new THREE.TorusGeometry(.74, .08, 8, 28).rotateY(Math.PI / 2).translate(gateOuter - gateDepth - .05, clockY, gateZ),
    box(.04, .45, .055, gateOuter - gateDepth - .09, clockY + .17, gateZ),
    bar([gateOuter - gateDepth - .09, clockY, gateZ], [gateOuter - gateDepth - .09, clockY - .16, gateZ + .30], .05, .055),
  ];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    gateClockMetal.push(box(.045, .14, .05, 0, .53, 0).rotateX(a)
      .translate(gateOuter - gateDepth - .075, clockY, gateZ));
  }
  const gateClockMesh = add('c06-gatehouse-clock-dial', trimStone, [gateClockFace], 'facade', [.60, .36, 0]);
  if (gateClockMesh) gateClockMesh.userData.clock = { x: (gateOuter - gateDepth) / UNIT, y: clockY / UNIT, z: gateZ / UNIT, radius: .74 / UNIT };
  add('c06-gatehouse-clock-ring-and-hands', iron, gateClockMetal, 'facade', [.60, .36, 0], 'dark');
  // Small stone pinnacles step up the crow-gable flanks and crown its top,
  // as on the photograph's gatehouse cornice.
  const gatePinnacles: Geometry[] = [];
  for (let i = 0; i < 5; i++) {
    const r = .86 + i * .91;
    const y = gateTop + (5 - i) * .91;
    for (const sign of [-1, 1]) {
      const pz = gateZ + sign * (r - .18);
      gatePinnacles.push(box(.34, .5, .34, gateOuter + .04, y + .25, pz),
        cylinder(.22, .02, .62, gateOuter + .04, y + .5, pz, 4));
    }
  }
  for (const sign of [-1, 1]) {
    gatePinnacles.push(box(.34, .5, .34, gateOuter + .04, gateTop + 5.46 + .25, gateZ + sign * .62),
      cylinder(.22, .02, .62, gateOuter + .04, gateTop + 5.96, gateZ + sign * .62, 4));
  }
  const gatePinnacleMesh = add('c06-gatehouse-gable-pinnacles', trimStone, gatePinnacles, 'crown', [.60, .36, 0]);
  if (gatePinnacleMesh) gatePinnacleMesh.userData.count = gatePinnacles.length / 2;
  // The flat shoulders either side of the crow-stepped gable end in a low
  // battlement (visible on the 1870s photochrom and the roof-cornice text),
  // not in the bare wall top the earlier model stopped at.
  const gateParapet: Geometry[] = [];
  for (const faceX of [gateOuter - .14, gateOuter - gateDepth + .14]) {
    for (const sign of [-1, 1]) {
      const atCourt = faceX < gateOuter - gateDepth / 2;
      const y = atCourt ? gateTop : shoulder;
      gateParapet.push(box(.80, .16, atCourt ? 2.2 : 6.6, faceX, y + .08, gateZ + sign * (atCourt ? 6.1 : 11.15)));
      for (const u of atCourt ? [5.15, 6.09, 7.03] : [8.85, 11.0, 13.15]) {
        gateParapet.push(box(.60, .90, atCourt ? .62 : 1.10, faceX, y + .61, gateZ + sign * u));
      }
    }
  }
  const gateParapetMesh = add('c06-gatehouse-crenellated-parapet', trimStone, gateParapet, 'crown', [.60, .36, 0]);
  if (gateParapetMesh) {
    gateParapetMesh.userData.parapet = { merlons: 12, perFace: 6, eaveY: shoulder / UNIT };
  }
  const approach: Geometry[] = [footprint(steps, 4.8, 9.57),
    box(1.28, .21, 5.42, gateOuter - .34, 14.35, gateZ)];
  const rampParapets: Geometry[] = [];
  for (let i = 0; i < 9; i++) {
    const [x1, z1] = steps[i];
    const [x2, z2] = steps[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const angle = -Math.atan2(dz, dx);
    const middleX = (x1 + x2) / 2;
    const middleZ = (z1 + z2) / 2;
    rampParapets.push(box(Math.hypot(dx, dz) + .25, 1, .46, 0, 0, 0)
      .rotateY(angle).translate(middleX, 14.77, middleZ));
    approach.push(box(.76, 9.5, 1.35, 0, 0, 0).rotateY(angle).translate(middleX, 9.48, middleZ));
  }
  rampParapets.push(box(3.3, .88, .43, gateOuter + 1.55, 14.8, -3.16));
  rampParapets.push(box(.43, .88, 8.45, gateOuter + .04, 14.8, -8.76));
  add('c06-approach-and-threshold', paving, approach, 'foundation', [.38, -.26, 0]);
  const gateRampParapetMesh = add('c06-approach-ramp-parapets', trimStone, rampParapets, 'foundation', [.38, -.26, 0]);
  if (gateRampParapetMesh) gateRampParapetMesh.userData.count = rampParapets.length;

  const squareX = 35.7;
  const squareZ = -12.6;
  const squareBase = 18.34;
  const squareTip = squareBase + 45;
  const headOffset = 2.1;
  const lanternOffset = 1.1;
  const square: Geometry[] = [];
  const squareCorbels: Geometry[] = [];
  // The square shaft carries a flared masonry head and a round lantern.
  // Three pointed openings per face cut into the flared stone head.
  const faces: Aperture[] = [[-.8, 24, .69, .95], [.8, 33.75, .64, .94], [0, 39.1, .93, 1.10]];
  for (let i = 0; i < 4; i++) {
    const rotate = i * Math.PI / 2;
    const face = (g: Geometry) => g.rotateY(rotate).translate(squareX, 0, squareZ);
    const visibleFaces = i === 3 ? faces.slice(1) : faces;
    wall(square, frameProfile(6.7, 47.4 + headOffset, 12.2), visibleFaces, .88, g => face(g.translate(0, 0, 2.47)));
    for (const [u, y, width, stem] of visibleFaces) {
      recesses.push(face(relief(semicircularArch(width, stem, y, u), .14).translate(0, 0, 2.64)));
    }
    const head = (g: Geometry) => face(g.translate(0, headOffset, 0));
    for (const s of [-2.23, 0, 2.23]) {
      const arch = shape(frameProfile(2.23, 47.68, 41.65));
      const opening: Plan[] = [[-.67, 41.98], [.67, 41.98], [.97, 44.43], [.92, 45.05],
        [.74, 45.49], [.42, 45.96], [0, 46.32], [-.42, 45.96], [-.74, 45.49],
        [-.92, 45.05], [-.97, 44.43]];
      arch.holes.push(shape(opening));
      const support = new THREE.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false });
      const pos = support.getAttribute('position');
      for (let j = 0; j < pos.count; j++) {
        const offset = (pos.getY(j) - 41.65) * .198;
        pos.setZ(j, 3.12 + pos.getZ(j) * (.36 + offset));
      }
      support.computeVertexNormals();
      squareCorbels.push(head(support.translate(s, 0, 0)));
      const back = relief(opening, .06).translate(s, 0, 3.34);
      recesses.push(head(back));
      square.push(head(box(1.76, 1.15, .9, s, 46.97, 3.79)));
    }
    for (const sign of [-1, 1]) {
      square.push(head(box(.44, 6.02, .63, 0, 0, 0).rotateX(.2).translate(sign * 3.3, 44.52, 3.87)));
    }
  }
  square.push(box(9.5, .83, 9.5, squareX, 47.58 + headOffset, squareZ),
    box(8.66, .32, 8.66, squareX, 47.14 + headOffset, squareZ),
    cylinder(3.14, 3.14, 2.25, squareX, 47.9 + headOffset, squareZ, 24),
    cylinder(3.14, 3.28, 1.65, squareX, 53.2 - lanternOffset, squareZ, 28),
    cylinder(3.28, 3.28, .84, squareX, 54.84 - lanternOffset, squareZ, 28),
    cylinder(3.78, 3.78, .78 + lanternOffset, squareX, 55.67 - lanternOffset, squareZ, 28));
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    const lantern = (g: Geometry) => g.translate(0, 0, 3.52).rotateY(a).translate(squareX, 0, squareZ);
    square.push(lantern(box(.72, 2.67, .58, 0, 57.72, 0)));
    square.push(lantern(box(1.68, .18, .57, 0, 56.46, 0)));
    square.push(lantern(box(1.73, .25, .54, 0, 58.88, 0)));
    panes.push(lantern(box(1.62, 2.5, .08, 0, 57.64, -.33)));
    trim.push(lantern(box(.37, .5, .4, 0, 56.68, .28)));
    trim.push(lantern(box(1.68, .21, .79, 0, 54.79, .03)));
    const pier = (g: Geometry) => g.rotateY(a).translate(squareX, -lanternOffset, squareZ);
    const frieze = shape(frameProfile(1.63, 55.67, 53.9));
    const niche = semicircularArch(1.09, .61, 54.02, 0, 16);
    frieze.holes.push(shape(niche));
    square.push(pier(new THREE.ExtrudeGeometry(frieze, {depth: .63, bevelEnabled: false})
      .translate(0, 0, 3.15)));
    recesses.push(pier(relief(niche, .08).translate(0, 0, 3.25)));
    trim.push(pier(box(.51, .26, .66, -.8, 53.93, 3.47)));
    trim.push(pier(box(1.68, .19, .69, 0, 55.62, 3.55)));
  }
  slates.push(cylinder(4.06, .14, squareTip - 59.26, squareX, 58.95, squareZ, 24));
  flashings.push(bar([squareX, squareTip - .31, squareZ], [squareX, squareTip, squareZ], .10));
  add('c05-square-tower-and-overhanging-corbels', limestone, square, 'structure', [.33, .66, -.29]);
  const squareCorbelMesh = add('c05-square-tower-pointed-corbels', limestone, squareCorbels, 'structure', [.33, .66, -.29]);
  if (squareCorbelMesh) {
    squareCorbelMesh.userData.count = squareCorbels.length;
    squareCorbelMesh.userData.perFace = 3;
  }

  const roundTower = (id: string, x: number, z: number, r: number, bottom: number, cone: number,
    tip: number, mat: THREE.Material, collars: number[], dormerCount: number) => {
    const shaftEnd = dormerCount ? cone - 3.62 : cone;
    const bodies: Geometry[] = [cylinder(r * 1.06, r * .96, shaftEnd - bottom, x, bottom, z, 24)];
    if (dormerCount) {
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        const gallery = (g: Geometry) => g.translate(0, 0, r * .855).rotateY(a).translate(x, 0, z);
        wall(bodies, frameProfile(r * .40, cone, shaftEnd), [[0, shaftEnd + .71, .60, 1.4]], .51, gallery);
      }
    }
    const ledge: Geometry[] = [];
    for (const y of collars) {
      bodies.push(lathe([[r * .96, 0], [r * 1.17, 1.13], [r * 1.18, 2.02], [r, 2.21]], x, y, z, 24));
      for (let j = 0; j < 12; j++) {
        ledge.push(bar([0, y + .15, r * .97], [0, y + 1.34, r * 1.14], .23)
          .rotateY(j * Math.PI / 6).translate(x, 0, z));
      }
    }
    const isGate = id.startsWith('c06');
    const isStair = id.includes('stair-tower');
    for (const y of collars) {
      for (let j = 0; j < 16; j++) {
        const a = j * Math.PI / 8;
        const pier = (g: Geometry) => g.rotateY(a).translate(x, 0, z);
        ledge.push(pier(box(.33, 1.45, .58, 0, 0, 0).rotateX(.42).translate(0, y + .78, r * 1.08)));
        if (isGate || isStair) {
          ledge.push(pier(box(r * .21, .74, .39, 0, y + 2.35, r * 1.12)));
        }
      }
    }
    if (isStair || isGate) {
      const rows = isGate ? [16.5, 21.3, 25.8] : [18, 23, 28, 33, 38];
      for (const [i, y] of rows.entries()) {
        for (const angle of [0, Math.PI]) {
          const a = angle + i * .34;
          const radius = r * (1.06 - .1 * (y - bottom) / (shaftEnd - bottom));
          const window = (g: Geometry) => g.rotateY(a).translate(x, 0, z);
          panes.push(window(relief(semicircularArch(.65, 1.02, y), .12).translate(0, 0, radius - .05)));
          ledge.push(window(box(.9, .2, .35, 0, y, radius)));
        }
      }
    }
    const cones: Geometry[] = [cylinder(r * 1.07, .12, tip - cone - .79, x, cone, z, 24)];
    for (let i = 0; i < dormerCount; i++) {
      const a = i * 2 * Math.PI / dormerCount;
      const position = (g: Geometry) => g.translate(0, 0, r * .97).rotateY(a).translate(x, 0, z);
      const hood: Plan[] = [[-.49, cone + 1.0], [.49, cone + 1.0], [.49, cone + 1.81],
        [0, cone + 2.47], [-.49, cone + 1.81]];
      wall(bodies, hood, [[0, cone + 1.09, .59, .57]], .19, position);
      cones.push(position(relief([[-.60, cone + 1.83], [0, cone + 2.63], [.60, cone + 1.83],
        [.47, cone + 1.82], [0, cone + 2.45], [-.47, cone + 1.82]], .78).translate(0, 0, -.51)));
    }
    flashings.push(sphere(.21, x, tip - .71, z, 10, 7), bar([x, tip - .87, z], [x, tip, z], .105));
    const lift: Point = [x * .012, .59, z * .025];
    add(id + '-shaft-and-taper', mat, bodies, 'structure', lift);
    add(id + '-corbels', trimStone, ledge, 'facade', lift);
    const coneMesh = add(id + '-slate-cone', slate, cones, 'crown', lift, 'dark');
    if (coneMesh && dormerCount) {
      coneMesh.userData.lucarnes = dormerCount;
      coneMesh.userData.galleryBays = 16;
    }
  };
  roundTower('c03-north-stair-tower', -46.8, -12.6, 3.68, 12.32, 62.3, 77.32, limestone, [43.8, 55.2], 4);
  roundTower('c04-south-stair-tower', -39.6, 8.6, 2.82, 12.3, 49.5, 61.3, limestone, [42.6, 47.3], 3);
  const cornerRooms: Geometry[] = [];
  for (const s of [-1, 1]) {
    const corner = (g: Geometry) => west(g.translate(s * 9.82, 0, .28));
    for (let side = 0; side < 4; side++) {
      const face = (g: Geometry) => corner(g.translate(0, 0, .97).rotateY(side * Math.PI / 2));
      wall(cornerRooms, frameProfile(2.55, 47.04, 43.1), [[0, 44.18, .72, 1.13]], .31, face);
    }
    cornerRooms.push(corner(box(2.78, .55, 2.78, 0, 43.15, 0)));
    cornerRooms.push(corner(box(2.85, .32, 2.85, 0, 47.08, 0)));
    for (const x of [-.93, .93]) {
      cornerRooms.push(corner(box(.48, 2.47, 1.33, 0, 0, 0).rotateX(.51).translate(x, 41.78, .35)));
    }
    slates.push(corner(cylinder(2.16, .08, 4.45, 0, 47.19, 0, 4).rotateY(Math.PI / 4)));
    flashings.push(corner(sphere(.19, 0, 51.69, 0, 10, 7)), corner(bar([0, 51.55, 0], [0, 52.17, 0], .07)));
  }
  add('c04-west-gable-corner-rooms', limestone, cornerRooms, 'structure', [-.52, .52, 0]);
  roundTower('c04-knights-house', 13.0, -19.4, 2.25, 19.1, 37.3, 41.7, limestone, [34.3], 0);
  roundTower('c06-gate-north', 62.51, -17.58, 2.69, 10.9, 30.96, 34.1, limestone, [28.9], 0);
  roundTower('c06-gate-south', 62.08, 16.60, 2.69, 10.9, 30.96, 34.1, limestone, [28.9], 0);
  roundTower('c03-north-crown-turret', -48.35, -9.8, 1.32, 56.9, 63.96, 69.2, limestone, [], 0);
  const eastFront = transform(-8.8, -1.02, Math.PI / 2 + .01);
  const eastBalcony: Geometry[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = s * (1.09 + i * 1.8);
      const y = 52.27 - i * 2.28;
      const niche = shape(semicircularArch(1.83, .59, y - 1.5, u, 16));
      niche.holes.push(shape(semicircularArch(1.54, .53, y - 1.45, u, 16)));
      eastBalcony.push(eastFront(new THREE.ExtrudeGeometry(niche, {depth: .23, bevelEnabled: false})));
      eastBalcony.push(eastFront(box(.21, y - 44.2, .25, u + s * .87, (y + 43.2) / 2, .12)));
    }
    const corner = (g: Geometry) => eastFront(g.translate(s * 8.75, 0, .6));
    for (let i = 0; i < 4; i++) {
      const face = (g: Geometry) => corner(g.translate(0, 0, 1.16).rotateY(i * Math.PI / 2));
      wall(eastBalcony, frameProfile(3.16, 43.5, 32.6), [[0, 34.24, 1.12, 1.42], [0, 39.31, 1.12, 1.52]], .42, face);
    }
    for (const y of [32.72, 37.42, 42.83, 43.5]) {
      eastBalcony.push(corner(box(3.55, .36, 3.55, 0, y, 0)));
    }
    eastBalcony.push(corner(box(2.7, 3.02, 1.67, 0, 0, 0).rotateX(.58).translate(0, 31.52, -.28)));
    slates.push(corner(cylinder(2.7, .08, 6.54, 0, 43.51, 0, 4).rotateY(Math.PI / 4)));
    flashings.push(corner(sphere(.16, 0, 50.05, 0, 10, 7)));
  }
  const platform = (g: Geometry) => eastFront(g.translate(0, 3.72, 0));
  eastBalcony.push(platform(box(5.11, .41, 2.39, 0, 37.83, 1.05)));
  eastBalcony.push(platform(box(5.1, .22, .28, 0, 38.71, 2.11)));
  for (let i = 0; i < 13; i++) {
    eastBalcony.push(platform(box(.14, .74, .21, (i - 6) * .38, 38.35, 2.11)));
  }
  for (const x of [-2.03, -.68, .68, 2.03]) {
    eastBalcony.push(platform(box(.55, 2.37, .74, 0, 0, 0).rotateX(.79).translate(x, 36.89, .64)));
  }
  for (const u of [-2.28, -.76, .76, 2.28]) {
    eastBalcony.push(platform(cylinder(.12, .085, 2.4, u, 38.01, 2.1, 12)));
  }
  slates.push(platform(box(5.31, .25, 2.58, 0, 0, 0).rotateX(.18).translate(0, 40.64, 1.1)));
  add('c04-east-gable-and-balcony', limestone, eastBalcony, 'structure', [-.29, .44, 0]);
  const northTowerX = -46.8;
  const northTowerZ = -12.6;
  const northOculusY = 50.1;
  const northFaceZ = northTowerZ + 3.71;
  const northTowerGlazing: Geometry[] = [
    new THREE.CircleGeometry(.64, 28).translate(northTowerX, northOculusY, northFaceZ),
  ];
  for (const u of [-1.05, 1.05]) {
    northTowerGlazing.push(
      relief(semicircularArch(.62, 1.12, 52.1, northTowerX + u), .12).translate(0, 0, northFaceZ - .14),
    );
  }
  trim.push(new THREE.TorusGeometry(.72, .10, 8, 28).translate(northTowerX, northOculusY, northFaceZ));
  const northTowerWindowMesh = add('c03-north-tower-oculus-and-slit-windows', glass, northTowerGlazing,
    'facade', [-.561, .59, -.339], 'glazing');
  if (northTowerWindowMesh) {
    northTowerWindowMesh.userData.windows = {
      oculus: { x: northTowerX / UNIT, y: northOculusY / UNIT, z: northFaceZ / UNIT, radius: .64 / UNIT },
      slits: 2,
    };
  }

  add('c11-stone-recesses', recessStone, recesses, 'facade', [0, .47, 0]);
  add('c11-dormer-limestone', limestone, masonry, 'facade', [0, .54, 0]);
  const trimMesh = add('c11-stone-jambs-columns-and-sills', trimStone, trim, 'facade', [0, .47, 0]);
  if (trimMesh) {
    trimMesh.userData.biforiumProbes = biforiumProbes;
    trimMesh.userData.biforiumMullions = biforiumMullions;
  }
  add('c11-recessed-leaded-glazing', glass, [...panes, ...roofWindows], 'facade', [0, .47, 0], 'glazing');
  add('c09-loggia-ironwork', iron, rails, 'facade', [-.52, .52, 0], 'dark');
  add('c08-slate-roof-planes', slate, slates, 'crown', [0, 1.12, 0], 'dark');
  add('c08-ridge-flashings-and-finials', sheet, flashings, 'crown', [0, 1.12, 0], 'dark');
}
