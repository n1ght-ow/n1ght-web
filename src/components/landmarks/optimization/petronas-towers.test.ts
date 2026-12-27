import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

const PREFIX = 'petronas-towers:';
const WORLD_PER_METRE = 8.22 / 451.9;
const toMetres = (world: number) => world / WORLD_PER_METRE;
type Vec = { x: number; y: number; z: number };

function withModel(run: (model: ReturnType<typeof buildArchitectureModel>) => void) {
  const model = buildArchitectureModel('petronas-towers');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: ReturnType<typeof buildArchitectureModel>, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return object;
}

/** World-space vertices in metres, so assertions read against study dimensions. */
function metres(mesh: THREE.Mesh): Vec[] {
  const attr = mesh.geometry.getAttribute('position');
  const matrix = mesh.matrixWorld;
  const vector = new THREE.Vector3();
  const points: Vec[] = [];
  for (let i = 0; i < attr.count; i++) {
    vector.fromBufferAttribute(attr, i).applyMatrix4(matrix);
    points.push({ x: toMetres(vector.x), y: toMetres(vector.y), z: toMetres(vector.z) });
  }
  return points;
}

function bounds(mesh: THREE.Mesh) {
  const box = new THREE.Box3().setFromObject(mesh);
  return { minY: toMetres(box.min.y), maxY: toMetres(box.max.y) };
}

function maxRadius(points: Vec[], cx: number, cz: number, filter: (point: Vec) => boolean = () => true) {
  let max = 0;
  for (const point of points) {
    if (!filter(point)) continue;
    max = Math.max(max, Math.hypot(point.x - cx, point.z - cz));
  }
  return max;
}

test('Petronas spire is a short seat flange then a slender shaft above the crown', () => {
  withModel((model) => {
    const mast = metres(part(model, 'c10-west-mast-and-spire-ball'));
    const axisX = mast.reduce((sum, point) => sum + point.x, 0) / mast.length;
    const seat = maxRadius(mast, axisX, 0, (point) => point.y >= 378.2 && point.y <= 378.5);
    assert.ok(Math.abs(seat - 3.87) < .1, `冠座处 3.87 m 基座半径应保留，实测 ${seat.toFixed(2)}`);

    // Real crown close-ups show the 16 m taper of the old model as a thin steel
    // shaft after a short flare. Sample bands up the shaft instead of trusting
    // the lathe profile table.
    const bands = [
      [378.5, 379], [379, 382], [382, 386], [386, 400], [400, 420], [420, 440],
    ] as const;
    const radii = bands.map(([lo, hi]) => maxRadius(mast, axisX, 0, (point) => point.y >= lo && point.y <= hi));
    assert.ok(radii[0] < 1.25, `379 m 处杆身半径应约 1.1 m，实测 ${radii[0].toFixed(2)}`);
    for (let i = 1; i < radii.length; i++) {
      assert.ok(radii[i] <= radii[i - 1] + .02, `杆身应向上收细：${radii[i - 1].toFixed(2)} → ${radii[i].toFixed(2)} m`);
    }
    assert.ok(radii[radii.length - 1] < .55, '440 m 附近杆身应细于 0.55 m 半径');
  });
});

test('Petronas crown carries terrace rails on its four lower star tiers and not the shallow fifth', () => {
  withModel((model) => {
    const glass = metres(part(model, 'c10-west-conical-glass'));
    const lattice = metres(part(model, 'c10-west-crown-lattice'));
    const levelSet = [...new Set(glass.map((point) => Math.round(point.y * 1000) / 1000))].sort((a, b) => a - b);
    assert.equal(levelSet.length, 10, '五级星形玻璃鼓的十个上下沿标高');
    const tierTop = [...levelSet.filter((_, index) => index % 2 === 0).slice(1), 378.4];
    for (let tier = 0; tier < 5; tier++) {
      const bottom = levelSet[tier * 2];
      const top = levelSet[tier * 2 + 1];
      const height = tierTop[tier] - bottom;
      const ring = glass.filter((point) => Math.abs(point.y - bottom) < .002);
      const cx = ring.reduce((sum, point) => sum + point.x, 0) / ring.length;
      const cz = ring.reduce((sum, point) => sum + point.z, 0) / ring.length;
      const glassTopRadius = maxRadius(glass, cx, cz, (point) => Math.abs(point.y - top) < .002);
      // The cap loft only has vertices at its ends, and the next tier's ribs sit
      // well inside this radius. Anything beyond glassTopRadius + .3 m in the
      // upper band is therefore the added post/handrail assembly (its top can
      // rise a little above the tier line on the shallower tiers).
      const outer = lattice.filter((point) =>
        point.y > top + height * .22
        && point.y < bottom + height + .2
        && Math.hypot(point.x - cx, point.z - cz) > glassTopRadius + .3);
      if (tier < 4) {
        assert.ok(outer.length > 200, `第 ${tier + 1} 级露台栏杆应有立柱与连续扶手（${outer.length} 顶点）`);
      } else {
        assert.equal(outer.length, 0, '最浅的第五级不设露台栏杆');
      }
    }
  });
});

test('Petronas bustle link is glazed with floor visor bands rather than a full-height steel slab', () => {
  withModel((model) => {
    const glass = part(model, 'c09-west-bustle-glass');
    const cap = part(model, 'c09-west-bustle-link-and-cap');
    const visor = part(model, 'c09-west-bustle-visor');
    const capBounds = bounds(cap);
    assert.ok(capBounds.minY > 187.2 && capBounds.minY < 187.7,
      `钢件只剩 187.45 m 以上的锥形顶帽，实测最低 ${capBounds.minY.toFixed(2)} m`);
    assert.ok(capBounds.maxY < 193.2, '顶帽应止于副塔顶附近，不能是通高钢块');
    assert.equal(glass.material, part(model, 'c06-west-vision-1').material,
      '连接颈应与塔身同为玻璃幕墙材质');

    const capPoints = metres(cap);
    const axisX = capPoints.reduce((sum, point) => sum + point.x, 0) / capPoints.length;
    const axisZ = capPoints.reduce((sum, point) => sum + point.z, 0) / capPoints.length;
    const visorPoints = metres(visor);
    const glassPoints = metres(glass);
    const visorBeyond = visorPoints.filter((point) => Math.hypot(point.x - axisX, point.z - axisZ) > 13);
    const glassBeyond = glassPoints.filter((point) => Math.hypot(point.x - axisX, point.z - axisZ) > 13);
    assert.ok(visorBeyond.length > 44 * 6,
      `44 层横带应越过副塔圆壁伸入连接颈（${visorBeyond.length} 顶点在 13 m 外）`);
    assert.ok(glassBeyond.length >= 8,
      `玻璃外壳应占到圆筒外的连接颈范围（${glassBeyond.length} 顶点在 13 m 外）`);
  });
});

test('Petronas bridge ends have framed steel portals inside the documented 5.29 × 9.45 m envelope', () => {
  withModel((model) => {
    const frame = part(model, 'c08-bridge-two-decks-and-frame');
    const box = new THREE.Box3().setFromObject(frame);
    const span = toMetres(box.max.x - box.min.x);
    const width = toMetres(box.max.z - box.min.z);
    const height = toMetres(box.max.y) - 170;
    assert.ok(Math.abs(span - 58.44) < .3, `桥跨不应被门框放大，实测 ${span.toFixed(2)} m`);
    assert.ok(width <= 5.6, `桥宽应仍在 5.29 m 量级，实测 ${width.toFixed(2)} m`);
    assert.ok(height <= 9.6 && height >= 9.4, `桥高应仍在 9.45 m 量级，实测 ${height.toFixed(2)} m`);

    const points = metres(frame);
    // Between the top window head (179.14 m) and the slab top (179.55 m) the
    // only full-width steel is the new end portal head; the old model had glass
    // and mullions but no transverse head here.
    const head = points.filter((point) => point.y >= 179.2 && point.y <= 179.45 && Math.abs(point.x) > 28.8);
    const headZ = Math.max(...head.map((point) => Math.abs(point.z)));
    assert.ok(head.length > 0, '桥端顶部应存在门框横梁');
    assert.ok(headZ > 2.7, `门框横梁应包住 2.645 m 玻璃面，实测半宽 ${headZ.toFixed(2)} m`);
    assert.ok(headZ < width / 2 + .02, '门框横梁不应超出桥体最大外包');
  });
});
