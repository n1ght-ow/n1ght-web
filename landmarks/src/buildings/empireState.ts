import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, frameWithHole, lathe, relief, sphere, stone, variation, type Plan } from '../engine/architecturalGeometry';

const UNIT = 8.22 / 443.2;
const TAU = Math.PI * 2;
const REFERENCE_MAST = 381 * UNIT;
const DECK = 320.04 * UNIT;
const WIDTH = 57.0 * UNIT;
const LENGTH = 129.2 * UNIT;
type Batch = THREE.BufferGeometry[];

/** Build a symmetrical stepped plan on ±X (north/south) with recessed courts and proud pavilions. */
function steppedLongPlan(
  halfW: number,
  segments: Array<[number, number, number]>, // [z0, z1, xOffsetFromHalfW (<= 0)]
): Plan[] {
  const snap = (v: number) => Math.round(v * 1e5) / 1e5;
  const pushUnique = (list: Plan[], pt: Plan) => {
    const p: Plan = [snap(pt[0]), snap(pt[1])];
    const last = list[list.length - 1];
    if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 1e-4) list.push(p);
  };
  const right: Plan[] = [];
  for (const [z0, z1, dx] of segments) {
    const x = halfW + dx;
    pushUnique(right, [x, z0]);
    pushUnique(right, [x, z1]);
  }
  const out: Plan[] = [...right];
  for (let i = right.length - 1; i >= 0; i--) {
    pushUnique(out, [-right[i][0], right[i][1]]);
  }
  return out;
}

export function buildEmpireState(ctx: ArchitectureBuilderContext) {
  // Calibrated real-world Empire State Building PBR palette (checked against 6 real photos):
  // - Warm weathered Indiana limestone (core + exterior piers)
  // - Weathered slate-charcoal terrace roof membranes (visible in aerial.jpg on every setback deck)
  // - Polished black granite street-level storefront & portal plinths
  // - Brushed nickel-chrome vertical window strips, speed lines, 85th caps, mast wings & antenna
  // - Dark pewter-aluminum recessed spandrels & mechanical mast louvers
  // - Deep oxblood/bronze Fifth Ave flanking window frames (fifth-ave-entrance.jpg)
  // - Deep architectural slate glass with warm interior night glow
  const limestone = stone(ctx, 0xb2a38f, .84, 0, 'masonry');
  const pale = stone(ctx, 0xcabaa4, .78, 0, 'masonry');
  const terraceRoof = stone(ctx, 0x4c4743, .88, 0, 'masonry');
  const granite = stone(ctx, 0x222224, .38, 0, 'masonry');
  const metal = stone(ctx, 0xbec5ca, .28, .82, 'brushedMetal');
  const darkMetal = stone(ctx, 0x383d42, .54, .52, 'brushedMetal');
  const bronzeTrim = stone(ctx, 0x5c2e28, .46, .35, 'brushedMetal');
  const windowGlass = [0x222e37, 0x2d3a43, 0x38454e].map((color) =>
    ctx.registerNightGlow(stone(ctx, color, .17, .18, 'architecturalGlass'), 0xf6c287, .60, 0),
  );

  const add = (name: string, parts: Batch, material: THREE.Material, layer: ArchLayer, lift = 0) => {
    const mesh = bunch(ctx, material, parts, layer, [0, lift, 0], material === granite ? 'dark' : 'stone');
    if (mesh) mesh.name = `empire-state:${name}`;
    return mesh;
  };

  add('c01-street-curb', [box(WIDTH + .095, .022, LENGTH + .095, 0, .011, 0)], granite, 'foundation');

  // Setback tiers: 1–5 street wall, 6–20 H-plan lower wings + deep courts, 21–24 & 25–29 wing shoulders,
  // 30–71 slender 25% zoning shaft with recessed central 3-bay vertical shadow slot,
  // 72–80, 81–84, 85 stepped Art Deco crown leading cleanly into the 86th deck.
  const floors = [1, 6, 21, 25, 30, 72, 81, 85, 86];
  const elevations = [0, 23, 80, 95, 113, 266, 300, 316, 320.04].map((height) => height * UNIT);
  const widths = [WIDTH, .984, .914, .846, .768, .696, .616, .550];
  const lengths = [LENGTH, 2.020, 1.775, 1.510, 1.195, 1.045, .895, .810];

  // LPC LP-2000 pp.15-17 bay rhythm
  const eastBays = [9, 9, 9, 7, 7, 6, 5, 5];
  const eastSingles = [0, 1, 4, 0, 0, 1, 2, 0];
  const broadGroups = [
    [6, 1, 7, 1, 6],
    [5, 5, 5],
    [3, 5, 3],
    [3, 5, 3],
    [3, 3, 3],
    [3, 3, 3],
    [3, 3, 3],
    [3, 3, 3],
  ];

  // Verified against full-res aerial.jpg, top-of-rock.jpg & top-34th.jpg:
  // - Floors 6–20: twin projecting lower wings flanking a DEEP central vertical light court (-0.140)
  //   plus modest corner notches (-0.068) at the extreme East/West edges.
  // - Floors 21–24: stepped wing shoulders flanking the deep central light court (-0.102).
  // - Floors 25–29: lower shoulder wings stepping into the shaft, keeping the central slot recessed (-0.056).
  // - Floors 30–71 & 72–80: iconic Empire State Building central 3-bay vertical recessed court (-0.044 / -0.036)
  //   between the two proud flanking 3-bay tower wings (matching the bold vertical shadow in top-of-rock.jpg!).
  // - Floors 81–84 & 85: stepped outer corners receding behind the proud fluted central 3-bay crown pavilion.
  const tierRecess = (tierIdx: number, bay: number, count: number, groupIdx: number): number => {
    if (tierIdx === 1) {
      if (groupIdx === 1) return -.140; // deep central light court (bays 5..9)
      if (bay <= 1 || bay >= count - 2) return -.066; // corner light-court notches
      return 0; // proud twin wing pavilions (bays 2..4, 10..12)
    }
    if (tierIdx === 2) {
      if (groupIdx === 1) return -.102; // deep central court
      if (bay === 0 || bay === count - 1) return -.048;
      return 0; // stepped wing shoulders
    }
    if (tierIdx === 3) {
      if (groupIdx === 1) return -.054; // recessed central court rising into 30–71 shaft
      return 0;
    }
    if (tierIdx === 4) {
      return groupIdx === 1 ? -.044 : 0; // proud outer 3-bay wings, recessed central 3-bay shadow slot!
    }
    if (tierIdx === 5) {
      return groupIdx === 1 ? -.036 : 0; // 72–80 maintains the recessed central 3-bay vertical slot
    }
    if (tierIdx === 6) {
      return groupIdx === 1 ? 0 : -.028; // 81–84 stepped outer wings below proud central crown
    }
    if (tierIdx === 7) {
      return groupIdx === 1 ? 0 : -.020; // 85th floor crown
    }
    return 0;
  };

  const speedLines: Batch = [];
  const stripCaps: Batch = [];
  const baseWindowFrames: Batch = [];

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
    const tierRoofMembranes: Batch = [];
    const tierSetbackCaps: Batch = [];
    const tierFlutes: Batch = [];
    const base = i === 0;
    const lobby = .086;
    // On the 5-storey base, keep the flanking cornice slightly lower (0.018u) than the
    // monumental Fifth Ave entrance pylon so the entrance rises proudly above the roofline (fifth-ave-entrance.jpg).
    const tierTop = base ? high - .016 : high;
    const fullHeight = base ? tierTop - lobby : h;
    const bodyLow = low + (base ? lobby : 0);

    const longGroups = broadGroups[i];
    const longCount = longGroups.reduce((a, n) => a + n, 0);
    const longPitch = depth / longCount;
    const longGroupOfBay: number[] = [];
    for (const [gi, g] of longGroups.entries()) {
      for (let k = 0; k < g; k++) longGroupOfBay.push(gi);
    }

    const slabs: Batch = [];
    if (base) {
      // Inset structural core by 0.078u so recessed 33rd Street side entrances (reveal = -0.056)
      // and recessed Fifth Avenue doorway are completely unobstructed!
      slabs.push(box(width - .156, fullHeight, depth - .156, 0, bodyLow + fullHeight / 2, 0));
      slabs.push(box(width - .190, lobby - .015, depth - .190, 0, (lobby + .015) / 2, 0));
      // Solid 5th-floor roof slab & crisp perimeter parapet wall
      slabs.push(box(width, .022, depth, 0, tierTop - .011, 0));
      const parapetH = .018;
      const parapetT = .024;
      slabs.push(box(width, parapetH, parapetT, 0, tierTop + parapetH * .5 - .002, depth * .5 - parapetT * .5));
      slabs.push(box(width, parapetH, parapetT, 0, tierTop + parapetH * .5 - .002, -depth * .5 + parapetT * .5));
      slabs.push(box(parapetT, parapetH, depth, width * .5 - parapetT * .5, tierTop + parapetH * .5 - .002, 0));
      slabs.push(box(parapetT, parapetH, depth, -width * .5 + parapetT * .5, tierTop + parapetH * .5 - .002, 0));
      // Dark weathered flat roof membrane on the huge 5th-floor terrace decks (aerial.jpg)
      tierRoofMembranes.push(box(width - .052, .006, depth - .052, 0, tierTop + .002, 0));
    } else {
      const segments: Array<[number, number, number]> = [];
      for (let b = 0; b < longCount; b++) {
        const z0 = -depth * .5 + b * longPitch;
        const z1 = z0 + longPitch;
        const dx = tierRecess(i, b, longCount, longGroupOfBay[b]);
        if (segments.length > 0 && Math.abs(segments[segments.length - 1][2] - dx) < 1e-5) {
          segments[segments.length - 1][1] = z1;
        } else {
          segments.push([z0, z1, dx]);
        }
      }
      // Solid stepped masonry core slightly behind the recessed glazing plane
      const coreSegs: Array<[number, number, number]> = segments.map(([z0, z1, dx], idx) => [
        idx === 0 ? z0 + .026 : z0,
        idx === segments.length - 1 ? z1 - .026 : z1,
        dx - .026,
      ]);
      const corePlan = steppedLongPlan(width * .5, coreSegs);
      slabs.push(footprint(corePlan, low, h));

      // Crisp stepped roof slab + base plinth tying cleanly into the tier below
      const roofPlan = steppedLongPlan(width * .5, segments);
      slabs.push(footprint(roofPlan, high - .018, .018));
      slabs.push(footprint(roofPlan, low, .014));

      // Dark weathered flat terrace roof membrane inset inside the parapet coping (except 85th under 86th deck)
      if (i < 7) {
        const memSegs: Array<[number, number, number]> = segments.map(([z0, z1, dx], idx) => [
          idx === 0 ? z0 + .022 : z0,
          idx === segments.length - 1 ? z1 - .022 : z1,
          dx - .022,
        ]);
        tierRoofMembranes.push(footprint(steppedLongPlan(width * .5, memSegs), high - .002, .005));
      }
    }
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

      if (base) {
        const exclusions: Array<[number, number]> = side === 0
          ? [[-.165, .165]]
          : side === 2 ? [] : [[-.53, -.38], [.38, .53]];
        let from = -span / 2 + .012;
        const runs: Array<[number, number]> = [];
        for (const [g0, g1] of exclusions) {
          if (g0 > from) runs.push([from, g0]);
          from = Math.max(from, g1);
        }
        if (from < span / 2 - .012) runs.push([from, span / 2 - .012]);
        for (const [a, b] of runs) {
          for (const y of [.087, .092, .097]) {
            speedLines.push(local(b - a, .0024, .013, (a + b) / 2, y, .028));
          }
        }
      }

      const bayLine = (bay: number): number => (long ? tierRecess(i, bay, count, groupOfBay[bay]) : 0);
      const endRecessX = !long && i > 0 ? tierRecess(i, 0, longCount, longGroupOfBay[0]) : 0;
      const effSpan = !long ? (width + 2 * endRecessX) : span;
      const effPitch = effSpan / count;

      const levels = floors[i + 1] - level;
      const storey = fullHeight / (base ? levels - 1 : levels);

      for (let v = 0; v < count; v++) {
        const pUse = long ? pitch : effPitch;
        const x = (v - count / 2 + .5) * pUse;
        const line = bayLine(v);
        const prevLine = v > 0 ? bayLine(v - 1) : line;
        const entranceEast = base && side === 0 && Math.abs(v - 4) < 2;
        const serviceWest = base && side === 2 && v === 2;
        const streetEntry = base && long && (v === 6 || v === 14);
        const gap = cuts.has(v) ? pUse * .34 : pUse * .20;
        const pierOffset = x - pUse / 2;

        // Vertical limestone pier (kept at exact .042 depth for crisp masonry profile & bay alignment)
        const pierLine = Math.max(line, prevLine);
        if (!entranceEast || v === 3) {
          facade.push(local(gap, fullHeight, .042, pierOffset, bodyLow + fullHeight / 2, pierLine - .006));
          // Vertical 3-flute stone molding on wide group-joint piers of 1–5 base & 81–85 crown (fifth-ave-entrance.jpg & spire-closeup.jpg)
          if (base && side === 0 && !entranceEast && v > 0 && v < count) {
            for (const fx of [-.006, 0, .006]) {
              tierFlutes.push(local(.0032, fullHeight * .72, .007, pierOffset + fx, bodyLow + fullHeight * .38, pierLine + .016));
            }
          }
          if ((i === 6 || i === 7) && cuts.has(v) && v > 0 && v < count) {
            for (const fx of [-.007, 0, .007]) {
              tierFlutes.push(local(.0035, fullHeight - .014, .008, pierOffset + fx, bodyLow + fullHeight / 2, pierLine + .016));
            }
          }
        }

        // Segmented top stone parapet coping following each bay's actual recess depth
        facade.push(local(pUse + .003, .019, .038, x, tierTop - .014, line + .001));

        // Solid recessed backing wall behind ordinary base windows (keeping 33rd St recessed entries 100% open!)
        if (base && !entranceEast && !streetEntry) {
          facade.push(local(pUse, fullHeight, .016, x, bodyLow + fullHeight / 2, -.029));
        }

        // Ground-floor black granite storefront bays
        if (base && !entranceEast && !streetEntry && !serviceWest) {
          storefront.push(local(pUse * .96, .022, .034, x, .022, .009));
          storefront.push(local(pUse * .98, .018, .042, x, .082, .013));
          storefront.push(local(gap * 1.05, lobby, .044, pierOffset, lobby * .5 + .005, .006));
          glass[v % 3].push(local(pUse * .78, .044, .016, x, .053, .006));
          frames.push(local(.0075, .058, .022, x - pUse * .39, .053, .012));
          frames.push(local(pUse * .80, .0045, .018, x, .068, .013));
        }
        if (entranceEast || streetEntry) continue;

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
        } else {
          openings = (v + side) % 3 !== 1 ? 2 : 1;
        }

        const usable = pUse * (long ? .68 : .72);

        // 85th-floor central 3-bay ornate Art Deco pointed nickel-chrome window-strip caps
        if (i === 6 && long && groupOfBay[v] === 1) {
          const w = usable * .98;
          const baseY = high - .064;
          const hh = .078;
          stripCaps.push(relief([
            [-w / 2, 0], [w / 2, 0], [w / 2, hh * .46], [w * .24, hh * .78], [0, hh],
            [-w * .24, hh * .78], [-w / 2, hh * .46],
          ], .008).translate(x, baseY, edge + line + .018).rotateY(yaw));
          stripCaps.push(box(.0046, hh * .74, .006, x, baseY + hh * .40, edge + line + .026).rotateY(yaw));
        }

        // Art Deco tulip/pointed metallic strip-head caps at EVERY window strip top on 72nd & 81st setbacks (top-34th.jpg!)
        if (i === 4 || i === 5 || (i === 6 && !(long && groupOfBay[v] === 1))) {
          const w = usable * .90;
          const baseY = high - .030;
          const hh = .026;
          tierSetbackCaps.push(relief([
            [-w / 2, 0], [w / 2, 0], [w / 2, hh * .45], [w * .22, hh * .78], [0, hh],
            [-w * .22, hh * .78], [-w / 2, hh * .45],
          ], .006).translate(x, baseY, edge + line + .014).rotateY(yaw));
        }

        const one = usable / openings;
        for (let j = 0; j < openings; j++) {
          const x0 = x + (j - (openings - 1) * .5) * one;
          for (let row = 0; row < (base ? levels - 1 : levels); row++) {
            const at = bodyLow + (row + .5) * storey;
            const tone = Math.floor(variation(i * 483 + side * 67 + v * 13 + row * 7) * 3);
            glass[tone].push(local(one * .84, storey * .72, .009, x0, at + storey * .03, line - .019));
            sill.push(local(one * .98, storey * .25, .016, x0, at - .37 * storey, line - .011));
            // Rich oxblood/dark-bronze framed windows on the 5-storey base (fifth-ave-entrance.jpg!)
            if (base) {
              baseWindowFrames.push(local(one * .88, .004, .014, x0, at + storey * .38, line - .012));
              baseWindowFrames.push(local(one * .88, .004, .014, x0, at - storey * .24, line - .012));
              baseWindowFrames.push(local(one * .88, .003, .012, x0, at + storey * .06, line - .013));
            }
          }
          for (const sign of [-1, 1]) {
            frames.push(local(.0038, fullHeight - .016, .015,
              x0 + sign * one * .456, bodyLow + fullHeight / 2, line - .007));
          }
        }
      }

      const endLine = bayLine(count - 1);
      const termPitch = long ? pitch : effPitch;
      facade.push(local(termPitch * .32, fullHeight, .043, (long ? span : effSpan) / 2, bodyLow + fullHeight / 2, endLine - .007));
      if (base) {
        storefront.push(local(termPitch * .34, lobby, .044, (long ? span : effSpan) / 2, lobby * .5 + .005, .006));
      }
    }

    add(`c05-c06-${level}-piers`, facade, pale, 'facade', lift);
    add(`c07-${level}-metal-window-frames`, frames, metal, 'facade', lift);
    add(`c07-${level}-aluminium-spandrels`, sill, darkMetal, 'facade', lift);
    add(`c12-${level}-granite-shop-band`, storefront, granite, 'facade', lift);
    if (tierRoofMembranes.length) add(`c04-${level}-roof-membrane`, tierRoofMembranes, terraceRoof, 'structure', lift);
    if (tierSetbackCaps.length) add(`c13-${level}-setback-strip-caps`, tierSetbackCaps, metal, 'crown', lift);
    if (tierFlutes.length) add(`c05-${level}-art-deco-pier-flutes`, tierFlutes, pale, 'facade', lift);
    for (const [j, pane] of glass.entries()) add(`c07-${level}-recessed-glass-${j}`, pane, windowGlass[j], 'facade', lift);
    if (base) add('c12-storefront-stainless-speed-lines', speedLines, metal, 'facade', lift);
  }
  add('c13-85th-floor-metal-window-strip-caps', stripCaps, metal, 'crown', 1.53);

  // =========================================================================
  // Fifth Avenue Main Entrance (+Z) — Faithfully aligned to fifth-ave-entrance.jpg:
  // Proud stepped central pylon rising above flanking 5th-floor cornice, tall 5-flute
  // giant piers, sculpted eagles flanking the attic level right beneath gold EMPIRE STATE,
  // tall deeply recessed 3-bay diamond-lattice window screen + carved frieze + black granite base.
  // =========================================================================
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
  const entranceBronze: Batch = [];

  const pilasterWidth = .052;
  for (const sign of [-1, 1]) {
    // Tall glossy black granite pier bases
    doorwayGranite.push(box(.066, .094, .080, sign * .181, .054, east + .012));
    // Giant 5-flute limestone pier shafts rising cleanly to the eagle niches
    portals.push(box(pilasterWidth, .249, .070, sign * .181, .225, east + .010));
    for (const x of [-.018, -.009, 0, .009, .018]) {
      portals.push(box(.0060, .228, .015, sign * .181 + x, .217, east + .048));
    }
    // Pier upper pylon backing + recessed dark shadow niche behind each eagle (fifth-ave-entrance.jpg)
    portals.push(box(.060, .072, .058, sign * .181, .385, east + .008));
    doorwayGranite.push(box(.038, .048, .010, sign * .181, .372, east + .038));
    portals.push(box(.062, .018, .076, sign * .181, .348, east + .016));
    // Sculpted multi-layer Art Deco stylized stone eagle projecting proudly out of its niche
    eagles.push(relief([
      [-.021, 0], [.021, 0], [.023, .037], [.014, .028],
      [.010, .048], [0, .050], [-.010, .048], [-.014, .028], [-.023, .037],
    ], .024).translate(sign * .181, .348, east + .042));
    eagles.push(relief([
      [-.012, .004], [.012, .004], [.009, .041], [0, .047], [-.009, .041],
    ], .015).translate(sign * .181, .350, east + .056));

    // Revolving doors in deep entrance porch
    const revolve = sign * .102;
    doorGlass.push(cylinder(.032, .032, .058, revolve, .017, east - .028, 20));
    doorFrames.push(cylinder(.036, .036, .008, revolve, .074, east - .028, 20));
  }

  // Proud monumental stepped pylon entablature rising visibly above flanking 5th-floor cornice (fifth-ave-entrance.jpg)
  const pylonTop = 23 * UNIT; // = 0.4266 (0.016u proud above flanking roof tierTop!)
  portals.push(box(.422, .036, .076, 0, pylonTop - .018, east + .016));
  portals.push(box(.316, .014, .080, 0, pylonTop - .007, east + .019));
  // Recessed stone lintel & attic backing wall cleanly BEHIND the attic glass (front face at east - 0.032)
  portals.push(box(.306, .028, .064, 0, .308, east - .003));
  portals.push(box(.308, .086, .028, 0, .358, east - .046));

  // Street-level polished black granite doorway surround, "350" marquee lintel & speed lines
  doorwayGranite.push(box(.322, .032, .068, 0, .092, east + .015));
  doorwayGranite.push(box(.316, .016, .095, 0, .014, east - .016));
  doorFrames.push(box(.314, .012, .080, 0, .073, east + .016));
  for (const dy of [-.003, 0, .003]) {
    doorFrames.push(box(.316, .002, .008, 0, .073 + dy, east + .056));
  }
  doorGlass.push(box(.078, .064, .012, 0, .048, east - .062));
  doorFrames.push(box(.006, .066, .028, 0, .048, east - .048));
  // Deep dark granite recess backing behind the 3-bay window screen (no light leaks, rich depth)
  doorwayGranite.push(box(.308, .216, .012, 0, .202, east - .042));

  // Tall, deeply recessed 3-bay Art Deco window screen with sleek brushed-chrome vertical ribs,
  // 3-tier delicate nickel-chrome diamond lattice & 5-light vertical transom grille
  for (const x of [-.104, 0, .104]) {
    doorGlass.push(box(.088, .198, .009, x, .196, east - .028));
    for (const dx of [-.048, .048]) doorFrames.push(box(.0065, .212, .028, x + dx, .198, east - .017));
    for (const dx of [-.022, 0, .022]) {
      entranceBronze.push(box(.0022, .162, .007, x + dx, .186, east - .020));
    }
    for (const y of [.107, .264]) doorFrames.push(box(.097, .006, .022, x, y, east - .010));
    for (let j = 0; j < 3; j++) {
      const y = .133 + j * .052;
      const front = east - .009;
      for (const sign of [-1, 1]) {
        lattice.push(bar([x, y - .026, front], [x + sign * .040, y, front], .0021, .0024));
        lattice.push(bar([x + sign * .040, y, front], [x, y + .026, front], .0021, .0024));
      }
    }
    for (let j = 0; j < 5; j++) {
      transom.push(box(.0032, .028, .010, x + (j - 2) * .0172, .278, east - .010));
    }
    transom.push(box(.097, .0045, .016, x, .292, east - .010));
  }

  // Pair of deeply recessed attic windows framed cleanly in dark bronze/chrome (front of glass at east - 0.019)
  for (const x of [-.055, .055]) {
    attic.push(box(.058, .044, .010, x, .356, east - .024));
    for (const dx of [-.030, .030]) doorFrames.push(box(.0046, .050, .022, x + dx, .356, east - .019));
    for (const y of [.334, .378]) doorFrames.push(box(.065, .0046, .022, x, y, east - .019));
    // Oxblood-bronze inner sash frame matching fifth-ave-entrance.jpg
    baseWindowFrames.push(box(.058, .0035, .012, x, .356, east - .018));
  }

  // Carved 11-leaf Art Deco frieze across the stone lintel
  for (let j = 0; j < 11; j++) {
    const x = (j - 5) * .026;
    frieze.push(relief([
      [-.011, 0], [-.005, .004], [0, .011], [.005, .004], [.011, 0],
      [.005, -.004], [0, -.011], [-.005, -.004],
    ], .007).translate(x, .308, east + .035));
  }

  add('c12-portal-granite-sill-and-returns', doorwayGranite, granite, 'facade', .15);
  add('c02-fifth-avenue-jambs', portals, pale, 'facade', .15);
  add('c02-fifth-avenue-door-suites', doorGlass, windowGlass[0], 'facade', .15);
  add('c02-fifth-avenue-mullions', doorFrames, metal, 'facade', .15);
  add('c02-fifth-avenue-screen-ribs', entranceBronze, metal, 'facade', .15);
  add('c07-base-bronze-window-frames', baseWindowFrames, bronzeTrim, 'facade', .15);
  add('c02-fifth-avenue-diamond-lattice', lattice, metal, 'facade', .15);
  add('c02-fifth-avenue-attic-windows', attic, windowGlass[0], 'facade', .15);
  add('c02-fifth-avenue-transom-grille', transom, metal, 'facade', .15);
  add('c11-entrance-carved-frieze', frieze, pale, 'facade', .15);
  add('c11-stylized-stone-eagles', eagles, pale, 'facade', .15);

  // =========================================================================
  // 33rd / 34th Street Side Entrances (±X) — 6 + entry + 7 + entry + 6
  // =========================================================================
  const sideEntryBay = 4 * (LENGTH / 21);
  const baseTierTop = 23 * UNIT - .016;
  const baseStorey = (baseTierTop - .086) / 4;
  const baseFloorCentre = (row: number) => .086 + (row + .5) * baseStorey;
  const streetGlazing: Batch = [];
  const streetFrames: Batch = [];
  const streetSpandrels: Batch = [];
  const streetSurrounds: Batch = [];

  for (const [name, yaw, reveal] of [['south', Math.PI / 2, -.056], ['north', -Math.PI / 2, .024]] as const) {
    const doors: Batch = [];
    const recess: Batch = [];
    const awnings: Batch = [];
    const front = WIDTH / 2;
    for (const x of [-sideEntryBay, sideEntryBay]) {
      doors.push(cylinder(.040, .040, .064, x, .016, front + reveal - .025, 24));
      for (const sign of [-1, 1]) {
        recess.push(box(.022, .137, Math.abs(reveal) + .068, x + sign * .049, .081, front - .017));
      }
      // Solid recessed side-entry backing wall behind the 3 vertical strips (no light leaks, never pokes forward)
      recess.push(box(.108, baseTierTop - .086, .012, x, .086 + (baseTierTop - .086) * .5, front + reveal - .024));
      // Multi-band stainless Art Deco marquee canopy
      awnings.push(box(.142, .015, .112, x, .099, front + .019));
      awnings.push(box(.152, .009, .117, x, .109, front + .023));
      awnings.push(box(.134, .004, .104, x, .091, front + .016));
      doors.push(box(.084, .036, .009, x, .065, front + reveal - .013));
      for (const dx of [-.030, 0, .030]) {
        for (let row = 0; row < 3; row++) {
          streetGlazing.push(box(.0165, baseStorey * .71, .009, x + dx,
            baseFloorCentre(row) + baseStorey * .03, front + reveal - .016).rotateY(yaw));
          streetSpandrels.push(box(.0165, baseStorey * .24, .016, x + dx,
            baseFloorCentre(row) - baseStorey * .37, front + reveal - .011).rotateY(yaw));
        }
        for (const sign of [-1, 1]) {
          streetFrames.push(box(.0038, 3 * baseStorey - .012, .014, x + dx + sign * .0083,
            .086 + 1.5 * baseStorey, front + reveal - .009).rotateY(yaw));
        }
        streetGlazing.push(box(.0165, baseStorey * .32, .009, x + dx,
          baseFloorCentre(3) + baseStorey * .03, front + reveal - .016).rotateY(yaw));
        for (const sign of [-1, 1]) {
          streetFrames.push(box(.0026, baseStorey * .42, .014, x + dx + sign * .0083,
            baseFloorCentre(3) + baseStorey * .03, front + reveal - .009).rotateY(yaw));
        }
        for (const dy of [-.0155, .0155]) {
          streetFrames.push(box(.0195, .0026, .014, x + dx,
            baseFloorCentre(3) + baseStorey * .03 + dy, front + reveal - .009).rotateY(yaw));
        }
      }
      for (const sign of [-1, 1]) {
        streetSurrounds.push(box(.012, baseTierTop - .101, .024, x + sign * .046,
          .086 + (baseTierTop - .101) / 2, front + reveal - .002).rotateY(yaw));
      }
      streetSurrounds.push(box((LENGTH / 21) * .84, .013, .024, x, .086 + 3 * baseStorey + .004,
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

  // Gold EMPIRE STATE carved/gilded entablature inscription on the proud central pylon
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 96;
    const ink = canvas.getContext('2d');
    if (ink) {
      ink.font = '700 58px Arial, sans-serif';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      ink.fillStyle = '#382a10';
      ink.fillText('EMPIRE STATE', 322, 50, 596);
      ink.fillStyle = '#e7c46a';
      ink.fillText('EMPIRE STATE', 320, 48, 596);
      const texture = ctx.texture(new THREE.CanvasTexture(canvas));
      texture.colorSpace = THREE.SRGBColorSpace;
      const words = ctx.mat(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
      const letters = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(.262, .034)), words, {
        pos: [0, pylonTop - .018, east + .061], layer: 'facade', explode: [0, .15, 0],
        castShadow: false, receiveShadow: false,
      });
      letters.name = 'empire-state:c11-street-inscription';
    }
  }

  // =========================================================================
  // 86th-Floor Open Observation Deck (320.04 m / 1,050 ft)
  // =========================================================================
  const deck: Batch = [box(.552, .026, .813, 0, DECK - .013, 0)];
  const balustrade: Batch = [];
  for (let side = 0; side < 4; side++) {
    const yaw = side * Math.PI / 2;
    const [w, depth] = side % 2 ? [.813, .551] : [.552, .812];
    deck.push(box(w + .012, .034, .020, 0, DECK + .015, depth / 2).rotateY(yaw));
    for (let j = 0; j <= 24; j++) {
      balustrade.push(box(.0042, .054, .0045, (j / 24 - .5) * w, DECK + .055, depth / 2).rotateY(yaw));
    }
    for (const y of [.042, .079]) balustrade.push(box(w, .005, .006, 0, DECK + y, depth / 2).rotateY(yaw));
  }
  add('c08-86th-floor-open-deck', deck, pale, 'structure', 2.14);
  add('c08-86th-floor-safety-railing', balustrade, metal, 'facade', 2.14);

  // =========================================================================
  // 102nd-Floor Dirigible Mooring Mast (5.936 -> 7.234) — Matched to spire-closeup.jpg:
  // 4-step mechanical base -> 12 overlapping stepped Art Deco eagle-wing fins rising
  // ~58% up the shaft -> gleaming upper vertical-ribbed chrome/glass column ->
  // 102nd glass rotunda -> open circular gallery -> 8-porthole cone -> flared catwalk collar.
  // =========================================================================
  const mast: Batch = [];
  const wings: Batch = [];
  const glazing: Batch = [];
  const crownPanels: Batch = [];
  const mastBands: Batch = [];
  const mastRibs: Batch = [];
  const mastBase = DECK;
  const barrel = DECK + .276;
  const glassTop = REFERENCE_MAST - .078;
  const coneBase = REFERENCE_MAST + .096;
  const antennaBase = REFERENCE_MAST + .168;

  // 4-step mechanical mast base with dark recessed louver/window ribbons & chrome cornices
  for (let i = 0; i < 4; i++) {
    const fraction = 1 - i * .108;
    const bw = .352 * fraction;
    const bd = .436 * fraction;
    const y0 = mastBase + i * .060;
    mast.push(box(bw, .060, bd, 0, y0 + .030, 0));
    mastBands.push(box(bw + .007, .016, bd + .007, 0, y0 + .038, 0));
    mastRibs.push(box(bw + .012, .006, bd + .012, 0, y0 + .057, 0));
  }

  // Sleek cylindrical glass-and-chrome shaft (upper half stands proudly above the stepped wings!)
  const shaftH = glassTop - barrel;
  mast.push(cylinder(.113, .118, shaftH, 0, barrel, 0, 32));
  // Gleaming vertical chrome ribs wrapping the entire shaft (prominent in spire-closeup.jpg!)
  for (let k = 0; k < 24; k++) {
    const a = (k + .5) * TAU / 24;
    mastRibs.push(box(.0046, shaftH - .010, .011,
      Math.cos(a) * .121, (barrel + glassTop) * .5, Math.sin(a) * .121).rotateY(-a));
  }

  // 12 sculpted stepped Art Deco eagle-wing fins (3 overlapping per corner) rising ~58% up the shaft
  // matching spire-closeup.jpg exactly (leaving the sleek fluted upper shaft exposed below the 102nd drum!)
  for (let i = 0; i < 4; i++) {
    const yaw = i * TAU / 4;
    const corner = yaw + Math.PI / 4;
    for (let j = 0; j < 3; j++) {
      // j=0 outer/lower fin, j=1 middle fin, j=2 inner/tallest fin stepping cleanly inward & upward
      const yBot = barrel - .036;
      const finTop = barrel + shaftH * (.32 + j * .15);
      const finR = .194 - j * .022;
      const finTopR = .162 - j * .018;
      const panel: Plan[] = [
        [.108, yBot],
        [finR, yBot],
        [finR - .008, yBot + (finTop - yBot) * .62],
        [finTopR, finTop - .012],
        [.122, finTop],
        [.108, finTop],
      ];
      wings.push(relief(panel, .013 - j * .0015).rotateY(corner));
    }
    // Deep dark glass panels on all 4 cardinal faces of the ribbed column
    glazing.push(box(.138, shaftH - .026, .015, 0, (barrel + glassTop) / 2, .112).rotateY(yaw));
  }

  // 102nd-floor observation drum, projecting cornice rings & 24 vertical chrome mullions
  for (const [y, r, hh] of [
    [glassTop - .014, .142, .016],
    [REFERENCE_MAST, .146, .018],
    [REFERENCE_MAST + .054, .143, .016],
  ] as const) {
    mast.push(cylinder(r, r, hh, 0, y, 0, 40));
  }
  glazing.push(cylinder(.132, .134, .072, 0, REFERENCE_MAST - .056, 0, 36));
  for (let k = 0; k < 24; k++) {
    const a = k * TAU / 24;
    mastRibs.push(box(.0042, .070, .009, Math.cos(a) * .135, REFERENCE_MAST - .020, Math.sin(a) * .135).rotateY(-a));
  }
  glazing.push(cylinder(.086, .086, .052, 0, REFERENCE_MAST + .014, 0, 28));
  glazing.push(cylinder(.052, .088, .068, 0, coneBase, 0, 24));

  // Eight-opening truncated aluminum cone
  for (let i = 0; i < 8; i++) {
    const yaw = TAU * i / 8;
    const outline: Plan[] = [[-.048, 0], [.048, 0], [.027, .071], [-.027, .071]];
    const hole: Plan[] = Array.from({ length: 14 }, (_, k) => [
      .0135 * Math.cos(k * TAU / 14), .035 + .0125 * Math.sin(k * TAU / 14),
    ]);
    const shell = frameWithHole(outline, hole, .011);
    const vertices = shell.getAttribute('position');
    for (let k = 0; k < vertices.count; k++) {
      vertices.setZ(k, vertices.getZ(k) + .116 - vertices.getY(k) * .614);
    }
    shell.computeVertexNormals();
    crownPanels.push(shell.rotateY(yaw).translate(0, coneBase, 0));
  }

  // Open-air observation gallery bridging the top ring band to the 8-hole cone
  const galleryFloorY = REFERENCE_MAST + .070;
  const galleryDeckTop = galleryFloorY + .006;
  const galleryTopY = coneBase;
  const coneTopY = coneBase + .071;
  const galleryDeck: Batch = [lathe([
    [.086, galleryFloorY], [.135, galleryFloorY], [.135, galleryDeckTop],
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
    galleryRailing.push(box(.0042, galleryTopY - galleryDeckTop, .0042,
      Math.cos(a) * .112, (galleryDeckTop + galleryTopY) / 2, Math.sin(a) * .112));
  }
  const antennaCollar: Batch = [
    lathe([[.044, coneTopY - .004], [.094, coneTopY - .004],
      [.094, coneTopY + .001], [.044, coneTopY + .001], [.044, coneTopY - .004]], 0, 0, 0, 40),
    lathe([[.064, coneTopY + .001], [.064, coneTopY + .010],
      [.048, coneTopY + .010], [.048, coneTopY + .001], [.064, coneTopY + .001]], 0, 0, 0, 40),
  ];

  add('c09-mast-four-step-base-and-core', mast, metal, 'crown', 2.42);
  add('c09-mast-base-metal-banding', mastBands, darkMetal, 'crown', 2.42);
  add('c09-mast-vertical-ribs', mastRibs, metal, 'crown', 2.42);
  const wingMesh = add('c09-mast-12-overlapping-wings', wings, metal, 'crown', 2.42);
  if (wingMesh) wingMesh.userData = { wingCount: 12, wingsPerCorner: 3 };
  add('c09-mast-glazing-and-102nd-deck', glazing, windowGlass[0], 'crown', 2.42);
  const coneMesh = add('c09-mooring-cone-eight-openings', crownPanels, metal, 'crown', 2.42);
  if (coneMesh) coneMesh.userData = { circularOpenings: 8 };
  add('c09-mast-open-gallery-deck', galleryDeck, pale, 'crown', 2.42);
  add('c09-mast-open-gallery-railing', galleryRailing, metal, 'crown', 2.42);
  add('c09-mast-cone-antenna-collar', antennaCollar, metal, 'crown', 2.42);

  // =========================================================================
  // 1953 Broadcast Antenna (7.234 -> 8.220) — Open 4-sided steel lattice lower
  // tower + side broadcast panels + prominent mid-mast catwalk platform +
  // tiered upper RF broadcast radiator mast + lightning rod & aviation beacon
  // =========================================================================
  const antenna: Batch = [];
  const latticeTop = 7.75;
  const latticeLevels = 9;
  const latticeR = (y: number) => THREE.MathUtils.lerp(.045, .023, (y - antennaBase) / (latticeTop - antennaBase));

  // Slender internal conduit + 4 tapered corner steel chords + girts + X-bracing
  antenna.push(cylinder(.012, .019, latticeTop - antennaBase, 0, antennaBase, 0, 14));
  for (let s = 0; s < latticeLevels; s++) {
    const y0 = THREE.MathUtils.lerp(antennaBase, latticeTop, s / latticeLevels);
    const y1 = THREE.MathUtils.lerp(antennaBase, latticeTop, (s + 1) / latticeLevels);
    const r0 = latticeR(y0);
    const r1 = latticeR(y1);
    for (let c = 0; c < 4; c++) {
      const a0 = c * TAU / 4 + Math.PI / 4;
      const a1 = (c + 1) * TAU / 4 + Math.PI / 4;
      const p00: [number, number, number] = [r0 * Math.cos(a0), y0, r0 * Math.sin(a0)];
      const p10: [number, number, number] = [r1 * Math.cos(a0), y1, r1 * Math.sin(a0)];
      const p01: [number, number, number] = [r0 * Math.cos(a1), y0, r0 * Math.sin(a1)];
      const p11: [number, number, number] = [r1 * Math.cos(a1), y1, r1 * Math.sin(a1)];
      antenna.push(bar(p00, p10, .0046, .0046));
      antenna.push(bar(p10, p11, .0032, .0032));
      antenna.push(bar(p00, p11, .0024, .0024));
      antenna.push(bar(p01, p10, .0024, .0024));
    }
  }
  // Side rectangular RF broadcast antenna array panels mounted on the lattice (visible in spire-closeup.jpg)
  for (let c = 0; c < 4; c++) {
    const a = c * TAU / 4;
    const rMid = latticeR(7.48) + .005;
    antenna.push(box(.012, .125, .008, Math.cos(a) * rMid, 7.48, Math.sin(a) * rMid).rotateY(-a + Math.PI / 2));
  }
  // Circular service platforms (lower transition, mid-lattice, and prominent upper broadcast platform)
  for (const [py, pr] of [[7.31, .052], [7.55, .042], [7.75, .044]] as const) {
    antenna.push(cylinder(pr, pr, .010, 0, py, 0, 24));
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8;
      antenna.push(box(.0028, .015, .0028, Math.cos(a) * (pr - .003), py + .013, Math.sin(a) * (pr - .003)));
    }
    antenna.push(lathe([
      [pr - .004, py + .018], [pr, py + .018], [pr, py + .021], [pr - .004, py + .021], [pr - .004, py + .018],
    ], 0, 0, 0, 24));
  }

  // Upper tiered cylindrical broadcast radiator mast (7.75 -> 8.209) + aviation beacon (8.220)
  const upperStages = [latticeTop, 7.90, 8.05, 8.15, 8.209];
  const upperRadii = [.021, .015, .0095, .0052, .0028];
  for (let i = 0; i < upperStages.length - 1; i++) {
    const y = upperStages[i];
    const height = upperStages[i + 1] - y;
    antenna.push(cylinder(upperRadii[i + 1], upperRadii[i], height, 0, y, 0, 16));
    const cr = upperRadii[i] + .0045;
    antenna.push(cylinder(cr, cr, .010, 0, y + .004, 0, 18));
    if (i < 2) {
      for (let j = 0; j < 4; j++) {
        const a = j * TAU / 4;
        const mid = y + height * .52;
        const rInner = THREE.MathUtils.lerp(upperRadii[i], upperRadii[i + 1], .52) - .001;
        antenna.push(bar(
          [rInner * Math.cos(a), mid, rInner * Math.sin(a)],
          [(rInner + .014) * Math.cos(a), mid + .004, (rInner + .014) * Math.sin(a)],
          .0024, .0030,
        ));
      }
    }
  }
  antenna.push(sphere(.011, 0, 8.209, 0, 12, 10));
  add('c10-broadcast-antenna-and-beacon', antenna, metal, 'crown', 2.61);
}
