import {
  useEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { computeTiltState } from '../utils/motionMath';

interface TiltStageCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  glareColor?: string;
  perspective?: number;
  hoverLift?: number;
}

/**
 * Interactive 3D perspective card with pointer-tracking tilt and specular sheen.
 * Uses rAF-coalesced direct DOM updates (zero React re-renders during mouse movement)
 * and strictly animates GPU-composited transform/opacity while honoring prefers-reduced-motion.
 */
export function TiltStageCard({
  children,
  className = '',
  maxTilt = 9,
  glareColor = 'rgba(212, 168, 83, 0.28)',
  perspective = 1000,
  hoverLift = 4,
}: TiltStageCardProps) {
  const prefersReduced = useReducedMotion();
  const innerRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleEnter = () => {
    if (prefersReduced || !innerRef.current) return;
    innerRef.current.style.transition =
      'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)';
  };

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const next = computeTiltState(normX, normY, maxTilt, 0.3);
      if (innerRef.current) {
        innerRef.current.style.transform = `rotateX(${next.rotateX}deg) rotateY(${next.rotateY}deg) translate3d(0, ${-hoverLift}px, 0)`;
      }
      if (glareRef.current) {
        glareRef.current.style.opacity = String(next.glareOpacity);
        glareRef.current.style.background = `radial-gradient(circle 280px at ${next.glareX}% ${next.glareY}%, ${glareColor}, transparent 72%)`;
      }
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (innerRef.current) {
      innerRef.current.style.transition =
        'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)';
      innerRef.current.style.transform =
        'rotateX(0deg) rotateY(0deg) translate3d(0, 0px, 0)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      style={{ perspective: `${perspective}px` }}
      onMouseEnter={handleEnter}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={className}
    >
      <div
        ref={innerRef}
        className="preserve-3d relative h-full w-full will-change-transform"
      >
        {children}
        {!prefersReduced && (
          <div
            ref={glareRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-200"
          />
        )}
      </div>
    </div>
  );
}

interface SpotlightSurfaceProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
  radiusPx?: number;
}

/**
 * Container with a soft pointer-tracked ambient gallery spotlight glow.
 * Updates directly via ref + rAF so child subtrees never re-render on pointer movement.
 */
export function SpotlightSurface({
  children,
  className = '',
  spotlightColor = 'rgba(212, 168, 83, 0.11)',
  radiusPx = 420,
}: SpotlightSurfaceProps) {
  const prefersReduced = useReducedMotion();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !surfaceRef.current || !spotRef.current) return;
    const rect = surfaceRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (!spotRef.current) return;
      spotRef.current.style.opacity = '1';
      spotRef.current.style.background = `radial-gradient(${radiusPx}px circle at ${x}px ${y}px, ${spotlightColor}, transparent 70%)`;
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (spotRef.current) {
      spotRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      ref={surfaceRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden ${className}`}
    >
      {!prefersReduced && (
        <div
          ref={spotRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-300"
        />
      )}
      {children}
    </div>
  );
}

export interface KineticTabOption {
  id: string;
  label: string;
  count?: number;
}

interface KineticTabBarProps {
  options: ReadonlyArray<KineticTabOption>;
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  layoutId: string;
}

/**
 * Accessible horizontal tablist with spring-gliding active indicator pill.
 */
export function KineticTabBar({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
}: KineticTabBarProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1 rounded-md border border-white/[0.08] bg-[#101218] p-1"
    >
      {options.map((opt) => {
        const selected = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.id)}
            className={`relative inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-3 text-xs font-medium transition-colors ${
              selected
                ? 'text-[#0b0c0e]'
                : 'text-[#9aa0ac] hover:text-[#f2efe9]'
            }`}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                aria-hidden="true"
                transition={
                  prefersReduced
                    ? { duration: 0.01 }
                    : { type: 'spring', stiffness: 460, damping: 34 }
                }
                className="absolute inset-0 rounded bg-[#f2efe9]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`relative z-10 font-mono-tabular text-[10px] ${
                  selected ? 'text-[#0b0c0e]/70' : 'text-[#6c7280]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Lightweight spring reveal on viewport entry; never blocks immediate interactive reachability.
 */
export function ScrollReveal({
  children,
  delay = 0,
  className = '',
}: ScrollRevealProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.42,
        delay: Math.min(delay, 0.28),
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
