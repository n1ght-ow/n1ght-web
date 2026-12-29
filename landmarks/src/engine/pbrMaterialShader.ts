import * as THREE from 'three';

export type PbrSurfaceType =
  | 'masonry'
  | 'marble'
  | 'sandstone'
  | 'brushedMetal'
  | 'gildedMetal'
  | 'wroughtIron'
  | 'bronze'
  | 'glazedCeramic'
  | 'architecturalGlass'
  | 'timber'
  | 'lacquer'
  | 'water'
  | 'plaster'
  | 'sydneyCeramic';

export interface PbrSurfaceProfile {
  /** Shader profile index mapped to GLSL micro-surface procedural evaluation. */
  shaderId: number;
  /** Spatial frequency multiplier in object space. */
  scale: number;
  /** Albedo micro-variation amplitude. */
  albedoVar: number;
  /** Roughness map modulation amplitude in the metallic-roughness workflow. */
  roughnessVar: number;
  /** Metalness map modulation amplitude (patina / seam / oxidation coupling). */
  metalnessVar: number;
  /** Derivative bump normal perturbation strength. */
  bumpStrength: number;
  /** Micro-cavity + crevice ambient/specular occlusion strength. */
  cavityStrength: number;
  /** Calibrated IBL environment reflection multiplier. */
  envMapIntensity: number;
  /** Optional physical clearcoat layer strength for glazed/lacquered/wet surfaces. */
  clearcoat?: number;
  /** Optional clearcoat roughness. */
  clearcoatRoughness?: number;
}

export const PBR_SURFACE_PROFILES: Record<PbrSurfaceType, PbrSurfaceProfile> = {
  masonry: {
    shaderId: 0,
    scale: 6.5,
    albedoVar: 0.18,
    roughnessVar: 0.22,
    metalnessVar: 0.0,
    bumpStrength: 0.0085,
    cavityStrength: 0.26,
    envMapIntensity: 0.82,
  },
  marble: {
    shaderId: 1,
    scale: 3.4,
    albedoVar: 0.13,
    roughnessVar: 0.15,
    metalnessVar: 0.0,
    bumpStrength: 0.0038,
    cavityStrength: 0.18,
    envMapIntensity: 1.02,
    clearcoat: 0.20,
    clearcoatRoughness: 0.34,
  },
  sandstone: {
    shaderId: 2,
    scale: 4.8,
    albedoVar: 0.24,
    roughnessVar: 0.20,
    metalnessVar: 0.0,
    bumpStrength: 0.012,
    cavityStrength: 0.30,
    envMapIntensity: 0.78,
  },
  brushedMetal: {
    shaderId: 3,
    scale: 12.0,
    albedoVar: 0.07,
    roughnessVar: 0.13,
    metalnessVar: 0.12,
    bumpStrength: 0.0032,
    cavityStrength: 0.18,
    envMapIntensity: 1.32,
  },
  gildedMetal: {
    shaderId: 4,
    scale: 9.0,
    albedoVar: 0.09,
    roughnessVar: 0.14,
    metalnessVar: 0.10,
    bumpStrength: 0.0042,
    cavityStrength: 0.18,
    envMapIntensity: 1.36,
  },
  wroughtIron: {
    shaderId: 5,
    scale: 8.5,
    albedoVar: 0.16,
    roughnessVar: 0.24,
    metalnessVar: 0.26,
    bumpStrength: 0.0068,
    cavityStrength: 0.28,
    envMapIntensity: 1.16,
  },
  bronze: {
    shaderId: 5,
    scale: 7.5,
    albedoVar: 0.15,
    roughnessVar: 0.22,
    metalnessVar: 0.20,
    bumpStrength: 0.0058,
    cavityStrength: 0.26,
    envMapIntensity: 1.24,
  },
  glazedCeramic: {
    shaderId: 6,
    scale: 10.5,
    albedoVar: 0.07,
    roughnessVar: 0.24,
    metalnessVar: 0.0,
    bumpStrength: 0.0042,
    cavityStrength: 0.12,
    envMapIntensity: 1.18,
    clearcoat: 0.76,
    clearcoatRoughness: 0.14,
  },
  architecturalGlass: {
    shaderId: 7,
    scale: 8.5,
    albedoVar: 0.07,
    roughnessVar: 0.10,
    metalnessVar: 0.08,
    bumpStrength: 0.0026,
    cavityStrength: 0.10,
    envMapIntensity: 1.36,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
  },
  timber: {
    shaderId: 8,
    scale: 9.5,
    albedoVar: 0.20,
    roughnessVar: 0.18,
    metalnessVar: 0.0,
    bumpStrength: 0.0070,
    cavityStrength: 0.24,
    envMapIntensity: 0.84,
  },
  lacquer: {
    shaderId: 8,
    scale: 8.0,
    albedoVar: 0.09,
    roughnessVar: 0.14,
    metalnessVar: 0.0,
    bumpStrength: 0.0032,
    cavityStrength: 0.16,
    envMapIntensity: 1.10,
    clearcoat: 0.54,
    clearcoatRoughness: 0.22,
  },
  water: {
    shaderId: 9,
    scale: 5.8,
    albedoVar: 0.08,
    roughnessVar: 0.07,
    metalnessVar: 0.04,
    bumpStrength: 0.0105,
    cavityStrength: 0.10,
    envMapIntensity: 1.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  },
  plaster: {
    shaderId: 10,
    scale: 7.2,
    albedoVar: 0.11,
    roughnessVar: 0.14,
    metalnessVar: 0.0,
    bumpStrength: 0.0044,
    cavityStrength: 0.22,
    envMapIntensity: 0.86,
  },
  sydneyCeramic: {
    shaderId: 11,
    scale: 1,
    albedoVar: 0.032,
    roughnessVar: 0.13,
    metalnessVar: 0.0,
    bumpStrength: 0.0013,
    cavityStrength: 0.16,
    envMapIntensity: 1.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  },
};

export interface PbrMaterialOptions {
  color: number;
  roughness: number;
  metalness?: number;
  surface?: PbrSurfaceType;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  ior?: number;
  reflectivity?: number;
  envMapIntensity?: number;
  scale?: number;
  bumpStrength?: number;
  specializeSurface?: boolean;
}

const PBR_VERTEX_PARS = /* glsl */ `
varying vec3 vPbrObjPos;
varying vec3 vPbrObjNormal;
varying vec3 vPbrWorldPos;
varying vec3 vPbrWorldNormal;
varying vec2 vPbrUv;
attribute vec2 pbrUv;
`;

const PBR_VERTEX_BEGIN = /* glsl */ `
#include <begin_vertex>
vPbrObjPos = position;
vPbrUv = pbrUv;
vec3 pbrSafeNormal = length(objectNormal) > 1e-6 ? normalize(objectNormal) : vec3(0.0, 1.0, 0.0);
vPbrObjNormal = pbrSafeNormal;
vec4 pbrWorldPosition = modelMatrix * vec4(transformed, 1.0);
vPbrWorldPos = pbrWorldPosition.xyz;
vec3 pbrWorldNormRaw = mat3(modelMatrix) * pbrSafeNormal;
vPbrWorldNormal = length(pbrWorldNormRaw) > 1e-6 ? normalize(pbrWorldNormRaw) : vec3(0.0, 1.0, 0.0);
`;

const PBR_FRAGMENT_PARS = /* glsl */ `
uniform float uPbrProfile;
uniform float uPbrScale;
uniform float uPbrAlbedoVar;
uniform float uPbrRoughVar;
uniform float uPbrMetalVar;
uniform float uPbrBumpStrength;
uniform float uPbrCavityStrength;

varying vec3 vPbrObjPos;
varying vec3 vPbrObjNormal;
varying vec3 vPbrWorldPos;
varying vec3 vPbrWorldNormal;
varying vec2 vPbrUv;

float pbrHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float pbrNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(pbrHash3(i + vec3(0.0, 0.0, 0.0)), pbrHash3(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(pbrHash3(i + vec3(0.0, 1.0, 0.0)), pbrHash3(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(pbrHash3(i + vec3(0.0, 0.0, 1.0)), pbrHash3(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(pbrHash3(i + vec3(0.0, 1.0, 1.0)), pbrHash3(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

float pbrFilteredNoise(vec3 p) {
  float fp = length(fwidth(p));
  return mix(pbrNoise3(p), 0.5, smoothstep(0.38, 1.05, fp));
}

float pbrFbm2(vec3 p) {
  float a = pbrFilteredNoise(p);
  float b = pbrFilteredNoise(p * 2.13 + vec3(13.7, 7.1, 19.3));
  return a * 0.68 + b * 0.32;
}

struct PbrSurfaceSample {
  float albedoMod;
  float roughDelta;
  float metalDelta;
  float height;
  float cavity;
};

PbrSurfaceSample evalArchitecturalPbr(vec3 objPos, vec3 objNorm, vec3 worldPos, vec3 worldNorm) {
  PbrSurfaceSample s;
  s.albedoMod = 1.0;
  s.roughDelta = 0.0;
  s.metalDelta = 0.0;
  s.height = 0.0;
  s.cavity = 1.0;

  vec3 p = objPos * uPbrScale;
  float macro = pbrFbm2(p * 0.42);
  float micro = pbrFilteredNoise(p * 2.6);
  float upFace = clamp(worldNorm.y, 0.0, 1.0);
  float baseGrounding = smoothstep(0.0, 0.42, max(worldPos.y, 0.0));
  #if defined( ARCH_PBR_SURFACE )
    const int prof = ARCH_PBR_SURFACE;
  #else
    int prof = int(uPbrProfile + 0.5);
  #endif

  if (prof == 0) {
    // Architectural masonry / ashlar limestone / travertine
    float courseY = objPos.y * uPbrScale * 1.45;
    float rowIdx = floor(courseY);
    float lateral = (abs(objNorm.x) > abs(objNorm.z) ? objPos.z : objPos.x) * uPbrScale * 0.72 + mod(rowIdx, 2.0) * 0.5;
    float fy = fract(courseY);
    float fx = fract(lateral);
    float fw = clamp(length(fwidth(vec2(lateral, courseY))), 0.0, 1.0);
    float jointY = 1.0 - smoothstep(0.03, 0.075, min(fy, 1.0 - fy));
    float jointX = 1.0 - smoothstep(0.025, 0.06, min(fx, 1.0 - fx));
    float mortar = max(jointY, jointX * 0.72) * (1.0 - smoothstep(0.18, 0.52, fw)) * (1.0 - upFace * 0.75);
    float blockTint = pbrHash3(vec3(floor(lateral), rowIdx, floor((objPos.x + objPos.z) * uPbrScale * 0.35))) - 0.5;
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((macro - 0.5) * 0.78 + blockTint * 0.26 - mortar * 0.24);
    s.roughDelta = uPbrRoughVar * ((macro - 0.5) * 0.65 + (micro - 0.5) * 0.35) + mortar * 0.20 + upFace * 0.05;
    s.height = (macro * 0.55 + micro * 0.45) - mortar * 0.55;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (mortar * 0.34 + (1.0 - macro) * 0.34 + (1.0 - baseGrounding) * 0.28), 0.58, 1.0);
  } else if (prof == 1) {
    // Veined polished architectural marble (Makrana, Pentelic, Carrara)
    float warp = pbrFbm2(p * 0.65);
    float veinWave = sin(p.x * 0.9 + p.y * 1.35 + p.z * 0.75 + warp * 5.2);
    float vein = pow(1.0 - abs(veinWave), 5.0);
    float fp = length(fwidth(p * 0.8));
    vein *= 1.0 - smoothstep(0.45, 1.15, fp);
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((macro - 0.5) * 0.45 - vein * 0.75);
    s.roughDelta = uPbrRoughVar * ((macro - 0.5) * 0.45 + vein * 0.72);
    s.height = macro * 0.35 - vein * 0.55;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (vein * 0.45 + (1.0 - baseGrounding) * 0.22), 0.62, 1.0);
  } else if (prof == 2) {
    // Sedimentary stratified sandstone (Petra, Agra, Angkor)
    float strataWarp = pbrFbm2(p * 0.45) * 2.4;
    float band = 0.5 + 0.5 * sin(objPos.y * uPbrScale * 2.4 + strataWarp);
    float fineBand = 0.5 + 0.5 * sin(objPos.y * uPbrScale * 6.8 + strataWarp * 1.7);
    float strata = band * 0.65 + fineBand * 0.35;
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((strata - 0.5) * 0.85 + (micro - 0.5) * 0.35);
    s.roughDelta = uPbrRoughVar * ((1.0 - strata) * 0.55 + (micro - 0.5) * 0.55) + upFace * 0.05;
    s.height = strata * 0.75 + micro * 0.45;
    s.cavity = clamp(1.0 - uPbrCavityStrength * ((1.0 - strata) * 0.48 + (1.0 - baseGrounding) * 0.26), 0.48, 1.0);
  } else if (prof == 3) {
    // Anisotropic brushed stainless steel / aluminum cladding
    vec3 brushCoord = vec3(p.x * 2.8, p.y * 0.26, p.z * 2.8);
    float brush = pbrFilteredNoise(brushCoord);
    float seamY = 1.0 - smoothstep(0.018, 0.055, min(fract(objPos.y * uPbrScale * 0.32), 1.0 - fract(objPos.y * uPbrScale * 0.32)));
    float fw = length(fwidth(objPos.y * uPbrScale * 0.32));
    seamY *= 1.0 - smoothstep(0.25, 0.75, fw);
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((brush - 0.5) * 0.8 - seamY * 0.65);
    s.roughDelta = uPbrRoughVar * ((brush - 0.5) * 0.9 + (macro - 0.5) * 0.35) + seamY * 0.22;
    s.metalDelta = -uPbrMetalVar * (seamY * 0.85 + (1.0 - brush) * 0.25);
    s.height = brush * 0.42 - seamY * 0.75;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (seamY * 0.65 + (1.0 - baseGrounding) * 0.16), 0.60, 1.0);
  } else if (prof == 4) {
    // Hammered gold leaf / gilded architectural bronze
    vec3 foilGrid = floor(p * 1.15);
    float leafTone = pbrHash3(foilGrid) - 0.5;
    float hammer = pbrFilteredNoise(p * 1.9);
    float patina = smoothstep(0.56, 0.92, 1.0 - macro);
    s.albedoMod = 1.0 + uPbrAlbedoVar * (leafTone * 0.55 + (hammer - 0.5) * 0.45 - patina * 0.28);
    s.roughDelta = uPbrRoughVar * ((hammer - 0.5) * 0.65 + patina * 0.85);
    s.metalDelta = -uPbrMetalVar * (patina * 0.85);
    s.height = hammer * 0.62 + leafTone * 0.25;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (patina * 0.52), 0.68, 1.0);
  } else if (prof == 5) {
    // Painted wrought iron / patinated architectural bronze (true metallic-roughness weathering)
    float oxidation = smoothstep(0.42, 0.85, macro * 0.65 + micro * 0.35);
    float edgeWear = clamp(1.0 - upFace * 0.5, 0.0, 1.0);
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((0.5 - oxidation) * 0.85 + (micro - 0.5) * 0.35);
    s.roughDelta = uPbrRoughVar * ((oxidation - 0.45) * 1.15 + upFace * 0.25);
    // Oxidized / dusty pockets drop metalness toward dielectric while exposed iron gleams
    s.metalDelta = uPbrMetalVar * ((0.42 - oxidation) * 1.15 + edgeWear * 0.18);
    s.height = (1.0 - oxidation) * 0.55 + micro * 0.45;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (oxidation * 0.55 + (1.0 - baseGrounding) * 0.25), 0.54, 1.0);
  } else if (prof == 6) {
    // Glazed ceramic / terracotta roof tiles & architectural shells (subtle specular seam contrast, zero dark speckling)
    vec2 tileUv = vec2(objPos.x + objPos.z, objPos.y * 1.25) * uPbrScale * 0.68;
    vec2 fTile = fract(tileUv);
    float fw = length(fwidth(tileUv));
    float grout = max(
      1.0 - smoothstep(0.025, 0.065, min(fTile.x, 1.0 - fTile.x)),
      1.0 - smoothstep(0.025, 0.065, min(fTile.y, 1.0 - fTile.y))
    ) * (1.0 - smoothstep(0.14, 0.42, fw));
    float tileVar = pbrHash3(vec3(floor(tileUv), floor(objPos.z * 2.0))) - 0.5;
    s.albedoMod = 1.0 + uPbrAlbedoVar * (tileVar * 0.36 + (macro - 0.5) * 0.42 - grout * 0.14);
    s.roughDelta = uPbrRoughVar * ((macro - 0.5) * 0.28) + grout * 0.38;
    s.height = (1.0 - grout) * 0.45 + macro * 0.25;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (grout * 0.28 + (1.0 - macro) * 0.16), 0.82, 1.0);
  } else if (prof == 11) {
    // Sydney Opera House shell lids. The 120mm tile borders and bevels come from
    // a repeated UV texture; this layer supplies only the large lid/chevron beds
    // so the two scales do not fight at grazing angles.
    vec2 shellUv = vPbrUv;
    float ribBay = shellUv.y / 26.0;
    float bedRow = abs(fract(ribBay) - 0.5) * 2.0;
    // The longest rib contains 13 precast segments in about 64m. This
    // repeating pattern approximates their average pitch, without a lid schedule.
    float lidPitch = (shellUv.x + bedRow * 11.0) / 41.0;
    float bayEdge = min(fract(ribBay), 1.0 - fract(ribBay));
    float lidEdge = min(fract(lidPitch), 1.0 - fract(lidPitch));
    float panelSeam = (1.0 - smoothstep(0.006, 0.030, bayEdge))
      * (1.0 - smoothstep(0.035, 0.15, fwidth(ribBay)));
    float bedSeam = (1.0 - smoothstep(0.005, 0.022, lidEdge))
      * (1.0 - smoothstep(0.022, 0.11, fwidth(lidPitch)));

    s.albedoMod = 1.0 + uPbrAlbedoVar * (macro - 0.5) * 0.38
      - panelSeam * 0.095 - bedSeam * 0.14;
    s.roughDelta = uPbrRoughVar * (
      (macro - 0.5) * 0.22 + panelSeam * 0.18 + bedSeam * 0.08
    );
    s.height = macro * 0.25 - panelSeam * 0.08 - bedSeam * 0.05;
    s.cavity = clamp(
      1.0 - uPbrCavityStrength * (panelSeam * 0.12 + bedSeam * 0.08),
      0.76,
      1.0
    );
  } else if (prof == 7) {
    // Coated architectural curtain-wall glass (organic per-pane thermal bow + subtle specular pane variance)
    vec2 paneUv = vec2((objPos.x + objPos.z) * 1.15, objPos.y * 0.82) * uPbrScale * 0.58;
    vec2 fp = fract(paneUv);
    float fw = length(fwidth(paneUv));
    float mullion = max(
      1.0 - smoothstep(0.018, 0.048, min(fp.x, 1.0 - fp.x)),
      1.0 - smoothstep(0.018, 0.048, min(fp.y, 1.0 - fp.y))
    ) * (1.0 - smoothstep(0.14, 0.44, fw));
    float paneSeed = pbrHash3(vec3(floor(paneUv), 3.7)) - 0.5;
    float pillow = sin(fp.x * 3.14159) * sin(fp.y * 3.14159) * (0.45 + paneSeed * 0.55) * (1.0 - smoothstep(0.25, 0.72, fw));
    s.albedoMod = 1.0 + uPbrAlbedoVar * (paneSeed * 0.45 - mullion * 0.18);
    s.roughDelta = uPbrRoughVar * (abs(paneSeed) * 0.35) + mullion * 0.22;
    s.metalDelta = uPbrMetalVar * (paneSeed * 0.38 + mullion * 0.45);
    s.height = pillow * 0.52 - mullion * 0.32;
    s.cavity = clamp(1.0 - uPbrCavityStrength * (mullion * 0.28), 0.84, 1.0);
  } else if (prof == 8) {
    // Architectural cypress timber & lacquered wood columns
    vec3 woodCoord = vec3(p.x * 2.4, p.y * 0.35, p.z * 2.4);
    float ring = sin(length(woodCoord.xz) * 2.2 + pbrFbm2(woodCoord * 0.8) * 3.5) * 0.5 + 0.5;
    float fiber = pbrFilteredNoise(woodCoord * 2.2);
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((ring - 0.5) * 0.65 + (fiber - 0.5) * 0.45);
    s.roughDelta = uPbrRoughVar * ((1.0 - ring) * 0.45 + (fiber - 0.5) * 0.55);
    s.height = ring * 0.48 + fiber * 0.52;
    s.cavity = clamp(1.0 - uPbrCavityStrength * ((1.0 - fiber) * 0.35 + (1.0 - baseGrounding) * 0.22), 0.58, 1.0);
  } else if (prof == 9) {
    // Reflective harbor / mirror pond water ripples
    float r1 = pbrFilteredNoise(vec3(objPos.x * uPbrScale * 1.1, 0.0, objPos.z * uPbrScale * 1.1));
    float r2 = pbrFilteredNoise(vec3(objPos.x * uPbrScale * 2.4 + 4.1, 0.0, objPos.z * uPbrScale * 1.9 - 2.3));
    float ripple = r1 * 0.62 + r2 * 0.38;
    s.albedoMod = 1.0 + uPbrAlbedoVar * (ripple - 0.5);
    s.roughDelta = uPbrRoughVar * (ripple - 0.5);
    s.height = ripple * 1.15;
    s.cavity = 1.0;
  } else {
    // Matte architectural lime plaster / maquette gesso
    s.albedoMod = 1.0 + uPbrAlbedoVar * ((macro - 0.5) * 0.65 + (micro - 0.5) * 0.35);
    s.roughDelta = uPbrRoughVar * ((macro - 0.5) * 0.6 + (micro - 0.5) * 0.4);
    s.height = macro * 0.6 + micro * 0.4;
    s.cavity = clamp(1.0 - uPbrCavityStrength * ((1.0 - macro) * 0.35 + (1.0 - baseGrounding) * 0.24), 0.62, 1.0);
  }

  return s;
}
`;

const PBR_COLOR_CHUNK = /* glsl */ `
#include <color_fragment>
PbrSurfaceSample pbrSample = evalArchitecturalPbr(vPbrObjPos, vPbrObjNormal, vPbrWorldPos, vPbrWorldNormal);
diffuseColor.rgb *= clamp(pbrSample.albedoMod, 0.55, 1.38);
`;

const PBR_ROUGHNESS_CHUNK = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + pbrSample.roughDelta, 0.04, 0.99);
`;

const PBR_METALNESS_CHUNK = /* glsl */ `
#include <metalnessmap_fragment>
metalnessFactor = clamp(metalnessFactor + pbrSample.metalDelta, 0.0, 1.0);
`;

const PBR_NORMAL_CHUNK = /* glsl */ `
#include <normal_fragment_maps>
{
  vec3 pbrDx = dFdx(-vViewPosition);
  vec3 pbrDy = dFdy(-vViewPosition);
  vec3 pbrTx = cross(pbrDy, normal);
  vec3 pbrTy = cross(normal, pbrDx);
  float pbrDet = dot(pbrDx, pbrTx);
  float pbrHeight = pbrSample.height * uPbrBumpStrength;
  vec3 pbrGrad = sign(pbrDet) * (dFdx(pbrHeight) * pbrTx + dFdy(pbrHeight) * pbrTy);
  normal = normalize(max(abs(pbrDet), 1e-8) * normal - pbrGrad);
}
`;

const PBR_AO_CHUNK = /* glsl */ `
#include <aomap_fragment>
{
  float pbrAo = pbrSample.cavity;
  reflectedLight.indirectDiffuse *= pbrAo;
  #if defined( USE_CLEARCOAT )
    clearcoatSpecularIndirect *= pbrAo;
  #endif
  #if defined( USE_ENVMAP ) && defined( STANDARD )
    float pbrDotNV = saturate(dot(geometryNormal, geometryViewDir));
    reflectedLight.indirectSpecular *= computeSpecularOcclusion(pbrDotNV, pbrAo, material.roughness);
  #endif
}
`;

/**
 * Pure helper that patches Three.js Standard/Physical vertex & fragment shaders
 * with metallic-roughness PBR micro-surface evaluation and cavity specular occlusion.
 */
export function patchPbrShaderSource(
  vertexShader: string,
  fragmentShader: string,
): { vertexShader: string; fragmentShader: string } {
  const nextVert = vertexShader
    .replace('#include <common>', `#include <common>\n${PBR_VERTEX_PARS}`)
    .replace('#include <begin_vertex>', PBR_VERTEX_BEGIN);

  const nextFrag = fragmentShader
    .replace('#include <common>', `#include <common>\n${PBR_FRAGMENT_PARS}`)
    .replace('#include <color_fragment>', PBR_COLOR_CHUNK)
    .replace('#include <roughnessmap_fragment>', PBR_ROUGHNESS_CHUNK)
    .replace('#include <metalnessmap_fragment>', PBR_METALNESS_CHUNK)
    .replace('#include <normal_fragment_maps>', PBR_NORMAL_CHUNK)
    .replace('#include <aomap_fragment>', PBR_AO_CHUNK);

  return { vertexShader: nextVert, fragmentShader: nextFrag };
}

/**
 * Automatically infers the most appropriate architectural PBR surface profile
 * from a material's base metallic-roughness and optical characteristics when
 * a caller does not specify one explicitly.
 */
export function inferPbrSurfaceType(material: THREE.MeshStandardMaterial): PbrSurfaceType {
  const r = material.roughness;
  const m = material.metalness;
  const hsl = { h: 0, s: 0, l: 0 };
  const srgb = material.color.clone().convertLinearToSRGB();
  srgb.getHSL(hsl);

  const hasClearcoat =
    material instanceof THREE.MeshPhysicalMaterial && material.clearcoat > 0.35;

  // Water: ultra-smooth dark blue-green/teal clearcoat surface
  if (hasClearcoat && r <= 0.12 && hsl.h >= 0.40 && hsl.h <= 0.62 && hsl.l <= 0.35) {
    return 'water';
  }
  // Glazed ceramic roof tiles & shells
  if (hasClearcoat && r <= 0.34 && m <= 0.2) {
    return 'glazedCeramic';
  }
  // High-metalness gold / gilded bronze
  if (m >= 0.65 && hsl.h >= 0.08 && hsl.h <= 0.16 && hsl.s >= 0.35) {
    return 'gildedMetal';
  }
  // Smooth high-metalness brushed steel / aluminum / chrome
  if (m >= 0.65 && r < 0.34) {
    return 'brushedMetal';
  }
  // Weathered patinated bronze or wrought iron
  if (m >= 0.36 && r >= 0.34) {
    return hsl.h >= 0.06 && hsl.h <= 0.14 && hsl.s >= 0.22 && hsl.l >= 0.36 ? 'bronze' : 'wroughtIron';
  }
  // Reflective architectural glass / curtain wall
  if (r <= 0.30 && m >= 0.12 && m <= 0.55) {
    return 'architecturalGlass';
  }
  // Smooth ceramic / enamel / mosaic
  if (r <= 0.38 && m <= 0.22) {
    return 'glazedCeramic';
  }
  // Bright low-saturation smooth stone -> marble
  if (r >= 0.34 && r <= 0.74 && m <= 0.08 && hsl.l >= 0.72 && hsl.s <= 0.45) {
    return 'marble';
  }
  // Warm reddish-terracotta stone -> sandstone
  if (r >= 0.74 && m <= 0.08 && hsl.h >= 0.02 && hsl.h <= 0.08 && hsl.s >= 0.26) {
    return 'sandstone';
  }
  // Crimson / dark lacquered timber
  if (r <= 0.60 && m <= 0.10 && (hsl.h <= 0.04 || hsl.h >= 0.94) && hsl.s >= 0.35) {
    return 'lacquer';
  }
  // Warm brown wood / timber
  if (r >= 0.55 && r <= 0.88 && m <= 0.10 && hsl.h >= 0.04 && hsl.h <= 0.11 && hsl.l <= 0.42) {
    return 'timber';
  }
  // Matte off-white lime plaster
  if (r >= 0.70 && m <= 0.06 && hsl.l >= 0.78 && hsl.s <= 0.45) {
    return 'plaster';
  }
  return 'masonry';
}

/**
 * Calibrates a Three.js MeshStandardMaterial / MeshPhysicalMaterial into a
 * physically-based Metallic-Roughness architectural shader material.
 */
export function applyArchitecturalPbrShader<T extends THREE.MeshStandardMaterial>(
  material: T,
  explicitSurface?: PbrSurfaceType,
  overrides?: Pick<PbrMaterialOptions, 'scale' | 'bumpStrength' | 'envMapIntensity' | 'specializeSurface'>,
): T {
  const surface = explicitSurface ?? inferPbrSurfaceType(material);
  const profile = PBR_SURFACE_PROFILES[surface];

  // Calibrate metallic-roughness bounds for physical plausibility
  material.roughness = THREE.MathUtils.clamp(material.roughness, 0.04, 0.98);
  material.metalness = THREE.MathUtils.clamp(material.metalness, 0.0, 1.0);
  material.envMapIntensity = overrides?.envMapIntensity ?? profile.envMapIntensity;

  if (material instanceof THREE.MeshPhysicalMaterial) {
    if (profile.clearcoat !== undefined && material.clearcoat === 0) {
      material.clearcoat = profile.clearcoat;
    }
    if (profile.clearcoatRoughness !== undefined && material.clearcoat > 0) {
      material.clearcoatRoughness =
        material.clearcoatRoughness > 0 ? material.clearcoatRoughness : profile.clearcoatRoughness;
    }
  }

  const uniforms = {
    uPbrProfile: { value: profile.shaderId },
    uPbrScale: { value: overrides?.scale ?? profile.scale },
    uPbrAlbedoVar: { value: profile.albedoVar },
    uPbrRoughVar: { value: profile.roughnessVar },
    uPbrMetalVar: { value: profile.metalnessVar },
    uPbrBumpStrength: { value: overrides?.bumpStrength ?? profile.bumpStrength },
    uPbrCavityStrength: { value: profile.cavityStrength },
  };

  material.userData.pbrSurface = surface;
  material.userData.pbrProfile = profile;
  material.userData.pbrUniforms = uniforms;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const patched = patchPbrShaderSource(shader.vertexShader, shader.fragmentShader);
    shader.vertexShader = patched.vertexShader;
    shader.fragmentShader = patched.fragmentShader;
  };

  // Specialized layouts already need a distinct WebGL program. Fold away the
  // unrelated surface branches so their first use is cheaper to compile.
  const isPhysical = material instanceof THREE.MeshPhysicalMaterial;
  const specialize = overrides?.specializeSurface === true;
  if (specialize) material.defines = { ...material.defines, ARCH_PBR_SURFACE: profile.shaderId };
  material.customProgramCacheKey = () =>
    `arch-pbr-mr:${isPhysical ? 'physical' : 'standard'}:v2${specialize ? `:${surface}` : ''}`;

  return material;
}

/**
 * Factory creating a physically-calibrated architectural PBR material using the
 * metallic-roughness workflow (MeshPhysicalMaterial when clearcoat/optical coat is active,
 * MeshStandardMaterial otherwise).
 */
export function createArchitecturalPbrMaterial(
  options: PbrMaterialOptions,
): THREE.MeshStandardMaterial {
  const surface = options.surface;
  const profile = surface ? PBR_SURFACE_PROFILES[surface] : undefined;
  const clearcoat = options.clearcoat ?? profile?.clearcoat ?? 0;
  const needsPhysical =
    clearcoat > 0 || options.ior !== undefined || options.reflectivity !== undefined;

  const baseParams: THREE.MeshStandardMaterialParameters = {
    color: options.color,
    roughness: options.roughness,
    metalness: options.metalness ?? 0,
    side: options.side ?? THREE.FrontSide,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  };

  const material = needsPhysical
    ? new THREE.MeshPhysicalMaterial({
        ...baseParams,
        clearcoat,
        clearcoatRoughness:
          options.clearcoatRoughness ?? profile?.clearcoatRoughness ?? 0.18,
        ior: options.ior ?? 1.5,
        reflectivity: options.reflectivity ?? 0.5,
      })
    : new THREE.MeshStandardMaterial(baseParams);

  return applyArchitecturalPbrShader(material, surface, {
    scale: options.scale,
    bumpStrength: options.bumpStrength,
    envMapIntensity: options.envMapIntensity,
    specializeSurface: options.specializeSurface,
  });
}
