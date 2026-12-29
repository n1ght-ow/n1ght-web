import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, gridSurface, lathe, pbrMat, relief, shape, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 41. LINCOLN MEMORIAL · WASHINGTON, D.C. (林肯纪念堂)
 * Henry Bacon (1922). Dimensions are taken from the National Park Service building statistics,
 * the NPS "Exterior Features / Inscriptions" pages and HABS DC-3 (1993, sheets 13–16, 27):
 * - Doric peristyle: 57.40 m (188'4") N–S × 36.12 m (118'6") E–W, 30.2 m (99 ft) above grade.
 * - Widest point (A01): 201'10" × 132' = 61.52 × 40.23 m N–S × E–W, equal to the platform bottom
 *   step; the cornice top ring, 36 lion heads and palmette cresting all stay inside this envelope.
 * - 36 exterior fluted Doric columns (12 E, 12 W, 6+6 N/S) + 2 entrance columns in antis;
 *   7 ft 5 in base diameter, 44 ft to the architrave, 20 flutes each (NPS building statistics).
 * - Platform under the colonnade: 8 ft divided into three steps, bottom step 201'10" × 132'.
 * - HABS east elevation datum ladder (99 ft total): 20'-11 1/2" attic | 13'-8 1/2" entablature |
 *   44'-2 1/2" columns | 10'-9 3/8" from top of stylobate to top of terrace wall.
 * - Frieze: 36 state names + Roman numerals, separated by double wreath medallions; cornice with
 *   lion heads, carved scroll and palmette cresting. Attic frieze: 48 state names + dates above,
 *   a continuous garland strung between eagle wings and ribbon ends. (Arrangement per face is from
 *   HABS elevations 13–16; see the audit table in artifacts/.../lincoln-memorial/audit.md.)
 * - Interior: 60 ft high chamber; central chamber 60 ft × 74 ft, side chambers 38 ft × 63 ft each
 *   (136 ft total net width), 8 fluted Ionic columns (50 ft, 5 ft 6 in diameter, 24 flutes) forming
 *   the screens between the chambers; pink Tennessee marble pedestal / floor, Georgia marble 19 ft
 *   high × 19 ft wide seated Lincoln on a 1 ft 7 in plinth, three inscriptions (Gettysburg Address
 *   on the south wall, Second Inaugural on the north, "IN THIS TEMPLE…" behind the statue).
 * - Roof: three great glazed skylight wells (center 58'-10 3/8" wide, sides 38'-5 3/4" wide).
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). East front faces +Z. +X is north.
 */
const UNIT = 0.1;
const TOTAL_H = 30.2 * UNIT; // 3.02
const COL_W = 57.40 * UNIT;  // 5.740 (long axis along X; NPS 188'4" = 57.40 m, column outer faces)
const COL_D = 36.12 * UNIT;  // 3.612 (depth along Z; NPS 118'6" = 36.12 m, front entrance faces +Z)
// A01 Exterior Statistics: total width north–south / depth east–west at the widest point are
// 201'10" × 132' = 61.52 × 40.23 m, equal to the bottom step under the colonnade. Every c06
// cornice/ornament component must stay inside this envelope.
const ENVELOPE_W = 61.52 * UNIT; // 6.152 u
const ENVELOPE_D = 40.23 * UNIT; // 4.023 u
const TAU = Math.PI * 2;

// HABS DC-3 east elevation heights (ft → world units at 10 m = 1 u).
const STYLO_TOP = 0.616;            // 99' − (20.958 + 13.708 + 44.208 + 10.781) = 9.345' above grade
const COLUMN_H = 1.347;             // 44'-2 1/2"
const ENTAB_H = 0.418;              // 13'-8 1/2"
const ENTAB_TOP = STYLO_TOP + COLUMN_H + ENTAB_H; // 2.381
const TERRACE_H = 0.24;             // granite terrace deck
const TERRACE_WALL_TOP = 0.2875;    // HABS datum "top of terrace wall"
const PLATFORM_H = 0.244;           // 8 ft, divided into three steps (NPS building statistics)
const PLATFORM_BASE = STYLO_TOP - PLATFORM_H; // 0.372

type Batch = THREE.BufferGeometry[];
type FaceKey = 'east' | 'north' | 'south' | 'west';
type StateInscription = readonly [name: string, roman: string, year: number];

/**
 * 48 states named on the attic frieze when the memorial was dedicated in 1922. Per-face order is
 * the HABS drawing order (east 15, north 9, south 9, west 15). Ohio is inscribed MDCCCII (1802),
 * the famous one-year error, although Congress corrected the admission year to 1803 in 1953.
 */
const ATTIC_STATES: Record<FaceKey, StateInscription[]> = {
  east: [
    ['ARKANSAS', 'MDCCCXXXVI', 1836], ['MICHIGAN', 'MDCCCXXXVII', 1837],
    ['FLORIDA', 'MDCCCXLV', 1845], ['TEXAS', 'MDCCCXLV', 1845],
    ['IOWA', 'MDCCCXLVI', 1846], ['WISCONSIN', 'MDCCCXLVIII', 1848],
    ['CALIFORNIA', 'MDCCCL', 1850], ['MINNESOTA', 'MDCCCLVIII', 1858],
    ['OREGON', 'MDCCCLIX', 1859], ['KANSAS', 'MDCCCLXI', 1861],
    ['WEST VIRGINIA', 'MDCCCLXIII', 1863], ['NEVADA', 'MDCCCLXIV', 1864],
    ['NEBRASKA', 'MDCCCLXVII', 1867], ['COLORADO', 'MDCCCLXXVI', 1876],
    ['NORTH DAKOTA', 'MDCCCLXXXIX', 1889],
  ],
  north: [
    ['SOUTH DAKOTA', 'MDCCCLXXXIX', 1889], ['MONTANA', 'MDCCCLXXXIX', 1889],
    ['WASHINGTON', 'MDCCCLXXXIX', 1889], ['IDAHO', 'MDCCCXC', 1890],
    ['WYOMING', 'MDCCCXC', 1890], ['UTAH', 'MDCCCXCVI', 1896],
    ['OKLAHOMA', 'MCMVII', 1907], ['NEW MEXICO', 'MCMXII', 1912],
    ['ARIZONA', 'MCMXII', 1912],
  ],
  south: [
    ['TENNESSEE', 'MDCCXCVI', 1796], ['OHIO', 'MDCCCII', 1802],
    ['LOUISIANA', 'MDCCCXII', 1812], ['INDIANA', 'MDCCCXVI', 1816],
    ['MISSISSIPPI', 'MDCCCXVII', 1817], ['ILLINOIS', 'MDCCCXVIII', 1818],
    ['ALABAMA', 'MDCCCXIX', 1819], ['MAINE', 'MDCCCXX', 1820],
    ['MISSOURI', 'MDCCCXXI', 1821],
  ],
  west: [
    ['DELAWARE', 'MDCCLXXXVII', 1787], ['PENNSYLVANIA', 'MDCCLXXXVII', 1787],
    ['NEW JERSEY', 'MDCCLXXXVII', 1787], ['GEORGIA', 'MDCCLXXXVIII', 1788],
    ['CONNECTICUT', 'MDCCLXXXVIII', 1788], ['MASSACHUSETTS', 'MDCCLXXXVIII', 1788],
    ['MARYLAND', 'MDCCLXXXVIII', 1788], ['SOUTH CAROLINA', 'MDCCLXXXVIII', 1788],
    ['NEW HAMPSHIRE', 'MDCCLXXXVIII', 1788], ['VIRGINIA', 'MDCCLXXXVIII', 1788],
    ['NEW YORK', 'MDCCLXXXVIII', 1788], ['NORTH CAROLINA', 'MDCCLXXXIX', 1789],
    ['RHODE ISLAND', 'MDCCXC', 1790], ['VERMONT', 'MDCCXCI', 1791],
    ['KENTUCKY', 'MDCCXCII', 1792],
  ],
};

/** 36 states in the Union at Lincoln's death (1865) on the entablature frieze, 11/7/7/11. */
const FRIEZE_STATES: Record<FaceKey, StateInscription[]> = {
  east: [
    ['DELAWARE', 'MDCCLXXXVII', 1787], ['PENNSYLVANIA', 'MDCCLXXXVII', 1787],
    ['NEW JERSEY', 'MDCCLXXXVII', 1787], ['GEORGIA', 'MDCCLXXXVIII', 1788],
    ['CONNECTICUT', 'MDCCLXXXVIII', 1788], ['MASSACHUSETTS', 'MDCCLXXXVIII', 1788],
    ['MARYLAND', 'MDCCLXXXVIII', 1788], ['SOUTH CAROLINA', 'MDCCLXXXVIII', 1788],
    ['NEW HAMPSHIRE', 'MDCCLXXXVIII', 1788], ['VIRGINIA', 'MDCCLXXXVIII', 1788],
    ['NEW YORK', 'MDCCLXXXVIII', 1788],
  ],
  north: [
    ['NORTH CAROLINA', 'MDCCLXXXIX', 1789], ['RHODE ISLAND', 'MDCCXC', 1790],
    ['VERMONT', 'MDCCXCI', 1791], ['KENTUCKY', 'MDCCXCII', 1792],
    ['TENNESSEE', 'MDCCXCVI', 1796], ['OHIO', 'MDCCCII', 1802],
    ['LOUISIANA', 'MDCCCXII', 1812],
  ],
  south: [
    ['WISCONSIN', 'MDCCCXLVIII', 1848], ['CALIFORNIA', 'MDCCCL', 1850],
    ['MINNESOTA', 'MDCCCLVIII', 1858], ['OREGON', 'MDCCCLIX', 1859],
    ['KANSAS', 'MDCCCLXI', 1861], ['WEST VIRGINIA', 'MDCCCLXIII', 1863],
    ['NEVADA', 'MDCCCLXIV', 1864],
  ],
  west: [
    ['INDIANA', 'MDCCCXVI', 1816], ['MISSISSIPPI', 'MDCCCXVII', 1817],
    ['ILLINOIS', 'MDCCCXVIII', 1818], ['ALABAMA', 'MDCCCXIX', 1819],
    ['MAINE', 'MDCCCXX', 1820], ['MISSOURI', 'MDCCCXXI', 1821],
    ['ARKANSAS', 'MDCCCXXXVI', 1836], ['MICHIGAN', 'MDCCCXXXVII', 1837],
    ['FLORIDA', 'MDCCCXLV', 1845], ['TEXAS', 'MDCCCXLV', 1845],
    ['IOWA', 'MDCCCXLVI', 1846],
  ],
};

const GETTYSBURG_ADDRESS =
  'Four score and seven years ago our fathers brought forth on this continent, a new nation, ' +
  'conceived in Liberty, and dedicated to the proposition that all men are created equal. ' +
  'Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived ' +
  'and so dedicated, can long endure. We are met on a great battle-field of that war. We have come ' +
  'to dedicate a portion of that field, as a final resting place for those who here gave their lives ' +
  'that that nation might live. It is altogether fitting and proper that we should do this. But, in a ' +
  'larger sense, we can not dedicate—we can not consecrate—we can not hallow—this ground. The brave ' +
  'men, living and dead, who struggled here, have consecrated it, far above our poor power to add or ' +
  'detract. The world will little note, nor long remember what we say here, but it can never forget ' +
  'what they did here. It is for us the living, rather, to be dedicated here to the unfinished work ' +
  'which they who fought here have thus far so nobly advanced. It is rather for us to be here dedicated ' +
  'to the great task remaining before us—that from these honored dead we take increased devotion to ' +
  'that cause for which they gave the last full measure of devotion—that we here highly resolve that ' +
  'these dead shall not have died in vain—that this nation, under God, shall have a new birth of ' +
  'freedom—and that government of the people, by the people, for the people, shall not perish from the earth.';

const SECOND_INAUGURAL_ADDRESS =
  'Fellow-Countrymen: At this second appearing to take the oath of the Presidential office there is ' +
  'less occasion for an extended address than there was at the first. Then a statement somewhat in ' +
  'detail of a course to be pursued seemed fitting and proper. Now, at the expiration of four years, ' +
  'during which public declarations have been constantly called forth on every point and phase of the ' +
  'great contest which still absorbs the attention and engrosses the energies of the nation, little ' +
  'that is new could be presented. The progress of our arms, upon which all else chiefly depends, is ' +
  'as well known to the public as to myself, and it is, I trust, reasonably satisfactory and encouraging ' +
  'to all. With high hope for the future, no prediction in regard to it is ventured. On the occasion ' +
  'corresponding to this four years ago, all thoughts were anxiously directed to an impending civil war. ' +
  'All dreaded it, all sought to avert it. While the inaugural address was being delivered from this ' +
  'place, devoted altogether to saving the Union without war, insurgent agents were in the city seeking ' +
  'to destroy it without war—seeking to dissolve the Union and divide effects by negotiation. Both ' +
  'parties deprecated war, but one of them would make war rather than let the nation survive, and the ' +
  'other would accept war rather than let it perish, and the war came. One-eighth of the whole population ' +
  'were colored slaves, not distributed generally over the Union, but localized in the southern part of ' +
  'it. These slaves constituted a peculiar and powerful interest. All knew that this interest was somehow ' +
  'the cause of the war. To strengthen, perpetuate, and extend this interest was the object for which the ' +
  'insurgents would rend the Union even by war, while the Government claimed no right to do more than to ' +
  'restrict the territorial enlargement of it. Neither party expected for the war the magnitude or the ' +
  'duration which it has already attained. Neither anticipated that the cause of the conflict might cease ' +
  'with or even before the conflict itself should cease. Each looked for an easier triumph, and a result ' +
  'less fundamental and astounding. Both read the same Bible and pray to the same God, and each invokes ' +
  'His aid against the other. It may seem strange that any men should dare to ask a just God\'s assistance ' +
  'in wringing their bread from the sweat of other men\'s faces, but let us judge not, that we be not ' +
  'judged. The prayers of both could not be answered. That of neither has been answered fully. The ' +
  'Almighty has His own purposes. "Woe unto the world because of offenses; for it must needs be that ' +
  'offenses come, but woe to that man by whom the offense cometh." If we shall suppose that American ' +
  'slavery is one of those offenses which, in the providence of God, must needs come, but which, having ' +
  'continued through His appointed time, He now wills to remove, and that He gives to both North and ' +
  'South this terrible war as the woe due to those by whom the offense came, shall we discern therein ' +
  'any departure from those divine attributes which the believers in a living God always ascribe to Him? ' +
  'Fondly do we hope, fervently do we pray, that this mighty scourge of war may speedily pass away. Yet, ' +
  'if God wills that it continue until all the wealth piled by the bondsman\'s two hundred and fifty years ' +
  'of unrequited toil shall be sunk, and until every drop of blood drawn with the lash shall be paid by ' +
  'another drawn with the sword, as was said three thousand years ago, so still it must be said "the ' +
  'judgments of the Lord are true and righteous altogether." With malice toward none, with charity for ' +
  'all, with firmness in the right as God gives us to see the right, let us strive on to finish the work ' +
  'we are in, to bind up the nation\'s wounds, to care for him who shall have borne the battle and for his ' +
  'widow and his orphan, to do all which may achieve and cherish a just and lasting peace among ourselves ' +
  'and with all nations.';

const ENSHRINED_LINES = [
  'IN THIS TEMPLE',
  'AS IN THE HEARTS OF THE PEOPLE',
  'FOR WHOM HE SAVED THE UNION',
  'THE MEMORY OF ABRAHAM LINCOLN',
  'IS ENSHRINED FOREVER',
];

/** Fluted, tapered and entasised Doric shaft. Returns an indexed geometry with UVs. */
function flutedShaft(
  x0: number, z0: number, x1: number, z1: number,
  rBot: number, rTop: number, height: number, yBase: number,
  flutes: number, depth: number, rows = 4,
): THREE.BufferGeometry {
  const per = 4;
  const around = flutes * per;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const R = THREE.MathUtils.lerp(rBot, rTop, t) + 0.004 * Math.sin(Math.PI * t);
    const cx = THREE.MathUtils.lerp(x0, x1, t);
    const cz = THREE.MathUtils.lerp(z0, z1, t);
    for (let a = 0; a < around; a++) {
      const f = Math.floor(a / per);
      const j = a % per;
      const angle = ((f + j / per) / flutes) * TAU;
      const groove = j === 2 ? 1 : j === 1 || j === 3 ? 0.7 : 0;
      const rr = R - depth * groove * (1 - 0.25 * t);
      pos.push(cx + Math.cos(angle) * rr, yBase + t * height, cz + Math.sin(angle) * rr);
      uv.push(a / around, t);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let a = 0; a < around; a++) {
      const n = (a + 1) % around;
      const i00 = r * around + a;
      const i01 = r * around + n;
      const i10 = (r + 1) * around + a;
      const i11 = (r + 1) * around + n;
      idx.push(i00, i10, i01, i01, i10, i11);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildLincolnMemorial(ctx: ArchitectureBuilderContext) {
  const yuleMarble = stone(ctx, 0xf0ebe2, 0.42, 0.02, 'marble');
  const warmMarble = stone(ctx, 0xe2dbd0, 0.48, 0.02, 'marble');
  const reliefMarble = stone(ctx, 0xe1dbcf, 0.60, 0.0, 'marble');
  const graniteTerrace = stone(ctx, 0xb8b2a8, 0.78, 0.03, 'masonry');
  const darkRecess = stone(ctx, 0x3b3835, 0.82, 0.04, 'sandstone');
  const copperBeam = stone(ctx, 0x6c5840, 0.42, 0.62, 'bronze');
  const pinkMarble = stone(ctx, 0xd8b5a4, 0.50, 0.0, 'marble');
  const limestoneInterior = stone(ctx, 0xd8cfba, 0.68, 0.0, 'marble');
  const chamberGlow = stone(ctx, 0xd8c9a8, 0.30, 0.08, 'architecturalGlass');
  const sculptureMarble = pbrMat(ctx, { color: 0xe9e4d7, roughness: 0.61, surface: 'marble', scale: 2.4, bumpStrength: 0.011 });

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `lincoln-memorial:${name}`;
    return mesh;
  };

  // ── Lettering helpers (canvas textures exist in the browser build; geometry & userData in Node) ──
  const inkMaterial = (
    paint: (ink: CanvasRenderingContext2D, w: number, h: number) => void,
    w = 2048,
    h = 160,
  ): THREE.MeshBasicMaterial | null => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ink = canvas.getContext('2d');
    if (!ink) return null;
    ink.clearRect(0, 0, w, h);
    paint(ink, w, h);
    const map = ctx.texture(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return ctx.mat(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  };
  const addLetterPlane = (
    name: string, mat: THREE.MeshBasicMaterial, w: number, h: number,
    x: number, y: number, z: number, rotY: number,
  ) => {
    const mesh = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(w, h)), mat, {
      pos: [x, y, z], rot: [0, rotY, 0], layer: 'facade', explode: [0, 0.45, 0],
      maquetteRole: 'recess', castShadow: false, receiveShadow: false,
    });
    mesh.name = `lincoln-memorial:${name}`;
    return mesh;
  };
  const faceRot: Record<FaceKey, number> = { east: 0, north: Math.PI / 2, south: -Math.PI / 2, west: Math.PI };
  const faceOffset = (face: FaceKey, halfW: number, halfD: number, out: number): Point => {
    if (face === 'east') return [0, 0, halfD + out];
    if (face === 'west') return [0, 0, -halfD - out];
    if (face === 'north') return [halfW + out, 0, 0];
    return [-halfW - out, 0, 0];
  };
  const stateList = (face: FaceKey, source: Record<FaceKey, StateInscription[]>) =>
    source[face].map(([name, roman, year]) => ({ name, roman, year }));
  const stateBandsUserData = (source: Record<FaceKey, StateInscription[]>, stateCount: number) => ({
    stateCount,
    east: stateList('east', source),
    north: stateList('north', source),
    south: stateList('south', source),
    west: stateList('west', source),
  });
  const drawStateBand = (
    list: StateInscription[],
    centers: number[],
    faceWidth: number,
    nameSize = 0.32,
    romanSize = 0.15,
  ) => (ink: CanvasRenderingContext2D, W: number, H: number) => {
    ink.fillStyle = '#4b4439';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    const pxPerMetre = W / faceWidth;
    const spacing = W / list.length;
    for (let i = 0; i < list.length; i++) {
      const cx = (centers[i] + faceWidth / 2) * pxPerMetre;
      ink.font = `600 ${Math.round(H * nameSize)}px Georgia, "Times New Roman", serif`;
      ink.fillText(list[i][0], cx, H * 0.34, spacing * 0.92);
      ink.font = `${Math.round(H * romanSize)}px Georgia, "Times New Roman", serif`;
      ink.fillText(list[i][1], cx, H * 0.72, spacing * 0.86);
    }
  };

  // ── 1. Granite terrace, 8 ft three-step crepidoma, east stairs and pink marble tripods ──
  const terraceGeos: Batch = [];
  const platformGeos: Batch = [];
  const stairGeos: Batch = [];
  const tripodGeos: Batch = [];

  // Broad lower granite retaining terrace: 257 ft × 187 ft (NPS), 14 ft retaining wall.
  terraceGeos.push(
    box(7.83, TERRACE_H, 5.70, 0, TERRACE_H / 2, 0),
    box(7.90, 0.08, 5.74, 0, 0.04, 0),
    box(7.87, 0.03, 5.74, 0, TERRACE_H - 0.015, 0),
  );
  const parapetH = TERRACE_WALL_TOP - TERRACE_H;
  terraceGeos.push(box(7.66, parapetH, 0.17, 0, TERRACE_H + parapetH / 2, -2.79));
  for (const x of [-3.83, 3.83]) terraceGeos.push(box(0.17, parapetH, 5.70, x, TERRACE_H + parapetH / 2, 0));
  for (const x of [-2.64, 2.64]) terraceGeos.push(box(2.52, parapetH, 0.17, x, TERRACE_H + parapetH / 2, 2.79));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      terraceGeos.push(box(0.28, 0.10, 0.28, sx * 3.83, TERRACE_WALL_TOP + 0.03, sz * 2.79));
    }
  }

  // Lower approach staircase from the plaza to the terrace deck (12 risers).
  const lowerSteps = 12;
  for (let s = 0; s < lowerSteps; s++) {
    const top = ((s + 1) / lowerSteps) * TERRACE_H;
    const z = THREE.MathUtils.lerp(3.64, 2.85, s / (lowerSteps - 1));
    terraceGeos.push(box(2.68, top, 0.085, 0, top / 2, z));
  }
  for (const sx of [-1, 1]) {
    terraceGeos.push(box(0.32, 0.30, 0.98, sx * 1.48, 0.15, 3.24));
    terraceGeos.push(box(0.38, 0.05, 1.04, sx * 1.48, 0.325, 3.24));
    terraceGeos.push(box(0.36, 0.13, 0.36, sx * 1.48, 0.39, 3.60));
    terraceGeos.push(box(0.40, 0.03, 0.40, sx * 1.48, 0.47, 3.60));
  }

  // Three-step platform under the colonnade: 8 ft high, bottom step 201'10" × 132'.
  const stepH = PLATFORM_H / 3;
  const platformWidths = [6.152, 6.028, 5.904];
  const platformDepths = [4.023, 3.884, 3.744];
  for (let i = 0; i < 3; i++) {
    const top = PLATFORM_BASE + (i + 1) * stepH;
    platformGeos.push(box(platformWidths[i], stepH, platformDepths[i], 0, top - stepH / 2, 0));
  }

  // Grand upper ceremonial staircase: 18 risers from the terrace to the stylobate (HABS ~10'-9").
  const upperSteps = 18;
  for (let s = 0; s < upperSteps; s++) {
    const t = s / (upperSteps - 1);
    const top = THREE.MathUtils.lerp(TERRACE_H, STYLO_TOP, (s + 1) / upperSteps);
    const z = THREE.MathUtils.lerp(2.80, 2.06, t);
    stairGeos.push(box(2.34, top - TERRACE_H, 0.05, 0, TERRACE_H + (top - TERRACE_H) / 2, z));
  }
  for (const sx of [-1, 1]) {
    const cheekTop = STYLO_TOP + 0.12;
    stairGeos.push(box(0.28, cheekTop - TERRACE_H, 0.98, sx * 1.30, (cheekTop + TERRACE_H) / 2, 2.34));
    stairGeos.push(box(0.32, 0.05, 1.02, sx * 1.30, cheekTop + 0.02, 2.34));
    const buttressTop = STYLO_TOP + 0.07;
    stairGeos.push(box(0.42, buttressTop - TERRACE_H, 0.50, sx * 1.30, (buttressTop + TERRACE_H) / 2, 2.70));
    stairGeos.push(box(0.50, 0.04, 0.58, sx * 1.30, buttressTop + 0.02, 2.70));
  }

  // Pink Tennessee marble tripod (NPS: 11 ft, three supporting legs + central stem, carved
  // lions, eagles, pine cones and corn), replacing the old bronze bowl urn.
  const tripodBaseY = STYLO_TOP + 0.11;
  const pushTripod = (cx: number, cz: number, y0: number) => {
    tripodGeos.push(
      box(0.30, 0.035, 0.30, cx, y0 + 0.0175, cz),
      box(0.24, 0.055, 0.24, cx, y0 + 0.0625, cz),
      box(0.20, 0.030, 0.20, cx, y0 + 0.105, cz),
    );
    const legBase = y0 + 0.12;
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + Math.PI / 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const p0: Point = [cx + ca * 0.070, legBase, cz + sa * 0.070];
      const p1: Point = [cx + ca * 0.112, legBase + 0.24, cz + sa * 0.112];
      const p2: Point = [cx + ca * 0.096, legBase + 0.42, cz + sa * 0.096];
      const p3: Point = [cx + ca * 0.070, legBase + 0.60, cz + sa * 0.070];
      tripodGeos.push(bar(p0, p1, 0.038, 0.032), bar(p1, p2, 0.044, 0.034), bar(p2, p3, 0.034, 0.028));
      for (const off of [-0.012, 0.012]) {
        const tx = -sa * off;
        const tz = ca * off;
        tripodGeos.push(
          bar([p0[0] + tx, p0[1] + 0.01, p0[2] + tz], [p1[0] + tx, p1[1], p1[2] + tz], 0.007, 0.007),
          bar([p1[0] + tx, p1[1], p1[2] + tz], [p2[0] + tx, p2[1], p2[2] + tz], 0.007, 0.007),
          bar([p2[0] + tx, p2[1], p2[2] + tz], [p3[0] + tx, p3[1], p3[2] + tz], 0.007, 0.007),
        );
      }
      tripodGeos.push(new THREE.SphereGeometry(1, 8, 5).scale(0.028, 0.022, 0.028)
        .translate(cx + ca * 0.066, legBase - 0.01, cz + sa * 0.066));
    }
    tripodGeos.push(
      cylinder(0.032, 0.027, 0.60, cx, legBase - 0.02, cz, 14),
      cylinder(0.046, 0.046, 0.015, cx, legBase + 0.10, cz, 14),
      cylinder(0.044, 0.044, 0.015, cx, legBase + 0.26, cz, 14),
    );
    const bowlBase = legBase + 0.54;
    tripodGeos.push(lathe([
      [0.028, 0.00], [0.050, 0.02], [0.057, 0.045], [0.082, 0.085], [0.112, 0.13],
      [0.134, 0.165], [0.145, 0.195], [0.140, 0.215], [0.126, 0.218],
    ], cx, bowlBase, cz, 20));
    const bowlTop = bowlBase + 0.215;
    tripodGeos.push(new THREE.TorusGeometry(0.136, 0.010, 6, 20).rotateX(Math.PI / 2)
      .translate(cx, bowlTop + 0.004, cz));
    for (let i = 0; i < 4; i++) {
      const s = 0.042 - i * 0.004;
      tripodGeos.push(new THREE.SphereGeometry(1, 8, 5).scale(s, 0.028, s)
        .translate(cx, bowlTop + 0.038 + i * 0.032, cz));
    }
    tripodGeos.push(new THREE.SphereGeometry(1, 8, 6).scale(0.017, 0.03, 0.017)
      .translate(cx, bowlTop + 0.038 + 4 * 0.032 + 0.025, cz));
    const eagleY = legBase + 0.46;
    const ez = cz + 0.035;
    tripodGeos.push(
      new THREE.SphereGeometry(1, 8, 6).scale(0.022, 0.03, 0.018).translate(cx, eagleY, ez),
      new THREE.SphereGeometry(1, 6, 5).scale(0.013, 0.015, 0.013).translate(cx, eagleY + 0.03, ez + 0.005),
      bar([cx, eagleY + 0.02, ez], [cx - 0.085, eagleY + 0.055, ez], 0.018, 0.012),
      bar([cx, eagleY + 0.02, ez], [cx + 0.085, eagleY + 0.055, ez], 0.018, 0.012),
      bar([cx - 0.04, eagleY + 0.03, ez], [cx - 0.10, eagleY - 0.005, ez], 0.012, 0.01),
      bar([cx + 0.04, eagleY + 0.03, ez], [cx + 0.10, eagleY - 0.005, ez], 0.012, 0.01),
    );
    tripodGeos.push(
      new THREE.SphereGeometry(1, 8, 5).scale(0.032, 0.03, 0.025).translate(cx, y0 + 0.12, cz + 0.105),
      new THREE.SphereGeometry(1, 5, 4).scale(0.02, 0.018, 0.018).translate(cx, y0 + 0.10, cz + 0.13),
    );
  };
  for (const sx of [-1, 1]) pushTripod(sx * 1.30, 2.70, tripodBaseY);

  // NPS lists the tripods as 11 FEET (3.35 m) tall. The block above is modelled at 1.096 u;
  // scale it uniformly about its own base / axis so the real 11-ft height is preserved.
  const tripodScale = (11 * 0.3048 / 10) / 1.096;
  for (const geo of tripodGeos) {
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const cx = Math.sign(x) * 1.30;
      pos.setXYZ(
        i,
        cx + (x - cx) * tripodScale,
        tripodBaseY + (y - tripodBaseY) * tripodScale,
        2.70 + (z - 2.70) * tripodScale,
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  add('c01-granite-retaining-terrace', terraceGeos, graniteTerrace, 'foundation', [0, -0.58, 0]);
  const platformMesh = add('c02-crepidoma-platform-three-steps', platformGeos, warmMarble, 'foundation', [0, -0.34, 0.10]);
  if (platformMesh) {
    platformMesh.userData = {
      stepCount: 3,
      heightMetres: 2.44,
      bottomStepWidthMetres: 61.52,
      bottomStepDepthMetres: 40.23,
      colonnadeWidthMetres: 57.4,
      colonnadeDepthMetres: 36.12,
    };
  }
  const stairMesh = add('c02-stepped-marble-stylobate-and-stairs', stairGeos, warmMarble, 'foundation', [0, -0.32, 0.28]);
  if (stairMesh) stairMesh.userData = { lowerSteps, upperSteps, stylobateTopY: STYLO_TOP, terraceTopY: TERRACE_H };
  const tripodMesh = add('c02-bronze-approach-tripod-urns', tripodGeos, pinkMarble, 'facade', [0, -0.18, 0.42], 'accent');
  if (tripodMesh) {
    tripodMesh.userData = {
      tripodCount: 2,
      tripodHeightFeet: 11,
      tripodHeightMetres: 3.35,
      legCount: 3,
      material: 'pink Tennessee marble',
      baseY: tripodBaseY,
    };
  }

  // ── 2. Exact 36 fluted exterior Doric columns + 2 entrance columns in antis ──
  const colGeos: Batch = [];
  const capGeos: Batch = [];
  const colH = COLUMN_H;
  const colRBot = 0.113; // 7 ft 5 in diameter
  const colRTop = 0.088;
  const shaftH = colH - 0.115;

  // The NPS colonnade width/depth (188'4" × 118'6") are the outer faces of the corner shafts,
  // so inset the column axes by the shaft bottom radius on each side.
  const xSpan = COL_W - 2 * colRBot; // 5.514
  const zSpan = COL_D - 2 * colRBot; // 3.386
  const hx = xSpan / 2;
  const hz = zSpan / 2;

  // NPS: the columns lean slightly inward, the four corner columns leaning most.
  const LEAN = 0.012;
  const addDoricColumn = (x: number, z: number) => {
    const dx = -Math.sign(x) * (Math.abs(x) / hx) * LEAN;
    const dz = -Math.sign(z) * (Math.abs(z) / hz) * LEAN;
    const topX = x + dx;
    const topZ = z + dz;
    // 20 flutes per column (NPS building statistics), with a subtle entasis bulge.
    colGeos.push(flutedShaft(x, z, topX, topZ, colRBot, colRTop, shaftH, STYLO_TOP, 20, 0.011, 4));
    // Triple necking annulets + convex echinus + square abacus (all centred on the leaning top).
    const neckY = STYLO_TOP + shaftH;
    capGeos.push(cylinder(colRTop * 1.04, colRTop * 1.04, 0.012, topX, neckY, topZ, 20));
    capGeos.push(cylinder(colRTop * 1.075, colRTop * 1.075, 0.010, topX, neckY + 0.013, topZ, 20));
    capGeos.push(cylinder(colRTop * 1.02, colRBot * 1.14, 0.048, topX, neckY + 0.023, topZ, 20));
    capGeos.push(box(colRBot * 2.32, 0.045, colRBot * 2.32, topX, STYLO_TOP + colH - 0.0225, topZ));
  };

  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    addDoricColumn(x, hz);
    addDoricColumn(x, -hz);
  }
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    addDoricColumn(-hx, z);
    addDoricColumn(hx, z);
  }
  addDoricColumn(-0.46, 1.18);
  addDoricColumn(0.46, 1.18);

  const colsMesh = add('c03-thirty-six-doric-columns', colGeos, yuleMarble, 'structure', [0, 0.20, 0]);
  if (colsMesh) {
    colsMesh.userData = {
      exteriorColumnCount: 36,
      entranceColumnCount: 2,
      totalColumnCount: 38,
      flutesPerColumn: 20,
      columnHeightMetres: 13.47,
      baseDiameterMetres: 2.26,
      inwardLeanMetres: LEAN * 10,
    };
  }
  const capMesh = add('c03-doric-echinus-capitals', capGeos, yuleMarble, 'facade', [0, 0.28, 0]);
  if (capMesh) capMesh.userData = { capitalCount: 38 };

  // ── 3. Inner chamber: cella, ceiling, Ionic screen, Lincoln statue, inscriptions ──
  const cellaGeos: Batch = [];
  const cofferGeos: Batch = [];
  const ionicGeos: Batch = [];
  const floorGeos: Batch = [];
  const pedestalGeos: Batch = [];
  const plinthGeos: Batch = [];
  const statueGeos: Batch = [];
  const chamberLightGeos: Batch = [];
  const inscriptionGeos: Batch = [];

  // A01 Interior Statistics: central chamber 60 ft × 74 ft, side chambers 38 ft × 63 ft each
  // (136 ft = 41.45 m total net width). The box constants are wall centre lines; the 0.24 m walls
  // leave inner faces at ±2.0725 u (41.45 m) and ±1.128 u (74 ft). HABS Sheet 08 confirms the
  // three-chamber layout with 4 Ionic screen columns on each side between the central chamber
  // and the north/south side chambers.
  const cellaW = 4.385;
  const cellaD = 2.496;
  const cellaH = 1.83; // NPS: chamber height 60 ft from floor to ceiling
  const screenX = 0.9144; // 30 ft half width of the central chamber between the screen axes
  const sideChamberHalfDepth = 0.96012; // 63 ft / 2 = 31.5 ft clear depth of each side chamber
  // Walls: back (-Z), north (+X), south (-X) and the east front wings leaving the central doorway.
  cellaGeos.push(box(cellaW, cellaH, 0.24, 0, STYLO_TOP + cellaH / 2, -cellaD / 2));
  cellaGeos.push(box(0.24, cellaH, cellaD, -cellaW / 2, STYLO_TOP + cellaH / 2, 0));
  cellaGeos.push(box(0.24, cellaH, cellaD, cellaW / 2, STYLO_TOP + cellaH / 2, 0));
  cellaGeos.push(box(1.46, cellaH, 0.24, -1.50, STYLO_TOP + cellaH / 2, cellaD / 2));
  cellaGeos.push(box(1.46, cellaH, 0.24, 1.50, STYLO_TOP + cellaH / 2, cellaD / 2));
  // Side chambers stop 5.5 ft short of the central chamber's 74 ft depth on each end: 63 ft clear,
  // closed by a 0.24 m wall whose inner face sits at z = ±0.96012 u.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cellaGeos.push(box(
        (cellaW / 2 - 0.12) - screenX, cellaH, 0.24,
        sx * (((cellaW / 2 - 0.12) + screenX) / 2),
        STYLO_TOP + cellaH / 2,
        sz * (sideChamberHalfDepth + 0.12),
      ));
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cellaGeos.push(box(0.32, cellaH, 0.32, sx * (cellaW / 2), STYLO_TOP + cellaH / 2, sz * (cellaD / 2)));
    }
    cellaGeos.push(box(0.18, cellaH, 0.30, sx * 0.78, STYLO_TOP + cellaH / 2, cellaD / 2));
  }
  cellaGeos.push(box(cellaW + 0.10, 0.08, cellaD + 0.10, 0, STYLO_TOP + 0.04, 0));

  // Coffered ambulatory ceiling under the exterior peristyle (existing detail preserved).
  const ceilY = STYLO_TOP + colH - 0.03;
  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    cofferGeos.push(box(0.08, 0.06, 0.56, x, ceilY, (hz + cellaD / 2) * 0.5));
    cofferGeos.push(box(0.08, 0.06, 0.56, x, ceilY, -(hz + cellaD / 2) * 0.5));
  }
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    cofferGeos.push(box(0.60, 0.06, 0.08, (hx + cellaW / 2) * 0.5, ceilY, z));
    cofferGeos.push(box(0.60, 0.06, 0.08, -(hx + cellaW / 2) * 0.5, ceilY, z));
  }
  cofferGeos.push(box(COL_W - 0.30, 0.05, 0.07, 0, ceilY, (hz + cellaD / 2) * 0.5));
  cofferGeos.push(box(COL_W - 0.30, 0.05, 0.07, 0, ceilY, -(hz + cellaD / 2) * 0.5));

  // Eight fluted Ionic screen columns (NPS: 8, 50 ft high, 5 ft 6 in diameter, 24 flutes).
  const ionicTotalH = 1.52; // 50 ft
  const ionicBaseH = 0.06;
  const ionicCapH = 0.15;
  const ionicShaftH = ionicTotalH - ionicBaseH - ionicCapH;
  for (const sx of [-screenX, screenX]) {
    for (let k = 0; k < 4; k++) {
      const cz = -0.78 + (k / 3) * 1.56;
      // Attic base: square plinth, lower torus, upper torus.
      ionicGeos.push(box(0.21, 0.03, 0.21, sx, STYLO_TOP + 0.015, cz));
      ionicGeos.push(cylinder(0.104, 0.104, 0.022, sx, STYLO_TOP + 0.03, cz, 16));
      ionicGeos.push(cylinder(0.090, 0.079, 0.022, sx, STYLO_TOP + 0.05, cz, 16));
      // 24-flute shaft, 5 ft 6 in (1.6764 m) diameter at the base.
      ionicGeos.push(flutedShaft(sx, cz, sx, cz, 0.08382, 0.0732, ionicShaftH, STYLO_TOP + ionicBaseH, 24, 0.006, 4));
      const capY = STYLO_TOP + ionicBaseH + ionicShaftH;
      // Pair of volute bolsters, echinus and abacus.
      ionicGeos.push(box(0.24, 0.025, 0.20, sx, capY + ionicCapH - 0.0125, cz));
      ionicGeos.push(cylinder(0.070, 0.090, 0.035, sx, capY, cz, 16));
      for (const vs of [-1, 1]) {
        ionicGeos.push(cylinder(0.034, 0.034, 0.15, 0, 0, 0, 12)
          .rotateX(Math.PI / 2)
          .translate(sx + vs * 0.082, capY + 0.065, cz));
      }
    }
    // Ionic screen entablature above the 50-ft columns: architrave, frieze, cornice and the
    // attic wall that closes the remaining 10 ft to the 60-ft ceiling (NPS Building Statistics:
    // Ionic columns 50 ft, chamber floor to ceiling 60 ft). Without it the screen stopped at
    // the beam and left an open gap under the ceiling.
    const screenSpringY = STYLO_TOP + ionicTotalH; // 2.136, top of the 50-ft Ionic capitals
    cellaGeos.push(box(0.18, 0.090, cellaD - 0.24, sx, screenSpringY + 0.045, 0));
    cellaGeos.push(box(0.16, 0.065, cellaD - 0.24, sx, screenSpringY + 0.090 + 0.0325, 0));
    cellaGeos.push(box(0.24, 0.030, cellaD - 0.20, sx, screenSpringY + 0.155 + 0.015, 0));
    const screenAtticBase = screenSpringY + 0.185;
    const screenCeilY = STYLO_TOP + cellaH - 0.055;
    cellaGeos.push(box(0.15, screenCeilY - screenAtticBase, cellaD - 0.24, sx,
      (screenAtticBase + screenCeilY) / 2, 0));
  }

  const ionicMesh = add('c04-eight-ionic-screen-columns', ionicGeos, limestoneInterior, 'facade', [0, 0.15, -0.25]);
  if (ionicMesh) {
    ionicMesh.userData = {
      ionicColumnCount: 8,
      heightMetres: 15.24,
      baseDiameterMetres: 1.68,
      flutesPerColumn: 24,
      order: 'Ionic',
    };
  }

  // Pink Tennessee marble chamber floor (NPS: pedestal and chamber floor—Tennessee pink marble).
  floorGeos.push(box(cellaW - 0.24, 0.016, cellaD - 0.24, 0, STYLO_TOP + 0.008, 0));
  const floorMesh = add('c04-pink-tennessee-marble-chamber-floor', floorGeos, pinkMarble, 'foundation', [0, 0.05, 0]);
  if (floorMesh) floorMesh.userData = { material: 'Tennessee pink marble', widthMetres: 41.45, depthMetres: 22.56 };

  // Interior ceiling: Alabama marble panels saturated with beeswax (translucent) over copper-alloy
  // beams. The chamber is 60 ft high; the panels glow warmly at night.
  const chamberCeilY = STYLO_TOP + cellaH - 0.055;
  const interiorCoffer: Batch = [];
  for (let i = -2; i <= 2; i++) {
    interiorCoffer.push(box(0.025, 0.035, cellaD - 0.3, i * 0.62, chamberCeilY - 0.018, 0));
  }
  for (let j = -4; j <= 4; j++) {
    interiorCoffer.push(box(cellaW - 0.3, 0.035, 0.025, 0, chamberCeilY - 0.018, j * 0.24));
  }
  add('c04-interior-copper-alloy-ceiling-beams', interiorCoffer, copperBeam, 'facade', [0, 0.45, 0], 'accent');
  // Cover the full net ceiling and overlap the walls by 2 cm so no slit exposes the attic.
  chamberLightGeos.push(box(cellaW - 0.20, 0.018, cellaD - 0.20, 0, chamberCeilY + 0.02, 0));
  chamberLightGeos.push(box(0.9, 0.018, 0.55, 0, chamberCeilY + 0.02, 0));
  ctx.registerNightGlow(chamberGlow, 0xffd28a, 1.05, 0.06);

  // Daniel Chester French's seated Lincoln: 19 ft Georgia marble statue on a 10 ft pink pedestal,
  // separated by the NPS 1 ft 7 in Georgia marble plinth; the pedestal's 10 ft includes the
  // 34'-5" × 28'-1" × 6" platform so that floor → pedestal → plinth → statue closes at 30 ft 7 in
  // (A01: chamber floor to top of statue = 30 ft 7 in = 10 ft + 1 ft 7 in + 19 ft).
  const pedY = STYLO_TOP;
  const platformH = 6 * 0.0254 * UNIT;           // 6 in = 0.01524 u
  const pedestalH = 10 * 0.3048 * UNIT;          // 10 ft = 0.3048 u (including the 6 in platform)
  const plinthH = (1 + 7 / 12) * 0.3048 * UNIT;  // 1 ft 7 in = 0.04826 u
  // A03: the extreme width of the seated Lincoln group equals its height, 19 ft = 5.7912 m.
  // The 16 × 17 ft pedestal body stays as measured; the top cap and the 1 ft 7 in plinth are
  // widened in X to 19 ft so the widened statue is fully carried (support LOD; A01/A03 give the
  // plinth height but no plan dimensions).
  const statueWidth = 19 * 0.3048 * UNIT;        // 0.57912 u
  // The neck/body/cap courses keep their proportions and the 16 × 17 ft body (0.488 × 0.518 u);
  // only the overall pedestal stack is brought from the old 0.315 u down to 0.3048 u.
  const courseScale = (pedestalH - platformH) / (0.060 + 0.210 + 0.025);
  const neckH = 0.060 * courseScale;
  const bodyH = 0.210 * courseScale;
  const capH = 0.025 * courseScale;
  let pedestalY = pedY;
  pedestalGeos.push(box(1.049, platformH, 0.856, 0, pedestalY + platformH / 2, -0.34));
  pedestalY += platformH;
  pedestalGeos.push(box(0.548, neckH, 0.578, 0, pedestalY + neckH / 2, -0.34));
  pedestalY += neckH;
  pedestalGeos.push(box(0.488, bodyH, 0.518, 0, pedestalY + bodyH / 2, -0.34));
  pedestalY += bodyH;
  pedestalGeos.push(box(statueWidth, capH, 0.558, 0, pedestalY + capH / 2, -0.34));
  pedestalY += capH;
  const pedestalTopY = pedestalY; // pedY + 0.3048 = 0.9208 u
  // 1 ft 7 in Georgia white marble plinth between the pedestal cap and the statue; 19 ft wide
  // in X to carry the 19-ft-wide statue.
  plinthGeos.push(box(statueWidth, plinthH, 0.558, 0, pedestalTopY + plinthH / 2, -0.34));
  const seatBaseY = pedestalTopY + plinthH;
  // A03: extreme width 19 ft. The armchair (back/top/seat), armrests, fasces, flag and the arms/
  // hands are widened so the chair back/armrests are the extreme parts; the figure's torso/head/
  // legs keep their proportions. Pre-scale half-width 0.30055 u becomes 0.28956 u after the
  // final 19 ft x-scale below, so the statue spans exactly 5.7912 m.
  const chairHalf = 0.30055;
  const armX = 0.25805;
  // Classical marble armchair with carved backrest, flag drapery fold & paired Roman fasces arm posts.
  statueGeos.push(box(2 * chairHalf, 0.40, 0.08, 0, seatBaseY + 0.20, -0.54));
  statueGeos.push(box(2 * chairHalf, 0.04, 0.10, 0, seatBaseY + 0.41, -0.54));
  statueGeos.push(box(0.58, 0.18, 0.34, 0, seatBaseY + 0.09, -0.36));
  for (const sx of [-1, 1]) {
    statueGeos.push(box(0.065, 0.28, 0.34, sx * armX, seatBaseY + 0.14, -0.36));
    statueGeos.push(box(0.085, 0.035, 0.38, sx * armX, seatBaseY + 0.285, -0.35));
    // Vertical carved Roman fasces bundle column on the front corner of each armrest.
    statueGeos.push(cylinder(0.032, 0.032, 0.28, sx * armX, seatBaseY, -0.18, 10));
    statueGeos.push(cylinder(0.038, 0.038, 0.022, sx * armX, seatBaseY + 0.25, -0.18, 10));
    for (let rod = 0; rod < 9; rod++) {
      const a = (rod * Math.PI * 2) / 9;
      statueGeos.push(cylinder(0.006, 0.006, 0.232,
        sx * armX + 0.030 * Math.cos(a), seatBaseY + 0.018, -0.18 + 0.030 * Math.sin(a), 6));
    }
  }
  const carve = (radii: Point, origin: Point, pitch = 0, yaw = 0) =>
    new THREE.SphereGeometry(1, 18, 12).scale(...radii).rotateX(pitch).rotateY(yaw)
      .translate(origin[0], seatBaseY + origin[1], origin[2]);
  const drape = (centres: Point[], sections: Plan[]) => {
    const contour = new THREE.CatmullRomCurve3(centres.map((p) => new THREE.Vector3(...p)));
    return gridSurface(28, 36, (u, v) => {
      const centre = contour.getPoint(v);
      const tangent = contour.getTangent(v);
      const rotation = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), tangent).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, rotation);
      const level = v * (sections.length - 1);
      const previous = Math.min(sections.length - 2, Math.floor(level));
      const [w0, d0] = sections[previous];
      const [w1, d1] = sections[previous + 1];
      const a = u * Math.PI * 2;
      const fold = 1 + 0.095 * Math.sin(a * 4 + v * 8) + 0.055 * Math.cos(a * 7 - v * 12);
      centre.addScaledVector(side, Math.cos(a) * fold * THREE.MathUtils.lerp(w0, w1, level - previous));
      centre.addScaledVector(rotation, Math.sin(a) * fold * THREE.MathUtils.lerp(d0, d1, level - previous));
      return [centre.x, seatBaseY + centre.y, centre.z];
    });
  };
  statueGeos.push(
    // American flag draped across the marble chair back behind Lincoln
    gridSurface(18, 8, (u, v) => [
      (u - 0.5) * 0.58,
      seatBaseY + 0.41 - 0.21 * v - 0.020 * Math.sin(u * Math.PI),
      -0.487 + 0.015 * Math.cos(u * Math.PI * 11) * v,
    ]),
    // Lean, dignified seated torso: tapered waist, tailored frock-coat chest & broad classical shoulders
    drape(
      [[0, 0.19, -0.375], [0, 0.27, -0.378], [0, 0.355, -0.372], [0, 0.435, -0.365]],
      [[0.088, 0.058], [0.082, 0.054], [0.098, 0.062], [0.114, 0.058]],
    ),
    carve([0.118, 0.044, 0.056], [0, 0.432, -0.368], -0.08), // Broad draped frock-coat shoulders
    // Open coat-tail drapery descending between knees and chair seat
    box(0.145, 0.11, 0.12, 0, seatBaseY + 0.215, -0.32),
    // Vest waistcoat front & bow-tie cravat collar
    carve([0.052, 0.082, 0.030], [0, 0.355, -0.324], -0.10),
    carve([0.028, 0.013, 0.016], [0, 0.446, -0.332]),
  );
  for (const sx of [-1, 1]) {
    const forward = sx > 0 ? 0.024 : 0;
    const lapel: Plan[] = [[0.022, 0.456], [0.072, 0.428], [0.046, 0.394], [0.068, 0.382], [0.018, 0.302]];
    const shoe = shape([[-0.057, 0.005], [0.061, 0.005], [0.071, 0.020],
      [0.044, 0.033], [0.003, 0.050], [-0.046, 0.041]]);
    statueGeos.push(
      drape(
        [[sx * 0.076, 0.039, -0.171 + forward], [sx * 0.075, 0.127, -0.172 + forward],
          [sx * 0.078, 0.215, -0.181 + forward], [sx * 0.072, 0.232, -0.244],
          [sx * 0.058, 0.228, -0.340]],
        [[0.031, 0.028], [0.038, 0.039], [0.046, 0.042], [0.050, 0.044], [0.040, 0.034]],
      ),
      new THREE.ExtrudeGeometry(shoe, { depth: 0.069, bevelThickness: 0.005, bevelSize: 0.006, bevelSegments: 2 })
        .translate(0, 0, -0.0345).rotateY(-Math.PI / 2 + sx * 0.14)
        .translate(sx * 0.076, seatBaseY, -0.144 + forward),
      drape(
        [[sx * armX, 0.312, -0.192], [sx * (armX - 0.024), 0.310, -0.264],
          [sx * (armX - 0.038), 0.330, -0.335], [sx * 0.114, 0.425, -0.365]],
        [[0.020, 0.024], [0.026, 0.029], [0.033, 0.035], [0.037, 0.041]],
      ),
      relief(lapel.map(([x, y]): Plan => [sx * x, y]), 0.012).translate(0, seatBaseY, -0.312),
      carve([0.021, sx > 0 ? 0.018 : 0.023, 0.022], [sx * armX, 0.314, -0.176]),
    );
    if (sx < 0) {
      for (let finger = 0; finger < 4; finger++) {
        statueGeos.push(carve([0.0045, 0.007, 0.016], [sx * armX + (finger - 1.5) * 0.009, 0.306, -0.151], -0.18));
      }
    }
  }
  // Contemplative, lean, bearded Lincoln head with sculpted cheekbones, chin beard, brow & swept hair
  statueGeos.push(
    carve([0.025, 0.042, 0.024], [0, 0.474, -0.354]), // Elongated neck
    carve([0.040, 0.054, 0.038], [0, 0.542, -0.350], 0.14), // Lean cranium & face
    carve([0.029, 0.026, 0.025], [0, 0.506, -0.332], 0.28), // Sculpted chin beard
    carve([0.042, 0.024, 0.039], [-0.004, 0.576, -0.358], 0.10, 0.12), // Swept hair volume
    carve([0.009, 0.017, 0.012], [0, 0.532, -0.311], -0.26), // Aquiline nose bridge
    carve([0.020, 0.005, 0.008], [0, 0.517, -0.310]), // Mouth line
  );
  for (const sx of [-1, 1]) {
    statueGeos.push(
      carve([0.018, 0.006, 0.007], [sx * 0.020, 0.547, -0.317], 0, sx * 0.10),
      carve([0.008, 0.017, 0.011], [sx * 0.039, 0.533, -0.350], -0.10),
    );
  }

  // Scale the whole seated-Lincoln group (chair, flag, fasces, drapery) to the NPS 19 ft height,
  // measured from the bottom of the group, and seat its lowest point exactly on the plinth top.
  let statueMinY = Infinity;
  let statueMaxY = -Infinity;
  let statueMinX = Infinity;
  let statueMaxX = -Infinity;
  for (const geo of statueGeos) {
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      if (x < statueMinX) statueMinX = x;
      if (x > statueMaxX) statueMaxX = x;
      if (y < statueMinY) statueMinY = y;
      if (y > statueMaxY) statueMaxY = y;
    }
  }
  const statueHeight = 19 * 0.3048 * UNIT; // 0.57912 u (19 ft)
  const statueScale = statueHeight / (statueMaxY - statueMinY);
  const statueScaleX = statueWidth / (statueMaxX - statueMinX);
  for (const geo of statueGeos) {
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i,
        pos.getX(i) * statueScaleX,
        seatBaseY + (pos.getY(i) - statueMinY) * statueScale,
        -0.34 + (pos.getZ(i) + 0.34) * statueScale,
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  const statueWidthMeasured = (statueMaxX - statueMinX) * statueScaleX; // 0.57912 u = 5.7912 m

  const plinthMesh = add('c05-georgia-marble-plinth', plinthGeos, sculptureMarble, 'facade', [0, 0.27, 0.13]);
  if (plinthMesh) plinthMesh.userData = { heightFeet: 1.583, heightMetres: plinthH * 10, widthFeet: 19, widthMetres: statueWidth * 10, material: 'Georgia white marble' };
  const pedestalMesh = add('c05-pink-tennessee-marble-pedestal', pedestalGeos, pinkMarble, 'facade', [0, 0.22, 0.06]);
  if (pedestalMesh) pedestalMesh.userData = { heightFeet: 10, widthFeet: 16, depthFeet: 17, platformHeightInches: 6, material: 'Tennessee pink marble' };
  const statueMesh = add('c05-seated-lincoln-monument', statueGeos, sculptureMarble, 'facade', [0, 0.30, 0.15]);
  if (statueMesh) {
    statueMesh.userData = {
      statueHeightFeet: +((statueHeight * 10) / 0.3048).toFixed(2),
      statueHeightMetres: +(statueHeight * 10).toFixed(4),
      statueWidthFeet: +((statueWidthMeasured * 10) / 0.3048).toFixed(2),
      statueWidthMetres: +(statueWidthMeasured * 10).toFixed(4),
      fascesCount: 2,
      material: 'Georgia white marble',
    };
  }

  // "IN THIS TEMPLE…" — five-line inscription directly behind the statue (NPS Inscriptions).
  const quoteY = STYLO_TOP + 1.37;
  // Back wall inner face is at z = -(cellaD / 2 - 0.12) = -1.128 u; keep the frame 1.5 cm proud.
  const quoteZ = -(cellaD / 2 - 0.12) + 0.015;
  inscriptionGeos.push(
    box(1.52, 0.60, 0.03, 0, quoteY, quoteZ),
    box(1.56, 0.03, 0.045, 0, quoteY + 0.30, quoteZ),
    box(1.56, 0.03, 0.045, 0, quoteY - 0.30, quoteZ),
    box(0.03, 0.60, 0.045, -0.765, quoteY, quoteZ),
    box(0.03, 0.60, 0.045, 0.765, quoteY, quoteZ),
  );
  const quoteMesh = add('c04-enshrined-forever-inscription', inscriptionGeos, reliefMarble, 'facade', [0, 0.18, -0.28]);
  if (quoteMesh) {
    quoteMesh.userData = {
      lines: [...ENSHRINED_LINES],
      lineCount: ENSHRINED_LINES.length,
      words: ENSHRINED_LINES.join(' ').split(/\s+/).length,
      location: 'behind the statue, west wall of the central chamber',
    };
  }

  // Gettysburg Address (south chamber = -X) and Second Inaugural (north chamber = +X) wall panels.
  const chamberInscriptions: Array<{
    key: 'south' | 'north'; title: string; text: string; slug: string; x: number; rotY: number;
  }> = [
    { key: 'south', title: 'The Gettysburg Address', text: GETTYSBURG_ADDRESS, slug: 'gettysburg-address', x: -1, rotY: Math.PI / 2 },
    { key: 'north', title: 'Second Inaugural Address', text: SECOND_INAUGURAL_ADDRESS, slug: 'second-inaugural-address', x: 1, rotY: -Math.PI / 2 },
  ];
  const chamberPanelY = STYLO_TOP + 1.06;
  for (const item of chamberInscriptions) {
    const px = item.x * (cellaW / 2 - 0.125);
    const frame: Batch = [
      box(0.025, 1.20, 0.035, px, chamberPanelY, -0.645),
      box(0.025, 1.20, 0.035, px, chamberPanelY, 0.645),
      box(0.025, 0.035, 1.32, px, chamberPanelY + 0.60, 0),
      box(0.025, 0.035, 1.32, px, chamberPanelY - 0.60, 0),
    ];
    const panelMesh = add(`c04-${item.key}-chamber-${item.slug}`, frame, reliefMarble, 'facade', [0, 0.22, 0]);
    if (panelMesh) {
      panelMesh.userData = {
        chamber: item.key,
        title: item.title,
        text: item.text,
        wordCount: item.text.split(/\s+/).length,
        lines: 1,
        wall: item.key === 'south' ? 'south chamber (Gettysburg Address)' : 'north chamber (Second Inaugural Address)',
      };
    }
  }

  add('c04-inner-sanctuary-cella', cellaGeos, limestoneInterior, 'facade', [0, 0.15, -0.25]);
  add('c04-peristyle-coffered-ceiling', cofferGeos, reliefMarble, 'facade', [0, 0.55, 0]);
  const glowMesh = add('c04-chamber-warm-backdrop', chamberLightGeos, chamberGlow, 'facade', [0, 0.18, -0.28], 'glazing');
  if (glowMesh) glowMesh.userData = { material: 'Alabama marble ceiling panels', translucent: true };

  // Text textures (browser only; Node tests inspect the geometry/userData above).
  if (typeof document !== 'undefined') {
    const quoteMat = inkMaterial((ink, W, H) => {
      ink.fillStyle = '#4b4439';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      for (let i = 0; i < ENSHRINED_LINES.length; i++) {
        const long = ENSHRINED_LINES[i].length > 28;
        ink.font = `600 ${long ? 34 : 40}px Georgia, "Times New Roman", serif`;
        ink.fillText(ENSHRINED_LINES[i], W / 2, H * (0.15 + i * 0.175), W * 0.92);
      }
    }, 1024, 512);
    if (quoteMat) addLetterPlane('c04-enshrined-forever-lettering', quoteMat, 1.36, 0.50, 0, quoteY, quoteZ + 0.021, 0);

    for (const item of chamberInscriptions) {
      const panelMat = inkMaterial((ink, W, H) => {
        ink.fillStyle = '#4b4439';
        ink.textAlign = 'center';
        ink.textBaseline = 'middle';
        ink.font = '600 30px Georgia, "Times New Roman", serif';
        ink.fillText(item.title.toUpperCase(), W / 2, H * 0.05, W * 0.92);
        const words = item.text.split(/\s+/);
        const long = words.length > 400;
        const fontSize = long ? 16 : 20;
        const lineH = long ? 18 : 23;
        ink.font = `${fontSize}px Georgia, "Times New Roman", serif`;
        ink.textAlign = 'left';
        const lines: string[] = [];
        let line = '';
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ink.measureText(test).width > W * 0.90 && line) {
            lines.push(line);
            line = word;
          } else line = test;
        }
        if (line) lines.push(line);
        const startY = H * 0.14;
        lines.forEach((ln, i) => ink.fillText(ln, W * 0.05, startY + i * lineH));
      }, 1024, 1024);
      if (panelMat) {
        const px = item.x * (cellaW / 2 - 0.137);
        addLetterPlane(`c04-${item.key}-chamber-inscription-lettering`, panelMat, 1.20, 1.10, px, chamberPanelY, 0, item.rotY);
      }
    }
  }

  // ── 4. Doric entablature (36 states, double wreaths, lion heads, palmette cresting) & 48-state attic ──
  const entabGeos: Batch = [];
  const reliefGeos: Batch = [];
  const wreathGeos: Batch = [];
  const atticGeos: Batch = [];
  const atticGarlandGeos: Batch = [];
  const atticNameBandGeos: Batch = [];
  const friezeNameBandGeos: Batch = [];
  const lionGeos: Batch = [];
  const palmetteGeos: Batch = [];

  const entabY0 = STYLO_TOP + colH; // 1.963
  const architraveH = 0.100;
  const friezeH = 0.215;
  const corniceH = ENTAB_H - architraveH - friezeH; // 0.103
  const entabTop = ENTAB_TOP;

  // The exterior entablature must be a ring around the cella, not a full slab: the interior
  // is 60 ft to the ceiling (NPS), so a solid architrave/frieze at 19.6–23.8 m would cut
  // across the chamber at 43 ft and hide the Ionic screen and the ceiling. Each course keeps
  // its HABS outer profile; its inner edge tucks 1 cm into the cella wall (no visible seam).
  const hollowRing = (w: number, h: number, d: number, y: number): Batch => {
    const innerW = cellaW - 0.02;
    const innerD = cellaD - 0.02;
    const zBand = (d - innerD) / 2;
    const xBand = (w - innerW) / 2;
    return [
      box(w, h, zBand, 0, y, innerD / 2 + zBand / 2),
      box(w, h, zBand, 0, y, -(innerD / 2 + zBand / 2)),
      box(xBand, h, innerD, innerW / 2 + xBand / 2, y, 0),
      box(xBand, h, innerD, -(innerW / 2 + xBand / 2), y, 0),
    ];
  };

  entabGeos.push(
    ...hollowRing(COL_W + 0.08, architraveH, COL_D + 0.08, entabY0 + architraveH / 2),
    ...hollowRing(COL_W + 0.15, 0.025, COL_D + 0.15, entabY0 + architraveH - 0.0125),
    ...hollowRing(COL_W + 0.12, friezeH, COL_D + 0.12, entabY0 + architraveH + friezeH / 2),
  );
  const friezeBottom = entabY0 + architraveH;
  const friezeTop = friezeBottom + friezeH;
  entabGeos.push(
    ...hollowRing(COL_W + 0.24, 0.028, COL_D + 0.24, friezeTop + 0.014),
    ...hollowRing(COL_W + 0.36, 0.038, COL_D + 0.36, friezeTop + 0.028 + 0.019),
    // A01's widest point is 61.52 × 40.23 m (= the platform bottom step). Keep the cornice top
    // ring at +0.36 u (61.00 × 39.72 m); the lion heads and palmette cresting carry the extreme
    // envelope out to 61.52 × 40.23 m instead of projecting beyond it.
    ...hollowRing(COL_W + 0.36, corniceH - 0.066, COL_D + 0.36, entabTop - (corniceH - 0.066) / 2),
  );
  const friezeMidY = friezeBottom + friezeH * 0.5;
  const corniceMidY = friezeTop + corniceH * 0.5;

  const placeRelief = (geos: Batch, geometry: THREE.BufferGeometry, x: number, y: number, z: number, rotY: number) =>
    geos.push(geometry.rotateY(rotY).translate(x, y, z));

  // 36 double-wreath medallions, one above each exterior column (NPS: names separated by double
  // wreaths in bas-relief). 2 rings + leaves per medallion.
  const pushWreath = (cx: number, cz: number, rotY: number, cy: number) => {
    for (const side of [-1, 1]) {
      const lx = side * 0.026;
      const ring = new THREE.TorusGeometry(0.027, 0.006, 5, 14).translate(lx, 0, 0);
      placeRelief(wreathGeos, ring, cx, cy, cz, rotY);
      for (let leaf = 0; leaf < 8; leaf++) {
        const a = (leaf / 8) * TAU;
        const bx = lx + Math.cos(a) * 0.030;
        const by = Math.sin(a) * 0.034;
        const leafGeo = new THREE.BoxGeometry(0.010, 0.016, 0.006)
          .rotateZ(a + 0.55).translate(bx, by, 0);
        placeRelief(wreathGeos, leafGeo, cx, cy, cz, rotY);
      }
      const ribbon = bar([lx, -0.026, 0], [lx + side * 0.012, -0.050, 0], 0.008, 0.006);
      placeRelief(wreathGeos, ribbon, cx, cy, cz, rotY);
    }
  };

  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    pushWreath(x, COL_D / 2 + 0.063, 0, friezeMidY + 0.025);
    pushWreath(x, -(COL_D / 2 + 0.063), Math.PI, friezeMidY + 0.025);
    // Regula & guttae under the taenia (architrave detail).
    reliefGeos.push(box(0.095, 0.020, 0.022, x, entabY0 + architraveH - 0.028, COL_D / 2 + 0.072));
    reliefGeos.push(box(0.095, 0.020, 0.022, x, entabY0 + architraveH - 0.028, -(COL_D / 2 + 0.072)));
  }
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    pushWreath(COL_W / 2 + 0.063, z, Math.PI / 2, friezeMidY + 0.025);
    pushWreath(-(COL_W / 2 + 0.063), z, -Math.PI / 2, friezeMidY + 0.025);
    reliefGeos.push(box(0.022, 0.020, 0.095, COL_W / 2 + 0.072, entabY0 + architraveH - 0.028, z));
    reliefGeos.push(box(0.022, 0.020, 0.095, -(COL_W / 2 + 0.072), entabY0 + architraveH - 0.028, z));
  }

  // Lion heads on the cornice, one over each column axis; with mane tufts and a projecting muzzle.
  // The head/muzzle geometry projects 0.050825 u beyond its placement plane. Place it so the
  // outermost point lands exactly on the A01 envelope (61.52 × 40.23 m); the cornice top ring at
  // +0.36 u stays inside, so the heads still read as projecting (~0.026 u beyond that ring).
  const LION_PROJECTION = 0.050825;
  const lionOffsetX = ENVELOPE_W / 2 - COL_W / 2 - LION_PROJECTION; // 0.155175
  const lionOffsetZ = ENVELOPE_D / 2 - COL_D / 2 - LION_PROJECTION; // 0.154675
  const pushLion = (x: number, z: number, rotY: number) => {
    const y = corniceMidY;
    const face = new THREE.BoxGeometry(0.045, 0.030, 0.010).translate(0, 0, 0);
    const head = new THREE.SphereGeometry(1, 8, 6).scale(0.028, 0.032, 0.022).translate(0, 0.004, 0.018);
    const muzzle = new THREE.SphereGeometry(1, 6, 5).scale(0.017, 0.014, 0.018).translate(0, -0.006, 0.036);
    const mane = new THREE.TorusGeometry(0.028, 0.009, 5, 12).translate(0, 0, 0.006);
    const earL = new THREE.ConeGeometry(0.009, 0.018, 5).rotateZ(0.5).translate(-0.021, 0.032, 0.015);
    const earR = new THREE.ConeGeometry(0.009, 0.018, 5).rotateZ(-0.5).translate(0.021, 0.032, 0.015);
    for (const g of [face, head, muzzle, mane, earL, earR]) placeRelief(lionGeos, g, x, y, z, rotY);
  };
  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    pushLion(x, COL_D / 2 + lionOffsetZ, 0);
    pushLion(x, -(COL_D / 2 + lionOffsetZ), Math.PI);
  }
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    pushLion(COL_W / 2 + lionOffsetX, z, Math.PI / 2);
    pushLion(-(COL_W / 2 + lionOffsetX), z, -Math.PI / 2);
  }

  // Palmette cresting along the upper edge of the cornice (NPS: "ornamented with palmetto cresting").
  const palmetteShape: Plan[] = [
    [-0.022, 0], [-0.030, 0.007], [-0.017, 0.021], [-0.011, 0.041], [-0.004, 0.024],
    [0, 0.050], [0.004, 0.024], [0.011, 0.041], [0.017, 0.021], [0.030, 0.007], [0.022, 0], [0, -0.012],
  ];
  const palmetteSpacing = 0.185;
  const palmetteCounts = { east: 0, west: 0, north: 0, south: 0 };
  for (const [label, horizontal, half, edge] of [
    // The cresting sits on the cornice top ring face (+0.36 u), so its base touches that face and
    // its 0.012 u extrusion stays inside the A01 envelope.
    ['east', true, COL_W / 2 + 0.18, COL_D / 2 + 0.18],
    ['west', true, COL_W / 2 + 0.18, COL_D / 2 + 0.18],
    ['north', false, COL_D / 2 + 0.18, COL_W / 2 + 0.18],
    ['south', false, COL_D / 2 + 0.18, COL_W / 2 + 0.18],
  ] as Array<[keyof typeof palmetteCounts, boolean, number, number]>) {
    const span = half * 2;
    const n = Math.max(2, Math.round(span / palmetteSpacing));
    const rot = label === 'east' ? 0 : label === 'west' ? Math.PI : label === 'north' ? Math.PI / 2 : -Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const u = -half + ((i + 0.5) / n) * span;
      const geo = relief(palmetteShape, 0.012);
      if (horizontal) placeRelief(palmetteGeos, geo, u, entabTop - 0.004, label === 'east' ? edge : -edge, rot);
      else placeRelief(palmetteGeos, geo, label === 'north' ? edge : -edge, entabTop - 0.004, u, rot);
      palmetteCounts[label]++;
    }
  }

  // State name bands, 36 on the frieze (11/7/7/11) — the actual names & Roman numerals are drawn
  // on canvas textures in the browser; the thin recessed bands exist in both builds.
  const friezeNameCenters = (face: FaceKey): number[] => {
    if (face === 'east' || face === 'west') {
      return Array.from({ length: 11 }, (_, i) => -hx + ((i + 0.5) / 11) * xSpan);
    }
    return Array.from({ length: 7 }, (_, j) => -hz + ((j + 0.5) / 7) * zSpan);
  };
  const friezeBandY = friezeBottom + friezeH * 0.22;
  for (const face of ['east', 'north', 'south', 'west'] as FaceKey[]) {
    const isEW = face === 'east' || face === 'west';
    const w = isEW ? COL_W + 0.12 : COL_D + 0.12;
    const off = faceOffset(face, COL_W / 2 + 0.06, COL_D / 2 + 0.06, 0.004);
    const band = box(isEW ? w - 0.16 : 0.02, 0.062, isEW ? 0.02 : w - 0.16, off[0], friezeBandY, off[2]);
    friezeNameBandGeos.push(band);
  }
  const friezeBandMesh = add('c06-frieze-state-name-bands', friezeNameBandGeos, reliefMarble, 'facade', [0, 0.84, 0]);
  if (friezeBandMesh) {
    friezeBandMesh.userData = {
      ...stateBandsUserData(FRIEZE_STATES, 36),
      inscriptionNote: 'Ohio is carved MDCCCII (1802), the famous one-year error; admitted 1803.',
      ohioInscribedYear: 1802,
      ohioAdmissionYear: 1803,
    };
  }
  if (typeof document !== 'undefined') {
    for (const face of ['east', 'north', 'south', 'west'] as FaceKey[]) {
      const isEW = face === 'east' || face === 'west';
      const faceW = isEW ? COL_W + 0.12 : COL_D + 0.12;
      const centers = friezeNameCenters(face);
      const list = FRIEZE_STATES[face];
      const mat = inkMaterial(drawStateBand(list, centers, faceW, 0.34, 0.15), 2048, 128);
      if (!mat) continue;
      const [ox, , oz] = faceOffset(face, COL_W / 2 + 0.06, COL_D / 2 + 0.06, 0.008);
      addLetterPlane(
        `c06-frieze-${face}-state-lettering`, mat,
        faceW, 0.13,
        ox, friezeBandY, oz, faceRot[face],
      );
    }
  }

  // ── Attic frieze: 48 state names, garlands, eagle wings and ribbons ──
  const atticW = 4.92;
  const atticD = 2.76;
  const atticWallBottom = entabTop + 0.03;
  const atticWallTop = TOTAL_H - 0.06;
  // The parapet cap is a ring, not a full slab: the roof deck and the three HABS skylight
  // wells sit inside the 4.62 × 2.46 u open top (they were previously buried under the cap,
  // so the 75°/90° views read a blank white roof with no skylights at all).
  const capRingOuterW = atticW + 0.16;
  const capRingOuterD = atticD + 0.16;
  const capRingInnerW = atticW - 0.30;
  const capRingInnerD = atticD - 0.30;
  const capRingWidth = (capRingOuterW - capRingInnerW) / 2;
  const capRingDepth = (capRingOuterD - capRingInnerD) / 2;
  const capY = TOTAL_H - 0.03;
  atticGeos.push(
    ...hollowRing(atticW + 0.10, 0.03, atticD + 0.10, entabTop + 0.015),
    box(atticW, atticWallTop - atticWallBottom, atticD, 0, (atticWallTop + atticWallBottom) / 2, 0),
    box(capRingOuterW, 0.06, capRingDepth, 0, capY, capRingInnerD / 2 + capRingDepth / 2),
    box(capRingOuterW, 0.06, capRingDepth, 0, capY, -(capRingInnerD / 2 + capRingDepth / 2)),
    box(capRingWidth, 0.06, capRingInnerD, capRingInnerW / 2 + capRingWidth / 2, capY, 0),
    box(capRingWidth, 0.06, capRingInnerD, -(capRingInnerW / 2 + capRingWidth / 2), capY, 0),
  );

  const atticNameY = entabTop + 0.17;
  const atticGarlandY = entabTop + 0.40;
  const atticFaceNames: Record<FaceKey, number[]> = {
    east: Array.from({ length: 15 }, (_, i) => -atticW / 2 + ((i + 0.5) / 15) * atticW),
    west: Array.from({ length: 15 }, (_, i) => -atticW / 2 + ((i + 0.5) / 15) * atticW),
    north: Array.from({ length: 9 }, (_, i) => -atticD / 2 + ((i + 0.5) / 9) * atticD),
    south: Array.from({ length: 9 }, (_, i) => -atticD / 2 + ((i + 0.5) / 9) * atticD),
  };

  for (const face of ['east', 'north', 'south', 'west'] as FaceKey[]) {
    const isEW = face === 'east' || face === 'west';
    const width = isEW ? atticW : atticD;
    const centers = atticFaceNames[face];
    const n = centers.length;
    const bay = width / n;
    // recessed name band
    {
      const [ox, , oz] = faceOffset(face, atticW / 2, atticD / 2, 0.0);
      const band = box(isEW ? width - 0.12 : 0.02, 0.14, isEW ? 0.02 : width - 0.12, ox, atticNameY, oz);
      atticNameBandGeos.push(band);
    }
    // continuous garland chain: one large swag per state bay, an eagle at its crown, ribbon ends
    for (let i = 0; i < n; i++) {
      const u = centers[i];
      const half = bay * 0.34;
      const points = Array.from({ length: 9 }, (_, k) => {
        const t = k / 4 - 1;
        return new THREE.Vector3(t * half, 0.016 - 0.075 * (1 - t * t), 0);
      });
      const curve = new THREE.CatmullRomCurve3(points);
      const garland = new THREE.TubeGeometry(curve, 12, 0.013, 5);
      // ribbons at both ends + palm leaf fans
      const ribbonL = bar([-half, 0.018, 0], [-half - 0.012, -0.03, 0], 0.014, 0.01);
      const ribbonR = bar([half, 0.018, 0], [half + 0.012, -0.03, 0], 0.014, 0.01);
      const leafL = new THREE.ConeGeometry(0.018, 0.055, 5).translate(-half - 0.014, -0.045, 0);
      const leafR = new THREE.ConeGeometry(0.018, 0.055, 5).translate(half + 0.014, -0.045, 0);
      const eagleBody = new THREE.SphereGeometry(1, 8, 6).scale(0.022, 0.032, 0.018).translate(0, 0.085, 0.008);
      const eagleHead = new THREE.SphereGeometry(1, 6, 5).scale(0.013, 0.015, 0.013).translate(0, 0.118, 0.02);
      const wingL1 = bar([0, 0.093, 0.006], [-0.060, 0.118, 0.006], 0.022, 0.010);
      const wingL2 = bar([-0.060, 0.118, 0.006], [-0.100, 0.098, 0.006], 0.016, 0.009);
      const wingR1 = bar([0, 0.093, 0.006], [0.060, 0.118, 0.006], 0.022, 0.010);
      const wingR2 = bar([0.060, 0.118, 0.006], [0.100, 0.098, 0.006], 0.016, 0.009);
      const [ox, , oz] = faceOffset(face, atticW / 2, atticD / 2, 0.028);
      const worldX = isEW ? u : ox;
      const worldZ = isEW ? oz : u;
      // tangent components (garland is built in local X, then rotated onto the face)
      const parts: THREE.BufferGeometry[] = [garland, ribbonL, ribbonR, leafL, leafR, eagleBody, eagleHead, wingL1, wingL2, wingR1, wingR2];
      // leaf beads along the garland
      for (const k of [-0.72, -0.42, -0.12, 0.18, 0.48, 0.78]) {
        const gx = k * half;
        const gy = 0.016 - 0.075 * (1 - k * k);
        parts.push(new THREE.SphereGeometry(1, 6, 4).scale(0.017, 0.012, 0.011).translate(gx, gy - 0.006, 0));
      }
      for (const geo of parts) {
        placeRelief(atticGarlandGeos, geo, worldX, atticGarlandY, worldZ, faceRot[face]);
      }
    }
  }
  // Attic name band mesh
  const atticBandMesh = add('c07-attic-state-name-bands', atticNameBandGeos, reliefMarble, 'facade', [0, 1.24, 0]);
  if (atticBandMesh) {
    atticBandMesh.userData = {
      ...stateBandsUserData(ATTIC_STATES, 48),
      faceCounts: { east: 15, north: 9, south: 9, west: 15 },
      ohioInscribedYear: 1802,
      ohioAdmissionYear: 1803,
      alaskaHawaiiPresent: false,
    };
  }
  const garlandMesh = add('c07-attic-garlands-eagles-and-ribbons', atticGarlandGeos, reliefMarble, 'facade', [0, 0.84, 0]);
  if (garlandMesh) {
    garlandMesh.userData = {
      garlandCount: 48,
      eagleCount: 48,
      ribbonCount: 96,
      faceGarlands: { east: 15, north: 9, south: 9, west: 15 },
    };
  }
  if (typeof document !== 'undefined') {
    for (const face of ['east', 'north', 'south', 'west'] as FaceKey[]) {
      const isEW = face === 'east' || face === 'west';
      const faceW = isEW ? atticW : atticD;
      const mat = inkMaterial(drawStateBand(ATTIC_STATES[face], atticFaceNames[face], faceW, 0.30, 0.145), 2048, 160);
      if (!mat) continue;
      const [ox, , oz] = faceOffset(face, atticW / 2, atticD / 2, 0.016);
      addLetterPlane(
        `c07-attic-${face}-state-lettering`, mat,
        faceW, 0.17,
        ox, atticNameY + 0.002, oz, faceRot[face],
      );
    }
  }

  add('c06-doric-entablature-and-cornice', entabGeos, yuleMarble, 'crown', [0, 0.82, 0]);
  add('c06-entablature-carved-reliefs', reliefGeos, reliefMarble, 'facade', [0, 0.84, 0]);
  const wreathMesh = add('c06-thirty-six-state-festoons', wreathGeos, reliefMarble, 'facade', [0, 0.84, 0]);
  if (wreathMesh) wreathMesh.userData = { medallionCount: 36, wreathsPerMedallion: 2, wreathCount: 72 };
  const lionMesh = add('c06-cornice-lion-heads', lionGeos, reliefMarble, 'facade', [0, 0.88, 0]);
  if (lionMesh) lionMesh.userData = { lionHeadCount: 36 };
  const palmetteMesh = add('c06-cornice-palmette-cresting', palmetteGeos, reliefMarble, 'crown', [0, 0.95, 0]);
  if (palmetteMesh) palmetteMesh.userData = { palmetteCount: Object.values(palmetteCounts).reduce((a, b) => a + b, 0), ...palmetteCounts };
  const atticMesh = add('c07-forty-eight-state-attic-parapet', atticGeos, yuleMarble, 'crown', [0, 1.25, 0]);
  if (atticMesh) atticMesh.userData = { atticHeightMetres: 6.39, stateCount: 48 };

  // ── Roof: dark deck with three great glazed skylight wells (HABS roof plan). ──
  const roofRecess: Batch = [box(atticW - 0.30, 0.03, atticD - 0.30, 0, TOTAL_H - 0.045, 0)];
  add('c07-roof-skylight-recess', roofRecess, darkRecess, 'crown', [0, 1.32, 0], 'dark');

  const wellDepth = 1.78;
  const wellWidths = [1.794, 1.172, 1.172]; // center 58'-10 3/8", sides 38'-5 3/4"
  const wellCenters = [0, -(0.897 + 0.10 + 0.586), 0.897 + 0.10 + 0.586];
  const skyGlass: Batch = [];
  const skyFrames: Batch = [];
  const wellY = TOTAL_H - 0.028;
  for (let i = 0; i < 3; i++) {
    const w = wellWidths[i];
    const cx = wellCenters[i];
    skyGlass.push(box(w - 0.06, 0.010, wellDepth - 0.06, cx, wellY, 0));
    // perimeter curb
    skyFrames.push(
      box(w + 0.04, 0.03, 0.035, cx, wellY + 0.006, wellDepth / 2),
      box(w + 0.04, 0.03, 0.035, cx, wellY + 0.006, -wellDepth / 2),
      box(0.035, 0.03, wellDepth + 0.04, cx - w / 2, wellY + 0.006, 0),
      box(0.035, 0.03, wellDepth + 0.04, cx + w / 2, wellY + 0.006, 0),
    );
    // glazing bars (grid)
    const cols = Math.max(3, Math.round(w / 0.19));
    for (let c = 1; c < cols; c++) {
      skyFrames.push(box(0.012, 0.016, wellDepth - 0.04, cx - w / 2 + (c / cols) * w, wellY + 0.008, 0));
    }
    const rowsG = 9;
    for (let rr = 1; rr < rowsG; rr++) {
      skyFrames.push(box(w - 0.04, 0.016, 0.012, cx, wellY + 0.008, -wellDepth / 2 + (rr / rowsG) * wellDepth));
    }
  }
  const skyGlassMesh = add('c07-three-great-skylight-wells', skyGlass, chamberGlow, 'crown', [0, 1.32, 0], 'glazing');
  if (skyGlassMesh) {
    skyGlassMesh.userData = {
      skylightCount: 3,
      centerWidthMetres: 17.94,
      sideWidthMetres: 11.72,
      depthMetres: 17.8,
      glazingBarColumns: Math.round(wellWidths[0] / 0.19),
    };
  }
  add('c07-skylight-frames-and-glazing-bars', skyFrames, reliefMarble, 'crown', [0, 1.34, 0]);
}
