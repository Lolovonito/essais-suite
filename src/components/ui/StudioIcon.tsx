import React from 'react';
import {
  BookMarked,
  Brain,
  Compass,
  Cpu,
  Feather,
  Film,
  Flag,
  Gamepad2,
  GraduationCap,
  Leaf,
  Microscope,
  Quote,
  Rocket,
  Scale,
  Sparkles,
  Sprout,
} from 'lucide-react';
import type { StudioIconKey } from '../../core/sampleProject.ts';

interface StudioIconProps {
  name: StudioIconKey;
  size?: number;
}

const ICON_MAP: Record<StudioIconKey, React.FC<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }>> = {
  sprout: Sprout,
  scale: Scale,
  microscope: Microscope,
  film: Film,
  leaf: Leaf,
  cpu: Cpu,
  gamepad: Gamepad2,
  brain: Brain,
  book: BookMarked,
  feather: Feather,
  compass: Compass,
  sparkles: Sparkles,
  graduation: GraduationCap,
  rocket: Rocket,
  quote: Quote,
  flag: Flag,
};

export const StudioIcon: React.FC<StudioIconProps> = ({ name, size = 18 }) => {
  const Icon = ICON_MAP[name];
  return <Icon size={size} strokeWidth={1.5} aria-hidden={true} />;
};
