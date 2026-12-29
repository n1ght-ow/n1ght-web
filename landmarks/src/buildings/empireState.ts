import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, frameWithHole, lathe, relief, sphere, stone, variation, type Plan } from '../engine/architecturalGeometry';

const UNIT = 8.22 / 443.2;
const TAU = Math.PI * 2;
const REFERENCE_MAST = 381 * UNIT;
const DECK = 320.04 * UNIT;
const WIDTH = 57 * UNIT;
const LENGTH = 129 * UNIT;
type Batch = THREE.BufferGeometry[];

export function buildEmpireState(ctx: ArchitectureBuilderContext) {
  const limestone = stone(ctx, 0xbfb2a0, .77, 0, 'masonry');
  const pale = stone(ctx, 0xd4c8b7, .72, 0, 'masonry');
  const granite = stone(ctx, 0x343233, .56, 0, 'masonry');
  const metal = stone(ctx, 0xc9ced0, .32, .82, 'brushedMetal');
  const darkMetal = stone(ctx, 0x585b59, .57, .56, 'brushedMetal');
  const windowGlass = [0x3c4851, 0x505961, 0x5b6468].map((color) =>
    ctx.registerNightGlow(stone(ctx, color, .22, .12, 'architecturalGlass'), 0xf6c287, .48, 0),
  );
  const add = (name: string, parts: Batch, material: THREE.Material, layer: ArchLayer, lift = 0) => {
    const mesh = bunch(ctx, material, parts, layer, [0, lift, 0], material === granite ? 'dark' : 'stone');
    if (mesh) mesh.name = `empire-state:${name}`;
    return mesh;
  };
  add('c01-street-curb', [box(WIDTH + .095, .022, LENGTH + .095, 0, .011, 0)], granite, 'foundation');

  // Floor numbers refer to the sill level of the next visible floor in that
  // tier. The owner publishes the observatory heights, intermediate pitches are estimated.
  const floors = [1, 6, 21, 25, 30, 72, 81, 85, 86];
  const elevations = [0, 23, 80, 95, 113, 266, 300, 316, 320.04].map((height) => height * UNIT);
  const widths = [WIDTH, .944, .907, .877, .820, .744, .640, .550];
  const lengths = [LENGTH, 2.16, 1.95, 1.72, 1.316, 1.15, .936, .811];
  // LPC LP-2000 p.16: the north/south faces are 15 bays from the 6th to the
  // 21st floor, 11 bays up to the 30th, then three groups of three bays; the
  // east/west faces run 9 / 7 / 6 / 5 bays to the same setbacks. On the street
  // fronts p.15 records three sections of 6-7-6 bays separated by two entrance
  // bays, i.e. 21 bays in total.
  const eastBays = [9, 9, 9, 7, 7, 6, 5, 5];
  // LPC LP-2000 p.16: on the north/south elevations all nine bays continue to
  // the mooring mast, as three sections of three; above 81st the outer wing
  // sections are only recessed, not removed. East/west single-strip
  // exceptions (p.17): outer 1 bay 6-25, outer 4 bays 21-25, outer 1 bay
  // 72-81, outer 2 bays 81-84; every other east/west window strip is paired.
  const eastSingles = [0, 1, 4, 0, 0, 1, 2, 0];
  const broadGroups = [[6, 1, 7, 1, 6], [5, 5, 5], [3, 5, 3], [3, 5, 3], [3, 3, 3], [3, 3, 3], [3, 3, 3], [3, 3, 3]];
  const speedLines: Batch = [];
  const stripCaps: Batch = [];
  for (let i = 0; i < floors.length - 1; i++) {
    const low = elevations[i];
    const high = elevations[i + 1];
    const h = high - low;
    const width = widths[i];
    const depth = lengths[i];
    const level = floors[i];
    const lift = .15 + .23 * i;
    const facade: Batch = [];
    const storefront: Batch = [];
    const frames: Batch = [];
    const sill: Batch = [];
    const glass: Batch[] = [[], [], []];
    const base = i === 0;
    const lobby = .083;
    const lightCourts = i === 1 || i === 2;
    const squeeze = base || lightCourts ? .077 : .026;
    const fullHeight = base ? h - lobby : h;
    const bodyLow = low + (base ? lobby : 0);
    const core = box(width - 2 * squeeze, fullHeight, depth - 2 * squeeze, 0, bodyLow + fullHeight / 2, 0);
    const slabs: Batch = [core];
    if (lightCourts) {
      const w = width * .5;
      const d = depth * .5;
      const plan: Plan[] = [[-w + .064, -d], [w - .064, -d], [w - .064, -.66 * d],
        [w, -.66 * d], [w, -.29 * d], [w - .064, -.29 * d], [w - .064, .29 * d],
        [w, .29 * d], [w, .66 * d], [w - .064, .66 * d], [w - .064, d],
        [-w + .064, d], [-w + .064, .66 * d], [-w, .66 * d], [-w, .29 * d],
        [-w + .064, .29 * d], [-w + .064, -.29 * d], [-w, -.29 * d],
        [-w, -.66 * d], [-w + .064, -.66 * d]];
      slabs.push(footprint(plan, high - .015, .019));
    } else {
      slabs.push(box(width, .019, depth, 0, high - .008, 0));
    }
    if (base) slabs.push(box(width - .19, lobby - .017, depth - .19, 0, (lobby + .017) / 2, 0));
    else slabs.push(box(width, .013, depth, 0, low + .007, 0));
    add(`c04-floors-${level}-to-${floors[i + 1] - 1}`, slabs, limestone, 'structure', lift);

    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI / 2;
      const long = side % 2 === 1;
      const [span, edge] = long ? [depth, width / 2] : [width, depth / 2];
      const groups = long ? broadGroups[i] : [eastBays[i]];
      const count = groups.reduce((a, n) => a + n, 0);
      const pitch = span / count;
      const orient = (g: THREE.BufferGeometry) => g.rotateY(yaw);
      const local = (w: number, hh: number, d: number, x: number, yy: number, zz: number) =>
        orient(box(w, hh, d, x, yy, edge + zz));
      const cuts = new Set([0, count]);
      let cursor = 0;
      for (const group of groups) {
        cursor += group;
        cuts.add(cursor);
      }
      const groupOfBay: number[] = [];
      for (const [gi, group] of groups.entries()) {
        for (let k = 0; k < group; k++) groupOfBay.push(gi);
      }
      // The chrome storefront belt projects three feet past the base and is
      // banded by three continuous stainless "speed lines" (LPC LP-2000 p.15).
      if (base) {
        const exclusions: Array<[number, number]> = side === 0
          ? [[-.16, .16]]
          : side === 2 ? [] : [[-.53, -.38], [.38, .53]];
        let from = -span / 2 + .012;
        const runs: Array<[number, number]> = [];
        for (const [g0, g1] of exclusions) {
          if (g0 > from) runs.push([from, g0]);
          from = Math.max(from, g1);
        }
        if (from < span / 2 - .012) runs.push([from, span / 2 - .012]);
        for (const [a, b] of runs) for (const y of [.086, .091, .096]) {
          speedLines.push(local(b - a, .0024, .012, (a + b) / 2, y, .030));
        }
      }
      const balconies = lightCourts && long;
      const isRaised = (bay: number) => balconies && [2, 3, 4, count - 5, count - 4, count - 3].includes(bay);
      const levels = floors[i + 1] - level;
      const storey = fullHeight / (base ? levels - 1 : levels);
      for (let v = 0; v < count; v++) {
        const x = (v - count / 2 + .5) * pitch;
        const raised = isRaised(v);
        const line = balconies && !raised ? -.064 : 0;
        const entranceEast = base && side === 0 && Math.abs(v - 4) < 2;
        const serviceWest = base && side === 2 && v === 2;
        const streetEntry = base && long && (v === 6 || v === 14);
        const gap = cuts.has(v) ? pitch * .33 : pitch * .18;
        const pierOffset = x - pitch / 2;
        if (!entranceEast || v === 3) {
          facade.push(local(gap, fullHeight, .042, pierOffset, bodyLow + fullHeight / 2, line - .006));
        }
        if (base && !entranceEast && !streetEntry && !serviceWest) {
          storefront.push(local(pitch * .86, .020, .027, x, .023, .011));
          storefront.push(local(pitch * .92, .014, .041, x, .082, .014));
          glass[v % 3].push(local(pitch * .77, .043, .017, x, .053, .012));
          frames.push(local(.008, .060, .024, x - pitch * .39, .053, .013));
        }
        if (entranceEast || streetEntry) continue;
        // Window-strip rhythm from LPC LP-2000 pp.16-17. Above the 30th floor
        // the long faces read as paired / triple / paired wings around three
        // central paired strips; elsewhere the short faces carry paired strips
        // except for the tier-specific single-strip edges recorded above.
        let openings: number;
        if (base) openings = 2;
        else if (!long) {
          const edgeSingles = eastSingles[i] ?? 0;
          openings = v < edgeSingles || v >= count - edgeSingles ? 1 : 2;
        } else if (i >= 4) {
          const gi = groupOfBay[v];
          if (gi === 1) openings = 2;
          else {
            const start = gi === 0 ? 0 : count - groups[groups.length - 1];
            openings = v - start === 1 ? 3 : 2;
          }
        } else openings = (v + side) % 3 !== 1 ? 2 : 1;
        const usable = pitch * (long ? .66 : .70);
        // The three central window strips of the north and south faces end at
        // the 85th floor in larger, elaborate modernistic metal plates
        // (LPC LP-2000 p.16). They read as pointed chrome hoods in the photos.
        if (i === 6 && long && groupOfBay[v] === 1) {
          const w = usable * .96;
          const baseY = high - .060;
          const hh = .072;
          stripCaps.push(relief([
            [-w / 2, 0], [w / 2, 0], [w / 2, hh * .50], [w * .22, hh * .80], [0, hh],
            [-w * .22, hh * .80], [-w / 2, hh * .50],
          ], .007).translate(x, baseY, edge + .021).rotateY(yaw));
          stripCaps.push(box(.0044, hh * .70, .005, x, baseY + hh * .40, edge + .0285).rotateY(yaw));
        }
        const one = usable / openings;
        for (let j = 0; j < openings; j++) {
          const x0 = x + (j - (openings - 1) * .5) * one;
          for (let row = 0; row < (base ? levels - 1 : levels); row++) {
            const at = bodyLow + (row + .5) * storey;
            const tone = Math.floor(variation(i * 483 + side * 67 + v * 13 + row * 7) * 3);
            glass[tone].push(local(one * .83, storey * .71, .009, x0, at + storey * .03, line - .018));
            sill.push(local(one * .97, storey * .24, .016, x0, at - .37 * storey, line - .010));
          }
          for (const sign of [-1, 1]) frames.push(local(.0038, fullHeight - .017, .013,
            x0 + sign * one * .452, bodyLow + fullHeight / 2, line - .010));
        }
      }
      facade.push(local(pitch * .32, fullHeight, .043, span / 2, bodyLow + fullHeight / 2, -.011));
      facade.push(local(span + .013, .020, .041, 0, high - .016, .004));
    }
    add(`c05-c06-${level}-piers`, facade, pale, 'facade', lift);
    add(`c07-${level}-metal-window-frames`, frames, metal, 'facade', lift);
    add(`c07-${level}-aluminium-spandrels`, sill, darkMetal, 'facade', lift);
    add(`c12-${level}-granite-shop-band`, storefront, granite, 'facade', lift);
    for (const [j, pane] of glass.entries()) add(`c07-${level}-recessed-glass-${j}`, pane, windowGlass[j], 'facade', lift);
    if (base) add('c12-storefront-stainless-speed-lines', speedLines, metal, 'facade', lift);
  }
  add('c13-85th-floor-metal-window-strip-caps', stripCaps, metal, 'crown', 1.7);

  const east = LENGTH / 2;
  const portals: Batch = [];
  const doorGlass: Batch = [];
  const doorFrames: Batch = [];
  const eagles: Batch = [];
  const doorwayGranite: Batch = [];
  const transom: Batch = [];
  const frieze: Batch = [];
  const lattice: Batch = [];
  const attic: Batch = [];
  const pilasterWidth = .047;
  for (const sign of [-1, 1]) {
    doorwayGranite.push(box(.060, .084, .071, sign * .181, .052, east + .007));
    portals.push(box(pilasterWidth, .249, .063, sign * .181, .219, east + .005));
    // Giant fluted stone piers: the five ribs stand proud of the shaft.
    for (const x of [-.018, -.009, 0, .009, .018]) {
      portals.push(box(.0074, .228, .012, sign * .181 + x, .211, east + .040));
    }
    portals.push(box(.056, .021, .065, sign * .181, .339, east + .010));
    eagles.push(relief([[-.018, 0], [.019, 0], [.020, .034], [.012, .025],
      [.008, .044], [-.001, .043], [-.005, .032], [-.014, .025], [-.021, .034]], .018)
      .translate(sign * .181, .343, east + .045));
    const revolve = sign * .103;
    doorGlass.push(cylinder(.033, .033, .055, revolve, .017, east - .025, 20));
    doorFrames.push(cylinder(.037, .037, .008, revolve, .071, east - .025, 20));
  }
  portals.push(box(.275, .028, .067, 0, .406, east + .016));
  portals.push(box(.300, .029, .058, 0, .300, east - .005));
  doorwayGranite.push(box(.315, .030, .061, 0, .089, east + .011));
  doorFrames.push(box(.310, .011, .076, 0, .071, east + .013));
  portals.push(box(.290, .015, .100, 0, .013, east - .013));
  doorGlass.push(box(.078, .062, .012, 0, .047, east - .061));
  doorFrames.push(box(.006, .065, .028, 0, .047, east - .047));
  for (const x of [-.104, 0, .104]) {
    doorGlass.push(box(.089, .191, .009, x, .193, east - .020));
    for (const dx of [-.048, .048]) doorFrames.push(box(.006, .205, .024, x + dx, .194, east - .015));
    for (const y of [.105, .262]) doorFrames.push(box(.097, .006, .020, x, y, east - .009));
    for (let j = 0; j < 3; j++) {
      const y = .131 + j * .052;
      const front = east - .005;
      for (const sign of [-1, 1]) {
        lattice.push(bar([x, y - .026, front], [x + sign * .040, y, front], .0022, .0025));
        lattice.push(bar([x + sign * .040, y, front], [x, y + .026, front], .0022, .0025));
      }
    }
    // Top of each of the three tall window bays: a transom of close-set
    // vertical lights (visible in the 2020 Fifth Avenue entrance photograph).
    for (let j = 0; j < 5; j++) {
      transom.push(box(.0032, .026, .010, x + (j - 2) * .0172, .2745, east - .009));
    }
    transom.push(box(.097, .0045, .016, x, .2875, east - .009));
  }
  for (const x of [-.055, .055]) {
    attic.push(box(.066, .044, .010, x, .355, east - .021));
    for (const dx of [-.033, .033]) doorFrames.push(box(.0045, .050, .018, x + dx, .355, east - .018));
    for (const y of [.333, .377]) doorFrames.push(box(.071, .0045, .018, x, y, east - .018));
  }
  // Carved leaf frieze directly over the three tall bays; it sits on the
  // limestone lintel between the window screen and the two attic windows.
  for (let j = 0; j < 11; j++) {
    const x = (j - 5) * .026;
    frieze.push(relief([
      [-.011, 0], [-.005, .004], [0, .011], [.005, .004], [.011, 0],
      [.005, -.004], [0, -.011], [-.005, -.004],
    ], .006).translate(x, .300, east + .033));
  }
  add('c12-portal-granite-sill-and-returns', doorwayGranite, granite, 'facade', .15);
  add('c02-fifth-avenue-jambs', portals, pale, 'facade', .15);
  add('c02-fifth-avenue-door-suites', doorGlass, windowGlass[0], 'facade', .15);
  add('c02-fifth-avenue-mullions', doorFrames, metal, 'facade', .15);
  add('c02-fifth-avenue-diamond-lattice', lattice, metal, 'facade', .15);
  add('c02-fifth-avenue-attic-windows', attic, windowGlass[0], 'facade', .15);
  add('c02-fifth-avenue-transom-grille', transom, metal, 'facade', .15);
  add('c11-entrance-carved-frieze', frieze, pale, 'facade', .15);
  add('c11-stylized-stone-eagles', eagles, pale, 'facade', .15);

  // The 33rd/34th Street entrance bays are less elaborate versions of the
  // Fifth Avenue portal: doors at street level, three vertical window strips
  // through the next three storeys and a three-window attic storey, all in a
  // wide stone surround (LPC LP-2000 p.15). They occupy the 6th and 14th of
  // the 21 street bays (6 + entrance + 7 + entrance + 6).
  const sideEntryBay = 4 * (LENGTH / 21);
  const baseStorey = (23 * UNIT - .083) / 4;
  const baseFloorCentre = (row: number) => .083 + (row + .5) * baseStorey;
  const streetGlazing: Batch = [];
  const streetFrames: Batch = [];
  const streetSpandrels: Batch = [];
  const streetSurrounds: Batch = [];
  // The north entrance projects, while the south vestibules sit behind the plane.
  for (const [name, yaw, reveal] of [['south', Math.PI / 2, -.056], ['north', -Math.PI / 2, .024]] as const) {
    const doors: Batch = [];
    const recess: Batch = [];
    const awnings: Batch = [];
    const front = WIDTH / 2;
    for (const x of [-sideEntryBay, sideEntryBay]) {
      doors.push(cylinder(.040, .040, .062, x, .016, front + reveal - .025, 24));
      for (const sign of [-1, 1]) {
        recess.push(box(.020, .137, Math.abs(reveal) + .066, x + sign * .049, .081, front - .017));
      }
      awnings.push(box(.140, .015, .108, x, .099, front + .019));
      awnings.push(box(.151, .008, .113, x, .108, front + .023));
      // A transom closes the entrance head below the window strips.
      doors.push(box(.082, .036, .009, x, .065, front + reveal - .013));
      for (const dx of [-.030, 0, .030]) {
        for (let row = 0; row < 3; row++) {
          streetGlazing.push(box(.0165, baseStorey * .71, .009, x + dx,
            baseFloorCentre(row) + baseStorey * .03, front + reveal - .013).rotateY(yaw));
          streetSpandrels.push(box(.0165, baseStorey * .24, .016, x + dx,
            baseFloorCentre(row) - baseStorey * .37, front + reveal - .010).rotateY(yaw));
        }
        for (const sign of [-1, 1]) {
          streetFrames.push(box(.0038, 3 * baseStorey - .012, .013, x + dx + sign * .0083,
            .083 + 1.5 * baseStorey, front + reveal - .010).rotateY(yaw));
        }
        streetGlazing.push(box(.0165, baseStorey * .32, .009, x + dx,
          baseFloorCentre(3) + baseStorey * .03, front + reveal - .013).rotateY(yaw));
        for (const sign of [-1, 1]) {
          streetFrames.push(box(.0026, baseStorey * .42, .013, x + dx + sign * .0083,
            baseFloorCentre(3) + baseStorey * .03, front + reveal - .009).rotateY(yaw));
        }
        for (const dy of [-.0165, .0165]) {
          streetFrames.push(box(.0195, .0026, .013, x + dx,
            baseFloorCentre(3) + baseStorey * .03 + dy, front + reveal - .009).rotateY(yaw));
        }
      }
      // Wide limestone surround: jambs plus the band between the strips and attic.
      for (const sign of [-1, 1]) {
        streetSurrounds.push(box(.010, 23 * UNIT - .101, .020, x + sign * .046,
          .083 + (23 * UNIT - .101) / 2, front + reveal - .003).rotateY(yaw));
      }
      streetSurrounds.push(box((LENGTH / 21) * .84, .012, .022, x, .083 + 3 * baseStorey + .004,
        front + reveal - .002).rotateY(yaw));
    }
    add(`c03-${name}-vestibule-returns`, recess.map((g) => g.rotateY(yaw)), pale, 'facade', .15);
    add(`c03-${name}-glass-and-doors`, doors.map((g) => g.rotateY(yaw)), windowGlass[0], 'facade', .15);
    add(`c03-${name}-canopies`, awnings.map((g) => g.rotateY(yaw)), metal, 'facade', .15);
  }
  add('c03-street-entrance-upper-glazing', streetGlazing, windowGlass[0], 'facade', .15);
  add('c03-street-entrance-window-frames', streetFrames, metal, 'facade', .15);
  add('c03-street-entrance-window-spandrels', streetSpandrels, darkMetal, 'facade', .15);
  add('c03-street-entrance-stone-surrounds', streetSurrounds, pale, 'facade', .15);

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 90;
    const ink = canvas.getContext('2d');
    if (ink) {
      ink.font = '600 56px Arial, sans-serif';
      ink.fillStyle = '#cdb37b';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      ink.fillText('EMPIRE STATE', 320, 45, 600);
      const texture = ctx.texture(new THREE.CanvasTexture(canvas));
      texture.colorSpace = THREE.SRGBColorSpace;
      const words = ctx.mat(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
      const letters = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(.252, .036)), words, {
        pos: [0, .405, east + .050], layer: 'facade', explode: [0, .15, 0],
        castShadow: false, receiveShadow: false,
      });
      letters.name = 'empire-state:c11-street-inscription';
    }
  }

  const deck: Batch = [box(.552, .026, .813, 0, DECK - .013, 0)];
  const balustrade: Batch = [];
  for (let side = 0; side < 4; side++) {
    const yaw = side * Math.PI / 2;
    const [w, depth] = side % 2 ? [.813, .551] : [.552, .812];
    deck.push(box(w + .012, .032, .018, 0, DECK + .014, depth / 2).rotateY(yaw));
    for (let j = 0; j <= 24; j++) {
      balustrade.push(box(.0042, .054, .0045, (j / 24 - .5) * w, DECK + .054, depth / 2).rotateY(yaw));
    }
    for (const y of [.042, .078]) balustrade.push(box(w, .005, .006, 0, DECK + y, depth / 2).rotateY(yaw));
  }
  add('c08-86th-floor-open-deck', deck, pale, 'structure', 2.14);
  add('c08-86th-floor-safety-railing', balustrade, metal, 'facade', 2.14);

  const mast: Batch = [];
  const wings: Batch = [];
  const glazing: Batch = [];
  const crownPanels: Batch = [];
  const mastBands: Batch = [];
  const mastBase = DECK;
  const barrel = DECK + .276;
  const glassTop = REFERENCE_MAST - .078;
  const coneBase = REFERENCE_MAST + .096;
  const antennaBase = REFERENCE_MAST + .168;
  for (let i = 0; i < 4; i++) {
    const fraction = 1 - i * .105;
    mast.push(box(.342 * fraction, .058, .423 * fraction, 0, mastBase + i * .059 + .029, 0));
    // Each step of the mast base is ringed by a continuous dark metal band.
    mastBands.push(box(.342 * fraction + .006, .006, .423 * fraction + .006, 0, mastBase + i * .059 + .054, 0));
  }
  mast.push(cylinder(.116, .121, glassTop - barrel, 0, barrel, 0, 32));
  for (let i = 0; i < 4; i++) {
    const yaw = i * TAU / 4;
    const corner = yaw + Math.PI / 4;
    for (let j = 0; j < 3; j++) {
      const shift = j * .037;
      const panel: Plan[] = [[.111, barrel - .030 + shift], [.241 - j * .024, barrel - .005 + shift],
        [.186 - j * .011, barrel + .25 + shift], [.132, glassTop - .030 + shift], [.111, glassTop - .030 + shift]];
      wings.push(relief(panel, .013).rotateY(corner));
    }
    glazing.push(box(.147, glassTop - barrel - .045, .016, 0, (barrel + glassTop) / 2, .111).rotateY(yaw));
  }
  for (const y of [glassTop - .012, REFERENCE_MAST, REFERENCE_MAST + .054]) {
    mast.push(cylinder(.139, .138, .016, 0, y, 0, 40));
  }
  glazing.push(cylinder(.130, .133, .070, 0, REFERENCE_MAST - .055, 0, 36));
  glazing.push(cylinder(.086, .086, .049, 0, REFERENCE_MAST + .014, 0, 28));
  for (let i = 0; i < 8; i++) {
    const yaw = TAU * i / 8;
    const outline: Plan[] = [[-.048, 0], [.048, 0], [.027, .071], [-.027, .071]];
    const hole: Plan[] = Array.from({ length: 14 }, (_, k) => [
      .013 * Math.cos(k * TAU / 14), .035 + .012 * Math.sin(k * TAU / 14),
    ]);
    const shell = frameWithHole(outline, hole, .011);
    const vertices = shell.getAttribute('position');
    for (let k = 0; k < vertices.count; k++) {
      vertices.setZ(k, vertices.getZ(k) + .116 - vertices.getY(k) * .614);
    }
    shell.computeVertexNormals();
    crownPanels.push(shell.rotateY(yaw).translate(0, coneBase, 0));
  }
  // The mast top has three separate sections (LPC LP-2000 p.17): the enclosed
  // 102nd-floor observation level, a smaller cylinder wrapped by an open-air
  // observation gallery, and the eight-opening truncated cone. The gallery
  // floor and balustrade bridge the ring band to the cone, and a metal washer
  // closes the cone crown around the broadcast mast.
  const galleryFloorY = REFERENCE_MAST + .070;
  const galleryDeckTop = galleryFloorY + .006;
  const galleryTopY = coneBase;
  const coneTopY = coneBase + .071;
  const galleryDeck: Batch = [lathe([
    [.086, galleryFloorY], [.134, galleryFloorY], [.134, galleryDeckTop],
    [.086, galleryDeckTop], [.086, galleryFloorY],
  ], 0, 0, 0, 40)];
  const galleryRailing: Batch = [];
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    galleryRailing.push(box(.0032, .016, .0032,
      Math.cos(a) * .127, galleryDeckTop + .008, Math.sin(a) * .127));
  }
  for (const y of [galleryDeckTop + .004, galleryDeckTop + .012]) {
    galleryRailing.push(lathe([
      [.124, y], [.130, y], [.130, y + .004], [.124, y + .004], [.124, y],
    ], 0, 0, 0, 40));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * TAU / 8;
    galleryRailing.push(box(.004, galleryTopY - galleryDeckTop, .004,
      Math.cos(a) * .112, (galleryDeckTop + galleryTopY) / 2, Math.sin(a) * .112));
  }
  const antennaCollar: Batch = [
    lathe([[.044, coneTopY - .004], [.094, coneTopY - .004],
      [.094, coneTopY + .001], [.044, coneTopY + .001], [.044, coneTopY - .004]], 0, 0, 0, 40),
    lathe([[.058, coneTopY + .001], [.058, coneTopY + .008],
      [.048, coneTopY + .008], [.048, coneTopY + .001], [.058, coneTopY + .001]], 0, 0, 0, 40),
  ];
  add('c09-mast-four-step-base-and-core', mast, metal, 'crown', 2.42);
  add('c09-mast-base-metal-banding', mastBands, darkMetal, 'crown', 2.42);
  const wingMesh = add('c09-mast-12-overlapping-wings', wings, metal, 'crown', 2.42);
  if (wingMesh) wingMesh.userData = { wingCount: 12, wingsPerCorner: 3 };
  add('c09-mast-glazing-and-102nd-deck', glazing, windowGlass[1], 'crown', 2.42);
  const coneMesh = add('c09-mooring-cone-eight-openings', crownPanels, metal, 'crown', 2.42);
  if (coneMesh) coneMesh.userData = { circularOpenings: 8 };
  add('c09-mast-open-gallery-deck', galleryDeck, pale, 'crown', 2.42);
  add('c09-mast-open-gallery-railing', galleryRailing, metal, 'crown', 2.42);
  add('c09-mast-cone-antenna-collar', antennaCollar, metal, 'crown', 2.42);

  const antenna: Batch = [];
  const antennas = [antennaBase, 7.34, 7.57, 7.84, 8.07, 8.209];
  const radii = [.048, .036, .025, .015, .007, .003];
  for (let i = 0; i < antennas.length - 1; i++) {
    const y = antennas[i];
    const height = antennas[i + 1] - y;
    // The shaft tapers from radii[i] at the bottom of this section to
    // radii[i+1] at the top. Collars and struts used to start at the old
    // (bottom) radius, leaving them up to .0088u clear of the taper.
    const shaftAt = (heightY: number) => THREE.MathUtils.lerp(radii[i], radii[i + 1], (heightY - y) / height);
    antenna.push(cylinder(radii[i + 1], radii[i], height, 0, y, 0, 18));
    const collarInner = shaftAt(y + .026) - .001;
    antenna.push(lathe([[collarInner, 0], [collarInner + .010, 0], [collarInner + .010, .013], [collarInner, .013]],
      0, y + .026, 0, 24));
    if (i < 3) {
      for (let j = 0; j < 6; j++) {
        const a = j * TAU / 6;
        const mid = y + height * .27;
        const strutStart = shaftAt(mid) - .001;
        antenna.push(bar([strutStart * Math.cos(a), mid, strutStart * Math.sin(a)],
          [radii[i] * 1.39 * Math.cos(a), mid + height * .19, radii[i] * 1.39 * Math.sin(a)], .0035, .0044));
      }
    }
  }
  antenna.push(sphere(.011, 0, 8.209, 0, 10, 8));
  add('c10-broadcast-antenna-and-beacon', antenna, metal, 'crown', 2.61);
}
