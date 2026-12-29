import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// Reality anchors: the Danube-side 2025 photograph (long elevation), the
// independent Kossuth Square 2025 photograph (east portal) and the crops in
// artifacts/landmarks/local/detail-batch-20261218/hungarian-parliament/.
const PREFIX = 'hungarian-parliament:';

type ParliamentModel = ReturnType<typeof buildArchitectureModel>;

function withParliament(run: (root: THREE.Group, model: ParliamentModel) => void) {
  const model = buildArchitectureModel('hungarian-parliament');
  try {
    model.root.updateMatrixWorld(true);
    run(model.root, model);
  } finally {
    model.dispose();
  }
}

function named(root: THREE.Object3D, id: string): THREE.Mesh {
  const object = root.getObjectByName(PREFIX + id);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${id}`);
  return object;
}

function boundsOf(mesh: THREE.Mesh) {
  return new THREE.Box3().setFromObject(mesh);
}

function positions(mesh: THREE.Mesh) {
  const attribute = mesh.geometry.getAttribute('position');
  assert.ok(attribute, `mesh ${mesh.name} has no position attribute`);
  return attribute as THREE.BufferAttribute;
}

function standardMaterial(mesh: THREE.Mesh) {
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial, `mesh ${mesh.name} is not standard`);
  return mesh.material;
}

function angularSectors(mesh: THREE.Mesh, sectorCount = 16) {
  const pos = positions(mesh);
  const occupied = new Set<number>();
  for (let i = 0; i < pos.count; i++) {
    const angle = Math.atan2(pos.getX(i), pos.getZ(i));
    const wrapped = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    occupied.add(Math.floor(wrapped / (Math.PI * 2 / sectorCount)));
  }
  return occupied.size;
}

function hslOf(mesh: THREE.Mesh) {
  return standardMaterial(mesh).color.getHSL({ h: 0, s: 0, l: 0 });
}

function hitsEastPortalFrame(root: THREE.Group, x: number, y: number) {
  const portals = named(root, 'c04-three-east-portal-reveals');
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, -6), new THREE.Vector3(0, 0, 1));
  return ray.intersectObject(portals, false).length > 0;
}

test('多瑙河长立面沿 X 轴展开 268 m，+Z 朝河、-Z 朝科苏特广场', () => {
  withParliament((root) => {
    const envelope = boundsOf(named(root, 'c02-four-storey-envelope-and-courtyard-outline'));
    assert.ok(Math.abs((envelope.max.x - envelope.min.x) * 26 - 268) < .15);
    assert.ok(Math.abs(envelope.max.x + envelope.min.x) < .02, '长轴以原点对称');

    const loggia = boundsOf(named(root, 'c03-riverside-great-loggia'));
    const portals = boundsOf(named(root, 'c04-three-east-portal-reveals'));
    assert.ok(loggia.max.z > 1.42 && loggia.min.z > 1.0, '河岸大殿敞廊位于 +Z');
    assert.ok(portals.max.z < -2.9 && portals.min.z < -3.2, '科苏特广场三门位于 -Z');
  });
});

test('96 m 总高落在穹顶尖饰上，穹脚标高约 62 m，穹顶位于长轴中央', () => {
  withParliament((root) => {
    const total = new THREE.Box3().setFromObject(root);
    assert.ok(total.max.y * 26 > 95.95 && total.max.y * 26 < 96.05);

    const cupola = named(root, 'c06-russet-ribbed-cupola');
    const cupolaBounds = boundsOf(cupola);
    assert.ok(Math.abs((cupolaBounds.max.x + cupolaBounds.min.x) / 2) < .01);
    assert.ok(Math.abs((cupolaBounds.max.z + cupolaBounds.min.z) / 2) < .01);
    assert.ok(cupolaBounds.min.y * 26 > 59 && cupolaBounds.min.y * 26 < 65, '穹脚约 62 m');

    const lantern = boundsOf(named(root, 'c06-copper-ribs-lantern-and-spire'));
    assert.ok(Math.abs((lantern.max.x + lantern.min.x) / 2) < .01);
    assert.ok(lantern.max.y * 26 > 95.9, '尖顶仍落在总高口径内');
  });
});

test('十座露天的巴洛克式庭院：屋面在十个中心全部通透，左右五对镜像', () => {
  withParliament((root) => {
    const deck = named(root, 'c05-c08-roof-deck-with-courtyard-openings');
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const courts: Array<[number, number, number, number]> = [
      [3.67, .205, .91, .93],
      [2.48, .63, .44, .25],
      [2.48, -.515, .44, .23],
      [1.39, -.209, .45, .57],
      [.611, -1.59, .40, 1.11],
    ];
    let openCourts = 0;
    for (const [cx, cz, w] of courts) {
      for (const sign of [-1, 1]) {
        ray.set(new THREE.Vector3(sign * cx, 3, cz), down);
        assert.equal(ray.intersectObject(deck, false).length, 0, `院子 ${sign * cx},${cz} 仍是实心屋面`);
        ray.set(new THREE.Vector3(sign * (cx + w / 2 + .06), 3, cz), down);
        assert.ok(ray.intersectObject(deck, false).length > 0, '院墙之外的屋面板应仍然连续');
        openCourts++;
      }
    }
    assert.equal(openCourts, 10);
  });
});

test('河岸中央大殿七跨圆拱大敞廊：每跨双联尖窗加玫瑰圆窗，带四组转角回廊', () => {
  withParliament((root) => {
    const loggia = named(root, 'c03-riverside-great-loggia');
    assert.equal(loggia.userData.riverFacingBays, 7);
    assert.equal(loggia.userData.greatLoggiaBays, 11);
    assert.equal(loggia.userData.twinLightsPerBay, 2);
    assert.equal(loggia.userData.roseOculiPerBay, 1);
    assert.equal(loggia.userData.roundArches, true);
    assert.ok(positions(loggia).count > 12000);

    const bounds = boundsOf(loggia);
    assert.ok(bounds.min.y > 1.0 && bounds.max.y < 1.42);
    assert.ok(bounds.max.x > .95 && bounds.max.x < 1.1);
    assert.ok(bounds.max.z > 1.42);

    const glass = named(root, 'c09-riverside-great-loggia-glazing');
    assert.ok(positions(glass).count > 5000);
    assert.ok(boundsOf(glass).max.y < 1.35);
  });
});

test('大殿之上七座带玫瑰圆洞的山花，连同长立面两翼共十九座山花', () => {
  withParliament((root) => {
    const gables = named(root, 'c08-roof-gablets-rosettes-and-parapet-statues');
    assert.equal(gables.userData.riverFrontCentralGables, 7);
    assert.equal(gables.userData.rosetteGables, 19);
    assert.equal(gables.userData.parapetStatues, 38);
    assert.ok(boundsOf(gables).max.y > 1.72, '新山花尖饰抬升了河岸天际线');

    const ray = new THREE.Raycaster();
    const back = new THREE.Vector3(0, 0, -1);
    for (let i = 0; i < 7; i++) {
      const x = -.965 + (i + .5) * (1.93 / 7);
      ray.set(new THREE.Vector3(x, 1.477, 5), back);
      const throughRose = ray.intersectObject(gables, false);
      assert.ok(throughRose.length > 0 && throughRose[0].point.z < 1.46, `第 ${i + 1} 座山花的玫瑰应是真洞`);
      ray.set(new THREE.Vector3(x + .065, 1.44, 5), back);
      const throughStone = ray.intersectObject(gables, false);
      assert.ok(throughStone.length > 0 && throughStone[0].point.z > 1.47, '玫瑰两侧仍是实心石面');
    }
  });
});

test('十六边鼓座第二层：十六扇嵌在方形石框里的玫瑰窗，按 22.5° 均匀环绕', () => {
  withParliament((root) => {
    const roses = named(root, 'c06-drum-rose-windows');
    assert.equal(roses.userData.roseWindows, 16);
    assert.equal(angularSectors(roses, 16), 16);
    const bounds = boundsOf(roses);
    assert.ok(bounds.min.y > 2.05 && bounds.max.y < 2.23);
    assert.ok(bounds.max.x - bounds.min.x > 1.2);
    const pos = positions(roses);
    for (let i = 0; i < pos.count; i++) {
      const radius = Math.hypot(pos.getX(i), pos.getZ(i));
      assert.ok(radius > .5 && radius < .7, '玫瑰窗贴在鼓座外圈');
    }
    const glass = named(root, 'c09-drum-rose-glazing');
    assert.ok(positions(glass).count > 3000);
  });
});

test('鼓座檐口下的透雕小拱廊：十六边每边四个尖拱孔，共 64 孔', () => {
  withParliament((root) => {
    const arcade = named(root, 'c06-drum-crown-arcade');
    assert.equal(arcade.userData.bays, 16);
    assert.equal(arcade.userData.openingsPerBay, 4);
    assert.equal(arcade.userData.openings, 64);
    assert.equal(angularSectors(arcade, 16), 16);
    const bounds = boundsOf(arcade);
    assert.ok(bounds.min.y > 2.2 && bounds.max.y < 2.36);
    assert.ok(positions(arcade).count > 12000);
    assert.ok(positions(named(root, 'c09-drum-crown-arcade-glazing')).count > 10000);
  });
});

test('红褐穹面被十六道深色金属肋收束，肋上附有石叶状卷饰', () => {
  withParliament((root) => {
    const ribs = named(root, 'c06-cupola-copper-ribs');
    const cupola = named(root, 'c06-russet-ribbed-cupola');
    assert.equal(ribs.userData.ribs, 16);
    assert.equal(ribs.userData.crockets, 96);
    assert.equal(angularSectors(ribs, 16), 16);
    assert.ok(positions(ribs).count > 5000);
    assert.ok(boundsOf(ribs).max.y > 3.1);

    const ribHsl = hslOf(ribs);
    const cupolaHsl = hslOf(cupola);
    assert.ok(ribHsl.l < cupolaHsl.l * .6, '肋条应明显比穹面更深');
    assert.ok(standardMaterial(ribs).metalness > standardMaterial(cupola).metalness, '肋条是铜铁件');
  });
});

test('穹脚十六枚小尖饰正落在十六道肋的起点，沿 16 边环列', () => {
  withParliament((root) => {
    const piers = named(root, 'c06-dome-base-pinnacles');
    const ribs = named(root, 'c06-cupola-copper-ribs');
    assert.equal(piers.userData.pinnacles, 16);
    assert.equal(angularSectors(piers, 16), 16);
    assert.equal(angularSectors(ribs, 16), 16);
    const bounds = boundsOf(piers);
    assert.ok(bounds.min.y > 2.35 && bounds.max.y < 2.5);
    assert.ok(bounds.max.x < .7, '尖饰坐在穹脚而不是向外飘离');
  });
});

test('屋面读作深灰褐板岩，与仍带红褐色的穹顶明确区分', () => {
  withParliament((root) => {
    const roofs = named(root, 'c05-c08-assemblies-and-hipped-roof-sections');
    const cupola = named(root, 'c06-russet-ribbed-cupola');
    const roofHsl = hslOf(roofs);
    const cupolaHsl = hslOf(cupola);
    assert.ok(roofHsl.s < .25, `板岩屋面不应是鲜红：s=${roofHsl.s}`);
    assert.ok(cupolaHsl.s > .3, '穹面保留红褐色');
    assert.ok(cupolaHsl.s > roofHsl.s * 2);
    assert.ok(roofHsl.l < cupolaHsl.l);
  });
});

test('一圈针尖小塔全部带齿状石卷饰，共 24 根尖塔', () => {
  withParliament((root) => {
    const crockets = named(root, 'c08-spire-crockets');
    const towers = named(root, 'c03-c08-piers-turrets-and-roof-eaves');
    assert.equal(crockets.userData.spires, 24);
    assert.equal(crockets.userData.crocketsPerSpire, 16);
    assert.ok(positions(crockets).count > 10000);
    const bounds = boundsOf(crockets);
    assert.ok(bounds.min.y > 1.4 && bounds.max.y > 2.8);
    assert.ok(bounds.max.y < boundsOf(towers).max.y, '卷饰不能超过塔尖本身');
  });
});

test('科苏特广场主入口保留三座尖拱券门，中间一券更宽更高', () => {
  withParliament((root) => {
    const portals = boundsOf(named(root, 'c04-three-east-portal-reveals'));
    assert.ok(portals.min.x < -.8 && portals.max.x > .8);
    assert.equal(hitsEastPortalFrame(root, -.366, .5), false);
    assert.equal(hitsEastPortalFrame(root, 0, .5), false);
    assert.equal(hitsEastPortalFrame(root, .366, .5), false);
    assert.equal(hitsEastPortalFrame(root, -.18, .5), true, '两券之间应有石墩');
    assert.equal(hitsEastPortalFrame(root, .18, .5), true);
    assert.equal(hitsEastPortalFrame(root, 0, .84), false, '中券更高');
    assert.equal(hitsEastPortalFrame(root, -.366, .84), true, '侧券在此高度已收拱');
    assert.equal(hitsEastPortalFrame(root, .366, .84), true);
    assert.ok(positions(named(root, 'c04-east-wrought-iron-gates')).count > 1200);
    assert.ok(positions(named(root, 'c04-east-upper-inset-glazing')).count > 500);
  });
});

test('东入口宽阶前一对铜狮左右对称，铜色不同于两种石灰岩', () => {
  withParliament((root) => {
    const lions = named(root, 'c10-c12-east-lion-silhouettes');
    const stair = named(root, 'c04-c12-east-grand-stair-and-plinths');
    const b = boundsOf(lions);
    assert.ok(Math.abs(b.max.x + b.min.x) < .02, '双狮关于长轴对称');
    assert.ok(b.max.x > .75 && b.min.x < -.75);
    assert.ok(b.min.z < -3.3, '双狮在门线之前的阶前');
    assert.ok(b.min.y > boundsOf(stair).min.y);
    const bronze = standardMaterial(lions);
    assert.ok(bronze.metalness > .3, '铜狮应为金属');
    assert.ok(bronze.metalness > standardMaterial(stair).metalness);
  });
});

test('上层大窗窗台下的宝瓶石栏杆连续贯穿两面长立面', () => {
  withParliament((root) => {
    const rails = named(root, 'c03-upper-window-balustrades');
    const bounds = boundsOf(rails);
    assert.ok(positions(rails).count > 20000);
    assert.ok(bounds.max.x - bounds.min.x > 10);
    assert.ok(bounds.max.z > 1.4 && bounds.min.z < -3, '河岸与广场两面的栏杆都在');
    assert.ok(bounds.min.y > .9 && bounds.max.y < 1.1);
  });
});

test('上层窗台下的五边盾徽沿两面临河/广场立面铺开', () => {
  withParliament((root) => {
    const shields = named(root, 'c10-facade-spandrel-shields');
    const bounds = boundsOf(shields);
    assert.ok(positions(shields).count > 7000);
    assert.ok(bounds.max.z > 1.4 && bounds.min.z < -3);
    assert.ok(bounds.max.x > 5 && bounds.min.x < -5);
    assert.ok(bounds.min.y > .8 && bounds.max.y < 1.02);
  });
});

test('低层多瑙河长廊仍是真开敞柱列与券肋，而非实心墙', () => {
  withParliament((root) => {
    const gallery = named(root, 'c03-riverside-open-loggia-columns-and-vault-ribs');
    assert.ok(positions(gallery).count > 12000);
    const bounds = boundsOf(gallery);
    assert.ok(bounds.max.x - bounds.min.x > 7);
    assert.ok(bounds.min.y > .55 && bounds.max.y < 1.0);
    assert.ok(bounds.max.z > .9, '位于河岸 +Z 低层');
  });
});

test('十六边鼓座保留十六扇深藏的石框尖窗（低层窗洞）', () => {
  withParliament((root) => {
    const drum = named(root, 'c06-sixteen-sided-open-drum');
    const glass = named(root, 'c06-drum-recessed-lancet-glass');
    assert.ok(positions(drum).count > 11000);
    assert.equal(angularSectors(glass, 16), 16);
    const bounds = boundsOf(glass);
    assert.ok(bounds.min.y > 1.7 && bounds.max.y < 2.1);
    assert.ok(positions(glass).count > 2500);
  });
});

test('夜景窗玻璃发光、白模/线框/实体显示与五层拆解向量均可用', () => {
  withParliament((root, model) => {
    const glass = standardMaterial(named(root, 'c09-inset-glazing'));
    model.applyNightGlow(0);
    const dayGlow = glass.emissiveIntensity;
    assert.ok(dayGlow < .1);
    model.applyNightGlow(1);
    assert.ok(glass.emissiveIntensity > .5 && glass.emissiveIntensity > dayGlow);
    assert.ok(glass.emissive.getHex() > 0);
    model.applyNightGlow(0);
    assert.ok(glass.emissiveIntensity < .1);

    const wall = named(root, 'c02-four-storey-envelope-and-courtyard-outline');
    const standard = wall.material;
    model.applyDisplayMode('maquette');
    assert.notEqual(wall.material, standard);
    model.applyDisplayMode('wireframe');
    assert.notEqual(wall.material, standard);
    model.applyDisplayMode('standard');
    assert.equal(wall.material, standard);

    const layers = new Set(model.explodables.map((part) => part.explodeVec.y.toFixed(2)));
    assert.ok(layers.size >= 4, '台地/结构/立面/屋顶/穹顶分层保留');
  });
});

test('东入口中央山花国徽两侧有两尊石雕天使', () => {
  withParliament((root) => {
    const relief = named(root, 'c10-east-pediment-heraldic-relief');
    assert.equal(relief.userData.angels, 2);

    const p = positions(relief);
    assert.ok(p.count > 250, '48-vertex shield plus two angel clusters');
    let left = 0, right = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 1.42 && y < 1.60 && z < -3.23) {
        if (x < -0.075) left++;
        if (x > 0.075) right++;
      }
    }
    assert.ok(left >= 24 && right >= 24, 'two angel clusters flank the coat of arms');
    assert.ok(Math.abs(left - right) <= Math.max(4, (left + right) * .1), 'left/right angel clusters balanced');

    const bounds = boundsOf(relief);
    assert.ok(bounds.min.x < -0.085 && bounds.max.x > 0.085, 'relief extends past the ±0.067 shield');
    assert.ok(Math.abs(bounds.min.x + bounds.max.x) < 0.01, 'two angels mirror across the long axis');
    assert.ok(bounds.min.y > 1.42 && bounds.max.y < 1.60, 'angels stay in the crown-gable band');
    assert.ok(bounds.min.z > -3.28 && bounds.max.z < -3.23, 'relief stays attached to the east gable front');

    const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.48, -6), new THREE.Vector3(0, 0, 1));
    const shieldHit = ray.intersectObject(relief, false)[0];
    assert.ok(shieldHit && Math.abs(shieldHit.point.z + 3.262) < .01, 'shield stays centred');
    assert.equal(standardMaterial(relief).userData.pbrSurface, 'sandstone');
    assert.equal(named(root, 'c08-roof-gablets-rosettes-and-parapet-statues').userData.parapetStatues, 38);
  });
});
