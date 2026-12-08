import { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Flame, Target, TrendingUp, Trophy, Zap, ThumbsUp, Minus, ThumbsDown, ChevronLeft, ChevronRight, X, StickyNote } from 'lucide-react';
import { useRoutineStore } from '../../stores/routineStore';
import { formatDate, getWeekDays, startOfMonth, endOfMonth } from '../../utils/date';
import KeywordFilter from '../common/KeywordFilter';
import Calendar from './Calendar';
import { EVAL_COLORS, LEVEL_COLORS } from '../../constants/levels';
import { Fold } from '../ui/primitives';
import WeeklyRoutineGrid from './WeeklyRoutineGrid';
import { blockColor } from '../../constants/blockColors';

const EVAL_CONFIG = {
  good: { label: '좋음',   color: EVAL_COLORS.good, Icon: ThumbsUp   },
  soso: { label: '보통',   color: EVAL_COLORS.soso, Icon: Minus      },
  bad:  { label: '아쉬움', color: EVAL_COLORS.bad, Icon: ThumbsDown },
} as const;

const DAY_LABELS_SHORT = ['월', '화', '수', '목', '금', '토', '일'];

// 미니 스케줄 그리드 상수 (WeeklyTab의 축소판)
const STAT_CELL_H = 10; // px per 30-min slot
const statHourToSlot = (hour: number) => (hour - 3) * 2;
const statSlotToHour = (slot: number) => slot * 0.5 + 3;
const TIME_COL_W = 22;

type LevelDistPeriod = 'all' | 'week' | 'month';

export default function StatsTab() {
  const [levelDistPeriod, setLevelDistPeriod] = useState<LevelDistPeriod>('all');
  const [weekOffset, setWeekOffset] = useState(0);
  const [memoPopup, setMemoPopup] = useState<{ dateStr: string; label: string; text: string } | null>(null);

  const dayMemos = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('dayMemos') || '{}') as Record<string, string>; }
    catch { return {} as Record<string, string>; }
  }, [weekOffset]); // weekOffset 변경 시(주 이동) 재조회
  const routines = useRoutineStore((s) => s.routines);
  const records = useRoutineStore((s) => s.records);
  const selectedKeyword = useRoutineStore((s) => s.selectedKeyword);
  const getFilteredRoutines = useRoutineStore((s) => s.getFilteredRoutines);
  const getDailyRate = useRoutineStore((s) => s.getDailyRate);
  const getWeeklyRate = useRoutineStore((s) => s.getWeeklyRate);
  const getWeeklyScore = useRoutineStore((s) => s.getWeeklyScore);

  const today = new Date();
  const todayStr = formatDate(today);

  // 선택된 주 계산
  const selectedWeekAnchor = new Date(today);
  selectedWeekAnchor.setDate(today.getDate() + weekOffset * 7);
  const isCurrentWeek = weekOffset === 0;
  const weekPeriodLabel = isCurrentWeek ? '이번 주' : '해당 주';

  const weekDays = getWeekDays(selectedWeekAnchor);
  const weekStart = formatDate(weekDays[0]);
  const weekEnd = formatDate(weekDays[6]);
  const weekRangeLabel = `${weekDays[0].getMonth() + 1}월 ${weekDays[0].getDate()}일 ~ ${weekDays[6].getMonth() + 1}월 ${weekDays[6].getDate()}일`;

  const monthStart = formatDate(startOfMonth(today));
  const monthEnd = formatDate(endOfMonth(today));

  const filteredRoutines = useMemo(() => getFilteredRoutines(), [routines, selectedKeyword]);

  const scheduleBlocks = useRoutineStore((s) => s.scheduleBlocks) ?? [];

  const streak = useMemo(() => {
    const recordMap: Record<string, Record<string, string>> = {};
    records.forEach((r) => { recordMap[r.date] = r.checks; });

    let currentStreak = 0;
    const checkDate = (date: Date): boolean => {
      const dateStr = formatDate(date);
      const record = recordMap[dateStr];
      if (!record) return false;
      return filteredRoutines.some((r) => record[r.id] && record[r.id] !== 'none');
    };

    let d = new Date(today);
    d.setDate(d.getDate() - 1);
    while (checkDate(d)) {
      currentStreak++;
      d.setDate(d.getDate() - 1);
    }
    if (checkDate(today)) currentStreak++;

    return currentStreak;
  }, [records, filteredRoutines, today]);

  const todayRate = getDailyRate(todayStr, true);
  const weeklyRate = getWeeklyRate(weekStart, weekEnd, true);
  const monthlyRate = getWeeklyRate(monthStart, monthEnd, true);
  const weeklyScore = getWeeklyScore(weekStart, weekEnd, true);

  const blockEvals = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('blockEvals') || '{}') as Record<string, string>; }
    catch { return {} as Record<string, string>; }
  }, []);

  // 미니 그리드용: 블록이 존재하는 시간 범위만 추려서 표시
  const visibleSlotRange = useMemo(() => {
    if (scheduleBlocks.length === 0) return null;
    const starts = scheduleBlocks.map(b => statHourToSlot(b.startHour));
    const ends   = scheduleBlocks.map(b => statHourToSlot(b.endHour));
    const lo = Math.max(0,  Math.min(...starts) - 2);
    const hi = Math.min(41, Math.max(...ends)   + 2);
    return { lo, hi, slots: Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) };
  }, [scheduleBlocks]);

  const levelDistribution = useMemo(() => {
    let filteredRecords = records;
    if (levelDistPeriod === 'week') {
      filteredRecords = records.filter((r) => r.date >= weekStart && r.date <= weekEnd);
    } else if (levelDistPeriod === 'month') {
      filteredRecords = records.filter((r) => r.date >= monthStart && r.date <= monthEnd);
    }
    let doneCount = 0, moreCount = 0, maxCount = 0, noneCount = 0;
    filteredRecords.forEach((record) => {
      filteredRoutines.forEach((r) => {
        const level = record.checks[r.id];
        if (level === 'max') maxCount++;
        else if (level === 'more') moreCount++;
        else if (level === 'done') doneCount++;
        else noneCount++;
      });
    });
    return [
      { name: 'Full', value: maxCount, color: LEVEL_COLORS.max },
      { name: 'Enough', value: moreCount, color: LEVEL_COLORS.more },
      { name: 'Done', value: doneCount, color: LEVEL_COLORS.done },
      { name: '미달성', value: noneCount, color: LEVEL_COLORS.none },
    ].filter((d) => d.value > 0);
  }, [filteredRoutines, records, levelDistPeriod, weekStart, weekEnd, monthStart, monthEnd]);

  const statCards = [
    { icon: Flame, label: '연속 달성', value: `${streak}일`, color: 'text-orange-500' },
    { icon: Target, label: '오늘', value: `${todayRate}%`, color: 'text-done' },
    { icon: TrendingUp, label: weekPeriodLabel, value: `${weeklyRate}%`, color: 'text-more' },
    { icon: Trophy, label: '이번 달', value: `${monthlyRate}%`, color: 'text-max' },
  ];

  return (
    <div className="pt-5 pb-4">
      {/* 키워드 필터 */}
      <div className="mb-4">
        <KeywordFilter />
      </div>

      {/* 주간 이동 네비게이션 */}
      <div className="flex items-center justify-between mb-5 px-1">
        <button
          onClick={() => setWeekOffset(prev => prev - 1)}
          aria-label="이전 주"
          className="tap rounded-full"
          style={{ color: 'var(--ds-text-secondary)', background: 'var(--ds-bg-secondary)', border: '1px solid var(--ds-border)' }}
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center gap-2">
          <span
            className="text-[13px] font-semibold"
            style={{ color: isCurrentWeek ? 'var(--ds-accent)' : 'var(--ds-text-primary)' }}
          >
            {weekRangeLabel}
          </span>
          {!isCurrentWeek && (
            <button
              onClick={() => setWeekOffset(0)}
              className="tap text-[12px] font-semibold px-3 rounded-full"
              style={{ color: 'var(--ds-accent)', background: 'var(--ds-bg-secondary)', border: '1px solid var(--ds-border)' }}
            >
              이번 주
            </button>
          )}
        </div>

        <button
          onClick={() => setWeekOffset(prev => prev + 1)}
          aria-label="다음 주"
          className="tap rounded-full"
          style={{ color: 'var(--ds-text-secondary)', background: 'var(--ds-bg-secondary)', border: '1px solid var(--ds-border)' }}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {selectedKeyword && (
        <div className="mb-4 px-3 py-2 rounded-xl bg-primary-50 text-primary-600 text-[13px] font-medium">
          '{selectedKeyword}' 키워드 통계
        </div>
      )}

      {/* 통계 카드 - 아이콘 우측에 수치 배치 */}
      <div className="grid grid-cols-2 gap-2.5 mb-5">
        {statCards.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="p-3 rounded-xl bg-surface-secondary border border-border flex items-center gap-3">
            <div className="flex-shrink-0">
              <Icon size={19} className={color} />
            </div>
            <div className="min-w-0">
              <div className="text-[20px] font-bold text-text-primary leading-tight">{value}</div>
              <div className="text-[12px] text-text-tertiary font-medium">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* 이번 주 점수 - 좌측 아이콘 추가 */}
      <div className="p-4 rounded-xl bg-surface-secondary border border-border mb-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0">
              <Zap size={19} className="text-yellow-500" />
            </div>
            <div>
              <div className="text-[12px] text-text-tertiary font-medium">{weekPeriodLabel} 점수</div>
              <div className="text-2xl font-bold text-text-primary leading-tight mt-0.5">{weeklyScore}<span className="text-sm text-text-tertiary font-normal ml-1">pts</span></div>
            </div>
          </div>
          <div className="text-right space-y-0.5">
            <div className="text-[12px] text-done font-medium">Done = 1pt</div>
            <div className="text-[12px] text-more font-medium">Enough = 2pt</div>
            <div className="text-[12px] text-max font-medium">Full = 3pt</div>
          </div>
        </div>
      </div>

      {/* 이번 주 루틴별 현황 */}
      <div className="p-4 rounded-xl bg-surface-secondary border border-border mb-5">
        <h2 className="font-semibold text-[13px] text-text-secondary mb-4">{weekPeriodLabel} 루틴 현황</h2>
        <WeeklyRoutineGrid weekAnchor={selectedWeekAnchor} />
      </div>

      {/* 이번 주 모드 평가 현황 — 주간 배치표 축소판 */}
      {visibleSlotRange && (
        <Fold id="mode-eval" title={`${weekPeriodLabel} 모드 평가`}>

          {/* 요일 헤더 (WeeklyTab과 동일한 구조) */}
          <div className="flex" style={{ paddingLeft: TIME_COL_W, borderBottom: '1px solid var(--ds-border)', paddingBottom: 4, marginBottom: 0 }}>
            {weekDays.map((day, i) => {
              const dateStr  = formatDate(day);
              const isToday  = dateStr === todayStr;
              const hasMemo  = !!(dayMemos[dateStr]?.trim());
              return (
                <button
                  type="button"
                  key={i}
                  className="flex-1 min-h-[44px] text-center"
                  disabled={!hasMemo}
                  aria-label={`${DAY_LABELS_SHORT[i]} ${day.getDate()}일${hasMemo ? ' 메모 보기' : ''}`}
                  style={{ cursor: hasMemo ? 'pointer' : 'default' }}
                  onClick={() => hasMemo && setMemoPopup({ dateStr, label: `${DAY_LABELS_SHORT[i]} ${day.getDate()}일`, text: dayMemos[dateStr] })}
                >
                  <div className="text-[12px] font-semibold leading-tight flex items-center justify-center gap-0.5"
                    style={{ color: i >= 5 ? 'var(--ds-danger)' : 'var(--ds-text-secondary)' }}>
                    {DAY_LABELS_SHORT[i]}
                    {hasMemo && (
                      <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--ds-accent)', flexShrink: 0, display: 'inline-block' }} />
                    )}
                  </div>
                  <div className="text-[12px] leading-tight"
                    style={{ color: isToday ? 'var(--ds-accent)' : 'var(--ds-text-tertiary)', fontWeight: isToday ? 700 : 400 }}>
                    {day.getDate()}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 시간표 그리드 본체 */}
          <div className="flex">
            {/* 시간 레이블 컬럼 */}
            <div style={{ width: TIME_COL_W, flexShrink: 0 }}>
              {visibleSlotRange.slots.map(slot => (
                <div key={slot} style={{ height: STAT_CELL_H }} className="flex items-start justify-end pr-1">
                  {slot % 4 === 0 && (
                    <span className="text-[12px] leading-none pt-px" style={{ color: 'var(--ds-text-tertiary)' }}>
                      {String(Math.floor(statSlotToHour(slot))).padStart(2, '0')}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* 요일별 컬럼 */}
            {weekDays.map((day, dayIdx) => {
              const dateStr = formatDate(day);
              return (
                <div key={dayIdx} className="flex-1 relative" style={{ borderLeft: '1px solid var(--ds-border)', overflow: 'visible' }}>
                  {/* 배경 셀 */}
                  {visibleSlotRange.slots.map((slot, i) => (
                    <div key={slot} style={{
                      height: STAT_CELL_H,
                      borderBottom: i % 2 === 1 ? '1px solid rgba(122,136,164,0.07)' : 'none',
                    }} />
                  ))}

                  {/* 스케줄 블록 */}
                  {scheduleBlocks.filter(b => b.dayOfWeek === dayIdx).map(block => {
                    const topSlot   = statHourToSlot(block.startHour) - visibleSlotRange.lo;
                    const spanSlots = (block.endHour - block.startHour) * 2;
                    const evalVal   = blockEvals[`${block.id}-${dateStr}`] as keyof typeof EVAL_CONFIG | undefined;
                    const evalCfg   = evalVal ? EVAL_CONFIG[evalVal] : null;
                    const EvalIcon  = evalCfg?.Icon;
                    const blockH    = spanSlots * STAT_CELL_H - 2;

                    return (
                      <div
                        key={block.id}
                        style={{
                          position: 'absolute',
                          top:    topSlot * STAT_CELL_H + 1,
                          height: blockH,
                          left: 1, right: 1,
                          backgroundColor: blockColor(block.color) + '40',
                          borderLeft: `2.5px solid ${blockColor(block.color)}BB`,
                          borderRadius: 3,
                          overflow: 'visible',
                          zIndex: evalCfg ? 1 : 0,
                        }}
                      >
                        {/* 평가 뱃지 — 블록 크기와 무관하게 항상 중앙에 표시 */}
                        {EvalIcon && (
                          <div style={{
                            position: 'absolute',
                            top: '50%', left: '50%',
                            transform: 'translate(-50%, -50%)',
                            width: 18, height: 18,
                            borderRadius: '50%',
                            backgroundColor: evalCfg!.color,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.22)',
                            border: '1.5px solid rgba(255,255,255,0.45)',
                            zIndex: 2,
                          }}>
                            <EvalIcon size={10} style={{ color: 'var(--color-on-level)' }} strokeWidth={2.5} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* 범례 */}
          <div className="flex items-center gap-3 mt-2.5 pt-2.5" style={{ borderTop: '1px solid var(--ds-border)' }}>
            {(Object.entries(EVAL_CONFIG) as [keyof typeof EVAL_CONFIG, typeof EVAL_CONFIG[keyof typeof EVAL_CONFIG]][]).map(([, cfg]) => (
              <div key={cfg.label} className="flex items-center gap-1">
                <cfg.Icon size={10} color={cfg.color} strokeWidth={2.5} />
                <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>{cfg.label}</span>
              </div>
            ))}
            <div className="flex items-center gap-1">
              <div style={{ width: 10, height: 10, borderRadius: 2, background: 'transparent', border: '1px solid var(--ds-border)' }} />
              <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>미평가</span>
            </div>
            <div className="flex items-center gap-1 ml-auto">
              <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--ds-accent)', display: 'inline-block' }} />
              <span className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>메모</span>
            </div>
          </div>

          {/* 메모 팝업 — 날짜 헤더 클릭 시 표시 */}
          {memoPopup && (
            <div className="mt-2.5 rounded-xl p-3" style={{ background: 'var(--ds-bg)', border: '1px solid var(--ds-border)' }}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <StickyNote size={12} style={{ color: 'var(--ds-accent)' }} />
                  <span className="text-[12px] font-semibold" style={{ color: 'var(--ds-text-secondary)' }}>
                    {memoPopup.label}
                  </span>
                </div>
                <button onClick={() => setMemoPopup(null)} aria-label="메모 닫기" className="tap -my-2 -mr-2" style={{ color: 'var(--ds-text-tertiary)', lineHeight: 1 }}>
                  <X size={14} />
                </button>
              </div>
              <p className="text-[12px] whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--ds-text-primary)' }}>
                {memoPopup.text}
              </p>
            </div>
          )}
        </Fold>
      )}

      {/* 달성 비율 */}
      {levelDistribution.length > 0 && (
        <Fold id="level-dist" title="달성 비율">
          <div className="flex justify-end mb-3">
            <div className="flex bg-surface-tertiary rounded-full p-0.5">
              {(['all', 'week', 'month'] as const).map((period) => (
                <button
                  key={period}
                  onClick={() => setLevelDistPeriod(period)}
                  aria-pressed={levelDistPeriod === period}
                  className={`tap px-2.5 rounded-full text-[12px] font-medium transition ${
                    levelDistPeriod === period
                      ? 'bg-surface text-text-primary shadow-sm'
                      : 'text-text-tertiary'
                  }`}
                >
                  {period === 'all' ? '전체' : period === 'week' ? '이번 주' : '이번 달'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center">
            <div className="w-28 h-28">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={levelDistribution} cx="50%" cy="50%" innerRadius={28} outerRadius={50} dataKey="value" strokeWidth={2} stroke="var(--color-surface-secondary)">
                    {levelDistribution.map((entry, index) => (<Cell key={index} fill={entry.color} />))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value}회`, '']} contentStyle={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 ml-4 space-y-2.5">
              {levelDistribution.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: item.color }} />
                  <span className="text-[13px] text-text-secondary flex-1">{item.name}</span>
                  <span className="text-[13px] font-semibold text-text-primary">{item.value}회</span>
                </div>
              ))}
            </div>
          </div>
        </Fold>
      )}

      {/* 월간 캘린더 */}
      <Fold id="calendar" title="월간 캘린더">
        <Calendar />
      </Fold>
    </div>
  );
}
