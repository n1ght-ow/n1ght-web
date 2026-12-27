import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 现实建筑细节专项测试 — 克莱斯勒大厦（chrysler-building）
 *
 * 事实依据：
 *  - NYC LPC Landmark Designation Report LP-0992 (1978-09-12)，pp.3–4；
 *  - 实景照片 artifacts/landmarks/local/us-monuments/ref/chrysler-full.jpg、chrysler-south.jpg；
 *  - Wikimedia Commons「Chrysler Building motifs detail.jpg」（31 层轮毂/翼子板饰带与 24 层角饰特写）。
 *
 * 世界单位：318.9 m = 8.40 u，因此 1 u = 37.964 m。
 */
const PREFIX = 'chrysler-building:';
const TOTAL_HEIGHT_METRES = 318.9;
const WORLD_HEIGHT = 8.4;
const METRES = TOTAL_HEIGHT_METRES / WORLD_HEIGHT;
const UNIT = 1 / METRES;
/** 以米为单位的各层退台标高。 */
const H4 = 17 * UNIT;
const H16 = 64 * UNIT;
const H24 = 96 * UNIT;
const H31 = 123 * UNIT;
const H61 = 232 * UNIT;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('chrysler-building');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${PREFIX}${suffix}`);
  return object;
}

function rayHitOn(
  mesh: THREE.Mesh,
  origin: [number, number, number],
  direction: [number, number, number],
) {
  const caster = new THREE.Raycaster(
    new THREE.Vector3(...origin),
    new THREE.Vector3(...direction).normalize(),
    0,
    20,
  );
  return caster.intersectObject(mesh, false)[0] ?? null;
}

function boundsOf(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function triangleCount(object: THREE.Object3D): number {
  let tris = 0;
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const g = child.geometry;
    tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  });
  return tris;
}

function standardMaterial(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const m = mesh.material;
  assert.ok(m instanceof THREE.MeshStandardMaterial, `${mesh.name} should use a standard/PBR material`);
  return m;
}

function luminance(c: THREE.Color): number {
  return c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
}

/* 1. 总高 / 口径 ------------------------------------------------------------ */
test('总高 318.9 m（1,046 ft）、77 层与 8.40 世界单位共用同一地坪基准', () => {
  withModel((model) => {
    const box = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(box.min.y) < 0.005, `model must stand on y=0, got ${box.min.y}`);
    assert.ok(Math.abs(box.max.y - WORLD_HEIGHT) < 0.02, `tip should be 8.40 u, got ${box.max.y}`);
    assert.ok(Math.abs(box.max.y * METRES - TOTAL_HEIGHT_METRES) < 0.5, 'tip should read 318.9 m');

    const datum = model.root.userData.chryslerBuilding;
    assert.ok(datum, 'root should record the Chrysler Building datum');
    assert.equal(datum.floors, 77);
    assert.equal(datum.totalHeightMetres, 318.9);
    assert.deepEqual(datum.setbacks, [4, 16, 24, 31, 61]);
    assert.equal(datum.crownTiers, 7);
  });
});

/* 2. 首层黑色花岗岩 / 上部白大理石 ------------------------------------------ */
test('首层黑色 Shastone 花岗岩墙裙止于 4.25 m，上方三层为白色乔治亚大理石', () => {
  withModel((model) => {
    const granite = part(model, 'c01-granite-street-base');
    assert.equal(granite.userData.graniteStories, 1);
    assert.equal(granite.userData.graniteWallTopMetres, 4.25);

    const marble = part(model, 'c01-georgian-marble-upper-base');
    const mb = boundsOf(marble);
    assert.ok(Math.abs(mb.min.y - H4 / 4) < 0.004, `marble should start at the 2nd story (4.25 m), got ${mb.min.y * METRES} m`);
    assert.ok(Math.abs(mb.max.y - H4) < 0.01, `base marble should stop at the 4th floor (17 m), got ${mb.max.y * METRES} m`);
    assert.equal(marble.userData.marbleStories, 3);
    assert.equal(standardMaterial(marble).userData.pbrSurface, 'marble');

    const gm = standardMaterial(granite).color;
    const mm = standardMaterial(marble).color;
    assert.ok(luminance(gm) < 0.15, 'polished black granite should stay dark');
    assert.ok(luminance(mm) > 0.7, 'white Georgian marble should read light');
    assert.ok(luminance(gm) < luminance(mm) * 0.3, 'granite must contrast strongly with the marble above');
  });
});

/* 3. 两座三层主入口 + 43 街单层侧门 ----------------------------------------- */
test('两座三层层高的花岗岩 proscenium 主入口分居 +Z / +X，43 街单层侧门位于 −Z', () => {
  withModel((model) => {
    const portal = part(model, 'c01-base-deco-portals');
    assert.equal(portal.userData.mainPortalCount, 2);
    assert.equal(portal.userData.portalStoreys, 3);

    const marble = part(model, 'c01-georgian-marble-upper-base');
    const halfBase = (boundsOf(marble).max.x - boundsOf(marble).min.x) / 2;
    const graniteBox = boundsOf(part(model, 'c01-granite-street-base'));
    // The Shastone enframements project only on Lexington Ave (+Z) and 42nd St (+X).
    assert.ok(graniteBox.max.x > halfBase + 0.015, 'a granite portal must project from the +X (42nd St) face');
    assert.ok(graniteBox.max.z > halfBase + 0.015, 'a granite portal must project from the +Z (Lexington Ave) face');
    assert.ok(Math.abs(graniteBox.min.x + halfBase) < 0.02, 'no portal should project from the −X face');
    assert.ok(Math.abs(graniteBox.min.z + halfBase) < 0.02, 'no portal should project from the −Z face');
    // Each proscenium rises three stories (3 × 4.25 m = 12.75 m).
    assert.ok(graniteBox.max.y * METRES > 12.75, 'granite portals should rise at least three stories');
    assert.ok(graniteBox.max.y * METRES < 14.5, 'the granite portal must not exceed the four-story base');

    const side = part(model, 'c01-43rd-street-side-entrance');
    assert.equal(side.userData.storeys, 1);
    const sb = boundsOf(side);
    assert.ok(sb.max.z < -0.79 && sb.min.z > -0.9, '43rd Street side entrance must be on the −Z face');
    assert.ok(Math.abs(sb.min.x) < 0.11 && Math.abs(sb.max.x) < 0.11, 'side entrance must sit at the centre of the face');
    assert.ok(sb.max.y * METRES > 3.5 && sb.max.y * METRES <= 4.25, 'side entrance is one story high, not three');
  });
});

/* 4. 金属玻璃屏 + 旋转门 ----------------------------------------------------- */
test('主入口内有 Nirosta 人字纹金属玻璃屏，4 扇四翼旋转门置于首层门洞内', () => {
  withModel((model) => {
    const portal = part(model, 'c01-base-deco-portals');
    assert.ok(portal.userData.chevronScreenRibs >= 12, 'each entrance should carry a chevron metal screen');
    assert.ok(standardMaterial(portal).metalness > 0.7, 'the entrance screens are Nirosta stainless steel');

    const doors = part(model, 'c01-revolving-doors');
    assert.equal(doors.userData.revolvingDoorCount, 4);
    assert.equal(doors.userData.wingsPerDoor, 4);
    const db = boundsOf(doors);
    const doorHeight = db.max.y - db.min.y;
    assert.ok(doorHeight * METRES > 2.7 && doorHeight * METRES < 4.25, 'revolving doors should fit inside the first story');

    const glazing = part(model, 'c01-base-glazing');
    assert.equal(glazing.userData.mainEntranceScreens, 2);
    assert.ok(triangleCount(glazing) > 100);
  });
});

/* 5. 橱窗 / 2–4 层办公室窗 / 二层窗下装饰梁 --------------------------------- */
test('首层四面 16 扇金属框橱窗、2–4 层 96 扇办公室窗与二层 30 个装饰梁', () => {
  withModel((model) => {
    const glazing = part(model, 'c01-base-glazing');
    assert.equal(glazing.userData.storefrontWindows, 16, '4 metal-framed show windows on each of the 4 faces');

    const office = part(model, 'c01-upper-base-office-windows');
    assert.equal(office.userData.windowCount, 96);
    assert.deepEqual(office.userData.storeys, [2, 3, 4]);
    const ob = boundsOf(office);
    assert.ok(ob.min.y * METRES > 4.25, 'office windows begin above the black granite story');
    assert.ok(ob.max.y * METRES > 15, 'office windows continue to the 4th story');
    assert.ok(ob.max.y * METRES < 17, 'office windows stay inside the four-story base');
    assert.ok(ob.max.x > 0.78 && ob.max.z > 0.78, 'office windows wrap all four elevations');

    const spandrels = part(model, 'c01-second-storey-ornamental-spandrels');
    assert.equal(spandrels.userData.storey, 2);
    assert.equal(spandrels.userData.ornamentCount, 30);
    const sb = boundsOf(spandrels);
    assert.ok(sb.min.y * METRES > 4.25 && sb.max.y * METRES < 8.5, 'spandrel ornaments sit beneath the 2nd-story windows');
    assert.ok(standardMaterial(spandrels).metalness > 0.7);
  });
});

/* 6. 4–16 层：编织纹大理石带 + 上部光井窗 ------------------------------------ */
test('4–16 层退台以白砖+白色大理石带形成编织纹，上部光井与核心筒面也补满窗格', () => {
  withModel((model) => {
    const weave = part(model, 'c04-basketweave-marble-bands');
    assert.ok(weave.userData.horizontalBandCount >= 8, 'basket-weave marble bands at every story');
    assert.ok(weave.userData.verticalTieCount >= 60, 'vertical marble ties alternate between the bands');
    assert.ok(weave.userData.horizontalBandCount + weave.userData.verticalTieCount > 100);
    assert.equal(standardMaterial(weave).userData.pbrSurface, 'marble');
    const wb = boundsOf(weave);
    assert.ok(wb.min.y * METRES > 17 && wb.max.y * METRES < 64, 'basket-weave bands belong to the 4–16 setback only');

    const lowerWindows = part(model, 'c02-lower-setback-windows');
    const lb = boundsOf(lowerWindows);
    assert.ok(lb.max.y * METRES > 62, 'the upper light-court / core faces above the 65%-height block must also be glazed');
    assert.ok(triangleCount(lowerWindows) > 3000, 'window grid should cover all four elevations');
  });
});

/* 7. 16–24 层：三列竖窗 / 扶壁 / 抽象饰 ------------------------------------- */
test('16–24 层退台每面三条竖窗、16 根白砖扶壁与 20–22 层 36 枚抽象钢饰', () => {
  withModel((model) => {
    const windows = part(model, 'c04-mid-setback-window-strips');
    assert.equal(windows.userData.windowStripsPerFace, 3);
    assert.equal(windows.userData.rows, 7);
    const wb = boundsOf(windows);
    assert.ok(wb.min.y * METRES > 64 && wb.max.y * METRES < 96, 'window strips belong to the 16–24 setback');
    assert.ok(wb.max.x > 0.55 && wb.max.z > 0.55, 'three strips must appear on all four faces');

    const piers = part(model, 'c04-white-brick-piers-16-24');
    assert.equal(piers.userData.pierCount, 16);
    const pb = boundsOf(piers);
    assert.ok(Math.abs(pb.min.y - H16) < 0.02, 'piers start at the 16th-floor setback');
    assert.ok(Math.abs(pb.max.y - H24) < 0.02, 'piers run the full height to the 24th-floor setback');

    const relief = part(model, 'c04-abstract-spandrel-reliefs-20-22');
    assert.deepEqual(relief.userData.spandrelFloors, [20, 21, 22]);
    assert.equal(relief.userData.reliefCount, 36);
    const rb = boundsOf(relief);
    assert.ok(rb.min.y * METRES > 64 && rb.max.y * METRES < 96);
    assert.ok(standardMaterial(relief).metalness > 0.7);
  });
});

/* 8. 24 层角饰：9 ft Nirosta 菠萝 ------------------------------------------- */
test('24 层四角有 9 ft（2.74 m）Nirosta 菠萝叶饰，4 组共 28 片叶瓣', () => {
  withModel((model) => {
    const p = part(model, 'c04-24th-floor-nirosta-pineapples');
    assert.equal(p.userData.cornerOrnamentCount, 4);
    assert.equal(p.userData.ornamentHeightMetres, 2.74);
    assert.equal(p.userData.leavesPerOrnament, 7);
    const pb = boundsOf(p);
    assert.ok(
      Math.abs((pb.max.y - H24) * METRES - 2.74) < 0.15,
      `pineapple ornaments should rise ~9 ft above the 24th-floor setback, got ${(pb.max.y - H24) * METRES} m`,
    );
    // The four clusters sit on the four corners of the 44.5 m setback.
    assert.ok(pb.max.x * METRES > 22 && pb.min.x * METRES < -22);
    assert.ok(pb.max.z * METRES > 22 && pb.min.z * METRES < -22);
    assert.ok(standardMaterial(p).metalness > 0.8);
  });
});

/* 9. 24–27 层之字砖带 -------------------------------------------------------- */
test('24–27 层退台有灰黑之字纹砖带与水平线脚（实测位于 96–108 m 之间）', () => {
  withModel((model) => {
    const zigzag = part(model, 'c04-zigzag-brick-band');
    const zb = boundsOf(zigzag);
    assert.ok(zb.min.y * METRES > 96, 'zigzag motif starts at the 24th-floor setback');
    assert.ok(zb.max.y * METRES < 108, 'zigzag motif stays within floors 24–27');
    assert.ok(triangleCount(zigzag) > 1500, 'zigzag band should have real relief geometry, not only two bands');
    assert.ok((zigzag.material as THREE.MeshStandardMaterial).roughness > 0.5);
  });
});

/* 10. 31 层赛车饰带 --------------------------------------------------------- */
test('31 层饰带按面布置 2 辆赛车、每辆 2 个轮毂，共 16 个抛光钢轮毂', () => {
  withModel((model) => {
    const hubs = part(model, 'c05-31st-frieze-polished-hubcaps');
    assert.equal(hubs.userData.hubcapCount, 16);
    assert.equal(hubs.userData.automobilesPerFace, 2);
    assert.equal(hubs.userData.wheelsPerAutomobile, 2);
    assert.ok(standardMaterial(hubs).metalness > 0.8, 'hubcaps must be polished steel');

    const hb = boundsOf(hubs);
    assert.ok(hb.min.y * METRES > 118 && hb.max.y * METRES < 123, 'hubcaps sit in the 31st-floor frieze band');

    const relief = part(model, 'c05-31st-frieze-automobile-relief');
    assert.ok(triangleCount(relief) > 3000, 'the frieze should carry real wheel-ring / fender / speed-line relief');
    const field = part(model, 'c05-31st-frieze-brick-field');
    const fb = boundsOf(field);
    assert.ok(fb.min.y * METRES > 115 && fb.max.y * METRES < 123, 'brick field frames the automobile frieze');
  });
});

/* 11. 31 层四角散热器盖 ----------------------------------------------------- */
test('31 层四角 Nirosta 展翼散热器盖：4 尊、24 片翼羽，翼尖对角跨度约 15 ft', () => {
  withModel((model) => {
    const caps = part(model, 'c05-corner-radiator-cap-ornaments');
    assert.equal(caps.userData.radiatorCapCount, 4);
    assert.equal(caps.userData.wingFeatherCount, 24);
    assert.ok(Math.abs(caps.userData.wingspanMetres - 4.57) < 0.01, 'LPC: radiator caps span about 15 ft');
    const acrossCorner = caps.userData.halfSpanMetres * Math.SQRT2;
    assert.ok(Math.abs(acrossCorner - caps.userData.wingspanMetres) < 0.08, 'wing span measured across the corner matches the 15 ft datum');

    const cb = boundsOf(caps);
    assert.ok(cb.max.x * METRES > 18.8, 'the winged caps must project beyond the 36.5 m-wide 31st-floor block');
    assert.ok(cb.max.y * METRES > 123, 'the caps crown the 31st-floor setback');
    assert.ok(standardMaterial(caps).metalness > 0.8, 'radiator caps are Nirosta steel');
  });
});

/* 12. 塔身：三条竖窗 / 大理石壁柱 / 转角黑砖 --------------------------------- */
test('32–61 层每面三条竖窗（264 樘）、24 根连续大理石壁柱与 22 排转角黑砖横带', () => {
  withModel((model) => {
    const windows = part(model, 'c03-shaft-window-bands');
    assert.equal(windows.userData.windowStripsPerFace, 3);
    assert.equal(windows.userData.rows, 22);
    assert.equal(triangleCount(windows), 3 * 22 * 4 * 12, '3 window strips × 22 rows × 4 elevations × 12 tris per window');
    const wb = boundsOf(windows);
    assert.ok(wb.min.y * METRES > 123 && wb.max.y * METRES < 232);

    const piers = part(model, 'c03-shaft-marble-piers');
    assert.equal(piers.userData.pierCount, 24);
    assert.equal(piers.userData.piersPerFace, 6);
    assert.equal(piers.userData.continuous, true);
    assert.equal(standardMaterial(piers).userData.pbrSurface, 'marble');
    const pbm = boundsOf(piers);
    assert.ok(Math.abs(pbm.min.y - H31) < 0.02 && Math.abs(pbm.max.y - H61) < 0.02, 'marble piers must rise unbroken from 31 to 61');

    const bands = part(model, 'c03-corner-black-brick-bands');
    assert.equal(bands.userData.corners, 4);
    assert.equal(bands.userData.bandRows, 22);
    assert.equal(triangleCount(bands), 4 * 2 * 22 * 12, '22 black brick bands on both faces of all 4 corner piers');
  });
});

/* 12b. 塔身窗间板：灰白砖交替竖向砖条（LPC LP-0992 p.4） ------------------- */
test('32–61 层塔身窗间板为灰白交替竖向砖条，每窗带 3 条且外廓不变', () => {
  withModel((model) => {
    const gray = part(model, 'c03-shaft-spandrel-panels');
    const light = part(model, 'c03-shaft-spandrel-panels-light');
    const gm = standardMaterial(gray);
    const lm = standardMaterial(light);
    assert.equal(gm.userData.pbrSurface, 'masonry');
    assert.equal(lm.userData.pbrSurface, 'masonry');
    assert.equal(gm.metalness, 0);
    assert.equal(lm.metalness, 0);
    const gl = luminance(gm.color);
    const ll = luminance(lm.color);
    assert.ok(gl > 0.2 && gl < 0.55, `gray brick should read mid gray, got luminance ${gl}`);
    assert.ok(ll > 0.65, `white brick should read light, got luminance ${ll}`);
    assert.ok(gl < ll * 0.8, 'alternating stripes must contrast: gray darker than white');

    // 4 faces × 3 window strips × 22 rows = 264 bays; white–gray–white = 1 gray + 2 white stripes per bay.
    assert.equal(triangleCount(gray), 264 * 12, '264 gray centre stripes (12 tris per box)');
    assert.equal(triangleCount(light), 528 * 12, '528 white edge stripes (12 tris per box)');
    assert.equal(triangleCount(gray) + triangleCount(light), 9504, '264 + 528 alternating vertical stripes in total');

    // The panel envelope/position is unchanged from the earlier single dark panel:
    // measured before this change at y 125.42–226.16 m and |x|/|z| 16.24 m (±0.01 u).
    const tol = 0.01 * METRES;
    const ub = boundsOf(gray).clone().union(boundsOf(light));
    assert.ok(Math.abs(ub.min.y * METRES - 125.42) <= tol, `spandrel bottom at ${ub.min.y * METRES} m`);
    assert.ok(Math.abs(ub.max.y * METRES - 226.16) <= tol, `spandrel top at ${ub.max.y * METRES} m`);
    assert.ok(Math.abs(ub.max.x * METRES - 16.24) <= tol, `spandrel outer x at ${ub.max.x * METRES} m`);
    assert.ok(Math.abs(ub.max.z * METRES - 16.24) <= tol, `spandrel outer z at ${ub.max.z * METRES} m`);

    // +Z face row 0: bay centre ray hits the gray centre stripe; ±1/3 bay rays hit the white edge stripes.
    const rowH = (H61 - H31 - 0.12) / 22;
    const row0 = H31 + 0.06 + 0.5 * rowH - 0.36 * rowH;
    const stripe = 0.115 / 3;
    const centre = rayHitOn(gray, [-0.19, row0, 2], [0, 0, -1]);
    const left = rayHitOn(light, [-0.19 - stripe, row0, 2], [0, 0, -1]);
    const right = rayHitOn(light, [-0.19 + stripe, row0, 2], [0, 0, -1]);
    assert.ok(centre && left && right, 'gray centre and white edge stripes must all be present');
    assert.ok(Math.abs(centre.point.z * METRES - 16.24) <= 0.05, `spandrel face at ${centre.point.z * METRES} m`);
    assert.ok(Math.abs(left.point.z - centre.point.z) <= 0.002, 'white and gray stripes share the same face plane');
    assert.ok(Math.abs(right.point.z - centre.point.z) <= 0.002, 'white and gray stripes share the same face plane');
    assert.equal(rayHitOn(light, [-0.19, row0, 2], [0, 0, -1]), null, 'bay centre must stay gray, not white');
  });
});

/* 13. 61 层八尊鹰首 --------------------------------------------------------- */
test('61 层退台有 8 尊不锈钢鹰首（每角 2 尊）外挑出塔身轮廓', () => {
  withModel((model) => {
    const eagles = part(model, 'c05-61st-floor-eagles');
    assert.equal(eagles.userData.eagleCount, 8);
    assert.equal(eagles.userData.eaglesPerCorner, 2);
    const eb = boundsOf(eagles);
    assert.ok(eb.min.y * METRES > 231 && eb.min.y * METRES < 234, 'eagles sit at the 61st-floor (232 m) setback');
    assert.ok(eb.max.x * METRES > 20, 'eagles cantilever well beyond the 31.8 m shaft');
    assert.ok(eb.max.z * METRES > 20);
    assert.ok(standardMaterial(eagles).metalness > 0.8);
    // The eight heads surround the shaft symmetrically (both ±x and ±z corners).
    assert.ok(Math.abs(eb.max.x + eb.min.x) < 0.01 && Math.abs(eb.max.z + eb.min.z) < 0.01);
  });
});

/* 14. 七重放射拱冠 ----------------------------------------------------------- */
test('七重 Nirosta 放射拱冠：7 层逐级收分，自 248 m 升至 282.5 m（925 ft）屋顶', () => {
  withModel((model) => {
    const crown = part(model, 'c06-seven-terraced-sunburst-arches');
    assert.equal(crown.userData.terracedArches, 7);
    assert.equal(crown.userData.crownBaseMetres, 248);
    assert.equal(crown.userData.crownTopMetres, 282.5);
    const cb = boundsOf(crown);
    assert.ok(Math.abs(cb.min.y * METRES - 248) < 0.3);
    assert.ok(Math.abs(cb.max.y * METRES - 282.5) < 0.5);

    const spans: number[] = crown.userData.tierSpansMetres;
    assert.equal(spans.length, 7);
    for (let i = 1; i < spans.length; i++) {
      assert.ok(spans[i] < spans[i - 1], `tier ${i} must be narrower than tier ${i - 1}`);
    }
    assert.ok(spans[0] > spans[6] * 2.5, 'seven terraced arches should taper strongly toward the spire');
    assert.ok(standardMaterial(crown).metalness > 0.8);
  });
});

/* 15. 三角窗：逐层递减 + 夜间发光 ------------------------------------------- */
test('拱冠三角窗逐层减少（每面 7→4 樘，共 160 樘），三角截面可验证且夜景发光增强', () => {
  withModel((model) => {
    const windows = part(model, 'c06-crown-triangular-windows');
    const perTier: number[] = windows.userData.windowsPerFaceByTier;
    assert.deepEqual(perTier, [7, 7, 6, 6, 5, 5, 4]);
    for (let i = 1; i < perTier.length; i++) assert.ok(perTier[i] <= perTier[i - 1]);
    assert.equal(windows.userData.triangularWindowCount, 160);
    assert.equal(perTier.reduce((a, b) => a + b, 0) * 4, 160);
    // An extruded triangular prism is 8 triangles; a rectangular window would be 12.
    assert.equal(triangleCount(windows), 160 * 8, 'each window must be a triangular vaulted pane');
    const mat = standardMaterial(windows);
    assert.equal(mat.userData.pbrSurface, 'architecturalGlass');
    model.applyNightGlow(0);
    const dayIntensity = mat.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(mat.emissiveIntensity > dayIntensity * 2, 'the crown windows are illuminated at night');
  });
});

/* 16. 五节 56.4 m 尖顶 ------------------------------------------------------ */
test('56.4 m（185 ft）五节 Nirosta 针形尖顶从 262.5 m 冠内升至 318.9 m 顶点', () => {
  withModel((model) => {
    const spire = part(model, 'c07-nirosta-stainless-spire');
    assert.equal(spire.userData.spireSections, 5);
    assert.equal(spire.userData.spireHeightMetres, 56.4);
    assert.equal(spire.userData.spireBaseMetres, 262.5);
    assert.equal(spire.userData.spireTopMetres, 318.9);
    assert.equal(spire.userData.baseWidthMetres, 2.44);

    const sb = boundsOf(spire);
    assert.ok(Math.abs(sb.max.y * METRES - 318.9) < 0.3, 'spire apex must reach 1,046 ft');
    assert.ok(Math.abs(sb.max.y * METRES - spire.userData.spireBaseMetres - spire.userData.spireHeightMetres) < 0.1);
    assert.ok(sb.min.y * METRES < 282.5, 'the spire is assembled inside the crown, below the 925 ft roof');
    assert.ok(sb.min.y * METRES > 255, 'the spire does not reach down to the 65th-floor viewing platform');
    const width = (sb.max.x - sb.min.x) * METRES;
    assert.ok(width > 1.5 && width < 3.5, `five-section needle should be slender (~2.44 m at its hidden base), got ${width}`);
    assert.ok(standardMaterial(spire).metalness > 0.8, 'vertex spire is Nirosta stainless steel');
  });
});
