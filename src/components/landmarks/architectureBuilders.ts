import * as THREE from 'three';
import type { LandmarkId } from '../../data/landmarks';

export type MaterialDisplayMode = 'standard' | 'maquette' | 'wireframe';
export type LightingMood = 'day' | 'golden' | 'night';

export type ArchLayer = 'foundation' | 'structure' | 'facade' | 'crown';

export interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeVec: THREE.Vector3;
}

export interface BuiltArchitecture {
  root: THREE.Group;
  explodables: ExplodablePart[];
  applyDisplayMode: (mode: MaterialDisplayMode) => void;
  applyNightGlow: (intensity: number) => void;
  dispose: () => void;
}

interface TrackedMat {
  mesh: THREE.Mesh;
  standardMat: THREE.Material;
  maquetteMat: THREE.Material;
  wireMat: THREE.Material;
}

class ArchitectureBuilderContext {
  readonly root = new THREE.Group();
  readonly explodables: ExplodablePart[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly tracked: TrackedMat[] = [];
  private readonly nightEmissiveMats: Array<{
    mat: THREE.MeshStandardMaterial;
    nightColor: THREE.Color;
    dayIntensity: number;
    nightIntensity: number;
  }> = [];

  readonly maquettePrimary: THREE.MeshStandardMaterial;
  readonly maquetteAccent: THREE.MeshStandardMaterial;
  readonly maquetteDark: THREE.MeshStandardMaterial;
  readonly wirePrimary: THREE.MeshBasicMaterial;
  readonly wireAccent: THREE.MeshBasicMaterial;

  constructor() {
    this.maquettePrimary = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xeae5da,
        roughness: 0.74,
        metalness: 0.05,
      }),
    );
    this.maquetteAccent = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a853,
        roughness: 0.28,
        metalness: 0.85,
      }),
    );
    this.maquetteDark = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x3a3f4a,
        roughness: 0.65,
        metalness: 0.2,
      }),
    );
    this.wirePrimary = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0xd4a853,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.wireAccent = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0x8cc2f0,
        wireframe: true,
        transparent: true,
        opacity: 0.82,
      }),
    );
  }

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  registerNightGlow(
    mat: THREE.MeshStandardMaterial,
    nightHex: number,
    nightIntensity = 1.4,
    dayIntensity = 0.08,
  ): THREE.MeshStandardMaterial {
    this.nightEmissiveMats.push({
      mat,
      nightColor: new THREE.Color(nightHex),
      dayIntensity,
      nightIntensity,
    });
    return mat;
  }

  addPart(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    options: {
      parent?: THREE.Object3D;
      pos?: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
      layer?: ArchLayer;
      explode?: [number, number, number];
      maquetteRole?: 'primary' | 'accent' | 'dark';
      wireRole?: 'primary' | 'accent';
      castShadow?: boolean;
      receiveShadow?: boolean;
    } = {},
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    if (options.pos) mesh.position.set(...options.pos);
    if (options.rot) mesh.rotation.set(...options.rot);
    if (options.scale) mesh.scale.set(...options.scale);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;

    const parent = options.parent ?? this.root;
    parent.add(mesh);

    const maquetteMat =
      options.maquetteRole === 'accent'
        ? this.maquetteAccent
        : options.maquetteRole === 'dark'
          ? this.maquetteDark
          : this.maquettePrimary;
    const wireMat =
      options.wireRole === 'accent' ? this.wireAccent : this.wirePrimary;

    this.tracked.push({
      mesh,
      standardMat: material,
      maquetteMat,
      wireMat,
    });

    const layer = options.layer ?? 'structure';
    const defaultExplode: [number, number, number] =
      options.explode ??
      (layer === 'foundation'
        ? [0, -0.35, 0]
        : layer === 'structure'
          ? [0, 0.35, 0]
          : layer === 'facade'
            ? [0, 0.9, 0]
            : [0, 1.85, 0]);

    this.explodables.push({
      object: mesh,
      basePos: mesh.position.clone(),
      explodeVec: new THREE.Vector3(...defaultExplode),
    });

    return mesh;
  }

  registerExplodableGroup(
    group: THREE.Object3D,
    explodeVec: [number, number, number],
  ) {
    this.explodables.push({
      object: group,
      basePos: group.position.clone(),
      explodeVec: new THREE.Vector3(...explodeVec),
    });
  }

  addMuseumPlinth(radius = 4.4) {
    const plinthStone = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x171a21,
        roughness: 0.72,
        metalness: 0.22,
      }),
    );
    const brassMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a853,
        roughness: 0.24,
        metalness: 0.88,
      }),
    );

    // Main cylindrical architectural exhibition plinth (top sits at y = 0)
    const plinth = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(radius, radius + 0.28, 0.26, 64)),
      plinthStone,
    );
    plinth.position.y = -0.13;
    plinth.receiveShadow = true;
    this.root.add(plinth);

    const rim = new THREE.Mesh(
      this.geo(new THREE.TorusGeometry(radius, 0.022, 12, 80)),
      brassMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.005;
    this.root.add(rim);

    // Subtle compass graduation ticks around plinth perimeter
    const tickGeo = this.geo(new THREE.BoxGeometry(0.022, 0.012, 0.14));
    const tickCount = 36;
    const ticks = new THREE.InstancedMesh(tickGeo, brassMat, tickCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 9 === 0;
      dummy.position.set(
        Math.cos(a) * (radius - 0.18),
        0.004,
        Math.sin(a) * (radius - 0.18),
      );
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(major ? 1.8 : 0.85, 1, major ? 1.65 : 0.75);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    ticks.computeBoundingSphere();
    this.root.add(ticks);
  }

  finalize(): BuiltArchitecture {
    return {
      root: this.root,
      explodables: this.explodables,
      applyDisplayMode: (mode: MaterialDisplayMode) => {
        for (const item of this.tracked) {
          item.mesh.material =
            mode === 'maquette'
              ? item.maquetteMat
              : mode === 'wireframe'
                ? item.wireMat
                : item.standardMat;
        }
      },
      applyNightGlow: (t: number) => {
        for (const entry of this.nightEmissiveMats) {
          entry.mat.emissive.copy(entry.nightColor);
          entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
            entry.dayIntensity,
            entry.nightIntensity,
            t,
          );
        }
      },
      dispose: () => {
        for (const g of this.geos) g.dispose();
        for (const m of this.mats) m.dispose();
      },
    };
  }
}

/* ============================================================================
 * 01. TEMPLE OF HEAVEN (天坛祈年殿)
 * ============================================================================ */
function buildTempleOfHeaven(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.5);

  const marbleMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.72, metalness: 0.04 }),
  );
  const marbleTrimMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xbcb3a3, roughness: 0.78, metalness: 0.06 }),
  );
  const crimsonMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x9c2824, roughness: 0.45, metalness: 0.14 }),
  );
  const blueTileMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b4682,
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
    }),
  );
  const goldMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0xdfb14c,
        roughness: 0.2,
        metalness: 0.9,
      }),
    ),
    0xf5c85c,
    0.8,
    0.05,
  );
  const warmGlowMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0x4b2416,
        roughness: 0.5,
        metalness: 0.1,
      }),
    ),
    0xffb95a,
    1.6,
    0.05,
  );

  // Three-tiered circular white marble altar (祈谷坛)
  const tiers = [
    { r: 3.65, h: 0.34, y: 0.17 },
    { r: 3.12, h: 0.34, y: 0.51 },
    { r: 2.58, h: 0.34, y: 0.85 },
  ];
  const postGeo = ctx.geo(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 8));
  tiers.forEach((tier, idx) => {
    ctx.addPart(
      ctx.geo(new THREE.CylinderGeometry(tier.r, tier.r + 0.08, tier.h, 48)),
      idx % 2 === 0 ? marbleMat : marbleTrimMat,
      { pos: [0, tier.y, 0], layer: 'foundation', explode: [0, -0.35 + idx * 0.12, 0] },
    );
    // Balustrade rail ring
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(tier.r - 0.06, 0.035, 8, 48)),
      marbleTrimMat,
      {
        pos: [0, tier.y + tier.h * 0.5 + 0.16, 0],
        rot: [Math.PI / 2, 0, 0],
        layer: 'foundation',
        explode: [0, -0.2 + idx * 0.14, 0],
      },
    );
    // Radial marble balustrade posts
    const postCount = 24 - idx * 4;
    for (let i = 0; i < postCount; i++) {
      const a = (i / postCount) * Math.PI * 2;
      if (Math.abs(Math.sin(a * 2)) < 0.12) continue; // leave opening for 4 cardinal stairs
      ctx.addPart(postGeo, marbleMat, {
        pos: [
          Math.cos(a) * (tier.r - 0.06),
          tier.y + tier.h * 0.5 + 0.12,
          Math.sin(a) * (tier.r - 0.06),
        ],
        layer: 'foundation',
        explode: [0, -0.2 + idx * 0.14, 0],
      });
    }
  });

  // Four cardinal ceremonial marble stairways
  const stairGeo = ctx.geo(new THREE.BoxGeometry(0.68, 0.98, 1.38));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.addPart(stairGeo, marbleMat, {
      pos: [Math.cos(a) * 3.15, 0.49, Math.sin(a) * 3.15],
      rot: [0, -a + Math.PI / 2, 0],
      layer: 'foundation',
      explode: [Math.cos(a) * 0.55, -0.25, Math.sin(a) * 0.55],
    });
  }

  // Main Crimson Colonnade Hall (inner drum + 16 perimeter columns)
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.62, 1.66, 1.32, 32)),
    warmGlowMat,
    { pos: [0, 1.68, 0], layer: 'structure', explode: [0, 0.35, 0], maquetteRole: 'dark' },
  );
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.94, 1.94, 0.16, 32)),
    goldMat,
    { pos: [0, 2.28, 0], layer: 'facade', explode: [0, 0.72, 0], maquetteRole: 'accent' },
  );

  const colGeo = ctx.geo(new THREE.CylinderGeometry(0.065, 0.072, 1.32, 12));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.addPart(colGeo, crimsonMat, {
      pos: [Math.cos(a) * 1.88, 1.68, Math.sin(a) * 1.88],
      layer: 'structure',
      explode: [Math.cos(a) * 0.42, 0.45, Math.sin(a) * 0.42],
    });
  }

  // Triple-eaved curved deep cobalt-blue glazed roofs (LatheGeometry)
  const makeCurvedRoof = (
    rBottom: number,
    rTop: number,
    height: number,
    yBase: number,
    explodeY: number,
  ) => {
    const pts: THREE.Vector2[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = THREE.MathUtils.lerp(rBottom, rTop, t);
      // Graceful concave traditional Chinese roof curve
      const curveY = Math.pow(t, 1.45) * height;
      pts.push(new THREE.Vector2(r, curveY));
    }
    const roofGeo = ctx.geo(new THREE.LatheGeometry(pts, 40));
    ctx.addPart(roofGeo, blueTileMat, {
      pos: [0, yBase, 0],
      layer: 'crown',
      explode: [0, explodeY, 0],
      wireRole: 'accent',
    });

    // Golden eave trim ring
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(rBottom - 0.03, 0.032, 10, 48)),
      goldMat,
      {
        pos: [0, yBase + 0.02, 0],
        rot: [Math.PI / 2, 0, 0],
        layer: 'crown',
        explode: [0, explodeY - 0.06, 0],
        maquetteRole: 'accent',
      },
    );
  };

  makeCurvedRoof(2.58, 1.56, 0.68, 2.28, 1.05);
  // Second drum
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.42, 1.45, 0.56, 32)),
    crimsonMat,
    { pos: [0, 3.16, 0], layer: 'facade', explode: [0, 1.45, 0] },
  );
  makeCurvedRoof(2.06, 1.06, 0.66, 3.36, 1.85);
  // Third drum
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(0.95, 0.98, 0.44, 32)),
    crimsonMat,
    { pos: [0, 4.12, 0], layer: 'facade', explode: [0, 2.25, 0] },
  );
  makeCurvedRoof(1.52, 0.12, 0.88, 4.26, 2.65);

  // Gilded Finial (宝顶)
  ctx.addPart(
    ctx.geo(new THREE.SphereGeometry(0.16, 16, 12)),
    goldMat,
    { pos: [0, 5.2, 0], layer: 'crown', explode: [0, 3.15, 0], maquetteRole: 'accent' },
  );
  ctx.addPart(
    ctx.geo(new THREE.ConeGeometry(0.11, 0.34, 16)),
    goldMat,
    { pos: [0, 5.48, 0], layer: 'crown', explode: [0, 3.35, 0], maquetteRole: 'accent' },
  );
}

/* ============================================================================
 * 02. EIFFEL TOWER (埃菲尔铁塔)
 * ============================================================================ */
function buildEiffelTower(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.0);

  const ironMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x8f7458, roughness: 0.42, metalness: 0.78 }),
  );
  const darkIronMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x564636, roughness: 0.52, metalness: 0.72 }),
  );
  const stoneMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.82, metalness: 0.05 }),
  );
  const lightTrimMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({ color: 0xe6be6a, roughness: 0.22, metalness: 0.9 }),
    ),
    0xffcf6e,
    1.85,
    0.15,
  );

  // Four masonry pier foundations
  const pierGeo = ctx.geo(new THREE.BoxGeometry(0.86, 0.3, 0.86));
  const signs: Array<[number, number]> = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  for (const [sx, sz] of signs) {
    ctx.addPart(pierGeo, stoneMat, {
      pos: [sx * 1.72, 0.15, sz * 1.72],
      layer: 'foundation',
      explode: [sx * 0.45, -0.25, sz * 0.45],
    });
  }

  // Four sweeping parabolic lattice legs (main outer + inner chord tubes)
  for (const [sx, sz] of signs) {
    const outerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.88, 0.25, sz * 1.88),
      new THREE.Vector3(sx * 1.24, 1.55, sz * 1.24),
      new THREE.Vector3(sx * 0.76, 2.95, sz * 0.76),
      new THREE.Vector3(sx * 0.34, 4.75, sz * 0.34),
      new THREE.Vector3(sx * 0.16, 6.25, sz * 0.16),
    ]);
    const innerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.42, 0.25, sz * 1.42),
      new THREE.Vector3(sx * 0.96, 1.55, sz * 0.96),
      new THREE.Vector3(sx * 0.56, 2.95, sz * 0.56),
      new THREE.Vector3(sx * 0.2, 4.75, sz * 0.2),
      new THREE.Vector3(sx * 0.08, 6.25, sz * 0.08),
    ]);
    ctx.addPart(ctx.geo(new THREE.TubeGeometry(outerCurve, 28, 0.095, 8, false)), ironMat, {
      layer: 'structure',
      explode: [sx * 0.65, 0.35, sz * 0.65],
    });
    ctx.addPart(ctx.geo(new THREE.TubeGeometry(innerCurve, 28, 0.065, 8, false)), darkIronMat, {
      layer: 'structure',
      explode: [sx * 0.45, 0.35, sz * 0.45],
      maquetteRole: 'dark',
    });
  }

  // Four iconic semicircular base arches
  const archGeo = ctx.geo(new THREE.TorusGeometry(1.12, 0.075, 10, 28, Math.PI));
  const archConfigs: Array<{ pos: [number, number, number]; rotY: number }> = [
    { pos: [0, 0.35, 1.58], rotY: 0 },
    { pos: [0, 0.35, -1.58], rotY: 0 },
    { pos: [1.58, 0.35, 0], rotY: Math.PI / 2 },
    { pos: [-1.58, 0.35, 0], rotY: Math.PI / 2 },
  ];
  for (const ac of archConfigs) {
    ctx.addPart(archGeo, ironMat, {
      pos: ac.pos,
      rot: [0, ac.rotY, 0],
      layer: 'facade',
      explode: [ac.pos[0] * 0.35, 0.2, ac.pos[2] * 0.35],
    });
  }

  // Open hollow observation deck frames + ascending horizontal & X-lattice truss bays
  const addHollowDeckFrame = (
    y: number,
    outerW: number,
    thickness: number,
    height: number,
    mat: THREE.Material,
    expY: number,
    withBrassRail: boolean,
  ) => {
    const half = (outerW - thickness) * 0.5;
    const beamX = ctx.geo(new THREE.BoxGeometry(outerW, height, thickness));
    const beamZ = ctx.geo(new THREE.BoxGeometry(thickness, height, outerW - thickness * 2));
    for (const s of [-1, 1]) {
      ctx.addPart(beamX, mat, {
        pos: [0, y, s * half],
        layer: 'facade',
        explode: [0, expY, s * 0.25],
      });
      ctx.addPart(beamZ, mat, {
        pos: [s * half, y, 0],
        layer: 'facade',
        explode: [s * 0.25, expY, 0],
      });
    }
    if (withBrassRail) {
      const railX = ctx.geo(new THREE.BoxGeometry(outerW + 0.12, 0.05, 0.06));
      const railZ = ctx.geo(new THREE.BoxGeometry(0.06, 0.05, outerW + 0.12));
      const rh = outerW * 0.5 + 0.03;
      for (const s of [-1, 1]) {
        ctx.addPart(railX, lightTrimMat, {
          pos: [0, y + height * 0.62, s * rh],
          layer: 'facade',
          explode: [0, expY + 0.12, s * 0.3],
          maquetteRole: 'accent',
          wireRole: 'accent',
        });
        ctx.addPart(railZ, lightTrimMat, {
          pos: [s * rh, y + height * 0.62, 0],
          layer: 'facade',
          explode: [s * 0.3, expY + 0.12, 0],
          maquetteRole: 'accent',
          wireRole: 'accent',
        });
      }
    }
  };

  addHollowDeckFrame(1.55, 2.52, 0.34, 0.24, darkIronMat, 0.55, true);
  addHollowDeckFrame(2.95, 1.62, 0.26, 0.22, darkIronMat, 1.05, true);

  // Diagonal X-bracing trusses along the 4 tower faces between levels
  const braceTiers = [
    { y0: 1.68, y1: 2.82, r0: 1.18, r1: 0.72, expY: 0.8 },
    { y0: 3.08, y1: 4.15, r0: 0.68, r1: 0.44, expY: 1.25 },
    { y0: 4.15, y1: 5.15, r0: 0.44, r1: 0.28, expY: 1.55 },
    { y0: 5.15, y1: 6.1, r0: 0.28, r1: 0.16, expY: 1.82 },
  ];
  for (const bt of braceTiers) {
    const facePairs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
      [
        new THREE.Vector3(-bt.r0, bt.y0, bt.r0),
        new THREE.Vector3(bt.r1, bt.y1, bt.r1),
        new THREE.Vector3(bt.r0, bt.y0, bt.r0),
        new THREE.Vector3(-bt.r1, bt.y1, bt.r1),
      ],
      [
        new THREE.Vector3(-bt.r0, bt.y0, -bt.r0),
        new THREE.Vector3(bt.r1, bt.y1, -bt.r1),
        new THREE.Vector3(bt.r0, bt.y0, -bt.r0),
        new THREE.Vector3(-bt.r1, bt.y1, -bt.r1),
      ],
      [
        new THREE.Vector3(bt.r0, bt.y0, -bt.r0),
        new THREE.Vector3(bt.r1, bt.y1, bt.r1),
        new THREE.Vector3(bt.r0, bt.y0, bt.r0),
        new THREE.Vector3(bt.r1, bt.y1, -bt.r1),
      ],
      [
        new THREE.Vector3(-bt.r0, bt.y0, -bt.r0),
        new THREE.Vector3(-bt.r1, bt.y1, bt.r1),
        new THREE.Vector3(-bt.r0, bt.y0, bt.r0),
        new THREE.Vector3(-bt.r1, bt.y1, -bt.r1),
      ],
    ];
    for (const [a1, a2, b1, b2] of facePairs) {
      const c1 = new THREE.LineCurve3(a1, a2);
      const c2 = new THREE.LineCurve3(b1, b2);
      ctx.addPart(ctx.geo(new THREE.TubeGeometry(c1, 2, 0.026, 6, false)), ironMat, {
        layer: 'structure',
        explode: [0, bt.expY, 0],
      });
      ctx.addPart(ctx.geo(new THREE.TubeGeometry(c2, 2, 0.026, 6, false)), ironMat, {
        layer: 'structure',
        explode: [0, bt.expY, 0],
      });
    }
    // Horizontal ring tie at top of tier
    addHollowDeckFrame(bt.y1, bt.r1 * 2.15, 0.08, 0.07, ironMat, bt.expY + 0.1, false);
  }

  // Summit Gallery, Cupola & Broadcast Antenna Spire
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(0.42, 0.34, 0.42)),
    lightTrimMat,
    { pos: [0, 6.32, 0], layer: 'crown', explode: [0, 2.1, 0], maquetteRole: 'accent' },
  );
  ctx.addPart(
    ctx.geo(new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    ironMat,
    { pos: [0, 6.49, 0], layer: 'crown', explode: [0, 2.25, 0] },
  );
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(0.018, 0.06, 0.92, 10)),
    lightTrimMat,
    { pos: [0, 7.05, 0], layer: 'crown', explode: [0, 2.5, 0], maquetteRole: 'accent' },
  );
}

/* ============================================================================
 * 03. TAJ MAHAL (泰姬陵)
 * ============================================================================ */
function buildTajMahal(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.6);

  const marbleMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2ece1,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.25,
    }),
  );
  const recessedArchMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0x3f3c38,
        roughness: 0.8,
        metalness: 0.08,
      }),
    ),
    0xffca78,
    0.85,
    0.04,
  );
  const waterMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e4c68,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 0.9,
    }),
  );
  const goldFinialMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xdfb254, roughness: 0.2, metalness: 0.92 }),
  );

  // Broad raised marble plinth terrace
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(6.2, 0.44, 6.2)),
    marbleMat,
    { pos: [0, 0.22, 0], layer: 'foundation', explode: [0, -0.35, 0] },
  );
  // Reflecting pool channel in front
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(0.75, 0.06, 1.35)),
    waterMat,
    { pos: [0, 0.46, 2.35], layer: 'foundation', explode: [0, -0.15, 0.5], maquetteRole: 'dark' },
  );

  // Chamfered octagonal central mausoleum massing
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(2.05, 2.08, 1.92, 8)),
    marbleMat,
    {
      pos: [0, 1.4, 0],
      rot: [0, Math.PI / 8, 0],
      layer: 'structure',
      explode: [0, 0.35, 0],
    },
  );

  // Four cardinal Pishtaq (projecting monumental arched portal frames)
  const pishtaqGeo = ctx.geo(new THREE.BoxGeometry(1.52, 2.18, 0.34));
  const iwanVoidGeo = ctx.geo(new THREE.BoxGeometry(0.92, 1.45, 0.16));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    ctx.addPart(pishtaqGeo, marbleMat, {
      pos: [dx * 1.82, 1.53, dz * 1.82],
      rot: [0, a, 0],
      layer: 'facade',
      explode: [dx * 0.65, 0.55, dz * 0.65],
    });
    ctx.addPart(iwanVoidGeo, recessedArchMat, {
      pos: [dx * 1.94, 1.36, dz * 1.94],
      rot: [0, a, 0],
      layer: 'facade',
      explode: [dx * 0.72, 0.55, dz * 0.72],
      maquetteRole: 'dark',
    });
  }

  // Drum & Iconic Bulbous Onion Dome via LatheGeometry
  const domePts: THREE.Vector2[] = [
    new THREE.Vector2(0.95, 0.0),
    new THREE.Vector2(0.95, 0.45),
    new THREE.Vector2(1.12, 0.85),
    new THREE.Vector2(1.16, 1.18),
    new THREE.Vector2(1.02, 1.55),
    new THREE.Vector2(0.72, 1.88),
    new THREE.Vector2(0.32, 2.15),
    new THREE.Vector2(0.08, 2.34),
    new THREE.Vector2(0.0, 2.42),
  ];
  ctx.addPart(ctx.geo(new THREE.LatheGeometry(domePts, 36)), marbleMat, {
    pos: [0, 2.36, 0],
    layer: 'crown',
    explode: [0, 1.85, 0],
    wireRole: 'accent',
  });
  ctx.addPart(ctx.geo(new THREE.CylinderGeometry(0.02, 0.055, 0.62, 12)), goldFinialMat, {
    pos: [0, 5.02, 0],
    layer: 'crown',
    explode: [0, 2.45, 0],
    maquetteRole: 'accent',
  });

  // Four corner roof Chhatri pavilions
  const chhatriDomeGeo = ctx.geo(
    new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
  );
  const chhatriBaseGeo = ctx.geo(new THREE.CylinderGeometry(0.32, 0.34, 0.46, 8));
  const corners: Array<[number, number]> = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  for (const [sx, sz] of corners) {
    ctx.addPart(chhatriBaseGeo, marbleMat, {
      pos: [sx * 1.12, 2.58, sz * 1.12],
      layer: 'crown',
      explode: [sx * 0.45, 1.45, sz * 0.45],
    });
    ctx.addPart(chhatriDomeGeo, marbleMat, {
      pos: [sx * 1.12, 2.86, sz * 1.12],
      layer: 'crown',
      explode: [sx * 0.45, 1.65, sz * 0.45],
    });
  }

  // Four slender corner Minarets with 2 balcony rings + dome crown
  const minaretGeo = ctx.geo(new THREE.CylinderGeometry(0.14, 0.24, 3.05, 16));
  const balconyGeo = ctx.geo(new THREE.TorusGeometry(0.22, 0.036, 8, 20));
  const minDomeGeo = ctx.geo(new THREE.SphereGeometry(0.16, 14, 10));
  for (const [sx, sz] of corners) {
    const mx = sx * 2.72;
    const mz = sz * 2.72;
    ctx.addPart(minaretGeo, marbleMat, {
      pos: [mx, 1.96, mz],
      layer: 'structure',
      explode: [sx * 0.85, 0.45, sz * 0.85],
    });
    for (const by of [1.45, 2.45, 3.32]) {
      ctx.addPart(balconyGeo, marbleMat, {
        pos: [mx, by, mz],
        rot: [Math.PI / 2, 0, 0],
        layer: 'facade',
        explode: [sx * 0.85, 0.55, sz * 0.85],
      });
    }
    ctx.addPart(minDomeGeo, marbleMat, {
      pos: [mx, 3.62, mz],
      layer: 'crown',
      explode: [sx * 0.85, 1.1, sz * 0.85],
    });
    ctx.addPart(
      ctx.geo(new THREE.ConeGeometry(0.04, 0.24, 8)),
      goldFinialMat,
      {
        pos: [mx, 3.86, mz],
        layer: 'crown',
        explode: [sx * 0.85, 1.25, sz * 0.85],
        maquetteRole: 'accent',
      },
    );
  }
}

/* ============================================================================
 * 04. SYDNEY OPERA HOUSE (悉尼歌剧院)
 * ============================================================================ */
function buildSydneyOperaHouse(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.7);

  const shellWhiteMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe3ddd2,
      roughness: 0.3,
      metalness: 0.08,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
    }),
  );
  const shellRibMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xbeb5a6, roughness: 0.56, metalness: 0.12 }),
  );
  const podiumMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x9b8977, roughness: 0.82, metalness: 0.06 }),
  );
  const podiumStepMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x857464, roughness: 0.86, metalness: 0.05 }),
  );
  const harbourWaterMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x102e47,
      roughness: 0.16,
      metalness: 0.24,
      clearcoat: 0.88,
    }),
  );
  const bronzeGlassMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshPhysicalMaterial({
        color: 0x4e3722,
        roughness: 0.16,
        metalness: 0.78,
        side: THREE.DoubleSide,
      }),
    ),
    0xffbe63,
    1.75,
    0.16,
  );

  // Harbour water apron
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(4.35, 4.35, 0.08, 48)),
    harbourWaterMat,
    { pos: [0, 0.04, 0], layer: 'foundation', explode: [0, -0.45, 0], maquetteRole: 'dark' },
  );

  // Monumental stepped granite harbour podium + monumental ceremonial stairway
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(6.3, 0.44, 3.85)),
    podiumMat,
    { pos: [0.2, 0.3, 0], layer: 'foundation', explode: [0, -0.22, 0] },
  );
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(5.6, 0.18, 3.3)),
    podiumStepMat,
    { pos: [0.35, 0.58, 0], layer: 'foundation', explode: [0, -0.14, 0] },
  );
  // Stepped approach stairs on west forecourt
  for (let s = 0; s < 4; s++) {
    ctx.addPart(
      ctx.geo(new THREE.BoxGeometry(0.32, 0.12 * (s + 1), 2.55)),
      s % 2 === 0 ? podiumStepMat : podiumMat,
      {
        pos: [-3.55 + s * 0.26, 0.08 + 0.06 * (s + 1), 0.18],
        layer: 'foundation',
        explode: [-0.45, -0.2, 0],
      },
    );
  }

  // Sculptural double-curved spherical-segment sail vaults with bronze glass aperture & arch rib
  const createCurvedSail = (
    radius: number,
    scaleX: number,
    scaleY: number,
    scaleZ: number,
    x: number,
    y: number,
    z: number,
    facingDir: 1 | -1, // +1 faces +X (harbour), -1 faces -X (forecourt)
    expX: number,
    expY: number,
  ) => {
    // True curved spherical gore segment (open billowing shell!)
    const shellGeo = ctx.geo(
      new THREE.SphereGeometry(
        radius,
        20,
        16,
        -Math.PI * 0.34,
        Math.PI * 0.68,
        0.08,
        Math.PI * 0.54,
      ),
    );
    const rotY = facingDir === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const tiltZ = facingDir === 1 ? -0.34 : 0.34;

    ctx.addPart(shellGeo, shellWhiteMat, {
      pos: [x, y + radius * scaleY * 0.06, z],
      rot: [0, rotY, tiltZ],
      scale: [scaleX, scaleY, scaleZ],
      layer: 'crown',
      explode: [expX, expY, 0],
      wireRole: 'accent',
    });

    // Sculpted arch rib collar framing the mouth of the sail
    const ribGeo = ctx.geo(
      new THREE.TorusGeometry(radius * 0.88, 0.036, 8, 24, Math.PI * 0.86),
    );
    ctx.addPart(ribGeo, shellRibMat, {
      pos: [x + facingDir * radius * 0.22, y + radius * scaleY * 0.1, z],
      rot: [0, Math.PI * 0.5, 0],
      scale: [scaleZ * 0.92, scaleY * 0.9, 1],
      layer: 'crown',
      explode: [expX * 1.05, expY, 0],
    });

    // Warm recessed bronze-glass curtain wall filling the arched mouth
    const glassGeo = ctx.geo(
      new THREE.CircleGeometry(radius * 0.82, 20, 0, Math.PI),
    );
    ctx.addPart(glassGeo, bronzeGlassMat, {
      pos: [x + facingDir * radius * 0.16, y + 0.08, z],
      rot: [0, Math.PI * 0.5, 0],
      scale: [scaleZ * 0.88, scaleY * 0.85, 1],
      layer: 'facade',
      explode: [expX * 0.65, expY * 0.45, 0],
      maquetteRole: 'accent',
    });
  };

  // Cluster A: Concert Hall (4 cascading iconic spherical shells)
  createCurvedSail(1.42, 0.88, 1.48, 0.78, 0.35, 0.66, -0.78, 1, 0.12, 1.75);
  createCurvedSail(1.22, 0.85, 1.32, 0.72, 1.18, 0.66, -0.78, 1, 0.55, 1.45);
  createCurvedSail(0.98, 0.82, 1.15, 0.66, 1.92, 0.66, -0.78, 1, 0.95, 1.15);
  createCurvedSail(1.12, 0.85, 1.24, 0.72, -0.78, 0.66, -0.78, -1, -0.58, 1.32);

  // Cluster B: Joan Sutherland Theatre (3 cascading shells)
  createCurvedSail(1.26, 0.86, 1.34, 0.74, -0.25, 0.66, 0.82, 1, -0.05, 1.55);
  createCurvedSail(1.06, 0.82, 1.18, 0.68, 0.56, 0.66, 0.82, 1, 0.4, 1.25);
  createCurvedSail(0.96, 0.82, 1.12, 0.66, -1.22, 0.66, 0.82, -1, -0.75, 1.05);

  // Cluster C: Bennelong Restaurant forecourt shells
  createCurvedSail(0.76, 0.85, 1.05, 0.68, -2.28, 0.66, 0.68, 1, -1.1, 0.88);
  createCurvedSail(0.62, 0.85, 0.92, 0.62, -2.75, 0.66, 0.68, -1, -1.35, 0.7);
}

/* ============================================================================
 * 05. GREAT PYRAMID OF GIZA (胡夫金字塔)
 * ============================================================================ */
function buildGizaPyramid(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.6);

  const desertMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x9b7e55, roughness: 0.9, metalness: 0.02 }),
  );
  const limestoneMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xcfb17e, roughness: 0.78, metalness: 0.05 }),
  );
  const darkLimestoneMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xb69463, roughness: 0.82, metalness: 0.06 }),
  );
  const electrumGoldMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6bc57,
        roughness: 0.16,
        metalness: 0.94,
        clearcoat: 0.6,
      }),
    ),
    0xffce63,
    1.35,
    0.1,
  );
  const chamberGlowMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a853,
        emissive: 0xd4a853,
        emissiveIntensity: 0.6,
        roughness: 0.3,
        metalness: 0.6,
      }),
    ),
    0xffd275,
    2.1,
    0.45,
  );

  // Desert plateau pad
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(4.2, 4.35, 0.16, 48)),
    desertMat,
    { pos: [0, 0.08, 0], layer: 'foundation', explode: [0, -0.4, 0], maquetteRole: 'dark' },
  );

  // Main stepped masonry courses (11 stacked tapered courses revealing authentic limestone strata)
  const courseCount = 10;
  const totalHeight = 3.25;
  const baseWidth = 5.1;
  const courseH = totalHeight / courseCount;

  for (let i = 0; i < courseCount; i++) {
    const t0 = i / courseCount;
    const t1 = (i + 1) / courseCount;
    const wBottom = baseWidth * (1 - t0 * 0.86);
    const wTop = baseWidth * (1 - t1 * 0.86);
    const rBottom = wBottom / Math.SQRT2;
    const rTop = wTop / Math.SQRT2;

    ctx.addPart(
      ctx.geo(new THREE.CylinderGeometry(rTop, rBottom, courseH * 0.96, 4)),
      i % 2 === 0 ? limestoneMat : darkLimestoneMat,
      {
        pos: [0, 0.16 + i * courseH + courseH * 0.5, 0],
        rot: [0, Math.PI / 4, 0],
        layer: i < 5 ? 'structure' : 'facade',
        explode: [0, 0.12 + i * 0.22, 0],
      },
    );
  }

  // Gilded Electrum Pyramidion Capstone
  ctx.addPart(
    ctx.geo(new THREE.ConeGeometry((baseWidth * 0.14) / Math.SQRT2, 0.48, 4)),
    electrumGoldMat,
    {
      pos: [0, 0.16 + totalHeight + 0.24, 0],
      rot: [0, Math.PI / 4, 0],
      layer: 'crown',
      explode: [0, 2.75, 0],
      maquetteRole: 'accent',
      wireRole: 'accent',
    },
  );

  // Hidden Interior Architecture (King's Chamber & Grand Gallery visible in Exploded/Wireframe!)
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(0.62, 0.36, 0.42)),
    chamberGlowMat,
    {
      pos: [0, 1.38, 0],
      layer: 'structure',
      explode: [0, 0.05, 0],
      maquetteRole: 'accent',
      wireRole: 'accent',
    },
  );
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(0.16, 0.16, 1.45)),
    chamberGlowMat,
    {
      pos: [0, 1.02, 0.72],
      rot: [0.46, 0, 0],
      layer: 'structure',
      explode: [0, 0.05, 0.2],
      maquetteRole: 'accent',
      wireRole: 'accent',
    },
  );

  // Companion Queen's Pyramid + Mortuary Causeway
  ctx.addPart(
    ctx.geo(new THREE.ConeGeometry(0.95, 1.05, 4)),
    darkLimestoneMat,
    {
      pos: [2.85, 0.68, 2.15],
      rot: [0, Math.PI / 4, 0],
      layer: 'foundation',
      explode: [0.65, -0.1, 0.45],
    },
  );
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(0.45, 0.12, 1.8)),
    limestoneMat,
    {
      pos: [0, 0.22, 3.05],
      layer: 'foundation',
      explode: [0, -0.25, 0.65],
    },
  );
}

/* ============================================================================
 * 06. COLOSSEUM (罗马斗兽场)
 * ============================================================================ */
function buildColosseum(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.6);

  const travertineMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xcbb694, roughness: 0.76, metalness: 0.06 }),
  );
  const agedStoneMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x9f8b6d, roughness: 0.84, metalness: 0.05 }),
  );
  const arenaSandMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xb7996e, roughness: 0.9, metalness: 0.02 }),
  );
  const warmArchLightMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({ color: 0x3b332b, roughness: 0.7, metalness: 0.05 }),
    ),
    0xffb259,
    1.45,
    0.04,
  );

  const rx = 3.25;
  const rz = 2.65;

  // Elliptical foundation slab & Hypogeum subterranean maze walls
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1, 1, 0.24, 48)),
    agedStoneMat,
    {
      pos: [0, 0.12, 0],
      scale: [rx + 0.25, 1, rz + 0.25],
      layer: 'foundation',
      explode: [0, -0.35, 0],
    },
  );
  // Half wooden arena deck + exposed hypogeum rings
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1, 1, 0.08, 32, 1, false, 0, Math.PI)),
    arenaSandMat,
    {
      pos: [0, 0.28, 0],
      scale: [1.58, 1, 1.24],
      layer: 'foundation',
      explode: [0, -0.15, 0],
    },
  );
  for (const s of [0.55, 0.95, 1.32]) {
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(1, 0.045, 8, 36)),
      agedStoneMat,
      {
        pos: [0, 0.34, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [s * 1.15, s * 0.92, 1],
        layer: 'foundation',
        explode: [0, -0.05, 0],
      },
    );
  }

  // Tiered interior seating (Cavea)
  for (let tier = 0; tier < 3; tier++) {
    const scaleX = 1.75 + tier * 0.36;
    const scaleZ = 1.42 + tier * 0.3;
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(1, 0.22, 10, 48)),
      agedStoneMat,
      {
        pos: [0, 0.45 + tier * 0.42, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [scaleX, scaleZ, 1],
        layer: 'structure',
        explode: [0, 0.2 + tier * 0.32, 0],
      },
    );
  }

  // Authentic elliptical arcade bays (36 bays around perimeter; north side reaches 4 stories, south cutaway steps down to 2 stories)
  const bayCount = 36;
  const pierGeo = ctx.geo(new THREE.BoxGeometry(0.16, 0.56, 0.26));
  const lintelGeo = ctx.geo(new THREE.BoxGeometry(0.54, 0.14, 0.3));
  const archGlowGeo = ctx.geo(new THREE.BoxGeometry(0.28, 0.38, 0.08));

  for (let i = 0; i < bayCount; i++) {
    const angle = (i / bayCount) * Math.PI * 2;
    const px = Math.cos(angle) * rx;
    const pz = Math.sin(angle) * rz;
    const tangentAngle = Math.atan2(-Math.cos(angle) * rz, Math.sin(angle) * rx);

    // Authentic asymmetrical intact north wall (z < 0.4) vs stepped ruin south wall
    const maxStories = pz < -0.15 ? 4 : pz < 0.85 ? 3 : 2;

    for (let story = 0; story < maxStories; story++) {
      const y = 0.54 + story * 0.62;
      const isAttic = story === 3;
      const expFactor = 0.14 + story * 0.12;
      ctx.addPart(
        isAttic ? ctx.geo(new THREE.BoxGeometry(0.56, 0.62, 0.24)) : pierGeo,
        story % 2 === 0 ? travertineMat : agedStoneMat,
        {
          pos: [px, y, pz],
          rot: [0, tangentAngle, 0],
          layer: isAttic ? 'crown' : 'facade',
          explode: [Math.cos(angle) * expFactor, 0.45 + story * 0.42, Math.sin(angle) * expFactor],
        },
      );
      if (!isAttic) {
        ctx.addPart(lintelGeo, travertineMat, {
          pos: [px, y + 0.31, pz],
          rot: [0, tangentAngle, 0],
          layer: 'facade',
          explode: [Math.cos(angle) * expFactor, 0.5 + story * 0.42, Math.sin(angle) * expFactor],
        });
        // Subtle warm recessed interior arch glow
        ctx.addPart(archGlowGeo, warmArchLightMat, {
          pos: [px * 0.94, y - 0.02, pz * 0.94],
          rot: [0, tangentAngle, 0],
          layer: 'facade',
          explode: [Math.cos(angle) * expFactor * 0.7, 0.45 + story * 0.42, Math.sin(angle) * expFactor * 0.7],
          maquetteRole: 'dark',
        });
      }
    }
  }
}

/* ============================================================================
 * 07. PARTHENON (帕特农神庙)
 * ============================================================================ */
function buildParthenon(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.7);

  const marbleMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.64, metalness: 0.04 }),
  );
  const warmMarbleMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xd5c8b0, roughness: 0.72, metalness: 0.05 }),
  );
  const goldAccentMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({ color: 0xd4a853, roughness: 0.28, metalness: 0.82 }),
    ),
    0xffca6b,
    1.2,
    0.05,
  );

  // Three-stepped Crepidoma & Stylobate
  const steps = [
    { w: 4.5, d: 7.1, y: 0.12 },
    { w: 4.2, d: 6.8, y: 0.32 },
    { w: 3.9, d: 6.5, y: 0.52 },
  ];
  steps.forEach((s, i) => {
    ctx.addPart(ctx.geo(new THREE.BoxGeometry(s.w, 0.2, s.d)), warmMarbleMat, {
      pos: [0, s.y, 0],
      layer: 'foundation',
      explode: [0, -0.4 + i * 0.12, 0],
    });
  });

  // Authentic 8x17 Doric Peristyle Columns
  const colGeo = ctx.geo(new THREE.CylinderGeometry(0.115, 0.148, 1.82, 14));
  const capGeo = ctx.geo(new THREE.BoxGeometry(0.32, 0.1, 0.32));
  const colsX = 8;
  const colsZ = 15; // crisp readable spacing on miniature scale
  const halfW = 1.66;
  const halfD = 2.95;

  for (let ix = 0; ix < colsX; ix++) {
    for (let iz = 0; iz < colsZ; iz++) {
      const isEdge =
        ix === 0 || ix === colsX - 1 || iz === 0 || iz === colsZ - 1;
      if (!isEdge) continue;
      const x = -halfW + (ix / (colsX - 1)) * (halfW * 2);
      const z = -halfD + (iz / (colsZ - 1)) * (halfD * 2);
      ctx.addPart(colGeo, marbleMat, {
        pos: [x, 1.53, z],
        layer: 'structure',
        explode: [x * 0.16, 0.42, z * 0.1],
      });
      ctx.addPart(capGeo, marbleMat, {
        pos: [x, 2.46, z],
        layer: 'structure',
        explode: [x * 0.16, 0.55, z * 0.1],
      });
    }
  }

  // Inner Cella Sanctuary & Golden Athena Shrine Accent
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(2.15, 1.76, 4.4)), warmMarbleMat, {
    pos: [0, 1.5, 0],
    layer: 'structure',
    explode: [0, 0.28, 0],
    maquetteRole: 'dark',
  });
  ctx.addPart(ctx.geo(new THREE.CylinderGeometry(0.18, 0.22, 1.25, 12)), goldAccentMat, {
    pos: [0, 1.26, -0.3],
    layer: 'structure',
    explode: [0, 0.45, 0],
    maquetteRole: 'accent',
  });

  // Architrave, Frieze & Projecting Cornice
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(3.82, 0.34, 6.4)), marbleMat, {
    pos: [0, 2.68, 0],
    layer: 'facade',
    explode: [0, 1.15, 0],
  });
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(3.96, 0.1, 6.55)), goldAccentMat, {
    pos: [0, 2.9, 0],
    layer: 'facade',
    explode: [0, 1.32, 0],
    maquetteRole: 'accent',
  });

  // Triangular Pediments & Sloped Marble Roof
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-1.98, 0);
  pedShape.lineTo(1.98, 0);
  pedShape.lineTo(0, 0.68);
  pedShape.closePath();

  const roofGeo = ctx.geo(
    new THREE.ExtrudeGeometry(pedShape, {
      depth: 6.48,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  roofGeo.translate(0, 0, -3.24);
  ctx.addPart(roofGeo, marbleMat, {
    pos: [0, 2.96, 0],
    layer: 'crown',
    explode: [0, 1.95, 0],
    wireRole: 'accent',
  });
}

/* ============================================================================
 * 08. BURJ KHALIFA (哈利法塔)
 * ============================================================================ */
function buildBurjKhalifa(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.2);

  const glassSteelMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x8db2cf,
      roughness: 0.18,
      metalness: 0.78,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    }),
  );
  const silverFinMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xd6dee8, roughness: 0.24, metalness: 0.92 }),
  );
  const lakeMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x12324c,
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.9,
    }),
  );
  const beaconMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({ color: 0xe6f0fa, roughness: 0.2, metalness: 0.85 }),
    ),
    0x9bd2ff,
    2.0,
    0.15,
  );

  // Lakeside promenade & fountain basin
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(3.6, 3.7, 0.1, 48)),
    lakeMat,
    { pos: [0, 0.05, 0], layer: 'foundation', explode: [0, -0.4, 0], maquetteRole: 'dark' },
  );
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(2.1, 2.25, 0.24, 6)),
    silverFinMat,
    { pos: [0, 0.22, 0], layer: 'foundation', explode: [0, -0.2, 0] },
  );

  // Central Hexagonal Core rising to top
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(0.18, 0.56, 6.2, 6)),
    glassSteelMat,
    { pos: [0, 3.32, 0], layer: 'structure', explode: [0, 0.55, 0] },
  );

  // Three Y-shaped spiraling setback wings (120 deg apart, staggered heights!)
  const wingSetbacks = [
    [1.62, 1.32, 1.05, 0.82, 0.62, 0.44, 0.28],
    [1.48, 1.18, 0.94, 0.72, 0.52, 0.36],
    [1.36, 1.08, 0.86, 0.66, 0.46],
  ];

  for (let w = 0; w < 3; w++) {
    const angle = (w * Math.PI * 2) / 3 + Math.PI / 6;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const tiers = wingSetbacks[w];

    for (let t = 0; t < tiers.length; t++) {
      const length = tiers[t];
      const tierH = 0.82 + t * 0.06;
      const yBottom = 0.24 + t * 0.78 + w * 0.22;
      const radius = 0.32 - t * 0.028;

      const lobeGeo = ctx.geo(
        new THREE.CylinderGeometry(radius * 0.92, radius, tierH, 16),
      );
      ctx.addPart(lobeGeo, t % 2 === 0 ? glassSteelMat : silverFinMat, {
        pos: [dirX * length * 0.65, yBottom + tierH * 0.5, dirZ * length * 0.65],
        layer: t < 3 ? 'structure' : 'facade',
        explode: [dirX * (0.45 + t * 0.14), 0.3 + t * 0.32, dirZ * (0.45 + t * 0.14)],
      });

      // Connecting buttress rib to core
      ctx.addPart(
        ctx.geo(new THREE.BoxGeometry(length * 0.82, tierH * 0.96, radius * 1.45)),
        glassSteelMat,
        {
          pos: [dirX * length * 0.34, yBottom + tierH * 0.5, dirZ * length * 0.34],
          rot: [0, -angle, 0],
          layer: t < 3 ? 'structure' : 'facade',
          explode: [dirX * (0.3 + t * 0.12), 0.3 + t * 0.32, dirZ * (0.3 + t * 0.12)],
        },
      );

      // Luminous terrace setback ring accent
      ctx.addPart(
        ctx.geo(new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, 0.045, 16)),
        beaconMat,
        {
          pos: [dirX * length * 0.65, yBottom + tierH + 0.02, dirZ * length * 0.65],
          layer: 'facade',
          explode: [dirX * (0.48 + t * 0.14), 0.38 + t * 0.32, dirZ * (0.48 + t * 0.14)],
          maquetteRole: 'accent',
          wireRole: 'accent',
        },
      );
    }
  }

  // Telescoping Spire Crown (600m-828m)
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(0.11, 0.2, 0.85, 12)),
    silverFinMat,
    { pos: [0, 6.42, 0], layer: 'crown', explode: [0, 2.25, 0], maquetteRole: 'accent' },
  );
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(0.015, 0.08, 1.32, 10)),
    beaconMat,
    { pos: [0, 7.45, 0], layer: 'crown', explode: [0, 2.95, 0], maquetteRole: 'accent', wireRole: 'accent' },
  );
}

/* ============================================================================
 * 09. KINKAKU-JI (金阁寺 · 鹿苑寺舍利殿)
 * ============================================================================ */
function buildKinkakuJi(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.5);

  const pondMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x162c28,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 0.92,
    }),
  );
  const stoneMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.88, metalness: 0.04 }),
  );
  const plasterMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xebe6db, roughness: 0.74, metalness: 0.03 }),
  );
  const timberMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.72, metalness: 0.08 }),
  );
  const goldLeafMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe8bc4b,
        roughness: 0.18,
        metalness: 0.94,
        clearcoat: 0.55,
      }),
    ),
    0xffca54,
    0.85,
    0.08,
  );
  const shingleRoofMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x3b312a, roughness: 0.68, metalness: 0.15 }),
  );
  const pineMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x2c4e3b, roughness: 0.82, metalness: 0.03 }),
  );

  // Mirror Pond (镜湖池) & stone island base
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(4.15, 4.15, 0.08, 48)),
    pondMat,
    { pos: [0, 0.04, 0], layer: 'foundation', explode: [0, -0.45, 0], maquetteRole: 'dark' },
  );
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(3.55, 0.34, 3.05)),
    stoneMat,
    { pos: [0.15, 0.21, 0], layer: 'foundation', explode: [0, -0.22, 0] },
  );
  // Overhanging viewing deck (钓殿) over pond
  ctx.addPart(
    ctx.geo(new THREE.BoxGeometry(1.15, 0.12, 1.35)),
    timberMat,
    { pos: [-2.05, 0.34, 0.3], layer: 'foundation', explode: [-0.5, -0.15, 0] },
  );

  // 1st Floor: Shinden-zukuri white plaster & dark timber veranda
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(2.55, 0.86, 2.15)), plasterMat, {
    pos: [0.15, 0.8, 0],
    layer: 'structure',
    explode: [0, 0.25, 0],
  });
  // Perimeter veranda posts
  const pGeo = ctx.geo(new THREE.CylinderGeometry(0.036, 0.04, 0.86, 8));
  for (const px of [-1.35, -0.45, 0.45, 1.35]) {
    for (const pz of [-1.25, 1.25]) {
      ctx.addPart(pGeo, timberMat, {
        pos: [px + 0.15, 0.8, pz],
        layer: 'structure',
        explode: [px * 0.2, 0.28, pz * 0.2],
      });
    }
  }
  // 1st floor eaves roof
  ctx.addPart(ctx.geo(new THREE.ConeGeometry(2.48, 0.46, 4)), shingleRoofMat, {
    pos: [0.15, 1.44, 0],
    rot: [0, Math.PI / 4, 0],
    scale: [1.12, 1, 0.94],
    layer: 'facade',
    explode: [0, 0.68, 0],
  });

  // 2nd Floor: Gold Leaf Pavilion
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(2.15, 0.82, 1.85)), goldLeafMat, {
    pos: [0.15, 1.98, 0],
    layer: 'facade',
    explode: [0, 1.12, 0],
    maquetteRole: 'accent',
  });
  ctx.addPart(ctx.geo(new THREE.ConeGeometry(2.26, 0.48, 4)), shingleRoofMat, {
    pos: [0.15, 2.6, 0],
    rot: [0, Math.PI / 4, 0],
    scale: [1.08, 1, 0.94],
    layer: 'facade',
    explode: [0, 1.52, 0],
  });

  // 3rd Floor: Zen Gold Sanctuary with arched Katomado window accents
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(1.32, 0.72, 1.32)), goldLeafMat, {
    pos: [0.15, 3.06, 0],
    layer: 'crown',
    explode: [0, 1.92, 0],
    maquetteRole: 'accent',
  });
  // Pyramidal swept roof (宝形造)
  ctx.addPart(ctx.geo(new THREE.ConeGeometry(1.62, 0.68, 4)), shingleRoofMat, {
    pos: [0.15, 3.74, 0],
    rot: [0, Math.PI / 4, 0],
    layer: 'crown',
    explode: [0, 2.38, 0],
    wireRole: 'accent',
  });

  // Golden Phoenix Finial (凤凰)
  ctx.addPart(ctx.geo(new THREE.OctahedronGeometry(0.16, 0)), goldLeafMat, {
    pos: [0.15, 4.24, 0],
    scale: [1.3, 0.9, 0.6],
    layer: 'crown',
    explode: [0, 2.85, 0],
    maquetteRole: 'accent',
  });
  ctx.addPart(ctx.geo(new THREE.ConeGeometry(0.14, 0.24, 4)), goldLeafMat, {
    pos: [0.15, 4.44, 0],
    rot: [0, 0, 0.25],
    layer: 'crown',
    explode: [0, 2.95, 0],
    maquetteRole: 'accent',
  });

  // Stylized Garden Pines & Stepping Stones
  const pineCoords: Array<[number, number, number]> = [
    [-2.55, 0.35, -1.75],
    [2.65, 0.32, -1.55],
    [2.55, 0.28, 1.65],
  ];
  for (const [px, py, pz] of pineCoords) {
    ctx.addPart(ctx.geo(new THREE.CylinderGeometry(0.06, 0.09, 0.65, 8)), timberMat, {
      pos: [px, py, pz],
      layer: 'foundation',
      explode: [px * 0.25, -0.1, pz * 0.25],
    });
    ctx.addPart(ctx.geo(new THREE.DodecahedronGeometry(0.46, 0)), pineMat, {
      pos: [px, py + 0.52, pz],
      scale: [1.25, 0.68, 1.1],
      layer: 'foundation',
      explode: [px * 0.25, 0.1, pz * 0.25],
      maquetteRole: 'dark',
    });
  }
}

/* ============================================================================
 * 10. EMPIRE STATE BUILDING (帝国大厦)
 * ============================================================================ */
function buildEmpireState(ctx: ArchitectureBuilderContext) {
  ctx.addMuseumPlinth(4.2);

  const limestoneMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xc9c2b6, roughness: 0.68, metalness: 0.12 }),
  );
  const darkWindowMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.28, metalness: 0.65 }),
    ),
    0xffd584,
    1.45,
    0.08,
  );
  const chromeMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdce3ec,
      roughness: 0.16,
      metalness: 0.94,
      clearcoat: 0.5,
    }),
  );
  const crownGlowMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({ color: 0xd4a853, roughness: 0.22, metalness: 0.88 }),
    ),
    0xffe08a,
    2.2,
    0.2,
  );

  // 5-story Art Deco city-block base
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(3.8, 0.72, 2.55)), limestoneMat, {
    pos: [0, 0.36, 0],
    layer: 'foundation',
    explode: [0, -0.32, 0],
  });
  // Recessed base shoulder wings
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(2.95, 1.05, 1.95)), limestoneMat, {
    pos: [0, 1.24, 0],
    layer: 'structure',
    explode: [0, 0.15, 0],
  });

  // Main Art Deco Ziggurat Setback Shaft
  const shaftTiers = [
    { w: 2.1, h: 2.35, d: 1.55, y: 2.86, expY: 0.55 },
    { w: 1.62, h: 1.15, d: 1.24, y: 4.55, expY: 1.15 },
    { w: 1.16, h: 0.68, d: 0.96, y: 5.42, expY: 1.65 },
  ];
  for (const t of shaftTiers) {
    ctx.addPart(ctx.geo(new THREE.BoxGeometry(t.w, t.h, t.d)), limestoneMat, {
      pos: [0, t.y, 0],
      layer: 'structure',
      explode: [0, t.expY, 0],
    });
    // Dark recessed window bays on front & back
    ctx.addPart(
      ctx.geo(new THREE.BoxGeometry(t.w * 0.78, t.h * 0.92, t.d + 0.04)),
      darkWindowMat,
      {
        pos: [0, t.y, 0],
        layer: 'facade',
        explode: [0, t.expY, 0.35],
        maquetteRole: 'dark',
      },
    );
    // Vertical stainless-steel Art Deco mullions
    const mullionGeo = ctx.geo(new THREE.BoxGeometry(0.055, t.h * 0.95, t.d + 0.08));
    for (const mx of [-t.w * 0.25, 0, t.w * 0.25]) {
      ctx.addPart(mullionGeo, chromeMat, {
        pos: [mx, t.y, 0],
        layer: 'facade',
        explode: [mx * 0.35, t.expY + 0.08, 0.4],
        maquetteRole: 'accent',
      });
    }
  }

  // Symmetrical stepped corner buttresses along lower shaft
  for (const sx of [-1, 1]) {
    ctx.addPart(ctx.geo(new THREE.BoxGeometry(0.42, 1.95, 1.12)), limestoneMat, {
      pos: [sx * 1.22, 2.65, 0],
      layer: 'structure',
      explode: [sx * 0.58, 0.55, 0],
    });
  }

  // 86th Floor Observatory Crown & 102nd Floor Mooring Mast
  ctx.addPart(ctx.geo(new THREE.BoxGeometry(0.84, 0.22, 0.84)), crownGlowMat, {
    pos: [0, 5.86, 0],
    layer: 'crown',
    explode: [0, 2.05, 0],
    maquetteRole: 'accent',
  });
  ctx.addPart(ctx.geo(new THREE.CylinderGeometry(0.28, 0.36, 0.88, 16)), chromeMat, {
    pos: [0, 6.4, 0],
    layer: 'crown',
    explode: [0, 2.45, 0],
    maquetteRole: 'accent',
    wireRole: 'accent',
  });
  ctx.addPart(
    ctx.geo(new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
    crownGlowMat,
    { pos: [0, 6.84, 0], layer: 'crown', explode: [0, 2.7, 0], maquetteRole: 'accent' },
  );
  // Broadcast Spire Needle
  ctx.addPart(ctx.geo(new THREE.CylinderGeometry(0.014, 0.055, 1.05, 10)), chromeMat, {
    pos: [0, 7.56, 0],
    layer: 'crown',
    explode: [0, 3.1, 0],
    maquetteRole: 'accent',
  });
}

export function buildArchitectureModel(id: LandmarkId): BuiltArchitecture {
  const ctx = new ArchitectureBuilderContext();
  switch (id) {
    case 'temple-of-heaven':
      buildTempleOfHeaven(ctx);
      break;
    case 'eiffel':
      buildEiffelTower(ctx);
      break;
    case 'taj-mahal':
      buildTajMahal(ctx);
      break;
    case 'sydney-opera':
      buildSydneyOperaHouse(ctx);
      break;
    case 'giza-pyramid':
      buildGizaPyramid(ctx);
      break;
    case 'colosseum':
      buildColosseum(ctx);
      break;
    case 'parthenon':
      buildParthenon(ctx);
      break;
    case 'burj-khalifa':
      buildBurjKhalifa(ctx);
      break;
    case 'kinkaku-ji':
      buildKinkakuJi(ctx);
      break;
    case 'empire-state':
      buildEmpireState(ctx);
      break;
  }
  return ctx.finalize();
}
