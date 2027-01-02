import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';
import { ND_UNIT } from '../notreDame';

const PREFIX = 'notre-dame:';
const toM = (world: number) => world / ND_UNIT;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('notre-dame');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const obj = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(obj, `missing mesh ${suffix}`);
  assert.ok(obj instanceof THREE.Mesh, `${suffix} must be a THREE.Mesh`);
  return obj;
}

function boxOf(obj: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(obj);
}

/** World-space bounds restricted to a vertex subset matching a predicate. */
function subsetBox(mesh: THREE.Mesh, keep: (p: THREE.Vector3) => boolean): THREE.Box3 {
  const pos = mesh.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  const out = new THREE.Box3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    if (keep(v)) out.expandByPoint(v);
  }
  return out;
}

test('巴黎圣母院总高 96 m、主体总长 ~127 m、平齐落地于 y=0', () => {
  withModel((model) => {
    const full = boxOf(model.root);
    const size = full.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toM(size.y) - 96.0) < 0.8, `height=${toM(size.y).toFixed(2)}m`);
    assert.ok(Math.abs(toM(size.z) - 127.0) < 3.5, `lengthZ=${toM(size.z).toFixed(2)}m`);
    // Transept spans 48 m (-24..+24 m); south sacristy projects cleanly on +X side
    const transept = boxOf(part(model, 'c04-transept-stone'));
    const tSize = transept.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toM(tSize.x) - 48.0) < 2.2, `transeptX=${toM(tSize.x).toFixed(2)}m`);
    assert.ok(full.min.y >= -0.02 && full.min.y <= 0.02, `minY=${full.min.y.toFixed(4)}`);
  });
});

test('西双塔平顶 69 m、北塔(-X)严格宽于南塔(+X)，北门(-X)独有三角山花且大廊贯通', () => {
  withModel((model) => {
    const westTrim = part(model, 'c02-west-facade-trim');
    const westStone = part(model, 'c02-west-facade-stone');
    const towerRoofs = boxOf(part(model, 'c02-west-tower-roofs'));
    // Flat-topped bell towers stop at ~69 m (parapet rail at 69.0 m)
    const northTowerTop = subsetBox(westTrim, (v) => v.x < -0.25 && v.y > 3.2);
    const southTowerTop = subsetBox(westTrim, (v) => v.x > 0.25 && v.y > 3.2);
    assert.ok(Math.abs(toM(northTowerTop.max.y) - 69.0) < 0.5, `northTop=${toM(northTowerTop.max.y).toFixed(2)}m`);
    assert.ok(Math.abs(toM(southTowerTop.max.y) - 69.0) < 0.5, `southTop=${toM(southTowerTop.max.y).toFixed(2)}m`);
    assert.ok(toM(towerRoofs.max.y) < 69.0, 'tower flat lead roofs sit below balustrade rail');

    // North tower (-X, left facing west) strictly wider than South tower (+X, right facing west)
    const northTowerBody = subsetBox(westStone, (v) => v.x < -0.25 && v.y > 2.3 && v.y < 3.35);
    const southTowerBody = subsetBox(westStone, (v) => v.x > 0.25 && v.y > 2.3 && v.y < 3.35);
    const northW = toM(northTowerBody.max.x - northTowerBody.min.x);
    const southW = toM(southTowerBody.max.x - southTowerBody.min.x);
    assert.ok(northW > southW + 0.4, `expected northW(${northW.toFixed(2)}m) > southW(${southW.toFixed(2)}m)`);

    // North portal (-X) unique steep triangular gable centered at x≈-14.15m (-0.7075u), base y=11.4m (0.57u), z>3.40u
    const northGable = subsetBox(westTrim, (v) => v.x > -0.96 && v.x < -0.45 && v.y > 0.55 && v.y < 0.88 && v.z > 3.40);
    const southPortalGableCheck = subsetBox(westTrim, (v) => v.x > 0.45 && v.x < 0.96 && v.y > 0.55 && v.y < 0.88 && v.z > 3.40);
    assert.ok(!northGable.isEmpty(), 'north portal gable must exist on -X side');
    assert.ok(southPortalGableCheck.isEmpty(), 'south portal (+X) must not carry a triangular gable');

    // Gallery of Kings & West Rose Window statues exist
    const westStatues = part(model, 'c02-west-statues');
    const kingsBand = subsetBox(westStatues, (v) => v.y > 0.9 && v.y < 1.2);
    const roseStatues = subsetBox(westStatues, (v) => v.y > 1.2 && v.y < 1.5);
    assert.ok(toM(kingsBand.max.x - kingsBand.min.x) > 38.0, 'Gallery of Kings spans entire west facade');
    assert.ok(!roseStatues.isEmpty(), '5 statues stand in front of West Rose Window');
  });
});

test('西玫瑰窗直径 ~9.70 m，南北耳堂玫瑰窗直径 ~13.10 m 且双面山花小圆窗存在', () => {
  withModel((model) => {
    const westGlass = part(model, 'c02-west-facade-glass');
    const westRose = subsetBox(westGlass, (v) => Math.abs(v.x) < 0.3 && v.y > 1.3 && v.y < 1.85);
    const westDia = toM(westRose.max.y - westRose.min.y);
    assert.ok(Math.abs(westDia - 9.7) < 0.35, `westRoseDia=${westDia.toFixed(2)}m`);

    const transGlass = part(model, 'c04-transept-glass');
    const northRose = subsetBox(transGlass, (v) => v.x < -1.0 && v.y > 1.0 && v.y < 1.72);
    const southRose = subsetBox(transGlass, (v) => v.x > 1.0 && v.y > 1.0 && v.y < 1.72);
    assert.ok(Math.abs(toM(northRose.max.y - northRose.min.y) - 13.1) < 0.45, 'north rose Ø13.1m');
    assert.ok(Math.abs(toM(southRose.max.y - southRose.min.y) - 13.1) < 0.45, 'south rose Ø13.1m');

    const northOculus = subsetBox(transGlass, (v) => v.x < -1.0 && v.y > 1.8);
    const southOculus = subsetBox(transGlass, (v) => v.x > 1.0 && v.y > 1.8);
    assert.ok(!northOculus.isEmpty(), 'north gable oculus window exists');
    assert.ok(!southOculus.isEmpty(), 'south gable oculus window exists');
  });
});

test('飞扶壁外墩落地、东端后殿十字 12 m、尖塔 16 尊暖棕锤揲铜像与镀金公鸡直抵 96 m', () => {
  withModel((model) => {
    const buttStone = boxOf(part(model, 'c05-buttresses-stone'));
    assert.ok(buttStone.min.y >= -0.02 && buttStone.min.y <= 0.02, 'flying buttress piers grounded at y=0');
    // Choir + chevet flyers extend past Z = -53 m (-2.65 u)
    assert.ok(toM(buttStone.min.z) < -52.5, `chevet flyer minZ=${toM(buttStone.min.z).toFixed(2)}m`);

    // East Chevet Cross rises ~12 m above the apse roof ridge
    const chevetCross = boxOf(part(model, 'c06-chevet-cross'));
    assert.ok(Math.abs(toM(chevetCross.max.y - chevetCross.min.y) - 12.0) < 0.6, 'chevet cross is 12m tall');

    // 16 hammered-copper statues: warm chocolate-brown metal (NOT green verdigris!)
    const bronzeMesh = part(model, 'c07-spire-16-bronze-statues');
    const bronzeMat = bronzeMesh.material as THREE.MeshStandardMaterial;
    assert.ok(bronzeMat.metalness > 0.55, 'statues must be metallic bronze/copper');
    assert.ok(
      bronzeMat.color.r > bronzeMat.color.g && bronzeMat.color.g >= bronzeMat.color.b,
      `expected warm chocolate-brown copper, got #${bronzeMat.color.getHexString()}`,
    );
    const rooster = boxOf(part(model, 'c07-spire-gilded-rooster'));
    assert.ok(Math.abs(toM(rooster.max.y) - 96.0) < 0.4, `rooster apex=${toM(rooster.max.y).toFixed(2)}m`);

    // South sacristy sits cleanly on +X side with independent explode vector
    const sacristy = part(model, 'c08-south-sacristy-stone');
    assert.ok(boxOf(sacristy).min.x > 0.95, 'south sacristy lies on +X (south) side');
    const explodable = model.explodables.find((e) => e.object === sacristy);
    assert.ok(explodable && explodable.explodeVec.x > 0.5, 'south sacristy detaches along +X when exploded');

    // Display modes & night glow toggle
    const roseMat = part(model, 'c02-west-facade-glass').material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const dayGlow = roseMat.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(roseMat.emissiveIntensity > dayGlow * 5, 'west rose stained glass glows at night');
    model.applyDisplayMode('maquette');
    model.applyDisplayMode('wireframe');
    model.applyDisplayMode('standard');
  });
});
