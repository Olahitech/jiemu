import {
  EASING_LABELS,
  EASING_NAMES,
  type EasingName,
  type FontFamily,
  type TextVerticalAlign,
} from '@jiemu/core';

export const EASING_OPTIONS = EASING_NAMES.map((value) => ({
  value,
  label: EASING_LABELS[value],
}));

export const FONT_FAMILY_OPTIONS: Array<{ value: FontFamily; label: string }> = [
  { value: 'sans', label: '无衬线' },
  { value: 'serif', label: '衬线' },
  { value: 'mono', label: '等宽' },
];

export const FONT_FAMILY_LABELS: Record<FontFamily, string> = {
  sans: '无衬线',
  serif: '衬线',
  mono: '等宽',
};

export const FONT_WEIGHT_OPTIONS = [
  { value: '300', label: '300 · 细' },
  { value: '400', label: '400 · 常规' },
  { value: '500', label: '500 · 中等' },
  { value: '600', label: '600 · 半粗' },
  { value: '700', label: '700 · 粗体' },
  { value: '800', label: '800 · 特粗' },
];

export const VERTICAL_ALIGN_OPTIONS: Array<{ value: TextVerticalAlign; label: string }> = [
  { value: 'top', label: '顶' },
  { value: 'middle', label: '中' },
  { value: 'bottom', label: '底' },
];

export const DURATION_MIN = 300;
export const DURATION_MAX = 3000;
export const DIP_MAX = 0.7;

export const DIP_PRESETS: Array<{ value: number; label: string }> = [
  { value: 0, label: '关闭' },
  { value: 0.12, label: '轻' },
  { value: 0.28, label: '中' },
  { value: 0.5, label: '强' },
];

export function easingLabel(value: EasingName): string {
  return EASING_LABELS[value];
}
