import * as THREE from 'three';
import {
  CONTINENT_POLYGONS,
  LANDMARKS,
  type LandmarkId,
} from '../../data/landmarks';
import {
  computeGreatCircleArc,
  findLandContinent,
  generateFibonacciSphere,
  latLonToCartesian,
} from '../../utils/globeMath';

export const EARTH_RADIUS = 2.6;

export interface GlobePinRig {
  id: LandmarkId;
  group: THREE.Group;
  surfacePos: THREE.Vector3;
  normal: THREE.Vector3;
  gem: THREE.Mesh;
  halo: THREE.Mesh;
  hitMesh: THREE.Mesh;
  baseColor: THREE.Color;
}

export interface EarthAssembly {
  root: THREE.Group;
  globeGroup: THREE.Group;
  meridianRing: THREE.Group;
  starField: THREE.Points;
  pins: GlobePinRig[];
  hitTargets: THREE.Object3D[];
  dispose: () => void;
}

const ARC_PAIRS: Array<[LandmarkId, LandmarkId]> = [
  ['temple-of-heaven', 'kinkaku-ji'],
  ['temple-of-heaven', 'taj-mahal'],
  ['taj-mahal', 'burj-khalifa'],
  ['burj-khalifa', 'giza-pyramid'],
  ['giza-pyramid', 'parthenon'],
  ['parthenon', 'colosseum'],
  ['colosseum', 'eiffel'],
  ['eiffel', 'empire-state'],
  ['kinkaku-ji', 'sydney-opera'],
  ['sydney-opera', 'taj-mahal'],
];

export function buildProceduralEarth(): EarthAssembly {
  const root = new THREE.Group();
  const globeGroup = new THREE.Group();
  root.add(globeGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Deep Ocean Core Sphere (zero textures, calibrated PBR sheen)
  const oceanGeo = trackGeo(new THREE.SphereGeometry(EARTH_RADIUS, 64, 48));
  const oceanMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e223a,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
    }),
  );
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  globeGroup.add(oceanMesh);

  // Subtle bathymetric inner core grid (lat/lon graticule every 15 degrees)
  const graticulePositions: number[] = [];
  const majorPositions: number[] = [];
  const rGrid = EARTH_RADIUS + 0.008;

  for (let lat = -75; lat <= 75; lat += 15) {
    const targetArr = lat === 0 ? majorPositions : graticulePositions;
    const steps = 96;
    for (let i = 0; i < steps; i++) {
      const lonA = -180 + (i / steps) * 360;
      const lonB = -180 + ((i + 1) / steps) * 360;
      const pA = latLonToCartesian(lat, lonA, rGrid);
      const pB = latLonToCartesian(lat, lonB, rGrid);
      targetArr.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    }
  }
  for (let lon = -180; lon < 180; lon += 15) {
    const targetArr = lon === 0 ? majorPositions : graticulePositions;
    const steps = 64;
    for (let i = 0; i < steps; i++) {
      const latA = -84 + (i / steps) * 168;
      const latB = -84 + ((i + 1) / steps) * 168;
      const pA = latLonToCartesian(latA, lon, rGrid);
      const pB = latLonToCartesian(latB, lon, rGrid);
      targetArr.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    }
  }

  const gridGeo = trackGeo(new THREE.BufferGeometry());
  gridGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(graticulePositions, 3),
  );
  const gridMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x304f73,
      transparent: true,
      opacity: 0.32,
    }),
  );
  globeGroup.add(new THREE.LineSegments(gridGeo, gridMat));

  const majorGridGeo = trackGeo(new THREE.BufferGeometry());
  majorGridGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(majorPositions, 3),
  );
  const majorGridMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xd4a853,
      transparent: true,
      opacity: 0.42,
    }),
  );
  globeGroup.add(new THREE.LineSegments(majorGridGeo, majorGridMat));

  // 2. Raised 3D Hexagonal Continent Platelets via Fibonacci Sphere Sampling
  const samplePoints = generateFibonacciSphere(4200);
  const landSamples: Array<{
    x: number;
    y: number;
    z: number;
    lat: number;
    lon: number;
    biome: 'temperate' | 'arid' | 'tropical' | 'arctic' | 'highland';
  }> = [];

  for (const pt of samplePoints) {
    const poly = findLandContinent(pt.lat, pt.lon);
    if (poly) {
      landSamples.push({
        x: pt.x,
        y: pt.y,
        z: pt.z,
        lat: pt.lat,
        lon: pt.lon,
        biome: poly.biome,
      });
    }
  }

  const tileGeo = trackGeo(new THREE.CylinderGeometry(0.054, 0.06, 0.064, 6));
  const tileMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.14,
      flatShading: true,
    }),
  );
  const landInstanced = new THREE.InstancedMesh(
    tileGeo,
    tileMat,
    landSamples.length,
  );
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const normalVec = new THREE.Vector3();
  const color = new THREE.Color();

  for (let i = 0; i < landSamples.length; i++) {
    const s = landSamples[i];
    normalVec.set(s.x, s.y, s.z).normalize();

    // Deterministic gentle topographic elevation ripple
    const topo =
      0.5 +
      0.5 *
        Math.sin(s.lat * 0.24 + s.lon * 0.17) *
        Math.cos(s.lon * 0.11 - s.lat * 0.19);
    const heightScale = 0.72 + topo * 0.82;
    const tileRadius = EARTH_RADIUS + 0.01 + heightScale * 0.015;

    dummy.position.copy(normalVec).multiplyScalar(tileRadius);
    dummy.quaternion.setFromUnitVectors(upVec, normalVec);
    dummy.scale.set(1.0, heightScale, 1.0);
    dummy.updateMatrix();
    landInstanced.setMatrixAt(i, dummy.matrix);

    // Biome + latitude architectural color harmony
    const absLat = Math.abs(s.lat);
    if (absLat > 65 || s.biome === 'arctic') {
      color.setHex(0xb8c6d4);
    } else if (s.biome === 'arid' && absLat < 35) {
      color.setHex(0x9a825c);
    } else if (s.biome === 'tropical' && absLat < 22) {
      color.setHex(0x366957);
    } else {
      color.setHex(topo > 0.68 ? 0x6b6756 : 0x436a5a);
    }
    color.offsetHSL(0, 0, (topo - 0.5) * 0.06);
    landInstanced.setColorAt(i, color);
  }
  landInstanced.instanceMatrix.needsUpdate = true;
  if (landInstanced.instanceColor) {
    landInstanced.instanceColor.needsUpdate = true;
  }
  landInstanced.computeBoundingSphere();
  globeGroup.add(landInstanced);

  // 3. Crisp Raised Champagne-Brass Coastline Contours
  const coastPositions: number[] = [];
  const rCoast = EARTH_RADIUS + 0.044;
  for (const poly of CONTINENT_POLYGONS) {
    const ring = poly.ring;
    for (let i = 0; i < ring.length - 1; i++) {
      const [lon1, lat1] = ring[i];
      const [lon2, lat2] = ring[i + 1];
      const dist = Math.hypot(lon2 - lon1, lat2 - lat1);
      const subSteps = Math.max(1, Math.ceil(dist / 5));
      for (let s = 0; s < subSteps; s++) {
        const tA = s / subSteps;
        const tB = (s + 1) / subSteps;
        const pA = latLonToCartesian(
          lat1 + (lat2 - lat1) * tA,
          lon1 + (lon2 - lon1) * tA,
          rCoast,
        );
        const pB = latLonToCartesian(
          lat1 + (lat2 - lat1) * tB,
          lon1 + (lon2 - lon1) * tB,
          rCoast,
        );
        coastPositions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
      }
    }
  }
  const coastGeo = trackGeo(new THREE.BufferGeometry());
  coastGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(coastPositions, 3),
  );
  const coastMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xd9b366,
      transparent: true,
      opacity: 0.72,
    }),
  );
  globeGroup.add(new THREE.LineSegments(coastGeo, coastMat));

  // 4. Pure-GLSL Fresnel Atmospheric Rim Shell (Zero Textures)
  const atmoGeo = trackGeo(new THREE.SphereGeometry(EARTH_RADIUS * 1.12, 48, 36));
  const atmoMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: {
        uColorInner: { value: new THREE.Color(0x5b9bd5) },
        uColorOuter: { value: new THREE.Color(0xd4a853) },
      },
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vViewPos;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          vNormalWorld = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec3 vNormalWorld;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(clamp(1.0 + dot(vNormalWorld, viewDir), 0.0, 1.0), 3.0);
          vec3 col = mix(uColorInner, uColorOuter, fresnel * 0.35);
          gl_FragColor = vec4(col, fresnel * 0.58);
        }
      `,
    }),
  );
  globeGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

  // 5. Great-Circle Architectural Connection Arcs
  const arcLinePositions: number[] = [];
  for (const [idA, idB] of ARC_PAIRS) {
    const a = LANDMARKS.find((l) => l.id === idA);
    const b = LANDMARKS.find((l) => l.id === idB);
    if (!a || !b) continue;
    const pts = computeGreatCircleArc(
      a.lat,
      a.lon,
      b.lat,
      b.lon,
      EARTH_RADIUS + 0.055,
      36,
      0.34,
    );
    for (let i = 0; i < pts.length - 1; i++) {
      arcLinePositions.push(
        pts[i].x,
        pts[i].y,
        pts[i].z,
        pts[i + 1].x,
        pts[i + 1].y,
        pts[i + 1].z,
      );
    }
  }
  const arcsGeo = trackGeo(new THREE.BufferGeometry());
  arcsGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(arcLinePositions, 3),
  );
  const arcsMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xd4a853,
      transparent: true,
      opacity: 0.28,
    }),
  );
  globeGroup.add(new THREE.LineSegments(arcsGeo, arcsMat));

  // 6. Outer Calibrated Brass Observatory Ring
  const meridianRing = new THREE.Group();
  meridianRing.rotation.z = THREE.MathUtils.degToRad(23.4);
  root.add(meridianRing);

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a853,
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const outerTrackGeo = trackGeo(new THREE.TorusGeometry(3.32, 0.011, 10, 128));
  const outerTrack = new THREE.Mesh(outerTrackGeo, brassMat);
  outerTrack.rotation.x = Math.PI / 2;
  meridianRing.add(outerTrack);

  const tickGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.012, 0.08));
  const tickCount = 72;
  const ticks = new THREE.InstancedMesh(tickGeo, brassMat, tickCount);
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const major = i % 6 === 0;
    dummy.position.set(Math.cos(angle) * 3.32, 0, Math.sin(angle) * 3.32);
    dummy.rotation.set(0, -angle + Math.PI / 2, 0);
    dummy.scale.set(major ? 1.5 : 0.8, 1, major ? 1.6 : 0.75);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  ticks.instanceMatrix.needsUpdate = true;
  ticks.computeBoundingSphere();
  meridianRing.add(ticks);

  // 7. Interactive 3D Landmark Beacons at exact (lat, lon)
  const pinBaseGeo = trackGeo(new THREE.TorusGeometry(0.075, 0.014, 10, 24));
  const pinStemGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.016, 0.22, 8));
  const pinGemGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 0));
  const pinHaloGeo = trackGeo(new THREE.TorusGeometry(0.125, 0.009, 10, 28));
  const hitSphereGeo = trackGeo(new THREE.SphereGeometry(0.22, 12, 10));
  const hitSphereMat = trackMat(
    new THREE.MeshBasicMaterial({ visible: false }),
  );

  const pins: GlobePinRig[] = [];
  const hitTargets: THREE.Object3D[] = [];

  for (const landmark of LANDMARKS) {
    const pos = latLonToCartesian(landmark.lat, landmark.lon, EARTH_RADIUS + 0.046);
    const surfacePos = new THREE.Vector3(pos.x, pos.y, pos.z);
    const normal = surfacePos.clone().normalize();
    const baseColor = new THREE.Color(landmark.accentHex);

    const group = new THREE.Group();
    group.position.copy(surfacePos);
    group.quaternion.setFromUnitVectors(upVec, normal);

    const baseRing = new THREE.Mesh(pinBaseGeo, brassMat);
    baseRing.rotation.x = Math.PI / 2;
    group.add(baseRing);

    const stem = new THREE.Mesh(pinStemGeo, brassMat);
    stem.position.y = 0.11;
    group.add(stem);

    const gemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.65,
      }),
    );
    const gem = new THREE.Mesh(pinGemGeo, gemMat);
    gem.position.y = 0.26;
    group.add(gem);

    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf4d48c,
        transparent: true,
        opacity: 0.55,
      }),
    );
    const halo = new THREE.Mesh(pinHaloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.02;
    group.add(halo);

    const hitMesh = new THREE.Mesh(hitSphereGeo, hitSphereMat);
    hitMesh.position.y = 0.18;
    hitMesh.userData.landmarkId = landmark.id;
    group.add(hitMesh);

    globeGroup.add(group);
    pins.push({
      id: landmark.id,
      group,
      surfacePos,
      normal,
      gem,
      halo,
      hitMesh,
      baseColor,
    });
    hitTargets.push(hitMesh);
  }

  // 8. Pure Geometric Starfield
  const starCount = 340;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = ((i * 73.137) % 1000) / 1000;
    const v = ((i * 29.873) % 1000) / 1000;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const rad = 18 + ((i * 19) % 16);
    starPositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = rad * Math.cos(phi);
    starPositions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xd8dce6,
      size: 0.08,
      transparent: true,
      opacity: 0.55,
      sizeAttenuation: true,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  root.add(starField);

  return {
    root,
    globeGroup,
    meridianRing,
    starField,
    pins,
    hitTargets,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
