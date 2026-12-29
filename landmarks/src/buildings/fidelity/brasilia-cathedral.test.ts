import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'brasilia-cathedral:';
/** 12 m per model unit; all real-world figures below are converted from the geometry. */
const METRE = 1 / 12;
const CENTER_X = -0.45;
/** Paving level measured from the cut plaza (the model's c01 deck top). */
const GRADE = 0.31;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('brasilia-cathedral');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing ${PREFIX}${suffix}`);
  return object;
}

function positions(mesh: THREE.Mesh): THREE.BufferAttribute {
  const attribute = mesh.geometry.getAttribute('position');
  assert.ok(attribute, 'geometry has a position attribute');
  return attribute as THREE.BufferAttribute;
}

function bounds(mesh: THREE.Mesh): THREE.Box3 {
  return new THREE.Box3().setFromObject(mesh);
}

function radialRange(mesh: THREE.Mesh): [number, number] {
  const p = positions(mesh);
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i) - CENTER_X, p.getZ(i));
    min = Math.min(min, r);
    max = Math.max(max, r);
  }
  return [min, max];
}

function luminance(color: THREE.Color) {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

function standardMaterial(mesh: THREE.Mesh) {
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial);
  return mesh.material;
}

test('brasilia: sixteen concrete ribs rise at equal 22.5° spacing (not the abandoned 21-column scheme)', () => {
  withModel((model) => {
    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    const p = positions(columns);
    let top = -Infinity;
    for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));

    // The 16 sharp tips are the topmost row of the merged rib geometry.
    const angles: number[] = [];
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < top - 0.001) continue;
      let angle = Math.atan2(p.getZ(i), p.getX(i) - CENTER_X);
      if (angle < 0) angle += Math.PI * 2;
      angles.push(angle);
    }
    angles.sort((a, b) => a - b);
    const clusters: number[][] = [];
    for (const angle of angles) {
      const last = clusters[clusters.length - 1];
      if (!last || angle - last[last.length - 1] > 0.06) clusters.push([angle]);
      else last.push(angle);
    }
    // merge the wrap-around cluster
    if (clusters.length > 1 && clusters[0][0] + Math.PI * 2 - clusters[clusters.length - 1][clusters[clusters.length - 1].length - 1] < 0.06) {
      clusters[0].push(...clusters.pop()!.map((angle) => angle - Math.PI * 2));
    }
    assert.equal(clusters.length, 16, 'exactly 16 tips edge the crown');
    const centers = clusters
      .map((cluster) => cluster.reduce((sum, value) => sum + value, 0) / cluster.length)
      .sort((a, b) => a - b);
    const spacing = Math.PI * 2 / 16;
    for (let i = 0; i < centers.length; i++) {
      const next = i === centers.length - 1 ? centers[0] + Math.PI * 2 : centers[i + 1];
      assert.ok(Math.abs(next - centers[i] - spacing) < 0.002, 'equivalent rotation between neighbours');
    }
    assert.equal(columns.userData.pillarCount, 16);
    assert.ok(p.count % 16 === 0, 'all 16 ribs are the same parametric mesh');
  });
});

test('brasilia: 30 m columns spring from a 60 m tension ring and open to a 23 m pointed crown', () => {
  withModel((model) => {
    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    const p = positions(columns);
    const box = bounds(columns);
    const height = (box.max.y - box.min.y) / METRE;
    assert.ok(Math.abs(height - 30) < 0.6, `column height ${height} m, not the early 40 m scheme`);

    let base = 0;
    let crown = 0;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i) - CENTER_X, p.getZ(i));
      if (p.getY(i) <= box.min.y + 0.01) base = Math.max(base, r * 2 / METRE);
      if (p.getY(i) >= box.max.y - 0.01) crown = Math.max(crown, r * 2 / METRE);
    }
    assert.ok(Math.abs(base - 60) < 1.2, `base ring diameter ${base} m`);
    assert.ok(Math.abs(crown - 23) < 0.8, `tip crown diameter ${crown} m`);
    assert.ok(crown > base * 0.35 && crown < base * 0.45, 'the crown stays far narrower than the base');
  });
});

test('brasilia: the silhouette pinches near 20 m to about 13 m, around the hidden 6.8 m compression ring', () => {
  withModel((model) => {
    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    const p = positions(columns);
    const levels = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const key = p.getY(i).toFixed(4);
      const r = Math.hypot(p.getX(i) - CENTER_X, p.getZ(i));
      levels.set(key, Math.max(levels.get(key) ?? 0, r));
    }
    const [waistY, waistRadius] = [...levels.entries()]
      .map(([y, radius]) => [Number(y), radius] as const)
      .sort((a, b) => a[1] - b[1])[0];
    const waistHeight = (waistY - 0.30) / METRE;
    const waistDiameter = waistRadius * 2 / METRE;
    assert.ok(Math.abs(waistHeight - 20) < 1.6, `waist elevation ${waistHeight} m`);
    assert.ok(Math.abs(waistDiameter - 13) < 0.7, `waist diameter ${waistDiameter} m`);

    const ring = part(model, 'c04-concealed-compression-ring');
    const ringBox = bounds(ring);
    const ringHeight = ((ringBox.min.y + ringBox.max.y) / 2 - 0.30) / METRE;
    assert.ok(Math.abs(ringHeight - 20) < 1.4, `compression ring is at ${ringHeight} m`);
    const [ringInner] = radialRange(ring);
    assert.ok(Math.abs(ringInner * 2 / METRE - 6.8) < 0.5,
      `the hidden ring mouth is near 6.8 m, got ${ringInner * 2 / METRE}`);
    // it is tucked inside the 13 m waist, not a visible exterior band
    assert.ok(ringInner < waistRadius - 0.1);
  });
});

test('brasilia: 16 glazed bays use a translucent outer skin over seven opaque coloured-glass batches', () => {
  withModel((model) => {
    const outer = part(model, 'c06-separate-exterior-glazed-roof-gore-set');
    assert.equal(outer.userData.glazingBayCount, 16);
    const outerMat = standardMaterial(outer);
    assert.equal(outerMat.userData.pbrSurface, 'architecturalGlass');
    assert.equal(outerMat.transparent, true, 'the roof skin is translucent');
    assert.ok(outerMat.opacity > 0.1 && outerMat.opacity < 0.5);
    assert.equal(outerMat.depthWrite, true);

    const batches: THREE.Mesh[] = [];
    model.root.traverse((object) => {
      if (object instanceof THREE.Mesh && object.name.startsWith(PREFIX + 'c07-inner-coloured-panels-')) {
        batches.push(object);
      }
    });
    assert.equal(batches.length, 7, 'the Peretti palette is split into seven coloured batches');
    const hues = new Set<number>();
    for (const batch of batches) {
      const material = standardMaterial(batch);
      assert.equal(material.transparent, false, 'the inner stained glass is solid colour');
      const hsl = { h: 0, s: 0, l: 0 };
      material.color.getHSL(hsl);
      assert.ok(material.color.b + material.color.g > material.color.r, 'the inner panes stay in the blue-green family');
      if (hsl.s > 0.08) hues.add(Math.round(hsl.h * 20));
    }
    assert.ok(hues.size >= 3, 'blue, teal and pale glass are all present');

    const glassBox = bounds(outer);
    const bottom = (glassBox.min.y - GRADE) / METRE;
    const top = (glassBox.max.y - GRADE) / METRE;
    assert.ok(Math.abs(bottom) < 0.4, 'the glazing comes down to the plinth at plaza level');
    assert.ok(top > 24.9 && top < 25.4, `glazing stops below the crown at ${top} m`);
  });
});

test('brasilia: above the 25.25 m roof the 16 V-shaped crown windows continue up to about 28 m', () => {
  withModel((model) => {
    const windows = part(model, 'c08-crown-lancet-glazing');
    assert.equal(windows.userData.crownWindowCount, 16);
    const glass = standardMaterial(windows);
    assert.equal(glass.userData.pbrSurface, 'architecturalGlass');
    const box = bounds(windows);
    const bottom = (box.min.y - GRADE) / METRE;
    const top = (box.max.y - GRADE) / METRE;
    assert.ok(Math.abs(bottom - 25.25) < 0.15, `crown window starts at the 25.25 m roof rim, got ${bottom} m`);
    assert.ok(top > 27 && top < 29, `crown window stops under the tips at ${top} m`);

    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    assert.ok(box.max.y < bounds(columns).max.y - 0.1, 'the lantern stays below the pointed tips');
    assert.ok(box.max.x - box.min.x > 1.4, 'the crown windows wrap around the ring, not one face');
    assert.ok(box.max.x > CENTER_X + 0.4 && box.min.x < CENTER_X - 0.4, 'windows on the east and west side');
  });
});

test('brasilia: the 25.25 m roof slab is 20 cm thick and caps the 3.1 m oculus with a 4 cm spherical shell', () => {
  withModel((model) => {
    const rim = part(model, 'c08-top-oculus-rim-and-cover');
    const cap = part(model, 'c08-top-oculus-glazing');
    const glass = part(model, 'c06-separate-exterior-glazed-roof-gore-set');
    const rimBox = bounds(rim);
    const rimTop = (rimBox.max.y - GRADE) / METRE;
    const slabThickness = (rimBox.max.y - rimBox.min.y) / METRE;
    assert.ok(Math.abs(rimTop - 25.25) < 0.1, `roof slab top ${rimTop} m, not the 25.25 m source slab`);
    assert.ok(Math.abs(slabThickness - 0.20) < 0.02, `roof slab thickness ${slabThickness} m`);
    const [rimInner, rimOuter] = radialRange(rim);
    assert.ok(Math.abs(rimInner * 2 / METRE - 3.1) < 0.05, `central oculus diameter ${rimInner * 2 / METRE} m`);
    assert.ok(Math.abs(rimOuter * 2 / METRE - 15.312) < 0.05, 'the roof slab keeps its outer diameter');
    const glassTop = (bounds(glass).max.y - GRADE) / METRE;
    assert.ok(Math.abs(rimTop - glassTop) < 0.05, 'roof slab meets the raised glazing top');

    const p = positions(cap);
    let a = 0;
    let yMin = Infinity;
    let yMax = -Infinity;
    for (let i = 0; i < p.count; i++) {
      a = Math.max(a, Math.hypot(p.getX(i) - CENTER_X, p.getZ(i)));
      yMin = Math.min(yMin, p.getY(i));
      yMax = Math.max(yMax, p.getY(i));
    }
    assert.ok(Math.abs(a * 2 / METRE - 3.1) < 0.05, `spherical shell spans the 3.1 m oculus, got ${a * 2 / METRE} m`);
    assert.ok(Math.abs(yMin - rimBox.max.y) < 0.02, 'shell rim starts at the roof top');
    const rise = (yMax - yMin) / METRE;
    assert.ok(Math.abs(rise - (0.1985 + 0.04)) < 0.02, `spherical cap rise ${rise} m`);
    const sag = rise - 0.04;
    const innerRadius = (1.55 * 1.55 + sag * sag) / (2 * sag);
    assert.ok(Math.abs(innerRadius - 6.15) < 0.1, `shell inner radius ${innerRadius} m`);
    assert.equal(standardMaterial(cap).userData.pbrSurface, 'architecturalGlass');
    assert.equal(standardMaterial(rim).userData.pbrSurface, 'plaster');
  });
});

test('brasilia: the cross on the axis raises eight sunburst rays about 6 m above the 30 m tips', () => {
  withModel((model) => {
    const cross = part(model, 'c05-metal-cross-and-rays');
    assert.equal(cross.userData.rayCount, 8);
    const box = bounds(cross);
    const axis = (box.min.x + box.max.x) / 2;
    assert.ok(Math.abs(axis - CENTER_X) < 0.01, 'cross sits at the plan centre');
    const top = (box.max.y - GRADE) / METRE;
    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    const tip = (bounds(columns).max.y - GRADE) / METRE;
    assert.ok(top > 34 && top < 38, `cross top ${top} m`);
    assert.ok(top - tip > 4 && top - tip < 8, 'It projects between four and eight metres over the tips');
    assert.ok((box.max.x - box.min.x) / METRE > 5 && (box.max.x - box.min.x) / METRE < 10,
      'the cross arm reads clearly against the sky');
    assert.ok(box.min.y > bounds(part(model, 'c08-top-oculus-rim-and-cover')).min.y,
      'it rises from the roof, not from the ground');
  });
});

test('brasilia: the four Evangelist bronzes stand three left and one right, each about 3 m tall', () => {
  withModel((model) => {
    const figures = part(model, 'c11-four-evangelist-bronze-masses');
    const plinths = part(model, 'c11-evangelist-plinths');
    assert.equal(figures.userData.figureCount, 4);
    assert.equal(figures.userData.leftCount, 3);
    assert.equal(figures.userData.rightCount, 1);

    const p = positions(figures);
    let left = 0;
    let right = 0;
    for (let i = 0; i < p.count; i++) (p.getX(i) < CENTER_X ? left++ : right++);
    assert.equal(left, right * 3, 'three statues on the baptistery side, one on the tower side');

    const figureHeight = (bounds(figures).max.y - bounds(plinths).max.y) / METRE;
    assert.ok(figureHeight > 2.6 && figureHeight < 3.3, `bronze figure height ${figureHeight} m`);
    const bronze = standardMaterial(figures);
    assert.equal(bronze.userData.pbrSurface, 'bronze');
    assert.ok(bronze.metalness > 0.5 && bronze.color.r > bronze.color.b, 'dark warm bronze');
    assert.ok(plinths.userData.plinthCount === 4);
  });
});

test('brasilia: the 20 m campanile is a separate blade on the visitor right, pinched through the stem', () => {
  withModel((model) => {
    const blade = part(model, 'c09-campanario-concrete-blade');
    const hoods = part(model, 'c09-four-open-bell-hoods');
    const top = (Math.max(bounds(blade).max.y, bounds(hoods).max.y) - GRADE) / METRE;
    assert.ok(Math.abs(top - 20) < 0.7, `campanile top ${top} m`);
    assert.equal(blade.userData.towerHeightMetres, 20);

    const bladeBox = bounds(blade);
    assert.ok((bladeBox.min.x + bladeBox.max.x) / 2 > CENTER_X + 2, 'visitor-right bell tower');
    const [, bladeFar] = radialRange(blade);
    assert.ok(bladeFar > 3.4, 'detached from the cathedral shell');

    const p = positions(blade);
    const span = (low: number, high: number) => {
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < low || p.getY(i) > high) continue;
        min = Math.min(min, p.getX(i));
        max = Math.max(max, p.getX(i));
      }
      return max - min;
    };
    const foot = span(0.32, 0.45);
    const stem = span(0.9, 1.05);
    const head = span(1.5, 1.77);
    assert.ok(foot > stem * 3, `foot ${foot} must flare well beyond the pinched stem ${stem}`);
    assert.ok(head > stem * 2, 'the head widens again to carry the four bell hoods');
  });
});

test('brasilia: four bronze bells of four calibres hang in four open white hoods', () => {
  withModel((model) => {
    const hoods = part(model, 'c09-four-open-bell-hoods');
    const bells = part(model, 'c09-four-bronze-bells-and-clappers');
    assert.equal(hoods.userData.hoodCount, 4);
    assert.equal(bells.userData.bellCount, 4);
    const diameters = bells.userData.bellDiametersMetres as number[];
    assert.equal(diameters.length, 4);
    for (let i = 1; i < diameters.length; i++) assert.ok(diameters[i] > diameters[i - 1], 'the four bells have distinct sizes');
    assert.ok(diameters[0] > 0.8 && diameters[3] < 1.6, 'bell diameters are plausible for a 20 m campanile');
    assert.equal(new Set(bells.userData.bellNames as string[]).size, 4, 'four individually named bells');
    assert.equal(standardMaterial(bells).userData.pbrSurface, 'bronze');

    const hoodBox = bounds(hoods);
    const bellBox = bounds(bells);
    assert.ok(bellBox.max.x < hoodBox.max.x && bellBox.min.x > hoodBox.min.x,
      'the four bells stay within the width of the four hoods');
    assert.ok(bellBox.max.y > hoodBox.min.y && bellBox.min.y > hoodBox.min.y - 0.05,
      'bells hang inside the open hoods, clappers just below');
  });
});

test('brasilia: the oval baptistery lies to the left of the entrance, clear of the reflecting pool', () => {
  withModel((model) => {
    const baptistery = part(model, 'c10-baptistery-low-white-vault-and-rim');
    const box = bounds(baptistery);
    assert.equal(baptistery.userData.ovalDome, true);
    assert.ok((box.min.x + box.max.x) / 2 < CENTER_X - 1, 'baptistery on the visitor-left side');
    const aspect = (box.max.x - box.min.x) / (box.max.z - box.min.z);
    assert.ok(aspect > 1.2 && aspect < 1.75, `low oval plan aspect ${aspect}`);
    const height = (box.max.y - GRADE) / METRE;
    assert.ok(height > 2.5 && height < 5.5, `low baptistery vault ${height} m`);

    const water = part(model, 'c01-annular-water');
    const waterOuter = radialRange(water)[1];
    const p = positions(baptistery);
    let nearest = Infinity;
    for (let i = 0; i < p.count; i++) {
      nearest = Math.min(nearest, Math.hypot(p.getX(i) - CENTER_X, p.getZ(i)));
    }
    assert.ok(nearest > waterOuter + 0.03, `baptistery should clear the water ring: ${nearest} vs ${waterOuter}`);
  });
});

test('brasilia: the annular pool is about 12 m wide, sits below the plaza and is cut at the entry axis', () => {
  withModel((model) => {
    const water = part(model, 'c01-annular-water');
    const [inner, outer] = radialRange(water);
    const width = (outer - inner) / METRE;
    assert.ok(width > 10 && width < 13, `water ring width ${width} m`);
    assert.ok(bounds(water).max.y < GRADE - 0.02, 'water sits below the plaza');

    const p = positions(water);
    let closestToAxis = Infinity;
    for (let i = 0; i < p.count; i++) {
      const angle = Math.atan2(p.getZ(i), p.getX(i) - CENTER_X);
      const delta = Math.abs(Math.atan2(Math.sin(angle - Math.PI / 2), Math.cos(angle - Math.PI / 2)));
      closestToAxis = Math.min(closestToAxis, delta);
    }
    assert.ok(closestToAxis > 0.08, 'the ring opens for the entrance ramp');
    assert.ok(closestToAxis < 0.2, 'no wider than the ramp');

    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    const box = bounds(columns);
    const cp = positions(columns);
    let baseRadius = 0;
    for (let i = 0; i < cp.count; i++) {
      if (cp.getY(i) <= box.min.y + 0.01) baseRadius = Math.max(baseRadius, Math.hypot(cp.getX(i) - CENTER_X, cp.getZ(i)));
    }
    assert.ok(baseRadius < inner && baseRadius > inner - 0.08, 'the 60 m pillars stand just inside the pool rim');
  });
});

test('brasilia: the nave floor sits about 3 m below the plaza and the ramp falls continuously from grade to it', () => {
  withModel((model) => {
    const sunken = part(model, 'c12-sunken-nave-and-sloping-tread');
    const p = positions(sunken);
    let floor = -Infinity;
    for (let i = 0; i < p.count; i++) {
      if (Math.hypot(p.getX(i) - CENTER_X, p.getZ(i)) < 2.4 && p.getY(i) < 0.15) {
        floor = Math.max(floor, p.getY(i));
      }
    }
    const depth = (GRADE - floor) / METRE;
    assert.ok(depth > 2.5 && depth < 3.3, `sunken nave depth ${depth} m`);

    let topEdge = 0;
    let bottomEdge = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) > 4.2) topEdge = Math.max(topEdge, p.getY(i));
      if (p.getZ(i) > 2.0 && p.getZ(i) < 4.5) bottomEdge = Math.min(bottomEdge, p.getY(i));
    }
    assert.ok(Math.abs(topEdge - GRADE) < 0.02, 'ramp starts exactly at plaza grade');
    assert.ok(bottomEdge < floor + 0.02, 'ramp reaches the sunken floor');
    const sunkenBox = bounds(sunken);
    assert.ok(sunkenBox.max.z > 4.4, 'the approach extends out to the plaza');
    assert.ok(sunkenBox.min.y < floor, 'the floor is below plaza');
  });
});

test('brasilia: the entry is an open, pale-concrete sunken ramp with a low tunnel mouth, not a dark billboard-like canopy', () => {
  withModel((model) => {
    const passage = part(model, 'c12-passage-concrete-cheeks-and-coping-benches');
    const concrete = standardMaterial(passage);
    assert.ok(luminance(concrete.color) > 0.45, 'pale smooth concrete, not the old near-black masonry');
    assert.notEqual(concrete.userData.pbrSurface, 'masonry');
    const walls = bounds(passage);
    assert.ok((walls.max.y - GRADE) / METRE > 0.4 && (walls.max.y - GRADE) / METRE < 1.2,
      'the cantilevered coping benches are about waist height');

    const roof = part(model, 'c12-tunnel-roof-and-lintel');
    assert.ok((bounds(roof).max.y - GRADE) / METRE < 0.7, 'the tunnel lid is lowered near plaza grade');
    const lining = part(model, 'c12-tunnel-dark-lining');
    assert.ok(luminance(standardMaterial(lining).color) < 0.15, 'the tunnel interior is in deep shade');
    assert.ok(bounds(lining).max.y < GRADE + 0.03);

    // the old elevated black cover box is gone; every c12 part is at or near plaza level
    let offender = '';
    model.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      if (!object.name.startsWith(PREFIX + 'c12-')) return;
      if ((bounds(object).max.y - GRADE) / METRE > 1.2) offender = object.name;
    });
    assert.equal(offender, '', 'no tall dark box covers the sunken approach');
    assert.equal(model.root.getObjectByName(PREFIX + 'c12-passage-reveals-and-cover'), undefined,
      'the old dark reveal/cover batch has been replaced');

    const stair = part(model, 'c12-sunken-nave-and-sloping-tread');
    // the ramp is visibly open between the outer plaza edge and the tunnel headwall
    const tunnelFrontZ = bounds(roof).max.z;
    assert.ok(tunnelFrontZ < 3.55 && tunnelFrontZ > 3.2, 'tunnel headwall sits at the rim of the pool');
    assert.ok(bounds(stair).max.z > tunnelFrontZ + 0.8, 'the open ramp runs in front of the tunnel mouth');
  });
});

test('brasilia: painted white concrete, deep steel, bronze and blue glass remain distinct materials', () => {
  withModel((model) => {
    const columns = standardMaterial(part(model, 'c02-sixteen-triangular-concrete-pillars'));
    assert.equal(columns.userData.pbrSurface, 'plaster');
    assert.ok(luminance(columns.color) > 0.85, 'white-painted rib concrete');
    assert.ok(columns.roughness > 0.5 && columns.roughness < 0.8);
    assert.ok(columns.metalness < 0.1);

    const bronze = standardMaterial(part(model, 'c11-four-evangelist-bronze-masses'));
    assert.ok(bronze.metalness > 0.5 && bronze.roughness > 0.4 && bronze.roughness < 0.8);
    assert.ok(bronze.color.r > bronze.color.g && bronze.color.g > bronze.color.b);

    const steel = standardMaterial(part(model, 'c06-sash-and-secondary-steel-grid'));
    assert.equal(steel.userData.pbrSurface, 'wroughtIron');
    assert.ok(steel.metalness > 0.4);
    assert.ok(luminance(steel.color) < 0.3, 'dark mullions between the glass panes');

    const water = standardMaterial(part(model, 'c01-annular-water'));
    assert.equal(water.userData.pbrSurface, 'water');
    assert.ok(water.roughness < 0.4, 'still reflecting pool');
  });
});

test('brasilia: at night only the inner Peretti glass glows; the outer translucent shell stays unlit', () => {
  withModel((model) => {
    const outer = standardMaterial(part(model, 'c06-separate-exterior-glazed-roof-gore-set'));
    const inner = standardMaterial(part(model, 'c07-inner-coloured-panels-1'));
    model.applyNightGlow(0);
    const dayInner = inner.emissiveIntensity;
    assert.ok(dayInner < 0.2);
    assert.equal(outer.emissive.getHex(), 0, 'the outer skin has no emissive colour to begin with');
    model.applyNightGlow(1);
    assert.ok(inner.emissiveIntensity > 0.5, 'the stained glass lights up');
    assert.equal(outer.emissive.getHex(), 0, 'the outer roof skin does not self-light');
    model.applyNightGlow(0);
    assert.ok(inner.emissiveIntensity < 0.1);
    assert.ok(model.explodables.length > 12, 'layers remain separately exploded');
  });
});
