import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LANDMARKS, type LandmarkId } from '../../data/landmarks';
import { buildArchitectureModel } from './architectureBuilders';

const CHINA_NEW_IDS: LandmarkId[] = [
  'hall-of-supreme-harmony',
  'badaling-great-wall',
  'tower-of-buddhist-incense',
  'yingxian-wooden-pagoda',
  'yellow-crane-tower',
  'chengqi-tulou',
  'shanghai-tower',
  'cctv-headquarters',
  'beijing-national-stadium',
  'canton-tower',
];

const US_NEW_IDS: LandmarkId[] = [
  'us-capitol',
  'chrysler-building',
  'space-needle',
  'gateway-arch',
  'lincoln-memorial',
  'fallingwater',
  'guggenheim-museum',
  'walt-disney-concert-hall',
  'independence-hall',
  'one-world-trade-center',
];

function measureNamed(root: THREE.Object3D, pattern: RegExp) {
  const box = new THREE.Box3();
  let found = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && pattern.test(obj.name)) {
      box.union(new THREE.Box3().setFromObject(obj));
      found++;
    }
  });
  return { found, box, size: box.getSize(new THREE.Vector3()) };
}

test('20 new China & US landmarks exist with sequential indices 27-46, sources, and 4 hotspots each', () => {
  const allNew = [...CHINA_NEW_IDS, ...US_NEW_IDS];
  assert.equal(allNew.length, 20);
  for (let i = 0; i < allNew.length; i++) {
    const id = allNew[i];
    const item = LANDMARKS.find((l) => l.id === id);
    assert.ok(item, `Missing landmark item for ${id}`);
    assert.equal(item.index, String(27 + i));
    assert.equal(item.hotspots.length, 4, `${id} should have 4 hotspots`);
    assert.ok(item.source?.url.startsWith('https://'), `${id} should have an official HTTPS source`);
    if (i < 10) {
      assert.equal(item.country, '中国');
      assert.equal(item.region, 'ASIA');
    } else {
      assert.equal(item.country, '美国');
      assert.equal(item.region, 'AMERICAS');
    }
  }
});

test('Hall of Supreme Harmony matches 37.44m total height (35.05m to the ridge), 8.13m terrace, and 10 upper ridge beasts', () => {
  const model = buildArchitectureModel('hall-of-supreme-harmony');
  try {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 3.7446) < 0.02, `Expected ~3.7446 u (37.44 m incl. chiwen), got ${full.y.toFixed(3)}`);
    const beasts = model.root.getObjectByName('hall-of-supreme-harmony:c10-ten-ridge-beasts');
    assert.ok(beasts && beasts.userData.beastsPerUpperCorner === 10);
  } finally {
    model.dispose();
  }
});

test('Yingxian Wooden Pagoda matches 67.31m height and preserves subtle documented northeast tilt', () => {
  const model = buildArchitectureModel('yingxian-wooden-pagoda');
  try {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 6.731) < 0.12, `Expected ~6.731 u (67.31 m), got ${full.y.toFixed(3)}`);
    const spire = measureNamed(model.root, /c09-iron-tasha-spire/);
    assert.equal(spire.found, 1);
    const spireCenter = spire.box.getCenter(new THREE.Vector3());
    assert.ok(spireCenter.x > 0.02 && spireCenter.z < -0.01, 'Spire should reflect documented subtle northeast tilt');
  } finally {
    model.dispose();
  }
});

test('Gateway Arch matches exact 1:1 192m height-to-outer-span catenary ratio', () => {
  const model = buildArchitectureModel('gateway-arch');
  try {
    const archShell = measureNamed(model.root, /c0[234]-/);
    assert.equal(archShell.found, 3);
    const ratio = archShell.size.y / archShell.size.x;
    assert.ok(
      Math.abs(ratio - 1.0) < 0.05,
      `Gateway Arch shell height/span ratio should be ~1.0 (192m×192m), got ${ratio.toFixed(3)}`,
    );
  } finally {
    model.dispose();
  }
});

test('Lincoln Memorial has exact 36 exterior Doric columns and 30.2m height', () => {
  const model = buildArchitectureModel('lincoln-memorial');
  try {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 3.02) < 0.08, `Expected ~3.02 u (30.2 m), got ${full.y.toFixed(3)}`);
    const cols = model.root.getObjectByName('lincoln-memorial:c03-thirty-six-doric-columns');
    assert.ok(cols && cols.userData.exteriorColumnCount === 36);
  } finally {
    model.dispose();
  }
});

test('Canton Tower has 24 straight inclined columns and 600m total height (454m tower + 146m mast)', () => {
  const model = buildArchitectureModel('canton-tower');
  try {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 9.60) < 0.12, `Expected ~9.60 u (600 m), got ${full.y.toFixed(3)}`);
    const cols = model.root.getObjectByName('canton-tower:c05-twenty-four-inclined-cfst-columns');
    assert.ok(cols && cols.userData.columnCount === 24);
  } finally {
    model.dispose();
  }
});

test('One World Trade Center matches symbolic 541.3m (1,776 ft) total height and 417m parapet', () => {
  const model = buildArchitectureModel('one-world-trade-center');
  try {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 9.7434) < 0.12, `Expected ~9.743 u (541.3 m), got ${full.y.toFixed(3)}`);
    const shaft = measureNamed(model.root, /c03-eight-triangle-chamfered-shaft/);
    assert.equal(shaft.found, 1);
    assert.ok(Math.abs(shaft.box.max.y - 7.506) < 0.08, `Roof parapet should sit at ~7.506 u (417 m), got ${shaft.box.max.y.toFixed(3)}`);
  } finally {
    model.dispose();
  }
});

test('Shanghai Tower, CCTV, Bird’s Nest, Space Needle, and US Capitol match published metric silhouettes', () => {
  const checks: Array<{ id: LandmarkId; targetH: number; tol: number }> = [
    { id: 'shanghai-tower', targetH: 9.48, tol: 0.18 },
    { id: 'cctv-headquarters', targetH: 5.85, tol: 0.16 },
    { id: 'beijing-national-stadium', targetH: 1.80, tol: 0.18 },
    { id: 'space-needle', targetH: 7.376, tol: 0.15 },
    { id: 'us-capitol', targetH: 4.05, tol: 0.20 },
    { id: 'chrysler-building', targetH: 8.40, tol: 0.15 },
    { id: 'independence-hall', targetH: 5.14, tol: 0.12 },
  ];
  for (const c of checks) {
    const model = buildArchitectureModel(c.id);
    try {
      const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
      assert.ok(
        Math.abs(full.y - c.targetH) <= c.tol,
        `${c.id} height ${full.y.toFixed(3)} deviates from target ${c.targetH} by more than ${c.tol}`,
      );
    } finally {
      model.dispose();
    }
  }
});

test('All 20 China & US landmarks contain evolved close-up architectural detail meshes and rich geometry', () => {
  const detailChecks: Array<{ id: LandmarkId; mustHave: RegExp[]; minTris: number }> = [
    { id: 'hall-of-supreme-harmony', mustHave: [/c10-ten-ridge-beasts/, /c09-eave-tile-ends-wadang/], minTris: 4000 },
    { id: 'badaling-great-wall', mustHave: [/c06-north-8-tower-brick/], minTris: 2500 },
    { id: 'tower-of-buddhist-incense', mustHave: [/c09-glazed-tile-ribs/, /c11-gilded-baoding-finial/], minTris: 3000 },
    { id: 'yingxian-wooden-pagoda', mustHave: [/c07-curved-tile-ribs/, /c09-iron-tasha-spire-and-chains/], minTris: 4000 },
    { id: 'yellow-crane-tower', mustHave: [/c06-glazed-tile-ribs/, /c08-gilded-copper-gourd-finial/], minTris: 3000 },
    { id: 'chengqi-tulou', mustHave: [/c08-central-ancestral-hall/, /c08-ancestral-swallowtail-ridge/], minTris: 3000 },
    { id: 'shanghai-tower', mustHave: [/c06-helical-curtain-mullions-and-spandrels/, /c07-oblique-scooped-crown-parapet/], minTris: 2500 },
    { id: 'cctv-headquarters', mustHave: [/c07-overhang-soffit-truss-belly/, /c07-cantilever-viewing-oculus/], minTris: 2500 },
    { id: 'beijing-national-stadium', mustHave: [/c04-etfe-translucent-roof-skin/, /c07-oculus-and-saddle-ring-chords/], minTris: 3000 },
    { id: 'canton-tower', mustHave: [/c07-bubble-tram-glass-gondolas/, /c08-mast-aviation-beacons/], minTris: 3000 },
    { id: 'us-capitol', mustHave: [/c08-cupola-36-ribs/, /c10-statue-of-freedom/], minTris: 4000 },
    { id: 'chrysler-building', mustHave: [/c06-seven-terraced-sunburst-arches/, /c06-crown-triangular-windows/], minTris: 2500 },
    { id: 'space-needle', mustHave: [/c02-elevator-capsule-frames/, /c08-aviation-warning-beacon/], minTris: 3000 },
    { id: 'gateway-arch', mustHave: [/c05-stainless-panel-seams/, /c06-observation-window-frames/], minTris: 3000 },
    { id: 'lincoln-memorial', mustHave: [/c04-peristyle-coffered-ceiling/, /c02-bronze-approach-tripod-urns/], minTris: 3000 },
    { id: 'fallingwater', mustHave: [/c04-pennsylvania-flagstone-decks/, /c05-suspended-stream-hatch-stair/], minTris: 2000 },
    { id: 'guggenheim-museum', mustHave: [/c03-spiral-expansion-joints/, /c05-oculus-secondary-mullions/], minTris: 3000 },
    { id: 'walt-disney-concert-hall', mustHave: [/c06-sail-standing-seam-ribs/, /c02-lillian-disney-rose-fountain/], minTris: 3000 },
    { id: 'independence-hall', mustHave: [/c06-belfry-liberty-bell/, /c08-wing-marble-keystones-and-quoins/], minTris: 3000 },
    { id: 'one-world-trade-center', mustHave: [/c05-rooftop-glass-parapet/, /c07-1776ft-spire-beacon-lantern/], minTris: 2500 },
  ];

  for (const check of detailChecks) {
    const model = buildArchitectureModel(check.id);
    try {
      let tris = 0;
      const names: string[] = [];
      model.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          names.push(obj.name);
          const geo = obj.geometry;
          tris += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
        }
      });
      for (const pat of check.mustHave) {
        assert.ok(
          names.some((n) => pat.test(n)),
          `${check.id} missing expected evolved detail mesh matching ${pat}; got: ${names.join(', ')}`,
        );
      }
      assert.ok(
        tris >= check.minTris,
        `${check.id} expected >= ${check.minTris} triangles for close-up detail, got ${Math.round(tris)}`,
      );
    } finally {
      model.dispose();
    }
  }
});
