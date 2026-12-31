import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * CCTV Headquarters — reality-detail guardrails (updated for v2 single-frustum sloped-roof rebuild).
 *
 * Primary architectural & photographic evidence:
 * - OMA project documentation & Arup Journal 2/2008: 234 m Tower 1 (52 storeys, rooftop helipad),
 *   194 m Tower 2 (44 storeys), 9-storey 42 m shared L-podium on 160 m × 160 m base,
 *   all four outer facades strictly coplanar on a single 6° inward-sloping square frustum.
 * - Real completed photographs (Wikimedia Commons ref01–ref14): single continuous planar sloped roof
 *   descending from 234 m (Tower 1 outer peak) across ~221 m (cantilever tip) to 194 m (Tower 2 outer peak);
 *   162 m flat horizontal L-soffit with large diagonal belly trusses and three 3 m deep-collared circular
 *   viewing oculi clustered near the outer tip; L-podium inner roof lined with white parabolic satellite dishes.
 * - Scale: 1 world unit = 40 m (UNIT = 0.025).
 */
const U = 40;
const P = 'cctv-headquarters:';
const R0 = 2.0;
const LEAN = Math.tan((6 * Math.PI) / 180);

type Built = ReturnType<typeof buildArchitectureModel>;

function getMesh(model: Built, name: string): THREE.Mesh {
  const found = model.root.getObjectByName(P + name);
  assert.ok(found instanceof THREE.Mesh, `missing mesh ${P}${name}`);
  return found as THREE.Mesh;
}

function bounds(obj: THREE.Object3D) {
  return new THREE.Box3().setFromObject(obj);
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
  assert.ok(material instanceof THREE.MeshStandardMaterial, `${mesh.name} should use a PBR metal-rough material`);
  return material;
}

function vertexCount(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position').count;
}

function triangleCount(mesh: THREE.Mesh) {
  const geo = mesh.geometry;
  return (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
}

function triangleCentroidY(mesh: THREE.Mesh, y0: number, y1: number) {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const index = geo.index;
  const count = index ? index.count / 3 : pos.count / 3;
  let n = 0;
  for (let i = 0; i < count; i++) {
    let y = 0;
    for (let k = 0; k < 3; k++) {
      const vi = index ? index.getX(i * 3 + k) : i * 3 + k;
      y += pos.getY(vi);
    }
    y /= 3;
    if (y >= y0 && y <= y1) n++;
  }
  return n;
}

function rayFrom(mesh: THREE.Object3D, x: number, y: number, z: number, up: boolean) {
  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(0, up ? 1 : -1, 0),
  );
  return raycaster.intersectObject(mesh, true);
}

test('CCTV continuous sloped roof spans 234 m on Tower 1 outer peak down to 194 m on Tower 2 outer peak', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const full = bounds(model.root);
    assert.ok(Math.abs(full.max.y * U - 235.5) < 4, `overall height including helipad should be ~234–236 m, got ${(full.max.y * U).toFixed(2)} m`);
    assert.ok(Math.abs(full.min.y) < 0.05, 'plinth should sit on the ground datum');

    const roof = bounds(getMesh(model, 'c08-continuous-sloped-roof'));
    assert.ok(Math.abs(roof.max.y * U - 234) < 1.5, `continuous roof peak (Tower 1) should be 234 m, got ${(roof.max.y * U).toFixed(2)} m`);
    assert.ok(Math.abs(roof.min.y * U - 194) < 1.5, `continuous roof low corner (Tower 2) should be 194 m, got ${(roof.min.y * U).toFixed(2)} m`);
    assert.ok(Math.abs((roof.max.y - roof.min.y) * U - 40) < 2, 'the two tower outer peaks should differ by 40 m');

    const t1 = bounds(getMesh(model, 'c03-tower1-leaning-234m'));
    const t2 = bounds(getMesh(model, 'c04-tower2-leaning-210m'));
    assert.ok(Math.abs(t1.max.y * U - 234) < 1.5, `tower 1 should peak at 234 m, got ${(t1.max.y * U).toFixed(2)} m`);
    assert.ok(t2.max.y * U > 194 && t2.max.y * U < 220, `sloped tower 2 roof rises smoothly from 194 m toward overhang, got ${(t2.max.y * U).toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('CCTV outer facades of podium, towers, and overhang lie strictly on the 6° inward square frustum', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const frustumR = (y: number) => R0 - LEAN * (y - 0.1);
    const checkOuterFace = (meshName: string, axis: 'x' | 'z', sign: 1 | -1) => {
      const mesh = getMesh(model, meshName);
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const pts: Array<{ y: number; v: number }> = [];
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const v = axis === 'x' ? pos.getX(i) : pos.getZ(i);
        if (Math.abs(v - sign * frustumR(y)) < 0.015) pts.push({ y, v });
      }
      assert.ok(pts.length >= 4, `${meshName} should have vertices on the ${sign > 0 ? '+' : '-'}${axis.toUpperCase()} 6° frustum face`);
      pts.sort((a, b) => a.y - b.y);
      const lo = pts[0];
      const hi = pts[pts.length - 1];
      const deg = (Math.atan2(Math.abs(hi.v - lo.v), hi.y - lo.y) * 180) / Math.PI;
      assert.ok(deg > 5.7 && deg < 6.3, `${meshName} ${axis} frustum lean should be 6.0°, got ${deg.toFixed(2)}°`);
      // Verify inward direction toward loop center
      assert.ok(Math.abs(hi.v) < Math.abs(lo.v), `${meshName} must lean inward as height rises`);
    };

    checkOuterFace('c03-tower1-leaning-234m', 'x', 1);
    checkOuterFace('c03-tower1-leaning-234m', 'z', -1);
    checkOuterFace('c04-tower2-leaning-210m', 'x', -1);
    checkOuterFace('c04-tower2-leaning-210m', 'z', 1);
    checkOuterFace('c05-cantilever-overhang-loop', 'x', -1);
    checkOuterFace('c05-cantilever-overhang-loop', 'z', -1);
  } finally {
    model.dispose();
  }
});

test('CCTV L-shaped top overhang starts at 162 m, slopes continuously at the roof, and cantilevers ~75 m', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const overhang = getMesh(model, 'c05-cantilever-overhang-loop');
    const soffit = getMesh(model, 'c07-overhang-soffit-paneling');
    const box = bounds(overhang);
    assert.ok(Math.abs(box.min.y * U - 162) < 1.5, `overhang soffit should start at 162 m, got ${(box.min.y * U).toFixed(2)} m`);
    assert.ok(box.max.y * U > 218 && box.max.y * U < 234, `overhang sloped top should rise above 218 m, got ${(box.max.y * U).toFixed(2)} m`);

    // L-plan arms solid, (+X,+Z) courtyard notch open (verified on horizontal soffit deck)
    assert.ok(rayFrom(soffit, -0.3, 3.8, -1.1, true).length > 0, 'arm 1 (extending from Tower 1) should be present');
    assert.ok(rayFrom(soffit, -1.1, 3.8, -0.2, true).length > 0, 'arm 2 (extending from Tower 2) should be present');
    assert.ok(rayFrom(soffit, -1.1, 3.8, -1.1, true).length > 0, 'both cantilever arms meet at the (-X,-Z) corner');
    assert.equal(rayFrom(soffit, 0.4, 3.8, 0.5, true).length, 0, 'the (+X,+Z) courtyard notch must stay open');

    // Cantilever horizontal reach from Tower 1 inner face (x = +R(4.05) - 1.28) to outer tip (x = -R(4.05))
    const reach = (box.max.x - box.min.x) * U;
    assert.ok(reach > 70 && reach < 80, `published ~75 m cantilever arm; measured ${reach.toFixed(1)} m`);
  } finally {
    model.dispose();
  }
});

test('CCTV punches exactly three 3 m diameter circular glass viewing platforms into the overhang bottom deck', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const oculi: THREE.Mesh[] = [];
    model.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && /cctv-headquarters:c07-cantilever-viewing-oculus-\d+$/.test(obj.name)) {
        oculi.push(obj);
      }
    });
    assert.equal(oculi.length, 3, 'Arup Journal records three circles punched in the deck');
    const centres: THREE.Vector2[] = [];
    for (const oculus of oculi) {
      const box = bounds(oculus);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      assert.ok(Math.abs(size.x * U - 3) < 0.35, `oculus diameter should be 3 m, got ${(size.x * U).toFixed(2)} m`);
      assert.ok(Math.abs(size.z * U - 3) < 0.35, `oculus diameter should be 3 m, got ${(size.z * U).toFixed(2)} m`);
      assert.ok(Math.abs(centre.y * U - 162) < 4, 'oculi sit in the overhang bottom deck at 162 m');
      assert.ok(centre.x < -0.9 && centre.z < -0.8, 'oculi cluster inside the outer (-X,-Z) cantilever corner');
      centres.push(new THREE.Vector2(centre.x, centre.z));
    }
    const area = Math.abs(
      (centres[1].x - centres[0].x) * (centres[2].y - centres[0].y)
        - (centres[2].x - centres[0].x) * (centres[1].y - centres[0].y),
    ) / 2;
    assert.ok(area > 0.002, 'the three circles form a triangular cluster, not a straight row');
    assert.equal(new Set(centres.map((c) => `${c.x.toFixed(3)},${c.y.toFixed(3)}`)).size, 3);
  } finally {
    model.dispose();
  }
});

test('CCTV viewing oculi are framed by deep steel collars inside the soffit', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const rims = getMesh(model, 'c07-cantilever-oculus-rims');
    assert.equal(rims.userData.rimCount, 3);
    assert.ok(vertexCount(rims) > 300, 'three deep steel collars should carry real geometry');
    const rimBox = bounds(rims);
    const glassBox = new THREE.Box3();
    model.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && /cctv-headquarters:c07-cantilever-viewing-oculus-\d+$/.test(obj.name)) {
        glassBox.union(bounds(obj));
      }
    });
    assert.ok(rimBox.min.x < glassBox.min.x && rimBox.max.x > glassBox.max.x);
    assert.ok(rimBox.min.z < glassBox.min.z && rimBox.max.z > glassBox.max.z);
    assert.ok(Math.abs(rimBox.max.y - glassBox.max.y) < 0.08);
    const mat = materialOf(rims);
    assert.ok(mat.metalness > 0.5 && mat.roughness > 0.2, 'rims are dark steel, not glowing glass');
  } finally {
    model.dispose();
  }
});

test('CCTV curtain walls subdivide the big diagrid bays into fine glazing grids (52, 44, and 13 storeys)', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const expected: Array<[string, number]> = [
      ['c03-tower1-glazing-grid', 52],
      ['c04-tower2-glazing-grid', 44],
    ];
    for (const [name, storeys] of expected) {
      const grid = getMesh(model, name);
      assert.equal(grid.userData.storeys, storeys);
      assert.ok(Number(grid.userData.baysPerColumn) >= 4, 'each structural bay should hold at least four window bays');
      assert.ok(vertexCount(grid) > 2000, 'the fine glazing grid must have real geometry');
      const gb = bounds(grid);
      const glass = bounds(getMesh(model, name.includes('tower1') ? 'c03-tower1-leaning-234m' : 'c04-tower2-leaning-210m'));
      assert.ok(gb.min.y < glass.min.y + 0.1 && gb.max.y > glass.max.y - 0.15, 'fine grid spans the full tower height');
      assert.ok(gb.min.x < glass.min.x + 0.2 && gb.max.x > glass.max.x - 0.2);
    }
    const overhangGrid = getMesh(model, 'c06-overhang-glazing-grid');
    assert.ok(Number(overhangGrid.userData.storeys) >= 9 && Number(overhangGrid.userData.storeys) <= 14);
    assert.ok(vertexCount(overhangGrid) > 1000);
  } finally {
    model.dispose();
  }
});

test('CCTV podium is a nine-storey, 42 m L-shaped base wrapped around an open courtyard with satellite dishes', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const podium = getMesh(model, 'c02-nine-story-shared-podium');
    const roofCoping = getMesh(model, 'c02-podium-roof-coping');
    const dishes = getMesh(model, 'c09-podium-satellite-dishes');
    const box = bounds(podium);
    assert.ok(Math.abs(box.max.y * U - 42) < 2.5, `nine-storey podium should be about 42 m, got ${(box.max.y * U).toFixed(2)} m`);
    assert.ok(box.min.y < 0.2 && box.min.y > 0.05, 'podium rises from the plinth');
    assert.ok(rayFrom(roofCoping, 1.2, 1.5, 0.0, false).length > 0, 'east podium arm roof is present');
    assert.ok(rayFrom(roofCoping, -1.0, 1.5, 1.2, false).length > 0, 'south-west/north podium arm roof is present');
    assert.equal(rayFrom(roofCoping, -1.0, 1.5, -1.0, false).length, 0, 'courtyard quadrant must remain open');
    assert.ok(box.max.x * U - box.min.x * U >= 158, 'the L podium spans the 160 m site');
    assert.ok(triangleCount(dishes) > 1000, 'podium roof carries the white parabolic CCTV satellite dish array');
  } finally {
    model.dispose();
  }
});

test('CCTV podium curtain wall shows nine storey bands over its 42 m height', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const grid = getMesh(model, 'c02-podium-glazing-grid');
    assert.equal(grid.userData.storeys, 9);
    const b = bounds(grid);
    const storey = ((b.max.y - b.min.y) * U) / 9;
    assert.ok(storey > 3.8 && storey < 4.8, `podium storey height should read ~4.2 m, got ${storey.toFixed(2)}`);
    assert.ok(vertexCount(grid) > 1500, 'nine-storey banding must be built, not just labelled');
    assert.ok(Number(grid.userData.baysPerColumn) >= 3);
    assert.ok(b.max.x * U - b.min.x * U >= 158, 'podium banding wraps both arms of the L');
  } finally {
    model.dispose();
  }
});

test('CCTV variable-density diagrid is materially denser in high-stress zones than in sparse zones', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    for (const name of ['c03-tower1-diagrid', 'c04-tower2-diagrid']) {
      const diagrid = getMesh(model, name);
      const glassBox = bounds(getMesh(model, name.includes('tower1') ? 'c03-tower1-leaning-234m' : 'c04-tower2-leaning-210m'));
      const y0 = glassBox.min.y;
      const y1 = glassBox.max.y;
      const span = y1 - y0;
      const baseDensity = triangleCentroidY(diagrid, y0, y0 + span * 0.25) / (span * 0.25);
      const midDensity = triangleCentroidY(diagrid, y0 + span * 0.35, y0 + span * 0.58) / (span * 0.23);
      assert.ok(
        baseDensity > midDensity * 1.15,
        `${name}: high-stress base diagrid should be denser than mid-shaft (${baseDensity.toFixed(0)} vs ${midDensity.toFixed(0)} tris/u)`,
      );
      assert.ok(Number(diagrid.userData.diagridNodes) >= 80, `${name}: should carry thin butterfly-plate nodes at crossings`);
      assert.ok(Number(diagrid.userData.denseCells) >= 25, `${name}: should record stress-subdivided dense cells`);
    }
  } finally {
    model.dispose();
  }
});

test('CCTV closes its loop flush at top and bottom while leaving the central void hollow', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const t1 = bounds(getMesh(model, 'c03-tower1-leaning-234m'));
    const t2 = bounds(getMesh(model, 'c04-tower2-leaning-210m'));
    const overhang = bounds(getMesh(model, 'c05-cantilever-overhang-loop'));

    // Watertight flush join without Z-fighting overlap: expand overhang by 0.02 u to verify flush contact
    const overhangExpanded = overhang.clone().expandByScalar(0.02);
    for (const [name, tower] of [['tower 1', t1], ['tower 2', t2]] as const) {
      const contact = tower.clone().intersect(overhangExpanded);
      assert.ok(!contact.isEmpty(), `${name} and the overhang must meet flush to close the loop`);
      assert.ok(contact.max.y - contact.min.y > 0.7, `${name} joins the overhang over its full upper transfer zone`);
    }

    // Central loop void stays completely open above the courtyard plaza
    const upHits = rayFrom(model.root, 0, 2.2, 0.15, true);
    assert.equal(upHits.length, 0, 'the loop void must be open upward (no hidden filler geometry)');
    const downHits = rayFrom(model.root, 0, 2.2, 0.15, false);
    assert.ok(downHits.length > 0, 'the courtyard plinth should be hit below the void');
    assert.ok(downHits[0].point.y * U < 12, 'nothing should block the loop void above the plinth');
  } finally {
    model.dispose();
  }
});

test('CCTV cantilever soffit is clad by an L-shaped panel field with ~3 m glazing joints and diagonal steel trusses', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const panels = getMesh(model, 'c07-overhang-soffit-paneling');
    const grid = getMesh(model, 'c07-overhang-soffit-panel-grid');
    const belly = getMesh(model, 'c07-overhang-soffit-truss-belly');
    const pb = bounds(panels);
    assert.ok(pb.min.x * U < -60 && pb.max.x * U > 10, 'soffit panel field spans the exposed arm 1 cantilever');
    assert.ok(pb.min.z * U < -60 && pb.max.z * U > 5, 'soffit panel field spans the exposed arm 2 cantilever');
    assert.ok(Math.abs(pb.max.y * U - 162) < 1.5, 'panels sit flush at the 162 m overhang soffit');
    assert.ok(vertexCount(grid) > 1000, 'fine panel grid must be built');
    const spacing = Number(grid.userData.panelSpacingM);
    assert.ok(spacing > 2.4 && spacing < 3.6, `panel joints should read about 3 m, got ${spacing}`);

    assert.ok(rayFrom(panels, -0.3, 3.8, -1.1, true).length > 0, 'arm 1 underside is clad');
    assert.ok(rayFrom(panels, -1.1, 3.8, -0.2, true).length > 0, 'arm 2 underside is clad');
    assert.equal(rayFrom(panels, 0.4, 3.8, 0.5, true).length, 0, 'courtyard notch stays open');

    assert.ok(triangleCount(belly) >= 300, 'truss belly should contain a deep triangulated steel frame');
    const soffitTris = triangleCentroidY(belly, 3.95, 4.08);
    assert.ok(soffitTris >= 250, `truss work at the soffit: ${soffitTris} triangles`);
  } finally {
    model.dispose();
  }
});

test('CCTV Tower 1 rooftop carries the circular elevated helipad with H marking', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const deck = getMesh(model, 'c08-rooftop-helipad-deck');
    const marking = getMesh(model, 'c08-rooftop-helipad-marking');
    const db = bounds(deck);
    const size = db.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - size.z) < 0.02, 'helipad deck is circular');
    assert.ok(size.x * U > 18 && size.x * U < 25, `helipad diameter should read ~21 m, got ${(size.x * U).toFixed(1)} m`);
    assert.ok(db.min.y * U >= 233, 'helipad sits at the 234 m Tower 1 peak');
    assert.ok(vertexCount(marking) > 100, 'helipad carries circle and H marking geometry');
  } finally {
    model.dispose();
  }
});

test('CCTV curtain wall is blue-grey reflective glazing, markedly lighter than its dark diagrid steel', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const glass = materialOf(getMesh(model, 'c03-tower1-leaning-234m'));
    const diagrid = materialOf(getMesh(model, 'c03-tower1-diagrid'));
    const mullion = materialOf(getMesh(model, 'c03-tower1-curtain-mullions'));
    const lum = (c: THREE.Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    assert.ok(glass.color.b > glass.color.r, 'low-E glazing should read cool blue-grey');
    assert.ok(glass.metalness > 0.2 && glass.roughness < 0.3, 'reflective architectural glass');
    assert.ok(diagrid.metalness > glass.metalness + 0.2, 'diagrid is bare dark steel');
    assert.ok(diagrid.roughness > glass.roughness, 'the steel is rougher than the glazing');
    assert.ok(lum(diagrid.color) < lum(glass.color) * 0.65, 'the diagrid reads far darker than the glass');
    assert.ok(lum(mullion.color) > lum(diagrid.color), 'silver secondary mullions separate themselves from the dark diagrid');
  } finally {
    model.dispose();
  }
});
