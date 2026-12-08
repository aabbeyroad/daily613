// Done·Enough·Full 과 평가 색의 단일 출처. 실제 값은 src/index.css 의 토큰
export const LEVEL_COLORS = {
  none: 'var(--color-level-none)',
  done: 'var(--color-done)',
  more: 'var(--color-more)',
  max: 'var(--color-max)',
} as const;

export const EVAL_COLORS = {
  good: 'var(--color-done)',
  soso: 'var(--ds-warning)',
  bad: 'var(--ds-danger)',
} as const;

export const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;
