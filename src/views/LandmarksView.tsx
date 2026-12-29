import type { SectionId } from '../data/collections';
import { LandmarksApp } from '../../landmarks/src';

interface LandmarksViewProps {
  onNavigate: (section: SectionId) => void;
}

export function LandmarksView({ onNavigate }: LandmarksViewProps) {
  return (
    <LandmarksApp
      onExit={() => onNavigate('home')}
      exitLabel="首页"
    />
  );
}
