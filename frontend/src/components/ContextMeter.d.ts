import type { CSSProperties, ReactElement } from 'react';

export interface ContextItem {
  label: string;
  tokens: number;
  color?: string;
}

export interface ContextMeterProps {
  items?: ContextItem[];
  limit?: number;
  title?: string;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (item: ContextItem | null) => void;
  segments?: number;
  showRemaining?: boolean;
  width?: number;
  radius?: number;
  duration?: number;
  surfaceColor?: string;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

export default function ContextMeter(props?: ContextMeterProps): ReactElement;
