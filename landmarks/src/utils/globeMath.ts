import {
  CONTINENT_POLYGONS,
  type ContinentPolygon,
  type LandmarkItem,
  type LandmarkRegion,
} from '../data/landmarks';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Convert geographic latitude (-90..90) and longitude (-180..180)
 * to a right-handed Three.js 3D Cartesian position on a sphere of given radius.
 * Convention: +Y = North Pole, lon = 0 faces +X, lon = 90°E faces -Z.
 */
export function latLonToCartesian(
  lat: number,
  lon: number,
  radius: number,
): Vec3Tuple {
  const phi = (90 - lat) * DEG_TO_RAD;
  const theta = (lon + 180) * DEG_TO_RAD;

  const sinPhi = Math.sin(phi);
  const x = -radius * sinPhi * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * sinPhi * Math.sin(theta);

  return { x, y, z };
}

/**
 * Inverse conversion from 3D Cartesian sphere coordinates to (lat, lon) in degrees.
 */
export function cartesianToLatLon(
  x: number,
  y: number,
  z: number,
): { lat: number; lon: number } {
  const r = Math.hypot(x, y, z);
  if (r === 0) return { lat: 0, lon: 0 };
  const clampedY = Math.max(-1, Math.min(1, y / r));
  const phi = Math.acos(clampedY);
  const lat = 90 - phi * RAD_TO_DEG;

  const theta = Math.atan2(z, -x);
  let lon = theta * RAD_TO_DEG - 180;
  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;

  return { lat, lon };
}

/**
 * Ray-casting point-in-polygon check in 2D (lon, lat) space.
 */
export function isPointInRing(
  lon: number,
  lat: number,
  ring: ReadonlyArray<[number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Determine whether a (lat, lon) coordinate falls on a landmass and return its matching continent polygon.
 */
export function findLandContinent(
  lat: number,
  lon: number,
  polygons: ReadonlyArray<ContinentPolygon> = CONTINENT_POLYGONS,
): ContinentPolygon | null {
  for (const poly of polygons) {
    if (isPointInRing(lon, lat, poly.ring)) {
      return poly;
    }
  }
  return null;
}

export function isLandCoordinate(
  lat: number,
  lon: number,
  polygons: ReadonlyArray<ContinentPolygon> = CONTINENT_POLYGONS,
): boolean {
  return findLandContinent(lat, lon, polygons) !== null;
}

/**
 * Deterministic Fibonacci-lattice uniform sampling on the unit sphere.
 */
export function generateFibonacciSphere(
  count: number,
): Array<{ lat: number; lon: number; x: number; y: number; z: number }> {
  const points: Array<{
    lat: number;
    lon: number;
    x: number;
    y: number;
    z: number;
  }> = [];
  if (count <= 0) return points;

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;
    const { lat, lon } = cartesianToLatLon(x, y, z);
    points.push({ lat, lon, x, y, z });
  }
  return points;
}

/**
 * Compute an elevated 3D great-circle arc between two geographic coordinates.
 */
export function computeGreatCircleArc(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  radius: number,
  segments = 36,
  peakLift = 0.28,
): Vec3Tuple[] {
  const a = latLonToCartesian(lat1, lon1, 1);
  const b = latLonToCartesian(lat2, lon2, 1);
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);

  const pts: Vec3Tuple[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let vx: number;
    let vy: number;
    let vz: number;
    if (omega < 1e-5) {
      vx = a.x;
      vy = a.y;
      vz = a.z;
    } else {
      const sinOmega = Math.sin(omega);
      const s1 = Math.sin((1 - t) * omega) / sinOmega;
      const s2 = Math.sin(t * omega) / sinOmega;
      vx = s1 * a.x + s2 * b.x;
      vy = s1 * a.y + s2 * b.y;
      vz = s1 * a.z + s2 * b.z;
    }
    const lift = Math.sin(Math.PI * t) * peakLift;
    const scale = radius + lift;
    pts.push({ x: vx * scale, y: vy * scale, z: vz * scale });
  }
  return pts;
}

/**
 * Filter landmarks by region and optional search query.
 */
export function filterLandmarks(
  landmarks: ReadonlyArray<LandmarkItem>,
  region: LandmarkRegion,
  query: string,
): LandmarkItem[] {
  const q = query.trim().toLowerCase();
  return landmarks.filter((item) => {
    if (region !== 'ALL' && item.region !== region) return false;
    if (!q) return true;
    return (
      item.nameZh.toLowerCase().includes(q) ||
      item.nameEn.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q) ||
      item.country.toLowerCase().includes(q) ||
      item.style.toLowerCase().includes(q)
    );
  });
}

/**
 * Format signed latitude/longitude cleanly for architectural display.
 */
export function formatLatLon(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${ns} · ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

export function wrapIndex(current: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return ((current + delta) % length + length) % length;
}
