import { Check } from 'lucide-react';
import { IconDisplay } from '../settings/RoutineForm';
import type { Routine, CheckLevel } from '../../types';
import { Badge } from '../ui/primitives';
import { LEVEL_COLORS } from '../../constants/levels';

interface Props {
  routine: Routine;
  currentLevel: CheckLevel;
  onToggle: (routineId: string, level: CheckLevel) => void;
}

const levels: { key: CheckLevel; label: string; color: string }[] = [
  { key: 'done', label: 'Done', color: LEVEL_COLORS.done },
  { key: 'more', label: 'Enough', color: LEVEL_COLORS.more },
  { key: 'max', label: 'Full', color: LEVEL_COLORS.max },
];

export default function RoutineCheckItem({ routine, currentLevel, onToggle }: Props) {
  const handleClick = (level: CheckLevel) => {
    onToggle(routine.id, currentLevel === level ? 'none' : level);
  };

  const getLevelIndex = (level: CheckLevel): number => {
    if (level === 'done') return 0;
    if (level === 'more') return 1;
    if (level === 'max') return 2;
    return -1;
  };

  const currentIndex = getLevelIndex(currentLevel);

  return (
    <div
      className="card p-4 transition"
      style={{
        background: currentLevel !== 'none' ? 'var(--ds-bg-elevated)' : 'var(--ds-bg-secondary)',
        borderColor: currentLevel !== 'none' ? 'var(--ds-border-strong)' : 'var(--ds-border)',
      }}
    >
      <div className="mb-3 flex items-center gap-2.5">
        {routine.icon && <IconDisplay icon={routine.icon} size={20} />}
        <h2 className="flex-1 text-[15px] font-semibold" style={{ color: 'var(--ds-text-primary)' }}>{routine.name}</h2>
        {routine.keywords.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {routine.keywords.map((kw) => (
              <Badge key={kw} tone="accent">{kw}</Badge>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {levels.map((level, idx) => {
          const isActive = currentIndex >= idx;
          const goalText = level.key === 'done' ? routine.doneGoal : level.key === 'more' ? routine.moreGoal : routine.maxGoal;
          const onColor = level.key === 'max' ? 'var(--color-on-max)' : 'var(--color-on-level)';
          return (
            <button
              key={level.key}
              onClick={() => handleClick(level.key)}
              aria-pressed={currentLevel === level.key}
              className="rounded-full border px-2 py-3 text-center transition active:scale-95"
              style={{
                borderColor: isActive ? 'transparent' : 'var(--ds-border)',
                background: isActive ? level.color : 'var(--ds-bg-secondary)',
                color: isActive ? onColor : level.key === 'max' ? 'var(--color-max-ink)' : level.color,
              }}
            >
              <div className="flex items-center justify-center gap-1">
                {isActive && <Check size={13} strokeWidth={3} />}
                <span className="text-xs font-bold">{level.label}</span>
              </div>
              {goalText ? (
                <div
                  className="mt-1 truncate text-center text-[12px]"
                  style={{ color: isActive ? onColor : 'var(--ds-text-tertiary)' }}
                >
                  {goalText}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
