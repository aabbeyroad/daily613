import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { ChevronDown, ChevronUp, ThumbsUp, Minus, ThumbsDown } from 'lucide-react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { useRoutineStore } from '../../stores/routineStore';
import { formatDate, getWeekDays } from '../../utils/date';
import { IconDisplay } from '../settings/RoutineForm';
import { EVAL_COLORS, LEVEL_COLORS, tint } from '../../constants/levels';
import type { Reflection, RoutineEvaluation, RoutineEval, CheckLevel } from '../../types';
import { Badge, Button, Input, Modal, SectionCard, TextArea } from '../ui/primitives';

interface Props {
  date: string;
  type: 'daily' | 'weekly';
  existing?: Reflection;
  onClose: () => void;
}

function DailySummaryBlock({ items, color }: { items: { date: string; text: string }[]; color: string }) {
  const [open, setOpen] = useState(true);
  if (items.length === 0) return null;
  return (
    <div className="mb-2 rounded-xl border p-3" style={{ background: 'var(--ds-bg-secondary)', borderColor: 'var(--ds-border)' }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-[44px] w-full items-center justify-between text-left">
        <span className="text-[12px] font-semibold" style={{ color }}>{`이번 주 일간 회고 (${items.length}건)`}</span>
        {open ? <ChevronUp size={12} style={{ color: 'var(--ds-text-tertiary)' }} /> : <ChevronDown size={12} style={{ color: 'var(--ds-text-tertiary)' }} />}
      </button>
      {open && (
        <div className="mt-2 space-y-1">
          {items.map((item, i) => (
            <div key={i} className="flex gap-1.5 text-[12px]">
              <span className="shrink-0" style={{ color: 'var(--ds-text-tertiary)' }}>{item.date}</span>
              <p className="line-clamp-2 whitespace-pre-wrap" style={{ color: 'var(--ds-text-secondary)' }}>{item.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const AUTOSAVE_DELAY = 800;

const SAVE_STATUS_LABEL = {
  idle: '입력하면 자동으로 저장됩니다',
  saving: '저장 중…',
  saved: '자동 저장됨',
  error: '저장하지 못했습니다',
} as const;

const EVAL_CONFIG: { key: RoutineEvaluation; label: string; icon: typeof ThumbsUp }[] = [
  { key: 'good', label: 'Good', icon: ThumbsUp },
  { key: 'soso', label: 'Soso', icon: Minus },
  { key: 'bad', label: 'Bad', icon: ThumbsDown },
];

export default function ReflectionForm({ date, type, existing, onClose }: Props) {
  const addReflection = useRoutineStore((s) => s.addReflection);
  const updateReflection = useRoutineStore((s) => s.updateReflection);
  const deleteReflection = useRoutineStore((s) => s.deleteReflection);
  const reflections = useRoutineStore((s) => s.reflections);
  const routines = useRoutineStore((s) => s.routines);
  const records = useRoutineStore((s) => s.records);

  const [keep, setKeep] = useState(existing?.keep || '');
  const [problem, setProblem] = useState(existing?.problem || '');
  const [tryText, setTryText] = useState(existing?.try || '');
  const [diary, setDiary] = useState(existing?.diary || '');

  // 루틴별 평가 상태 (주간 회고 전용)
  const activeRoutines = useMemo(() => routines.filter((r) => !r.archived).sort((a, b) => a.order - b.order), [routines]);

  const [routineEvals, setRoutineEvals] = useState<Record<string, { evaluation: RoutineEvaluation | null; improvement: string }>>(() => {
    const initial: Record<string, { evaluation: RoutineEvaluation | null; improvement: string }> = {};
    activeRoutines.forEach((r) => {
      const existingEval = existing?.routineEvals?.find((e) => e.routineId === r.id);
      initial[r.id] = {
        evaluation: existingEval?.evaluation || null,
        improvement: existingEval?.improvement || '',
      };
    });
    return initial;
  });

  // 주간 회고 시: 해당 주의 일간 회고들을 K/P/T별로 분리
  const weeklyDailyKPT = useMemo(() => {
    if (type !== 'weekly') return null;
    const weekDays = getWeekDays(new Date(date));
    const weekDateStrs = weekDays.map((d) => formatDate(d));
    const dailyReflections = reflections
      .filter((r) => r.type === 'daily' && weekDateStrs.includes(r.date))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (dailyReflections.length === 0) return null;

    const keeps: { date: string; text: string }[] = [];
    const problems: { date: string; text: string }[] = [];
    const tries: { date: string; text: string }[] = [];
    const diaries: { date: string; text: string }[] = [];

    dailyReflections.forEach((r) => {
      const dayLabel = format(new Date(r.date), 'M/d (EEE)', { locale: ko });
      if (r.keep) keeps.push({ date: dayLabel, text: r.keep });
      if (r.problem) problems.push({ date: dayLabel, text: r.problem });
      if (r.try) tries.push({ date: dayLabel, text: r.try });
      if (r.diary) diaries.push({ date: dayLabel, text: r.diary });
    });

    return { keeps, problems, tries, diaries };
  }, [type, date, reflections]);

  // 일간 루틴 이행 현황 (daily 전용)
  const dailyStats = useMemo(() => {
    if (type !== 'daily') return null;
    const record = records.find(r => r.date === date);
    const completed = activeRoutines.filter(r => (record?.checks[r.id] || 'none') !== 'none').length;
    const total = activeRoutines.length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      items: activeRoutines.map(routine => ({
        routine,
        level: ((record?.checks[routine.id]) || 'none') as CheckLevel,
      })),
      completed,
      total,
      rate,
    };
  }, [type, date, records, activeRoutines]);

  // 주간 루틴 현황 데이터
  const weeklyStats = useMemo(() => {
    if (type !== 'weekly') return null;
    const weekDays = getWeekDays(new Date(date));
    const todayStr = formatDate(new Date());

    const getLevel = (routineId: string, day: Date): CheckLevel => {
      const dateStr = formatDate(day);
      const record = records.find((r) => r.date === dateStr);
      return (record?.checks[routineId] || 'none') as CheckLevel;
    };

    const isPastOrToday = (day: Date): boolean => formatDate(day) <= todayStr;

    // 루틴별 이행률
    const pastDays = weekDays.filter((d) => isPastOrToday(d));
    const dayCount = pastDays.length;

    const routineData = activeRoutines.map((routine) => {
      const levels = weekDays.map((day) => getLevel(routine.id, day));
      const doneCount = dayCount > 0 ? pastDays.filter((day) => getLevel(routine.id, day) !== 'none').length : 0;
      const rate = dayCount > 0 ? Math.round((doneCount / dayCount) * 100) : 0;
      return { routine, levels, rate };
    });

    // 날짜별 전체 이행률
    const dailyRates = weekDays.map((day) => {
      if (!isPastOrToday(day)) return null;
      const total = activeRoutines.length;
      if (total === 0) return null;
      const done = activeRoutines.filter((r) => getLevel(r.id, day) !== 'none').length;
      return Math.round((done / total) * 100);
    });

    // 전체 이행률
    const totalRate = dayCount > 0 && activeRoutines.length > 0
      ? Math.round(routineData.reduce((sum, r) => sum + r.rate, 0) / routineData.length)
      : 0;

    return { weekDays, routineData, dailyRates, totalRate, todayStr };
  }, [type, date, records, activeRoutines]);

  // 저장할 내용 (화면 입력값 기준)
  const draft = useMemo(() => {
    const evalData: RoutineEval[] = [];
    if (type === 'weekly') {
      Object.entries(routineEvals).forEach(([routineId, val]) => {
        if (val.evaluation) {
          evalData.push({ routineId, evaluation: val.evaluation, improvement: val.improvement.trim() });
        }
      });
      // 화면에 없는(보관·삭제된) 루틴의 기존 평가는 그대로 둔다
      existing?.routineEvals?.forEach((e) => {
        if (!routineEvals[e.routineId]) evalData.push(e);
      });
    }
    return {
      keep: keep.trim(),
      problem: problem.trim(),
      try: tryText.trim(),
      diary: diary.trim(),
      routineEvals: evalData.length > 0 ? evalData : undefined,
    };
  }, [type, existing, keep, problem, tryText, diary, routineEvals]);

  const [saveStatus, setSaveStatus] = useState<keyof typeof SAVE_STATUS_LABEL>('idle');
  const draftRef = useRef(draft);
  const savedRef = useRef(JSON.stringify(draft));
  const idRef = useRef(existing?.id);
  const saveSeqRef = useRef(0);

  const flush = useCallback(() => {
    const next = draftRef.current;
    const snapshot = JSON.stringify(next);
    if (snapshot === savedRef.current) return;

    const hasContent = Boolean(next.keep || next.problem || next.try || next.diary || next.routineEvals);
    const seq = ++saveSeqRef.current;
    let saved: Promise<boolean>;

    if (idRef.current) {
      // 이번에 새로 만든 회고를 다 지웠으면 빈 회고를 남기지 않는다
      if (!hasContent && !existing) {
        deleteReflection(idRef.current);
        idRef.current = undefined;
        savedRef.current = snapshot;
        setSaveStatus('idle');
        return;
      }
      saved = updateReflection(idRef.current, next);
    } else {
      if (!hasContent) return;
      const added = addReflection({ date, type, ...next });
      idRef.current = added.id;
      saved = added.saved;
    }

    savedRef.current = snapshot;
    setSaveStatus('saving');
    saved.then((ok) => {
      if (seq !== saveSeqRef.current) return;
      if (!ok) savedRef.current = ''; // 다음 저장 때 다시 시도
      setSaveStatus(ok ? 'saved' : 'error');
    });
  }, [date, type, existing, addReflection, updateReflection, deleteReflection]);

  // 입력이 잠깐 멈추면 저장
  useEffect(() => {
    draftRef.current = draft;
    const timer = setTimeout(flush, AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draft, flush]);

  // 모달을 닫거나 앱을 벗어날 때는 기다리지 않고 저장
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const setEval = (routineId: string, evaluation: RoutineEvaluation) => {
    setRoutineEvals((prev) => ({
      ...prev,
      [routineId]: {
        ...prev[routineId],
        evaluation: prev[routineId]?.evaluation === evaluation ? null : evaluation,
      },
    }));
  };

  const setImprovement = (routineId: string, text: string) => {
    setRoutineEvals((prev) => ({
      ...prev,
      [routineId]: { ...prev[routineId], improvement: text },
    }));
  };

  return (
    <Modal
      open={true}
      title={existing ? '회고 수정' : '회고 작성'}
      description={type === 'weekly' ? '이번 주의 흐름과 다음 주의 시도를 함께 정리합니다.' : '하루를 Keep, Problem, Try 구조로 간결하게 남깁니다.'}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <span role="status" className="flex w-full items-center justify-center text-[12px]" style={{ color: saveStatus === 'error' ? 'var(--ds-danger)' : 'var(--ds-text-tertiary)' }}>
            {SAVE_STATUS_LABEL[saveStatus]}
          </span>
          <Button variant="primary" size="lg" fullWidth onClick={onClose}>완료</Button>
        </>
      }
    >
      <div className="space-y-4">

        {/* ── 일간: 오늘 루틴 이행 현황 (컴팩트) ── */}
        {type === 'daily' && dailyStats && dailyStats.total > 0 && (
          <div className="rounded-xl px-3 py-2.5" style={{ background: 'var(--ds-bg-secondary)', border: '1px solid var(--ds-border)' }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold" style={{ color: 'var(--ds-text-tertiary)' }}>오늘 루틴 현황</span>
              <span className="text-[12px] font-bold" style={{ color: dailyStats.rate >= 80 ? 'var(--color-done)' : dailyStats.rate >= 50 ? 'var(--color-more)' : 'var(--ds-text-tertiary)' }}>
                {dailyStats.completed}/{dailyStats.total} ({dailyStats.rate}%)
              </span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {dailyStats.items.map(({ routine, level }) => (
                <div key={routine.id} className="flex items-center gap-1.5">
                  <div style={{ width: 10, height: 10, borderRadius: 3, flexShrink: 0, background: LEVEL_COLORS[level] }} />
                  {routine.icon ? <IconDisplay icon={routine.icon} size={12} /> : null}
                  <span className="text-[12px]" style={{ color: level === 'none' ? 'var(--ds-text-tertiary)' : 'var(--ds-text-primary)', fontWeight: level !== 'none' ? 600 : 400 }}>
                    {routine.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 주간: 루틴별 평가 (최상단) ── */}
        {type === 'weekly' && weeklyStats && weeklyStats.routineData.length > 0 && (
          <SectionCard title="루틴별 평가" subtitle="평가를 고르면 메모칸이 열려요.">
            <div className="space-y-3">
              {activeRoutines.map((routine) => {
                const evalState = routineEvals[routine.id];
                const rate = weeklyStats.routineData.find((r) => r.routine.id === routine.id)?.rate ?? 0;
                return (
                  <div key={routine.id} className="card p-3">
                    <div className="mb-2.5 flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        {routine.icon ? <IconDisplay icon={routine.icon} size={15} /> : null}
                        <span className="truncate text-[13px] font-semibold" style={{ color: 'var(--ds-text-primary)' }}>{routine.name}</span>
                      </div>
                      <Badge tone={rate >= 80 ? 'success' : rate >= 50 ? 'accent' : 'default'}>{rate}%</Badge>
                    </div>
                    <div className="mb-2 grid grid-cols-3 gap-2">
                      {EVAL_CONFIG.map(({ key, label, icon: Icon }) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setEval(routine.id, key)}
                          aria-pressed={evalState?.evaluation === key}
                          aria-label={`${routine.name} ${label}`}
                          className="min-h-[44px] rounded-xl border px-3 text-[12px] font-semibold transition"
                          style={{
                            color: evalState?.evaluation === key ? EVAL_COLORS[key] : 'var(--ds-text-secondary)',
                            background: tint(EVAL_COLORS[key], evalState?.evaluation === key ? 16 : 8),
                            borderColor: evalState?.evaluation === key ? EVAL_COLORS[key] : 'transparent',
                          }}
                        >
                          <span className="flex items-center justify-center gap-1">
                            <Icon size={13} />
                            {label}
                          </span>
                        </button>
                      ))}
                    </div>
                    {evalState?.evaluation ? (
                      <TextArea
                        value={evalState.improvement}
                        onChange={(e) => setImprovement(routine.id, e.target.value)}
                        placeholder="개선 메모"
                        aria-label={`${routine.name} 개선 메모`}
                        rows={1}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </SectionCard>
        )}

        {/* ── Keep / Problem / Try ── */}
        <SectionCard title="Keep">
          {weeklyDailyKPT ? <DailySummaryBlock items={weeklyDailyKPT.keeps} color="var(--color-done)" /> : null}
          <TextArea value={keep} onChange={(e) => setKeep(e.target.value)} placeholder={type === 'weekly' ? '이번 주 잘한 것, 계속할 것…' : '오늘 잘한 것…'} aria-label="Keep" rows={3} />
        </SectionCard>

        <SectionCard title="Problem">
          {weeklyDailyKPT ? <DailySummaryBlock items={weeklyDailyKPT.problems} color="var(--ds-danger)" /> : null}
          <TextArea value={problem} onChange={(e) => setProblem(e.target.value)} placeholder={type === 'weekly' ? '아쉬웠던 점, 문제점…' : '아쉬웠던 점…'} aria-label="Problem" rows={3} />
        </SectionCard>

        <SectionCard title="Try">
          {weeklyDailyKPT ? <DailySummaryBlock items={weeklyDailyKPT.tries} color="var(--color-more)" /> : null}
          <TextArea value={tryText} onChange={(e) => setTryText(e.target.value)} placeholder={type === 'weekly' ? '다음 주에 시도해볼 것…' : '다음에 시도해볼 것…'} aria-label="Try" rows={3} />
        </SectionCard>

        {/* ── 주간: 이번 주 루틴 현황 (통계탭 스타일) ── */}
        {type === 'weekly' && weeklyStats && weeklyStats.routineData.length > 0 && (
          <SectionCard
            title="이번 주 루틴 현황"
            action={<Badge tone="accent">평균 {weeklyStats.totalRate}%</Badge>}
          >
            <div className="overflow-x-auto" style={{ margin: '0 -2px', padding: '0 2px' }}>
              <div style={{ minWidth: 300 }}>
                {/* 요일 헤더 */}
                <div className="flex mb-2">
                  <div style={{ width: 76, flexShrink: 0 }} />
                  <div className="flex flex-1 gap-1">
                    {weeklyStats.weekDays.map((day) => {
                      const isToday = formatDate(day) === weeklyStats.todayStr;
                      return (
                        <div key={day.toISOString()} className="flex-1 text-center">
                          <div className="text-[12px] font-medium" style={{ color: isToday ? 'var(--ds-accent)' : 'var(--ds-text-tertiary)' }}>
                            {format(day, 'EEE', { locale: ko })}
                          </div>
                          <div className="text-[12px]" style={{ color: isToday ? 'var(--ds-accent)' : 'var(--ds-text-tertiary)', fontWeight: isToday ? 700 : 400 }}>
                            {format(day, 'd')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ width: 34, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>달성</span>
                  </div>
                </div>

                {/* 루틴별 행 */}
                <div className="space-y-1.5">
                  {weeklyStats.routineData.map(({ routine, levels, rate }) => (
                    <div key={routine.id} className="flex items-center">
                      <div style={{ width: 76, flexShrink: 0, paddingRight: 6 }}>
                        <span className="text-[12px] font-medium truncate block" style={{ color: 'var(--ds-text-primary)' }}>
                          {routine.name}
                        </span>
                      </div>
                      <div className="flex flex-1 gap-1">
                        {levels.map((level, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-md"
                            style={{
                              height: 20,
                              background: LEVEL_COLORS[level],
                              boxShadow: formatDate(weeklyStats.weekDays[i]) === weeklyStats.todayStr ? '0 0 0 2px rgba(0,117,74,0.28)' : 'none',
                            }}
                          />
                        ))}
                      </div>
                      <div style={{ width: 34, flexShrink: 0, textAlign: 'center' }}>
                        <span className="text-[12px] font-bold" style={{ color: rate >= 80 ? 'var(--color-done)' : rate >= 50 ? 'var(--color-more)' : 'var(--ds-text-tertiary)' }}>
                          {rate}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 날짜별 전체 이행률 */}
                <div className="flex items-center mt-2 pt-2" style={{ borderTop: '1px solid var(--ds-border)' }}>
                  <div style={{ width: 76, flexShrink: 0, paddingRight: 6 }}>
                    <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>이행률(%)</span>
                  </div>
                  <div className="flex flex-1 gap-1">
                    {weeklyStats.dailyRates.map((rate, i) => (
                      <div key={i} className="flex-1 text-center">
                        {rate !== null ? (
                          <span className="text-[12px] font-bold" style={{ color: rate >= 80 ? 'var(--color-done)' : rate >= 50 ? 'var(--color-more)' : 'var(--ds-text-tertiary)' }}>
                            {rate}
                          </span>
                        ) : (
                          <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>-</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <div style={{ width: 34, flexShrink: 0 }} />
                </div>

                {/* 범례 */}
                <div className="flex flex-wrap gap-3 mt-3 pt-3" style={{ borderTop: '1px solid var(--ds-border)' }}>
                  {([
                    { color: LEVEL_COLORS.none, label: '미완료' },
                    { color: 'var(--color-done)',     label: 'Done' },
                    { color: 'var(--color-more)',     label: 'Enough' },
                    { color: 'var(--color-max)',      label: 'Full' },
                  ] as const).map(({ color, label }) => (
                    <div key={label} className="flex items-center gap-1.5">
                      <div style={{ width: 10, height: 10, borderRadius: 3, background: color }} />
                      <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SectionCard>
        )}

        {/* ── 한줄일기: KPT가 어려울 때 ── */}
        <SectionCard title="한줄일기" subtitle="KPT가 어렵다면 한 줄만 남겨도 괜찮아요.">
          {weeklyDailyKPT ? <DailySummaryBlock items={weeklyDailyKPT.diaries} color="var(--ds-accent)" /> : null}
          <Input value={diary} onChange={(e) => setDiary(e.target.value)} placeholder={type === 'weekly' ? '이번 주를 한 줄로…' : '오늘을 한 줄로…'} aria-label="한줄일기" />
        </SectionCard>

      </div>
    </Modal>
  );
}
