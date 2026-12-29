import * as THREE from 'three';
import { LANDMARKS, type LandmarkItem } from '../data/landmarks';
import { latLonToCartesian } from '../utils/globeMath';

export const EARTH_RADIUS = 2.6;

const vertexShader = `
  varying vec2 mapUv;
  varying vec3 worldPosition;
  varying vec3 worldNormal;

  void main() {
    mapUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    worldPosition = world.xyz;
    worldNormal = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const surfaceShader = `
  uniform sampler2D dayMap;
  uniform sampler2D cloudMap;
  uniform sampler2D nightMap;
  uniform vec3 sun;
  varying vec2 mapUv;
  varying vec3 worldPosition;
  varying vec3 worldNormal;

  void main() {
    vec3 n = normalize(worldNormal);
    vec3 view = normalize(cameraPosition - worldPosition);
    float lit = dot(n, sun);
    float day = smoothstep(-0.18, 0.48, lit);
    vec3 albedo = texture2D(dayMap, mapUv).rgb;
    float cloudShadow = texture2D(cloudMap, mapUv + vec2(0.0013, -0.0019)).r;
    vec3 surface = albedo * mix(vec3(0.14, 0.19, 0.29), vec3(1.18, 1.16, 1.12), day);
    surface *= 1.0 - smoothstep(0.23, 0.8, cloudShadow) * day * 0.18;

    float water = smoothstep(0.012, 0.11, albedo.b - max(albedo.r, albedo.g))
      * (1.0 - smoothstep(0.13, 0.35, albedo.r));
    float sunGlint = pow(max(dot(n, normalize(sun + view)), 0.0), 42.0);
    surface += vec3(0.28, 0.40, 0.54) * water * sunGlint * day * 0.54;

    float cityLights = pow(texture2D(nightMap, mapUv).r, 1.45);
    surface += vec3(1.0, 0.58, 0.25) * cityLights * (1.0 - smoothstep(-0.18, 0.18, lit)) * 0.55;

    float limb = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.5);
    surface += vec3(0.08, 0.28, 0.60) * limb * (0.18 + 0.54 * day);
    gl_FragColor = vec4(surface, 1.0);
    #include <colorspace_fragment>
  }
`;

const cloudsShader = `
  uniform sampler2D cloudMap;
  uniform vec3 sun;
  varying vec2 mapUv;
  varying vec3 worldNormal;

  void main() {
    float cover = smoothstep(0.12, 0.97, texture2D(cloudMap, mapUv).r);
    float light = smoothstep(-0.19, 0.62, dot(normalize(worldNormal), sun));
    vec3 cloud = mix(vec3(0.055, 0.083, 0.13), vec3(0.91, 0.95, 1.0), light);
    gl_FragColor = vec4(cloud, cover * 0.85);
    #include <colorspace_fragment>
  }
`;

const atmosphereShader = `
  uniform vec3 sun;
  varying vec3 worldPosition;
  varying vec3 worldNormal;

  void main() {
    vec3 ray = normalize(worldPosition - cameraPosition);
    vec3 closest = cameraPosition - ray * dot(cameraPosition, ray);
    float height = (length(closest) - ${EARTH_RADIUS.toFixed(2)}) / ${(EARTH_RADIUS * 0.055).toFixed(3)};
    float density = exp(-max(height, 0.0) * 4.6) * (1.0 - smoothstep(0.58, 1.0, height));
    float light = smoothstep(-0.45, 0.62, dot(normalize(worldNormal), sun));
    gl_FragColor = vec4(vec3(0.075, 0.29, 0.67), density * mix(0.14, 0.76, light));
    #include <colorspace_fragment>
  }
`;

export function buildSatelliteEarth(
  maxTextureSize: number,
  anisotropy: number,
  options: {
    assetBaseUrl?: string;
    landmarks?: ReadonlyArray<LandmarkItem>;
  } = {},
) {
  const root = new THREE.Group();
  const globeGroup = new THREE.Group();
  root.add(globeGroup);

  const rawBase = options.assetBaseUrl ?? `${import.meta.env.BASE_URL}assets/landmarks/`;
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const landmarkList = options.landmarks ?? LANDMARKS;

  const textures: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();
  const loadMap = (file: string, colorSpace: THREE.ColorSpace = THREE.NoColorSpace) => {
    const texture = loader.load(`${normalizedBase}${file}`);
    texture.colorSpace = colorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(anisotropy, 8);
    textures.push(texture);
    return { value: texture };
  };
  const sun = { value: new THREE.Vector3() };
  const cloudMap = loadMap('earth-clouds.webp');
  const dayMap = loadMap(maxTextureSize >= 4096 ? 'earth-day.webp' : 'earth-day-small.webp', THREE.SRGBColorSpace);
  const nightMap = loadMap('earth-night.webp');
  const geometry = new THREE.SphereGeometry(EARTH_RADIUS, 96, 64);
  const surface = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { dayMap, cloudMap, nightMap, sun },
    vertexShader,
    fragmentShader: surfaceShader,
  }));
  globeGroup.add(surface);

  const cloudLayer = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { cloudMap, sun },
    vertexShader,
    fragmentShader: cloudsShader,
    transparent: true,
    depthWrite: false,
  }));
  cloudLayer.scale.setScalar(1.006);
  cloudLayer.renderOrder = 1;
  globeGroup.add(cloudLayer);

  const atmosphere = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { sun },
    vertexShader,
    fragmentShader: atmosphereShader,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
  }));
  atmosphere.scale.setScalar(1.055);
  globeGroup.add(atmosphere);

  const pinGeometry = new THREE.SphereGeometry(0.17, 12, 8);
  const pinMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const pins = landmarkList.map(({ id, lat, lon }) => {
    const p = latLonToCartesian(lat, lon, EARTH_RADIUS + 0.013);
    const surfacePos = new THREE.Vector3(p.x, p.y, p.z);
    const normal = surfacePos.clone().normalize();
    const hitTarget = new THREE.Mesh(pinGeometry, pinMaterial);
    hitTarget.position.copy(surfacePos);
    hitTarget.userData.landmarkId = id;
    globeGroup.add(hitTarget);
    return { id, surfacePos, normal, hitTarget };
  });

  const starGeometry = new THREE.BufferGeometry();
  const starPositions = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    const azimuth = i * 2.39996323;
    const y = 1 - 2 * ((i + 0.5) / 420);
    const r = Math.sqrt(1 - y * y);
    starPositions.set([45 * Math.cos(azimuth) * r, 45 * y, 45 * Math.sin(azimuth) * r], i * 3);
  }
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
    color: 0xa4b8d4,
    size: 0.058,
    opacity: 0.48,
    transparent: true,
    depthWrite: false,
    fog: false,
  }));
  root.add(stars);

  return {
    root,
    globeGroup,
    surface,
    pins,
    hitTargets: pins.map((pin) => pin.hitTarget),
    updateSun(camera: THREE.Camera) {
      // Keep the terminator near the limb as the visitor orbits the Earth.
      sun.value.set(-0.73, 0.40, 0.79).applyQuaternion(camera.quaternion).normalize();
    },
    dispose() {
      geometry.dispose();
      pinGeometry.dispose();
      pinMaterial.dispose();
      starGeometry.dispose();
      surface.material.dispose();
      cloudLayer.material.dispose();
      atmosphere.material.dispose();
      stars.material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
