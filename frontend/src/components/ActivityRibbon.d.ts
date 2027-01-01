import type { ReactElement } from 'react';

export interface ActivityPoint {
  label: string;
  value: number;
}

export interface ActivityRibbonProps {
  data?: ActivityPoint[];
  label?: string;
  unit?: string;
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number, point: ActivityPoint) => void;
  formatValue?: (value: number) => string;
  color?: string;
  width?: number | string;
  height?: number;
  strokeWidth?: number;
  rounded?: boolean;
  showGrid?: boolean;
  showDelta?: boolean;
  showRange?: boolean;
  className?: string;
}

export default function ActivityRibbon(props?: ActivityRibbonProps): ReactElement;
