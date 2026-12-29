import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, lathe, loftPlans, pbrMat, relief, semicircularArch, shape, sphere,
  stone, type Plan, type Point } from '../engine/architecturalGeometry';

const UNIT = 20;
type Geometry = THREE.BufferGeometry;
type Aperture = [center: number, sill: number, width: number, stem: number, biforium?: boolean];

function frameProfile(width: number, top: number, bottom = 0): Plan[] {
  return [[-width / 2, bottom], [width / 2, bottom], [width / 2, top], [-width / 2, top]];
}

export function buildNeuschwanstein(ctx: ArchitectureBuilderContext) {
  const dolomite = stone(ctx, 0x66695f, .97, 0, 'sandstone');
  const limestone = stone(ctx, 0xd4cdbd, .83, 0, 'sandstone');
  const trimStone = stone(ctx, 0xeee2cf, .86, 0, 'sandstone');
  const brick = stone(ctx, 0xa75440, .88, 0, 'masonry');
  const paving = stone(ctx, 0xaba18e, .88, 0, 'masonry');
  const slate = pbrMat(ctx, { color: 0x3c444d, roughness: .63, metalness: .09, surface: 'masonry' });
  const sheet = pbrMat(ctx, { color: 0x58636b, roughness: .54, metalness: .28 });
  const iron = stone(ctx, 0x443e36, .64, .55, 'wroughtIron');
  const glass = ctx.registerNightGlow(stone(ctx, 0x4d4e51, .32, .07, 'architecturalGlass'), 0xffc987, .57, 0);
  // The weathered copper dormer scrolls and the tower-tier ashlar bands read
  // separately from the pale limestone plaster of the upper storeys.
  const bronze = pbrMat(ctx, { color: 0x8b5c3d, roughness: .54, metalness: .3, surface: 'bronze' });
  // The courtyard fronts of the gatehouse are pale yellow limestone while the
  // east, approach-facing front is cased in the only red brick of the castle.
  const courtyardLimestone = stone(ctx, 0xd9c9a3, .86, 0, 'sandstone');
  const add = (id: string, material: THREE.Material, geometries: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, material, geometries.map(g => g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT)), layer, lift, role);
    if (mesh) mesh.name = 'neuschwanstein:' + id;
    return mesh;
  };

  // Castle grid follows the gate and courtyard wing. The upper Palas turns
  // away from this axis, as surveyed in the site's longitudinal plan.
  const ridge: Plan[] = [[-74, -.2], [-67, -15], [-47, -22], [-21, -22], [5, -26], [34, -24],
    [65, -27], [76, -15], [75, 8], [60, 30], [38, 34], [15, 26], [-15, 23], [-43, 25], [-67, 21]];
  const slope: Plan[] = [[-65, 2], [-64, -9], [-45, -16], [-20, -16], [4, -20], [34, -19],
    [62, -20], [68, -12], [66, 8], [58, 21], [36, 25], [15, 21], [-20, 16], [-43, 17], [-61, 14]];
  const bed = slope.map(([x, z]): Plan => [x * .975 + 1.1, z * .91]);
  const ledge = slope.map(([x, z], i): Plan => [x + Math.sin(i * 2.3) * 3.7, z * (1.17 + .16 * Math.cos(i * 3.8))]);
  const talus = ridge.map(([x, z], i): Plan => [x - Math.cos(i * 2.3) * 3.2, z * (1.13 + .11 * Math.sin(i * 1.6))]);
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
    for (const [u, y, width, stem, paired] of apertures) {
      const hole = semicircularArch(width, stem, y, u, 12);
      large.holes.push(shape(hole));
      const outer = semicircularArch(width + .42, stem + .10, y - .13, u, 12);
      const casing = shape(outer);
      casing.holes.push(shape(hole));
      trim.push(place(new THREE.ExtrudeGeometry(casing, { depth: .22, bevelEnabled: false })
        .translate(0, 0, depth - .03)));
      trim.push(place(box(width + .43, .17, .46, u, y - .08, depth - .04)));
      if (!open) panes.push(place(relief(hole, .10).translate(0, 0, .09)));
      if (paired) {
        const column = stem + width * .37;
        // The recessed leaded panel sits at z=.09...19. The stone mullion must
        // stand in front of it, or the broad paired windows read as one blank
        // pane (the photographed biforia show a clear centre colonnette).
        const face = depth + .035;
        trim.push(place(cylinder(.15, .135, column, u, y, face, 12)),
          place(box(.46, .24, .44, u, y + .02, face - .05)),
          place(box(.42, .16, .35, u, y + column - .23, face - .05)),
          place(cylinder(.24, .19, .16, u, y + column - .10, face, 12)));
        biforiumMullions += 1;
        if (biforiumProbes.length < 8) {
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

  const palas = [{ id: 'throne', x: -53, z: .7, w: 21.4, l: 22.8, yaw: .235, top: 50.1, rise: 18.5,
    lengths: [5, 3, 5, 5, 6], dormers: [4, 3] as [number, number] },
  { id: 'residence', x: -24.9, z: -1.7, w: 22.6, l: 34.1, yaw: .01, top: 47.9, rise: 18.0,
    lengths: [5, 6, 7, 6, 7], dormers: [5, 5] as [number, number] }];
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
  const palasChimneyCaps: Geometry[] = [];
  const palasChimneyFlues: Geometry[] = [];
  const palasChimneyInfo: Array<{ block: string; x: number; z: number; top: number }> = [];
  const palasCorbels: Geometry[] = [];
  const palasFriezeInfo: Array<{ block: string; side: number; count: number }> = [];
  const palasSeams: Geometry[] = [];
  const palasGableKnight: Geometry[] = [];
  const palasGableLion: Geometry[] = [];
  for (const { id, x, z, w, l, yaw, top, rise, lengths, dormers } of palas) {
    const place = transform(x, z, yaw);
    const shell: Geometry[] = [];
    for (const sign of [-1, 1]) {
      const panel = (g: Geometry) => place(g.rotateY(sign < 0 ? Math.PI : 0).translate(0, 0, sign * (w / 2 - 1.20)));
      const holes: Aperture[] = [];
      for (const [index, n] of lengths.entries()) {
        const count = sign > 0 && index === 2 ? n - 1 : n;
        for (let i = 0; i < count; i++) {
          const u = ((i + .5) / count - .5) * (l - 1.7);
          holes.push([u, 19.4 + index * 5.43, index > 1 ? 2.16 : 1.49, index > 1 ? 1.20 : .95, index > 1]);
        }
        trim.push(place(box(l + .35, .24, .33, 0, 18.57 + index * 5.43, sign * (w / 2 - .04))));
      }
      wall(shell, frameProfile(l, top, 12.3), holes, 1.2, panel);
      shell.push(place(box(l - .3, .79, .83, 0, top - .41, sign * (w / 2 - .31))));
    }
    for (const side of [-1, 1]) {
      const panel = (g: Geometry) => place(g.rotateY(side * Math.PI / 2).translate(side * (l / 2 - 1.27), 0, 0));
      const outline: Plan[] = [[-w / 2, 12.35], [w / 2, 12.35], [w / 2, top], [0, top + rise - .54], [-w / 2, top]];
      const holes: Aperture[] = [[-4.1, 37.5, 2.2, 1.9, true], [4.1, 37.5, 2.2, 1.9, true],
        [0, top - .7, 3.15, 2.42, true], [-3.1, top + 3.3, 1.05, 1.03], [3.1, top + 3.3, 1.05, 1.03]];
      wall(shell, outline, holes, 1.27, panel);
    }
    // Keep the wall reveals and a separate set of floor depths in the section.
    for (const floor of [17.5, 23.0, 28.4, 33.8, 39.2, 44.6]) shell.push(place(box(l - 1.4, .34, w - 1.4, 0, floor, 0)));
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

    // The south photographs show no giant stone dormers on the Palas slopes:
    // the roof is broken only by the small stone gablets with weathered copper
    // hoods and scrolled crests, plus banded white stone chimneys.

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
      const turretX = l * .18;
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
        palasCorbels.push(place(box(.36, .32, .36, cx, top - 1.14, sign * (w / 2 - .06))),
          place(box(.54, .14, .42, cx, top - .9, sign * (w / 2 - .03))));
      }
      palasFriezeInfo.push({ block: id, side: sign, count: corbelCount });
      const seamCount = Math.max(12, Math.round(l / 1.35));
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
    palasRoofs.userData.palasRoofs = palas.map(({ id, w, top, rise, l }) => ({ id, width: w, length: l, eave: top, rise }));
  }
  const palasDormers = add('c08-palas-roof-wall-dormers', limestone, palasRoofDormerBodies, 'crown', [0, 1.12, 0]);
  if (palasDormers) palasDormers.userData.dormers = palasDormerInfo;
  add('c08-palas-dormer-glazing', glass, palasRoofDormerGlazing, 'crown', [0, 1.12, 0], 'glazing');
  add('c08-palas-dormer-copper-hoods', bronze, palasRoofDormerHoods, 'crown', [0, 1.12, 0], 'dark');
  const palasCrestMesh = add('c08-palas-dormer-scroll-crests', bronze, palasRoofDormerCrests, 'crown', [0, 1.12, 0], 'dark');
  if (palasCrestMesh) palasCrestMesh.userData.ornaments = palasRoofDormerCrests.length;
  add('c08-palas-ridge-cresting', iron, palasRidgeCresting, 'crown', [0, 1.12, 0], 'dark');
  add('c08-palas-ridge-turret', limestone, palasRidgeTurrets, 'crown', [0, 1.12, 0]);
  add('c08-palas-ridge-turret-slate-spire', slate, palasTurretSlates, 'crown', [0, 1.12, 0], 'dark');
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
  add('c02-palas-oblique-junction', limestone, [footprint([[-44.6, -11], [-41.5, -12.9], [-38.6, -12.86],
    [-38.5, 9.43], [-43.5, 11.21]], 12.3, 35.5)], 'structure', [-.29, .44, 0]);

  const loggia: Geometry[] = [];
  const loggiaColumns: Geometry[] = [];
  const loggiaOpenProbes: Array<{ center: number[]; outward: number[] }> = [];
  const loggiaPierProbes: Array<{ center: number[]; outward: number[] }> = [];
  const loggiaPlace = transform(-66.45, 3.37, .235 - Math.PI / 2);
  const arcade: Aperture[] = [];
  for (const [sill, count, width] of [[37.3, 5, 2.48], [42.9, 5, 2.48]]) {
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * 2.87;
      arcade.push([u, sill, width, 1.16]);
      // The photographed arcade is biforate: one slender centre colonnette
      // divides every bay into two sub-arches above its balustrade.
      loggiaColumns.push(
        loggiaPlace(cylinder(.105, .085, 1.04, u, sill + .06, 1.04, 10)),
        loggiaPlace(box(.34, .15, .30, u, sill + 1.09, 1.04)),
        loggiaPlace(box(.30, .12, .28, u, sill + .02, 1.04)),
      );
      const center = placedPoint(loggiaPlace, u, sill + .55, .48).multiplyScalar(1 / UNIT);
      const ahead = placedPoint(loggiaPlace, u, sill + .55, 1.0).multiplyScalar(1 / UNIT);
      loggiaOpenProbes.push({
        center: center.toArray() as [number, number, number],
        outward: ahead.sub(center).normalize().toArray() as [number, number, number],
      });
    }
    for (const u of [-1.435, 1.435]) {
      const center = placedPoint(loggiaPlace, u, sill + .55, .48).multiplyScalar(1 / UNIT);
      const ahead = placedPoint(loggiaPlace, u, sill + .55, 1.0).multiplyScalar(1 / UNIT);
      loggiaPierProbes.push({
        center: center.toArray() as [number, number, number],
        outward: ahead.sub(center).normalize().toArray() as [number, number, number],
      });
    }
    loggia.push(loggiaPlace(box(15.2, .49, 3.8, 0, sill - .19, -.93)));
    rails.push(loggiaPlace(bar([-7.27, sill + .67, 1.1], [7.27, sill + .67, 1.1], .12)));
    for (let i = -14; i <= 14; i++) rails.push(loggiaPlace(box(.065, .62, .11, i * .51, sill + .32, 1.1)));
  }
  wall(loggia, frameProfile(15.45, 47.5, 36.93), arcade, .97, loggiaPlace, true);
  loggia.push(loggiaPlace(box(15.4, 1.4, 3.34, 0, 36.16, -.97)));
  for (const x of [-6.71, -3.40, 0, 3.40, 6.71]) {
    loggia.push(loggiaPlace(relief([[-.49, 34.11], [.49, 34.11], [.61, 36.5], [-.60, 36.5]], 1.51)
      .translate(x, 0, -.53)));
  }
  // The loggia roof sheds towards the valley and has to seat on the top of
  // the arcade. The old negative tilt lifted its outer edge about .25 m clear
  // of the wall top, leaving an open slot under the west eave.
  slates.push(loggiaPlace(box(15.92, .26, 3.50, 0, 0, 0).rotateX(.08).translate(0, 47.71, -.63)));
  const loggiaCornice: Geometry[] = [loggiaPlace(box(15.92, .30, 1.10, 0, 47.30, .57))];
  const loggiaMesh = add('c09-west-two-storey-open-loggia', limestone, loggia, 'structure', [-.52, .52, 0]);
  if (loggiaMesh) {
    loggiaMesh.userData.bays = { storeys: 2, perStorey: 5 };
    loggiaMesh.userData.openProbes = loggiaOpenProbes;
    loggiaMesh.userData.pierProbes = loggiaPierProbes;
  }
  const loggiaColumnMesh = add('c09-loggia-biforium-colonettes', trimStone, loggiaColumns, 'facade', [-.52, .52, 0]);
  if (loggiaColumnMesh) loggiaColumnMesh.userData.count = loggiaColumns.length / 3;
  const loggiaCorniceMesh = add('c09-loggia-roof-cornice', trimStone, loggiaCornice, 'facade', [-.52, .52, 0]);
  if (loggiaCorniceMesh) {
    loggiaCorniceMesh.userData.joint = {
      wallTop: 47.5 / UNIT,
      roofEave: 47.44 / UNIT,
      eave: placedPoint(loggiaPlace, 0, 47.44, 1.05).multiplyScalar(1 / UNIT).toArray(),
      inner: placedPoint(loggiaPlace, 0, 47.50, .50).multiplyScalar(1 / UNIT).toArray(),
    };
  }

  const court: Geometry[] = [footprint([[-13.0, -12.1], [34.7, -12.1], [35.7, -4.0], [39.3, .75],
    [36.6, 5.25], [34.5, 17.5], [-13, 17.5]], 13.94, 2.45),
  footprint([[34.3, -15.7], [59.6, -15.7], [59.6, 20.2], [35.2, 20.2]], 12.2, 2.22)];
  for (let i = 0; i < 12; i++) {
    const y = 14.31 + i * .172;
    court.push(box(.38, y - 13.84, 6.9, 36.5 - i * .32, (y + 13.84) / 2, 14.14));
  }
  add('c07-upper-and-lower-courts', paving, court, 'foundation', [0, -.20, 0]);
  const enclosure: Geometry[] = [];
  for (const [x, z, length, depth, h] of [[9.7, -17.1, 46.3, 5.8, 14.9], [47.6, -15.2, 24.9, 4.6, 8.5],
    [-6.5, -21.0, 13.7, 11.2, 20.2], [3.3, 14.8, 17.8, 11.1, 14], [11.5, 14.25, 8.0, 9.5, 12.3]]) {
    const place = transform(x, z);
    for (const s of [-1, 1]) {
      const openings: Aperture[] = [];
      const rows = Math.round(h / 5.5);
      const count = Math.max(2, Math.round(length / 4.5));
      for (let floor = 0; floor < rows; floor++) {
        for (let k = 0; k < count; k++) openings.push([((k + .5) / count - .5) * length * .9,
          16.0 + floor * 4.27, 1.27, 1.0, floor === rows - 1 && depth > 8]);
      }
      wall(enclosure, frameProfile(length, 14 + h, 11.9), openings, .81,
        (g) => place(g.rotateY(s < 0 ? Math.PI : 0).translate(0, 0, s * (depth / 2 - .81))));
    }
    enclosure.push(place(box(.95, h + 2.1, depth, -length / 2, 13 + h / 2, 0)),
      place(box(.95, h + 2.1, depth, length / 2, 13 + h / 2, 0)));
    wingRoof(length, depth, 14 + h, depth * .43, place, depth > 8 ? [2, 3] : [0, 0]);
  }
  add('c07-knights-bower-and-connecting-wings', limestone, enclosure, 'structure', [.26, .40, 0]);
  const unbuilt: Plan[] = [[11.5, -4.4], [19.2, -4.4], [23.25, -1.25], [23.25, 3.1], [19.2, 5.8], [11.5, 5.8]];
  const chapelTrace = unbuilt.map(([x, z], i) => {
    const [nx, nz] = unbuilt[(i + 1) % unbuilt.length];
    return bar([x, 16.42, z], [nx, 16.42, nz], .085);
  });
  add('c10-unbuilt-chapel-paving-trace', trimStone, chapelTrace, 'foundation', [0, -.20, 0]);

  const gate: Geometry[] = [];
  const gateCourtyard: Geometry[] = [];
  const gateDepth = 8.42;
  const gateOuter = 63.1;
  const gateLower = 14.30;
  const gateTop = 28.36;
  const gateWidth = 34.1;
  const gateZ = -.22;
  const stepGable: Plan[] = [[-gateWidth / 2, gateLower], [gateWidth / 2, gateLower], [gateWidth / 2, gateTop]];
  for (let i = 5; i >= 0; i--) {
    const r = 1.25 + i * 1.32;
    const y = gateTop + (6 - i) * .91;
    stepGable.push([r, stepGable[stepGable.length - 1][1]], [r, y]);
  }
  for (let i = 0; i < 6; i++) {
    const r = 1.25 + i * 1.32;
    const y = gateTop + (5 - i) * .91;
    stepGable.push([-r, stepGable[stepGable.length - 1][1]], [-r, y]);
  }
  stepGable.push([-gateWidth / 2, gateTop]);
  const gateHoles: Aperture[] = [[0, gateLower + .06, 4.55, 2.56],
    [-4.8, 22.65, 1.56, 1.2, true], [0, 23.0, 2.26, 1.61, true], [4.8, 22.65, 1.56, 1.2, true],
    [-12.15, 21.65, 1.53, 1.02], [12.15, 21.65, 1.53, 1.02], [0, 28.88, 1.19, .95]];
  const exterior = transform(gateOuter - 1.03, gateZ, Math.PI / 2);
  const interior = transform(gateOuter - gateDepth + 1.03, gateZ, -Math.PI / 2);
  wall(gate, stepGable, gateHoles, 1.03, exterior, true);
  // The brick casing belongs to the east approach front only; the courtyard
  // side of the same gatehouse is dressed in pale yellow limestone.
  wall(gateCourtyard, stepGable, gateHoles, 1.03, interior, true);
  for (const [u, y, w, stem] of gateHoles.slice(1)) {
    panes.push(exterior(relief(semicircularArch(w, stem, y, u), .11)));
    panes.push(interior(relief(semicircularArch(w, stem, y, u), .11)));
  }
  gate.push(box(gateDepth, gateTop - gateLower - .01, .95, gateOuter - gateDepth / 2,
    (gateTop + gateLower) / 2, gateZ - gateWidth / 2 + .45),
  box(gateDepth, gateTop - gateLower - .01, .95, gateOuter - gateDepth / 2,
    (gateTop + gateLower) / 2, gateZ + gateWidth / 2 - .45));
  gate.push(box(gateDepth - .15, 4.3, .8, gateOuter - gateDepth / 2, gateLower + 2.16, gateZ - 2.35),
    box(gateDepth - .15, 4.3, .8, gateOuter - gateDepth / 2, gateLower + 2.16, gateZ + 2.35),
    box(gateDepth - .15, .62, 5.2, gateOuter - gateDepth / 2, gateLower + 5.02, gateZ));
  wingRoof(gateWidth - 1.3, gateDepth + .19, gateTop, 4.92,
    transform(gateOuter - gateDepth / 2, gateZ, Math.PI / 2));
  const steps: Plan[] = [[gateOuter - .03, -3.3], [gateOuter + 8.9, -3.3], [gateOuter + 10.5, 0], [gateOuter + 7.2, 3.6],
    [gateOuter - .03, 3.16]];
  const gateMesh = add('c06-gatehouse-open-passage', brick, gate, 'structure', [.60, .36, 0]);
  if (gateMesh) gateMesh.userData.eave = gateTop / UNIT;
  add('c06-gatehouse-courtyard-limestone', courtyardLimestone, gateCourtyard, 'structure', [.60, .36, 0]);
  // Round clock dial on the crow-stepped gable, with dark ring and hands.
  const clockY = gateTop + 3.55;
  const gateClockFace = new THREE.CircleGeometry(.68, 32).rotateY(Math.PI / 2)
    .translate(gateOuter + .03, clockY, gateZ);
  const gateClockMetal: Geometry[] = [
    new THREE.TorusGeometry(.74, .08, 8, 28).rotateY(Math.PI / 2).translate(gateOuter + .05, clockY, gateZ),
    box(.04, .45, .055, gateOuter + .09, clockY + .17, gateZ),
    bar([gateOuter + .09, clockY, gateZ], [gateOuter + .09, clockY - .16, gateZ + .30], .05, .055),
  ];
  const gateClockMesh = add('c06-gatehouse-clock-dial', trimStone, [gateClockFace], 'facade', [.60, .36, 0]);
  if (gateClockMesh) gateClockMesh.userData.clock = { x: gateOuter / UNIT, y: clockY / UNIT, z: gateZ / UNIT, radius: .74 / UNIT };
  add('c06-gatehouse-clock-ring-and-hands', iron, gateClockMetal, 'facade', [.60, .36, 0], 'dark');
  // Small stone pinnacles step up the crow-gable flanks and crown its top,
  // as on the photograph's gatehouse cornice.
  const gatePinnacles: Geometry[] = [];
  for (let i = 0; i < 5; i++) {
    const r = 1.25 + i * 1.32;
    const y = gateTop + (5 - i) * .91;
    for (const sign of [-1, 1]) {
      const pz = gateZ + sign * (r - .18);
      gatePinnacles.push(box(.34, .5, .34, gateOuter + .04, y + .25, pz),
        cylinder(.22, .02, .62, gateOuter + .04, y + .5, pz, 4));
    }
  }
  for (const sign of [-1, 1]) {
    gatePinnacles.push(box(.34, .5, .34, gateOuter + .04, gateTop + 5.46 + .25, gateZ + sign * .95),
      cylinder(.22, .02, .62, gateOuter + .04, gateTop + 5.96, gateZ + sign * .95, 4));
  }
  const gatePinnacleMesh = add('c06-gatehouse-gable-pinnacles', trimStone, gatePinnacles, 'crown', [.60, .36, 0]);
  if (gatePinnacleMesh) gatePinnacleMesh.userData.count = gatePinnacles.length / 2;
  // The flat shoulders either side of the crow-stepped gable end in a low
  // battlement (visible on the 1870s photochrom and the roof-cornice text),
  // not in the bare wall top the earlier model stopped at.
  const gateParapet: Geometry[] = [];
  for (const faceX of [gateOuter - .14, gateOuter - gateDepth + .14]) {
    for (const sign of [-1, 1]) {
      gateParapet.push(box(.80, .16, 6.6, faceX, gateTop + .08, gateZ + sign * 11.15));
      for (const u of [8.85, 11.0, 13.15]) {
        gateParapet.push(box(.60, .90, 1.10, faceX, gateTop + .61, gateZ + sign * u));
      }
    }
  }
  const gateParapetMesh = add('c06-gatehouse-crenellated-parapet', trimStone, gateParapet, 'crown', [.60, .36, 0]);
  if (gateParapetMesh) {
    gateParapetMesh.userData.parapet = { merlons: 12, perFace: 6, eaveY: gateTop / UNIT };
  }
  add('c06-approach-and-threshold', paving, [loftPlans(steps, steps, 10.8, 14.28),
    footprint(steps.slice(0, 5), 14.25, .12), box(1.28, .21, 5.42, gateOuter - .34, 14.35, gateZ)], 'foundation', [.38, -.26, 0]);
  // A low limestone parapet follows both flanks of the approach ramp (the
  // gateway photochrom shows the wide rise framed by stone cheeks). Without
  // them the ramp read as a bare slab hanging off the gate front.
  const rampParapets: Geometry[] = [];
  for (const [x1, z1, x2, z2] of [[gateOuter + .02, -3.28, gateOuter + 8.9, -3.28],
    [gateOuter + 8.9, -3.3, gateOuter + 10.5, 0], [gateOuter + 7.2, 3.6, gateOuter + 10.5, 0],
    [gateOuter + .02, 3.16, gateOuter + 7.2, 3.6]] as Array<[number, number, number, number]>) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    rampParapets.push(new THREE.BoxGeometry(Math.hypot(dx, dz), 1.0, .46)
      .rotateY(-Math.atan2(dz, dx)).translate((x1 + x2) / 2, 14.28 + .5, (z1 + z2) / 2));
  }
  const gateRampParapetMesh = add('c06-approach-ramp-parapets', trimStone, rampParapets, 'foundation', [.38, -.26, 0]);
  if (gateRampParapetMesh) gateRampParapetMesh.userData.count = 4;

  const squareX = 34.7;
  const squareZ = -15.45;
  const squareBase = 16.39;
  const squareTip = squareBase + 45;
  const square: Geometry[] = [];
  const squareCorbels: Geometry[] = [];
  // The projecting watch room is carried on four large pointed blind arches
  // per face, not on scaffold-like diagonal brackets.
  const towerCorbelProfile: Plan[] = [[-.62, 43.78], [.62, 43.78], [.62, 46.25], [0, 49.42], [-.62, 46.25]];
  const faces: Aperture[] = [[-.8, 24, .69, .95], [.8, 33.75, .64, .94], [0, 41.5, .93, 1.10]];
  for (let i = 0; i < 4; i++) {
    const rotate = i * Math.PI / 2;
    wall(square, frameProfile(6.7, 45.5, 12.2), faces, .88, (g) =>
      g.translate(0, 0, 2.47).rotateY(rotate).translate(squareX, 0, squareZ));
    for (const s of [-2.12, -.72, .72, 2.12]) {
      squareCorbels.push(new THREE.ExtrudeGeometry(
        shape(towerCorbelProfile.map(([px, py]): Plan => [px + s, py])),
        { depth: .80, bevelEnabled: false },
      ).translate(0, 0, 3.28).rotateY(rotate).translate(squareX, 0, squareZ));
    }
  }
  square.push(box(8.25, .83, 8.26, squareX, 49.58, squareZ),
    cylinder(2.83, 2.91, 4.72, squareX, 49.85, squareZ, 24),
    cylinder(2.91, 3.28, 1.45, squareX, 55.58, squareZ, 24));
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    const lantern = (g: Geometry) => g.translate(0, 0, 2.58).rotateY(a).translate(squareX, 0, squareZ);
    wall(square, frameProfile(1.335, 55.79, 54.47), [[0, 54.56, .46, .66]], .38, lantern);
  }
  slates.push(cylinder(3.28, .14, squareTip - 57.37, squareX, 57.06, squareZ, 24));
  flashings.push(bar([squareX, squareTip - .31, squareZ], [squareX, squareTip, squareZ], .10));
  add('c05-square-tower-and-overhanging-corbels', limestone, square, 'structure', [.33, .66, -.29]);
  const squareCorbelMesh = add('c05-square-tower-pointed-corbels', limestone, squareCorbels, 'structure', [.33, .66, -.29]);
  if (squareCorbelMesh) {
    squareCorbelMesh.userData.count = squareCorbels.length;
    squareCorbelMesh.userData.perFace = 4;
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
    const cones: Geometry[] = [cylinder(r * 1.07, .12, tip - cone - .79, x, cone, z, 24)];
    for (let i = 0; i < dormerCount; i++) {
      const a = i * 2 * Math.PI / dormerCount;
      const position = (g: Geometry) => g.translate(0, 0, r * .82).rotateY(a).translate(x, 0, z);
      const hood: Plan[] = [[-.49, cone + 1.0], [.49, cone + 1.0], [.49, cone + 1.81],
        [0, cone + 2.47], [-.49, cone + 1.81]];
      wall(bodies, hood, [[0, cone + 1.09, .59, .57]], .19, position);
      cones.push(position(relief([[-.60, cone + 1.83], [0, cone + 2.63], [.60, cone + 1.83],
        [.47, cone + 1.82], [0, cone + 2.45], [-.47, cone + 1.82]], .78).translate(0, 0, -.51)));
    }
    flashings.push(bar([x, tip - .87, z], [x, tip, z], .105));
    const lift: Point = [x * .012, .59, z * .025];
    add(id + '-shaft-and-taper', mat, bodies, 'structure', lift);
    add(id + '-corbels', trimStone, ledge, 'facade', lift);
    const coneMesh = add(id + '-slate-cone', slate, cones, 'crown', lift, 'dark');
    if (coneMesh && dormerCount) {
      coneMesh.userData.lucarnes = dormerCount;
      coneMesh.userData.galleryBays = 16;
    }
  };
  roundTower('c03-north-stair-tower', -46.8, -13.57, 3.91, 12.32, 63.31, 77.32, limestone, [40.3, 52.0, 60.1], 4);
  // The south stair tower is the second-highest silhouette after the north tower
  // and clearly overtops the Palas ridge in the Marienbrücke photographs.
  roundTower('c04-south-stair-tower', -40.32, 7.56, 3.12, 13.61, 58.80, 74.20, limestone, [55.6], 3);
  roundTower('c04-loggia-north-oriel', -66.3, -5.3, 1.89, 36.6, 53.87, 62.80, limestone, [51.49], 0);
  roundTower('c04-loggia-south-oriel', -62.9, 12.43, 1.69, 36.4, 52.72, 59.26, limestone, [50.46], 0);
  roundTower('c04-knights-house', 13.0, -20.67, 2.45, 23.72, 32.69, 38.84, limestone, [30.34], 0);
  roundTower('c06-gate-north', 62.51, -17.58, 2.69, 10.9, 30.96, 36.08, limestone, [29.17], 0);
  roundTower('c06-gate-south', 62.08, 16.60, 2.40, 10.9, 30.38, 35.45, limestone, [28.68], 0);

  // A round oculus and two arched slit windows in the north tower shaft; both
  // are visible above the Palas roof on the south photograph.
  const northTowerX = -46.8;
  const northTowerZ = -13.57;
  const northOculusY = 54.4;
  const northFaceZ = northTowerZ + 3.91 - .21;
  const northTowerGlazing: Geometry[] = [
    new THREE.CircleGeometry(.64, 28).translate(northTowerX, northOculusY, northFaceZ),
  ];
  for (const u of [-1.05, 1.05]) {
    northTowerGlazing.push(
      relief(semicircularArch(.62, 1.12, 56.1, northTowerX + u), .12).translate(0, 0, northFaceZ - .14),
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
