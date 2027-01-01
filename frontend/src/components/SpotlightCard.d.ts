import type { CSSProperties, ReactElement, ReactNode } from 'react';

export interface SpotlightCardProps {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  spotlightColor?: string;
  intensity?: number;
  spotlightSize?: number;
  softness?: number;
  shape?: 'circle' | 'beam';
  borderGlow?: number;
  proximity?: number;
  smoothing?: number;
  ambient?: boolean;
  flare?: boolean;
  grain?: number;
  theme?: 'dark' | 'light';
}

export default function SpotlightCard(props?: SpotlightCardProps): ReactElement;
