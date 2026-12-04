import {ThemeId} from '../types/network';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  swatchHex: string;
  accentText: string;
  accentBg: string;
  accentBgHover: string;
  accentOnBg: string;
  accentSoftBg: string;
  accentSoftText: string;
  accentRingStroke: string;
  accentBorder: string;
  focusRing: string;
}

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  cyan: {
    id: 'cyan',
    name: 'Lam đại dương',
    swatchHex: '#06b6d4',
    accentText: 'text-cyan-700 dark:text-cyan-300',
    accentBg: 'bg-cyan-600 dark:bg-cyan-400',
    accentBgHover: 'hover:bg-cyan-700 dark:hover:bg-cyan-300',
    accentOnBg: 'text-white dark:text-slate-950',
    accentSoftBg: 'bg-cyan-500/12 dark:bg-cyan-400/15',
    accentSoftText: 'text-cyan-800 dark:text-cyan-200',
    accentRingStroke: '#06b6d4',
    accentBorder: 'border-cyan-600/30 dark:border-cyan-400/35',
    focusRing: 'focus-visible:ring-cyan-500',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Xanh Coban',
    swatchHex: '#3b82f6',
    accentText: 'text-blue-700 dark:text-blue-300',
    accentBg: 'bg-blue-600 dark:bg-blue-400',
    accentBgHover: 'hover:bg-blue-700 dark:hover:bg-blue-300',
    accentOnBg: 'text-white dark:text-slate-950',
    accentSoftBg: 'bg-blue-500/12 dark:bg-blue-400/15',
    accentSoftText: 'text-blue-800 dark:text-blue-200',
    accentRingStroke: '#3b82f6',
    accentBorder: 'border-blue-600/30 dark:border-blue-400/35',
    focusRing: 'focus-visible:ring-blue-500',
  },
  emerald: {
    id: 'emerald',
    name: 'Lục bảo',
    swatchHex: '#10b981',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentBg: 'bg-emerald-600 dark:bg-emerald-400',
    accentBgHover: 'hover:bg-emerald-700 dark:hover:bg-emerald-300',
    accentOnBg: 'text-white dark:text-slate-950',
    accentSoftBg: 'bg-emerald-500/12 dark:bg-emerald-400/15',
    accentSoftText: 'text-emerald-900 dark:text-emerald-200',
    accentRingStroke: '#10b981',
    accentBorder: 'border-emerald-600/30 dark:border-emerald-400/35',
    focusRing: 'focus-visible:ring-emerald-500',
  },
  amber: {
    id: 'amber',
    name: 'Hổ phách',
    swatchHex: '#f59e0b',
    accentText: 'text-amber-700 dark:text-amber-300',
    accentBg: 'bg-amber-600 dark:bg-amber-400',
    accentBgHover: 'hover:bg-amber-700 dark:hover:bg-amber-300',
    accentOnBg: 'text-white dark:text-slate-950',
    accentSoftBg: 'bg-amber-500/12 dark:bg-amber-400/15',
    accentSoftText: 'text-amber-900 dark:text-amber-200',
    accentRingStroke: '#f59e0b',
    accentBorder: 'border-amber-600/30 dark:border-amber-400/35',
    focusRing: 'focus-visible:ring-amber-500',
  },
};

export const THEME_LIST: ThemePalette[] = [
  THEME_PALETTES.cyan,
  THEME_PALETTES.cobalt,
  THEME_PALETTES.emerald,
  THEME_PALETTES.amber,
];
