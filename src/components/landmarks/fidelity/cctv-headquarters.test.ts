import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * CCTV Headquarters — reality-detail guardrails.
 *
 * Sources used for the numerical claims (see
 * artifacts/landmarks/local/fidelity-20261218/cctv-headquarters/audit.md):
 * - OMA project page, CCTV – Headquarters: 2002–2012, 75 m cantilever.
 * - Arup Journal 2/2008, "CCTV Headquarters, Beijing, China: Building the structure":
 *   234 m tall, 9-storey Base, two leaning Towers sloping 6° in two directions,
 *   9–13-storey Overhang 36 storeys in the air; three 3 m diameter circles punched
 *   in the Overhang deck for glazed viewing platforms.
 * - CCTV.com construction bulletin (2007-12-28): arms cantilever 75.165 m and 67.165 m
 *   above 162 m; overhang 14 storeys, 39.1 m wide, 56 m high.
 * - 1 world unit = 40 m (UNIT = 0.025).
 */
const U = 40;
const P = 'cctv-headquarters:';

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

/** Average XZ of all vertices at the bottom and top extremities of a slanted volume. */
function endCentres(mesh: THREE.Mesh) {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const bottom = new THREE.Vector3();
  const top = new THREE.Vector3();
  let b = 0;
  let t = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y <= minY + 0.02) {
      bottom.x += pos.getX(i);
      bottom.z += pos.getZ(i);
      bottom.y = y;
      b++;
    }
    if (y >= maxY - 0.02) {
      top.x += pos.getX(i);
      top.z += pos.getZ(i);
      top.y = y;
      t++;
    }
  }
  bottom.x /= b;
  bottom.z /= b;
  top.x /= t;
  top.z /= t;
  return { bottom, top, minY, maxY };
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

test('CCTV loop tops out at 234 m on the tall tower and 210 m on the shorter tower', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const full = bounds(model.root);
    assert.ok(Math.abs(full.max.y * U - 234) < 4, `overall height should be 234 m, got ${full.max.y * U}`);
    assert.ok(Math.abs(full.min.y) < 0.05, 'plinth should sit on the ground datum');
    const t1 = bounds(getMesh(model, 'c03-tower1-leaning-234m'));
    const t2 = bounds(getMesh(model, 'c04-tower2-leaning-210m'));
    assert.ok(Math.abs(t1.max.y * U - 234) < 2, `tower 1 should reach 234 m, got ${t1.max.y * U}`);
    assert.ok(Math.abs(t2.max.y * U - 210) < 2, `tower 2 should reach 210 m, got ${t2.max.y * U}`);
    assert.ok(Math.abs((t1.max.y - t2.max.y) * U - 24) < 3, 'the two tower roofs should differ by 24 m');
  } finally {
    model.dispose();
  }
});

test('CCTV two leaning towers tilt about 6 degrees on both the X and Z axes, towards the loop centre', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    for (const name of ['c03-tower1-leaning-234m', 'c04-tower2-leaning-210m']) {
      const c = endCentres(getMesh(model, name));
      const h = c.maxY - c.minY;
      const degX = (Math.atan2(Math.abs(c.top.x - c.bottom.x), h) * 180) / Math.PI;
      const degZ = (Math.atan2(Math.abs(c.top.z - c.bottom.z), h) * 180) / Math.PI;
      assert.ok(degX > 5.4 && degX < 6.7, `${name} should tilt about 6° in X, got ${degX.toFixed(2)}°`);
      assert.ok(degZ > 5.4 && degZ < 6.7, `${name} should tilt about 6° in Z, got ${degZ.toFixed(2)}°`);
    }
    const t1 = endCentres(getMesh(model, 'c03-tower1-leaning-234m'));
    const t2 = endCentres(getMesh(model, 'c04-tower2-leaning-210m'));
    assert.ok(t1.top.x < t1.bottom.x && t1.top.z > t1.bottom.z, 'tower 1 leans west and north');
    assert.ok(t2.top.x > t2.bottom.x && t2.top.z < t2.bottom.z, 'tower 2 leans east and south');
  } finally {
    model.dispose();
  }
});

test('CCTV L-shaped top overhang starts at 162 m and cantilevers roughly 75 m from the tall tower', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const overhang = getMesh(model, 'c05-cantilever-overhang-loop');
    const box = bounds(overhang);
    assert.ok(Math.abs(box.min.y * U - 162) < 3, `overhang soffit should start at 162 m, got ${box.min.y * U}`);
    assert.ok(box.max.y * U > 205, 'the overhang should close the top of the loop');

    // L plan: both arms are solid, the south-east notch is open.
    assert.ok(rayFrom(overhang, 0.4, 6.2, -0.5, false).length > 0, 'east arm should be present');
    assert.ok(rayFrom(overhang, -0.8, 6.2, 0.5, false).length > 0, 'south arm should be present');
    assert.ok(rayFrom(overhang, -0.8, 6.2, -0.5, false).length > 0, 'the two arms should meet at the corner');
    assert.equal(rayFrom(overhang, 0.4, 6.2, 0.5, false).length, 0, 'the south-east notch must stay open');

    const t1Top = endCentres(getMesh(model, 'c03-tower1-leaning-234m')).top;
    const reach = (t1Top.x - box.min.x) * U;
    assert.ok(reach > 70 && reach < 79, `published 75 m cantilever; measured ${reach.toFixed(1)} m from the tall tower centre`);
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

test('CCTV viewing oculi are framed by raised steel rims inside the soffit', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const rims = getMesh(model, 'c07-cantilever-oculus-rims');
    assert.equal(rims.userData.rimCount, 3);
    assert.ok(vertexCount(rims) > 300, 'three torus rims should carry real geometry');
    const rimBox = bounds(rims);
    const glassBox = new THREE.Box3();
    model.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && /cctv-headquarters:c07-cantilever-viewing-oculus-\d+$/.test(obj.name)) {
        glassBox.union(bounds(obj));
      }
    });
    // The rim field encloses the three glass discs (slightly larger than their union).
    assert.ok(rimBox.min.x < glassBox.min.x && rimBox.max.x > glassBox.max.x);
    assert.ok(rimBox.min.z < glassBox.min.z && rimBox.max.z > glassBox.max.z);
    assert.ok(Math.abs(rimBox.max.y - glassBox.max.y) < 0.08);
    const mat = materialOf(rims);
    assert.ok(mat.metalness > 0.5 && mat.roughness > 0.2, 'rims are dark steel, not glowing glass');
  } finally {
    model.dispose();
  }
});

test('CCTV curtain walls subdivide the big diagrid bays into storey-by-storey glazing grids (51 and 44 floors)', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const expected: Array<[string, number]> = [
      ['c03-tower1-glazing-grid', 51],
      ['c04-tower2-glazing-grid', 44],
    ];
    for (const [name, storeys] of expected) {
      const grid = getMesh(model, name);
      assert.equal(grid.userData.storeys, storeys);
      assert.ok(Number(grid.userData.baysPerColumn) >= 4, 'each structural bay should hold at least four window bays');
      assert.ok(vertexCount(grid) > 3000, 'the fine glazing grid must have real geometry');
      const gb = bounds(grid);
      const glass = bounds(getMesh(model, name.includes('tower1') ? 'c03-tower1-leaning-234m' : 'c04-tower2-leaning-210m'));
      assert.ok(gb.min.y < glass.min.y + 0.1 && gb.max.y > glass.max.y - 0.1, 'fine grid spans the full tower height');
      assert.ok(gb.min.x < glass.min.x + 0.2 && gb.max.x > glass.max.x - 0.2);
      const floorHeight = ((gb.max.y - gb.min.y) * U) / storeys;
      assert.ok(floorHeight > 3.9 && floorHeight < 5.1, `typical floor height should read ~4.5 m, got ${floorHeight.toFixed(2)}`);
    }
    const overhangGrid = getMesh(model, 'c06-overhang-glazing-grid');
    assert.ok(Number(overhangGrid.userData.storeys) >= 9 && Number(overhangGrid.userData.storeys) <= 14);
    assert.ok(vertexCount(overhangGrid) > 1500);
  } finally {
    model.dispose();
  }
});

test('CCTV podium is a nine-storey, 42 m L-shaped base wrapped around an open courtyard', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const podium = getMesh(model, 'c02-nine-story-shared-podium');
    const box = bounds(podium);
    assert.ok(Math.abs(box.max.y * U - 42) < 2.5, `nine-storey podium should be about 42 m, got ${box.max.y * U}`);
    assert.ok(box.min.y < 0.2 && box.min.y > 0.05, 'podium rises from the plinth');
    assert.ok(rayFrom(podium, 1.2, 1.5, 0.0, false).length > 0, 'east podium arm is present');
    assert.ok(rayFrom(podium, -1.0, 1.5, 1.2, false).length > 0, 'north podium arm is present');
    assert.equal(rayFrom(podium, -1.0, 1.5, -0.9, false).length, 0, 'south-west courtyard must remain open');
    assert.ok(box.max.x * U - box.min.x * U > 140, 'the L podium spans the 160 m site');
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
    assert.ok(storey > 3.9 && storey < 4.8, `podium storey height should read ~4.2 m, got ${storey.toFixed(2)}`);
    assert.ok(vertexCount(grid) > 1500, 'nine-storey banding must be built, not just labelled');
    assert.ok(Number(grid.userData.baysPerColumn) >= 3);
    assert.ok(b.max.x * U - b.min.x * U > 140, 'podium banding wraps both arms of the L');
  } finally {
    model.dispose();
  }
});

test('CCTV variable-density diagrid is materially denser at the base and crown than at mid-height', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    for (const name of ['c03-tower1-diagrid', 'c04-tower2-diagrid']) {
      const diagrid = getMesh(model, name);
      const glassBox = bounds(getMesh(model, name.includes('tower1') ? 'c03-tower1-leaning-234m' : 'c04-tower2-leaning-210m'));
      const y0 = glassBox.min.y;
      const y1 = glassBox.max.y;
      const span = y1 - y0;
      const bands: Array<[number, number]> = [
        [y0, y0 + span * 0.2],
        [y0 + span * 0.34, y0 + span * 0.6],
        [y0 + span * 0.8, y1],
      ];
      const density = bands.map(([a, b]) => triangleCentroidY(diagrid, a, b) / (b - a));
      assert.ok(
        density[0] > density[1] * 1.25,
        `${name}: base diagrid should be denser than mid-height (${density[0].toFixed(0)} vs ${density[1].toFixed(0)} tris/u)`,
      );
      assert.ok(
        density[2] > density[1] * 1.25,
        `${name}: crown diagrid should be denser than mid-height (${density[2].toFixed(0)} vs ${density[1].toFixed(0)} tris/u)`,
      );
    }
  } finally {
    model.dispose();
  }
});

test('CCTV perimeter diagrid carries a gusset node at every diagonal crossing on all four faces', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    for (const name of ['c03-tower1-diagrid', 'c04-tower2-diagrid']) {
      const diagrid = getMesh(model, name);
      const rows = Number(diagrid.userData.diagridRows);
      const cols = Number(diagrid.userData.diagridColumns);
      const nodes = Number(diagrid.userData.diagridNodes);
      assert.ok(rows >= 6 && cols >= 3, 'tower diagrid has multiple stacked rows and at least three bays');
      assert.equal(nodes, rows * cols * 4, 'one gusset per bay corner-crossing on each of the four faces');
    }
  } finally {
    model.dispose();
  }
});

test('CCTV closes its loop at top and bottom while leaving the central void hollow', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const t1 = bounds(getMesh(model, 'c03-tower1-leaning-234m'));
    const t2 = bounds(getMesh(model, 'c04-tower2-leaning-210m'));
    const overhang = bounds(getMesh(model, 'c05-cantilever-overhang-loop'));
    for (const [name, tower] of [['tower 1', t1], ['tower 2', t2]] as const) {
      const overlap = tower.clone().intersect(overhang);
      assert.ok(!overlap.isEmpty(), `${name} and the overhang must physically overlap to close the loop`);
      assert.ok(overlap.max.y - overlap.min.y > 0.4, `${name} joins the overhang over a substantial height`);
    }

    // A vertical line through the middle of the opening should not hit anything above the plaza.
    const upHits = rayFrom(model.root, 0, 2.2, 0.15, true);
    assert.equal(upHits.length, 0, 'the loop void must be open upward (no hidden filler geometry)');
    const downHits = rayFrom(model.root, 0, 2.2, 0.15, false);
    assert.ok(downHits.length > 0, 'the courtyard plinth should be hit below the void');
    assert.ok(downHits[0].point.y * U < 12, 'nothing should block the loop void above the plinth');
  } finally {
    model.dispose();
  }
});

test('CCTV cantilever soffit is clad by an L-shaped panel field with ~3 m glazing joints', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const panels = getMesh(model, 'c07-overhang-soffit-paneling');
    const grid = getMesh(model, 'c07-overhang-soffit-panel-grid');
    const pb = bounds(panels);
    assert.ok(pb.min.x * U < -47 && pb.max.x * U > 29, 'soffit panel field spans both run of the L');
    assert.ok(pb.min.z * U < -44 && pb.max.z * U > 37);
    assert.ok(Math.abs(pb.min.y * U - 161) < 2.5, 'panels sit just under the 162 m deck');
    assert.ok(vertexCount(panels) >= 48, 'two L-shaped soffit slabs (2 boxes = 48 vertices)');
    assert.ok(vertexCount(grid) > 1300, 'fine panel grid must be built (57 joint bars)');
    const spacing = Number(grid.userData.panelSpacingM);
    assert.ok(spacing > 2.4 && spacing < 3.6, `panel joints should read about 3 m, got ${spacing}`);

    assert.ok(rayFrom(panels, 0.4, 3.8, -0.5, true).length > 0, 'east arm underside is clad');
    assert.ok(rayFrom(panels, -0.8, 3.8, 0.5, true).length > 0, 'south arm underside is clad');
    assert.equal(rayFrom(panels, 0.4, 3.8, 0.5, true).length, 0, 'south-east notch stays open');
  } finally {
    model.dispose();
  }
});

test('CCTV cantilever exposes a deep triangulated steel truss grid across the full soffit', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const belly = getMesh(model, 'c07-overhang-soffit-truss-belly');
    const box = bounds(belly);
    assert.ok(box.min.x * U < -46 && box.max.x * U > 27, 'soffit trusses span the full east arm');
    assert.ok(box.min.z * U < -43 && box.max.z * U > 36, 'soffit trusses span the full south arm');
    assert.ok(triangleCount(belly) > 400, 'truss belly should contain a deep triangulated frame');
    const soffitTris = triangleCentroidY(belly, 3.85, 4.1);
    assert.ok(soffitTris > 250, `truss work at the soffit: ${soffitTris} triangles`);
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
    assert.ok(lum(diagrid.color) < lum(glass.color) * 0.75, 'the diagrid reads far darker than the glass');
    assert.ok(lum(mullion.color) > lum(diagrid.color), 'silver secondary mullions separate themselves from the dark diagrid');
  } finally {
    model.dispose();
  }
});

test('CCTV glazing grid is continuous on the overhang and preserves the open 162–210 m under-loop void', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const grid = getMesh(model, 'c06-overhang-glazing-grid');
    const overhang = getMesh(model, 'c05-cantilever-overhang-loop');
    const gb = bounds(grid);
    const ob = bounds(overhang);
    assert.ok(gb.min.y <= ob.min.y + 0.05 && gb.max.y >= ob.max.y - 0.05);
    assert.ok(gb.max.x > 0.6 && gb.min.x < -1.15, 'overhang grid wraps the full east arm');
    assert.ok(gb.max.z > 0.85 && gb.min.z < -1.1, 'overhang grid wraps the full south arm');
    assert.ok(Number(grid.userData.storeys) > 0);

    // Below the cantilever, the middle of the loop stays visually open down to the podium.
    const upHits = rayFrom(model.root, 0.1, 2.6, 0.45, true);
    assert.equal(upHits.length, 0, 'the 162–210 m loop void is not filled with glass');
  } finally {
    model.dispose();
  }
});
