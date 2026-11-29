export interface TiltState {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
  glareOpacity: number;
}

export interface CoverflowSlot {
  offset: number;
  translateX: number;
  translateZ: number;
  rotateY: number;
  scale: number;
  opacity: number;
  zIndex: number;
  visible: boolean;
}

export interface BookWaveState {
  liftY: number;
  pullZ: number;
  tiltDeg: number;
  scale: number;
}

/**
 * Clamp a numeric value to [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Compute shortest signed circular distance from `activeIndex` to `index` in a ring of `total`.
 */
export function getCircularOffset(
  index: number,
  activeIndex: number,
  total: number,
): number {
  if (total <= 1) return 0;
  let diff = (index - activeIndex) % total;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

/**
 * Compute 3D pointer-tracking tilt angles and specular glare coordinates.
 * `normX` and `normY` are pointer ratios in [0, 1] relative to the card bounds.
 */
export function computeTiltState(
  normX: number,
  normY: number,
  maxTiltDeg = 12,
  maxGlare = 0.24,
): TiltState {
  const x = clamp(normX, 0, 1);
  const y = clamp(normY, 0, 1);
  const dx = (x - 0.5) * 2; // [-1, 1]
  const dy = (y - 0.5) * 2; // [-1, 1]
  const distFromCenter = Math.min(1, Math.hypot(dx, dy));

  return {
    rotateX: Number((-dy * maxTiltDeg).toFixed(2)) || 0,
    rotateY: Number((dx * maxTiltDeg).toFixed(2)) || 0,
    glareX: Number((x * 100).toFixed(1)) || 0,
    glareY: Number((y * 100).toFixed(1)) || 0,
    glareOpacity: Number((0.06 + distFromCenter * (maxGlare - 0.06)).toFixed(3)),
  };
}

/**
 * Compute spatial 3D Coverflow / Arc slot transform for a circular carousel.
 */
export function computeCoverflowSlot(
  index: number,
  activeIndex: number,
  total: number,
  options?: {
    spacingX?: number;
    depthZ?: number;
    rotateStepDeg?: number;
    maxVisibleRadius?: number;
  },
): CoverflowSlot {
  const spacingX = options?.spacingX ?? 220;
  const depthZ = options?.depthZ ?? 140;
  const rotateStepDeg = options?.rotateStepDeg ?? 26;
  const maxVisibleRadius = options?.maxVisibleRadius ?? 3;

  const offset = getCircularOffset(index, activeIndex, total);
  const absOffset = Math.abs(offset);
  const visible = absOffset <= maxVisibleRadius;

  if (!visible) {
    return {
      offset,
      translateX: Math.sign(offset) * spacingX * (maxVisibleRadius + 0.6),
      translateZ: -depthZ * (maxVisibleRadius + 1),
      rotateY: -Math.sign(offset) * Math.min(55, rotateStepDeg * 2),
      scale: 0.64,
      opacity: 0,
      zIndex: 0,
      visible: false,
    };
  }

  // Smooth nonlinear spread so center card breathes generously while side cards fan in perspective
  const sign = Math.sign(offset);
  const translateX =
    absOffset === 0
      ? 0
      : sign * (spacingX * 0.92 + (absOffset - 1) * spacingX * 0.72);
  const translateZ = absOffset === 0 ? 0 : -absOffset * depthZ;
  const rotateY = absOffset === 0 ? 0 : -sign * Math.min(48, absOffset * rotateStepDeg);
  const scale = Number(clamp(1 - absOffset * 0.13, 0.62, 1).toFixed(3));
  const opacity = Number(clamp(1 - absOffset * 0.24, 0.16, 1).toFixed(3));
  const zIndex = Math.max(1, 20 - absOffset * 3);

  return {
    offset,
    translateX: Math.round(translateX) || 0,
    translateZ: Math.round(translateZ) || 0,
    rotateY: Math.round(rotateY) || 0,
    scale,
    opacity,
    zIndex,
    visible: true,
  };
}

/**
 * Compute smooth proximity wave lift for a shelf of book spines or dock covers.
 */
export function computeBookWaveLift(
  index: number,
  hoveredIndex: number | null,
  selectedIndex: number,
): BookWaveState {
  const isSelected = index === selectedIndex;
  if (hoveredIndex === null) {
    return isSelected
      ? { liftY: -22, pullZ: 28, tiltDeg: 0, scale: 1.04 }
      : { liftY: 0, pullZ: 0, tiltDeg: 0, scale: 1 };
  }

  const dist = Math.abs(index - hoveredIndex);
  if (dist === 0) {
    return {
      liftY: isSelected ? -34 : -28,
      pullZ: 36,
      tiltDeg: 0,
      scale: 1.06,
    };
  }
  if (dist === 1) {
    const dir = index < hoveredIndex ? -1 : 1;
    return {
      liftY: isSelected ? -24 : -11,
      pullZ: isSelected ? 24 : 12,
      tiltDeg: dir * 2.4,
      scale: 1.02,
    };
  }
  if (dist === 2) {
    const dir = index < hoveredIndex ? -1 : 1;
    return {
      liftY: isSelected ? -20 : -4,
      pullZ: isSelected ? 20 : 4,
      tiltDeg: dir * 1.1,
      scale: 1,
    };
  }

  return isSelected
    ? { liftY: -20, pullZ: 22, tiltDeg: 0, scale: 1.03 }
    : { liftY: 0, pullZ: 0, tiltDeg: 0, scale: 1 };
}

/**
 * Compute flex-grow weights for panoramic accordion blades so the active blade expands dramatically.
 */
export function computeAccordionFlex(
  total: number,
  activeIndex: number,
  activeWeight = 4.2,
  inactiveWeight = 1,
): number[] {
  if (total <= 0) return [];
  const safeActive = clamp(activeIndex, 0, total - 1);
  return Array.from({ length: total }, (_, idx) =>
    idx === safeActive ? activeWeight : inactiveWeight,
  );
}
