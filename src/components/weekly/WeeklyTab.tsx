import { useState, useRef } from 'react';
import { format, startOfWeek, addDays } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Check, ChevronLeft, ChevronRight, Plus, ThumbsUp, Minus, ThumbsDown } from 'lucide-react';
import { useRoutineStore } from '../../stores/routineStore';
import { IconDisplay } from '../settings/RoutineForm';
import { Button, Modal } from '../ui/primitives';
import { EVAL_COLORS, tint } from '../../constants/levels';
import { planDayCopy } from '../../utils/scheduleCopy';
import { BLOCK_COLORS, blockColor } from '../../constants/blockColors';
import type { ScheduleBlock } from '../../types';

// 오전 3시부터 23:30까지 30분 단위: 42 슬롯
// slot 0 = 3:00, slot 1 = 3:30, ..., slot 41 = 23:30
const SLOT_COUNT  = 42;
const SLOTS       = Array.from({ length: SLOT_COUNT }, (_, i) => i);
const slotToHour  = (slot: number) => slot * 0.5 + 3;   // 0→3.0, 1→3.5, ...
const hourToSlot  = (hour: number) => (hour - 3) * 2;   // 3→0, 3.5→1, ...

// 모달 시간 옵션: 3:00 ~ 24:00
const TIME_OPTIONS = Array.from({ length: 43 }, (_, i) => i * 0.5 + 3);

const formatHour = (h: number) => {
  if (h === 24) return '24:00';
  const hh = Math.floor(h);
  const mm = h % 1 !== 0 ? '30' : '00';
  return `${String(hh).padStart(2, '0')}:${mm}`;
};

const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
const CELL_H     = 16;    // px per 30-min slot
const DEFAULT_FIRST_SLOT = 6; // 06:00. 그 전 시간은 일정이 있거나 펼쳤을 때만 보인다
const TIME_COL_W = 32;

const colorNamed = (name: string) => BLOCK_COLORS.find(c => c.name === name)!.value;

const MODES = [
  { label: '육아', color: colorNamed('장미') },
  { label: '일',   color: colorNamed('청회색') },
  { label: '내 삶', color: colorNamed('올리브') },
  { label: '기타', color: colorNamed('자두') },
];

// 시간표에는 날짜 없이 요일만 있어서, 복사한 결과는 매주 똑같이 보인다
const COPY_OPTIONS = [
  { key: 'daily',   label: '모든 요일에 복사',  days: [0, 1, 2, 3, 4, 5, 6] },
  { key: 'weekday', label: '평일에 복사 (월~금)', days: [0, 1, 2, 3, 4] },
  { key: 'weekend', label: '주말에 복사 (토~일)', days: [5, 6] },
];

type EvalVal      = 'good' | 'soso' | 'bad';
type ClickSelect  = { day: number; startSlot: number } | null;
type ModalState   = { day: number; startHour: number; endHour: number; editId?: string } | null;
type RepeatModal  = { dayOfWeek: number; pendingOptionKey?: string } | null;

const loadEvals = (): Record<string, EvalVal> => {
  try { return JSON.parse(localStorage.getItem('blockEvals') || '{}'); }
  catch { return {}; }
};

export default function WeeklyTab() {
  const allRoutines         = useRoutineStore(s => s.routines);
  const routines            = (allRoutines ?? []).filter(r => !r.archived);
  const scheduleBlocks      = useRoutineStore(s => s.scheduleBlocks) ?? [];
  const addScheduleBlock    = useRoutineStore(s => s.addScheduleBlock);
  const updateScheduleBlock = useRoutineStore(s => s.updateScheduleBlock);
  const deleteScheduleBlock = useRoutineStore(s => s.deleteScheduleBlock);
  const copyDaySchedule     = useRoutineStore(s => s.copyDaySchedule);

  // ── 평가 데이터 (localStorage) ──────────────────────
  const [evaluations, setEvaluations] = useState<Record<string, EvalVal>>(loadEvals);

  // ── 일별 메모 (localStorage) ─────────────────────────
  const [memos, setMemosState] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem('dayMemos') || '{}'); }
    catch { return {}; }
  });
  const saveMemo = (dateStr: string, text: string) => {
    const next = { ...memos, [dateStr]: text };
    setMemosState(next);
    localStorage.setItem('dayMemos', JSON.stringify(next));
  };

  const setEval = (blockId: string, dateStr: string, val: EvalVal) => {
    const key  = `${blockId}-${dateStr}`;
    const next = { ...evaluations, [key]: val };
    setEvaluations(next);
    localStorage.setItem('blockEvals', JSON.stringify(next));
  };

  const getEval = (blockId: string, dateStr: string): EvalVal | null =>
    evaluations[`${blockId}-${dateStr}`] ?? null;

  // ── 오늘 정보 ───────────────────────────────────────
  const today = new Date();

  // ── 일별 배치표 날짜 탐색 ────────────────────────────
  const [dayOffset, setDayOffset] = useState(0);
  const selectedDate       = addDays(today, dayOffset);
  const selectedDateStr    = format(selectedDate, 'yyyy-MM-dd');
  const selectedDayOfWeek  = (selectedDate.getDay() + 6) % 7; // Mon=0 … Sun=6
  const selectedDayBlocks  = [...scheduleBlocks]
    .filter(b => b.dayOfWeek === selectedDayOfWeek)
    .sort((a, b) => a.startHour - b.startHour);
  const isSelectedToday    = dayOffset === 0;

  // ── 주간 탐색 ──────────────────────────────────────
  const [weekOffset, setWeekOffset] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const currentWeekStart = startOfWeek(today, { weekStartsOn: 1 });
  const weekStart        = addDays(currentWeekStart, weekOffset * 7);
  const weekDays         = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekLabel        = `${format(weekDays[0], 'M월 d일', { locale: ko })} ~ ${format(weekDays[6], 'M월 d일', { locale: ko })}`;

  const goWeek = (delta: number) => {
    setWeekOffset(prev => prev + delta);
    setClickSelectStart(null);
    cancelDrag();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (modal || detailBlock || repeatModal) return; // 모달 안의 밀기는 주 이동이 아니다
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd   = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 60) goWeek(delta < 0 ? 1 : -1);
  };

  // ── 드래그 선택 ─────────────────────────────────────
  const dragOriginRef    = useRef<{ day: number; slot: number } | null>(null);
  const isDraggingRef    = useRef(false);
  const justFinishedDrag = useRef(false);
  const [dragHighlight, setDragHighlight] = useState<{ day: number; lo: number; hi: number } | null>(null);

  const cancelDrag = () => {
    dragOriginRef.current = null;
    isDraggingRef.current = false;
    setDragHighlight(null);
  };

  const getBlockAtSlot = (day: number, slot: number) => {
    const h = slotToHour(slot);
    return scheduleBlocks.find(b => b.dayOfWeek === day && h >= b.startHour && h < b.endHour);
  };

  const handleCellMouseDown = (day: number, slot: number) => {
    if (getBlockAtSlot(day, slot)) return;
    dragOriginRef.current = { day, slot };
    isDraggingRef.current = false;
    setDragHighlight({ day, lo: slot, hi: slot });
  };

  const handleCellMouseEnter = (day: number, slot: number) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.day !== day) return;
    isDraggingRef.current = true;
    setDragHighlight({ day, lo: Math.min(origin.slot, slot), hi: Math.max(origin.slot, slot) });
  };

  const handleCellMouseUp = (day: number, slot: number) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    if (isDraggingRef.current && origin.day === day) {
      const startH = slotToHour(Math.min(origin.slot, slot));
      const endH   = slotToHour(Math.max(origin.slot, slot)) + 0.5;
      cancelDrag();
      justFinishedDrag.current = true;
      openModal(day, startH, endH);
      setTimeout(() => { justFinishedDrag.current = false; }, 100);
    } else {
      cancelDrag();
    }
  };

  // ── 클릭 2탭 선택 ─────────────────────────────────
  const [clickSelectStart, setClickSelectStart] = useState<ClickSelect>(null);

  const handleCellClick = (day: number, slot: number) => {
    if (justFinishedDrag.current) return;
    const existing = getBlockAtSlot(day, slot);
    if (existing) { setDetailBlock(existing); setClickSelectStart(null); return; }
    if (!clickSelectStart) {
      setClickSelectStart({ day, startSlot: slot });
    } else if (clickSelectStart.day === day) {
      const lo = Math.min(clickSelectStart.startSlot, slot);
      const hi = Math.max(clickSelectStart.startSlot, slot);
      openModal(day, slotToHour(lo), slotToHour(hi) + 0.5);
    } else {
      setClickSelectStart({ day, startSlot: slot });
    }
  };

  const isCellHighlighted = (day: number, slot: number) => {
    if (dragHighlight && dragHighlight.day === day)
      return slot >= dragHighlight.lo && slot <= dragHighlight.hi;
    if (clickSelectStart?.day === day && slot === clickSelectStart.startSlot) return true;
    return false;
  };

  // ── 블록 생성/수정 모달 ──────────────────────────────
  const [modal,         setModal]         = useState<ModalState>(null);
  const [formColor,     setFormColor]     = useState(MODES[0].color);
  const [formLabel,     setFormLabel]     = useState('');
  const [formRoutines,  setFormRoutines]  = useState<string[]>([]);
  const [formStartHour, setFormStartHour] = useState(3);
  const [formEndHour,   setFormEndHour]   = useState(3.5);
  const [detailBlock,   setDetailBlock]   = useState<ScheduleBlock | null>(null);

  const openModal = (day: number, startH: number, endH: number, editBlock?: ScheduleBlock) => {
    setModal({ day, startHour: startH, endHour: endH, editId: editBlock?.id });
    setFormStartHour(startH);
    setFormEndHour(endH);
    setFormColor(editBlock ? blockColor(editBlock.color) : MODES[0].color);
    setFormLabel(editBlock?.label ?? '');
    setFormRoutines(editBlock?.routineIds ?? []);
    setClickSelectStart(null);
  };

  const saveBlock = () => {
    if (!modal) return;
    const payload = { color: formColor, label: formLabel, routineIds: formRoutines, startHour: formStartHour, endHour: formEndHour };
    if (modal.editId) updateScheduleBlock(modal.editId, payload);
    else addScheduleBlock({ dayOfWeek: modal.day, ...payload });
    setModal(null);
  };

  const openEdit = (block: ScheduleBlock) => {
    setDetailBlock(null);
    openModal(block.dayOfWeek, block.startHour, block.endHour, block);
  };

  // ── 반복 복사 모달 ──────────────────────────────────
  const [repeatModal, setRepeatModal] = useState<RepeatModal>(null);

  const planCopy = (dayOfWeek: number, days: number[]) =>
    planDayCopy(scheduleBlocks, dayOfWeek, days, () => crypto.randomUUID());

  const applyCopy = (dayOfWeek: number, days: number[]) => {
    copyDaySchedule(dayOfWeek, days);
    setRepeatModal(null);
  };

  const renderCopyModal = ({ dayOfWeek, pendingOptionKey }: NonNullable<RepeatModal>) => {
    const dayName  = `${DAY_LABELS[dayOfWeek]}요일`;
    const hasSource = scheduleBlocks.some(b => b.dayOfWeek === dayOfWeek);
    const pending  = COPY_OPTIONS.find(o => o.key === pendingOptionKey);
    const removed  = pending ? planCopy(dayOfWeek, pending.days).removed : [];

    return (
      <Modal
        open
        size="sm"
        title={pending ? '기존 일정을 덮어쓸까요?' : `${dayName} 일정 복사`}
        description={pending
          ? `아래 일정 ${removed.length}개가 지워지고 ${dayName} 일정으로 바뀌어요. 지워진 일정의 평가 표시도 사라지고, 되돌릴 수 없어요.`
          : hasSource
            ? '복사할 요일을 골라 주세요. 시간표는 매주 똑같이 반복돼요.'
            : `${dayName}에는 복사할 일정이 없어요. 일정을 먼저 추가해 주세요.`}
        onClose={() => setRepeatModal(null)}
        footer={pending ? (
          <>
            <Button variant="secondary" size="lg" fullWidth onClick={() => setRepeatModal({ dayOfWeek })}>취소</Button>
            <Button variant="danger" size="lg" onClick={() => applyCopy(dayOfWeek, pending.days)}>덮어쓰기</Button>
          </>
        ) : undefined}
      >
        {pending ? (
          <ul className="flex flex-col gap-1">
            {[...removed]
              .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startHour - b.startHour)
              .map(b => (
                <li key={b.id} className="text-sm" style={{ color: 'var(--ds-text-primary)' }}>
                  {DAY_LABELS[b.dayOfWeek]} {formatHour(b.startHour)} ~ {formatHour(b.endHour)} {b.label || '(제목 없음)'}
                </li>
              ))}
          </ul>
        ) : hasSource ? (
          <div className="flex flex-col gap-2">
            {COPY_OPTIONS.map(opt => {
              const plan      = planCopy(dayOfWeek, opt.days);
              const unchanged = plan.added.length === 0 && plan.removed.length === 0;
              return (
                <button key={opt.key} type="button" disabled={unchanged} className="min-h-[48px] text-left px-4 py-3 rounded-xl disabled:cursor-not-allowed"
                  style={{ background: unchanged ? 'var(--ds-bg-tertiary)' : 'var(--ds-bg-secondary)', border: '1px solid var(--ds-border)' }}
                  onClick={() => plan.removed.length > 0
                    ? setRepeatModal({ dayOfWeek, pendingOptionKey: opt.key })
                    : applyCopy(dayOfWeek, opt.days)}>
                  <div className="text-sm font-medium" style={{ color: unchanged ? 'var(--ds-text-tertiary)' : 'var(--ds-text-primary)' }}>{opt.label}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--ds-text-tertiary)' }}>
                    {unchanged ? '이미 같은 일정이에요' : `${plan.added.length}개 추가${plan.removed.length > 0 ? `, 기존 ${plan.removed.length}개 삭제` : ''}`}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}
      </Modal>
    );
  };

  // ── 표시할 시간 범위 ────────────────────────────────
  const [showEarly, setShowEarly] = useState(false);
  const earliestSlot = Math.min(DEFAULT_FIRST_SLOT, ...scheduleBlocks.map(b => hourToSlot(b.startHour)));
  const firstSlot    = showEarly ? 0 : Math.max(0, earliestSlot);
  const visibleSlots = SLOTS.slice(firstSlot);
  const addForSelectedDay = () => openModal(selectedDayOfWeek, 9, 10);

  // ── 렌더 ────────────────────────────────────────────
  return (
    <div onMouseLeave={cancelDrag} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>

      {/* ━━━ 섹션 1: 오늘의 모드 배치표 ━━━ */}
      <div className="mx-3 mt-3 mb-1 p-4 rounded-xl" style={{ background: 'var(--ds-bg-secondary)', border: '1px solid var(--ds-border)' }}>

        {/* 헤더: 제목 + 날짜 이동 버튼 */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 mb-3">
          <h2 className="text-base font-bold" style={{ color: 'var(--ds-text-primary)' }}>
            오늘의 모드 배치표
          </h2>
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => setDayOffset(prev => prev - 1)}
              aria-label="이전 날짜"
              className="tap rounded-full"
              style={{ color: 'var(--ds-text-secondary)', background: 'var(--ds-bg-tertiary)' }}
            >
              <ChevronLeft size={15} />
            </button>
            <span
              className="text-[12px] font-medium px-1.5 text-center"
              style={{ color: isSelectedToday ? 'var(--ds-accent)' : 'var(--ds-text-primary)', minWidth: 88 }}
            >
              {format(selectedDate, 'M월 d일 (EEE)', { locale: ko })}
            </span>
            <button
              onClick={() => setDayOffset(prev => prev + 1)}
              aria-label="다음 날짜"
              className="tap rounded-full"
              style={{ color: 'var(--ds-text-secondary)', background: 'var(--ds-bg-tertiary)' }}
            >
              <ChevronRight size={15} />
            </button>
            {!isSelectedToday && (
              <button
                onClick={() => setDayOffset(0)}
                className="tap text-[12px] font-semibold px-2 rounded-full ml-1"
                style={{ color: 'var(--ds-accent)', background: 'var(--ds-bg-tertiary)' }}
              >
                오늘
              </button>
            )}
          </div>
        </div>

        {selectedDayBlocks.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <p className="text-xs text-center" style={{ color: 'var(--ds-text-tertiary)' }}>
              {isSelectedToday ? '오늘 배치된 일정이 없습니다.' : '이 날 배치된 일정이 없습니다.'}
            </p>
            <Button variant="secondary" size="sm" onClick={addForSelectedDay}><Plus size={14} />일정 추가</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {selectedDayBlocks.map(block => {
              const ev = getEval(block.id, selectedDateStr);
              return (
                <div
                  key={block.id}
                  className="flex items-center gap-2 rounded-xl px-3 py-2"
                  style={{
                    background: blockColor(block.color) + '18',
                    border: `1.5px solid ${blockColor(block.color)}44`,
                  }}
                >
                  {/* 색상 바 */}
                  <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, backgroundColor: blockColor(block.color), flexShrink: 0 }} />

                  {/* 내용 */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--ds-text-primary)' }}>
                      {block.label || '(제목 없음)'}
                    </p>
                    <p className="text-[12px]" style={{ color: 'var(--ds-text-tertiary)' }}>
                      {formatHour(block.startHour)} ~ {formatHour(block.endHour)}
                    </p>
                  </div>

                  {/* 평가 버튼 */}
                  <div className="flex gap-1 flex-shrink-0">
                    {([
                      { val: 'good' as EvalVal, icon: <ThumbsUp size={14} />,   color: EVAL_COLORS.good, name: '좋음' },
                      { val: 'soso' as EvalVal, icon: <Minus size={14} />,       color: EVAL_COLORS.soso, name: '보통' },
                      { val: 'bad'  as EvalVal, icon: <ThumbsDown size={14} />, color: EVAL_COLORS.bad, name: '아쉬움' },
                    ]).map(({ val, icon, color, name }) => (
                      <button
                        key={val}
                        aria-label={`${block.label || '제목 없는 일정'} ${name}`}
                        aria-pressed={ev === val}
                        onClick={() => setEval(block.id, selectedDateStr, val)}
                        style={{
                          width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: ev === val ? tint(color, 16) : 'var(--ds-bg-secondary)',
                          color:      ev === val ? color       : 'var(--ds-text-tertiary)',
                          border:     `1.5px solid ${ev === val ? color : 'var(--ds-border)'}`,
                          transition: 'background-color 0.15s, color 0.15s',
                        }}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 메모 */}
        <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--ds-border)' }}>
          <textarea
            value={memos[selectedDateStr] ?? ''}
            onChange={e => saveMemo(selectedDateStr, e.target.value)}
            placeholder="이 날의 메모"
            aria-label="이 날의 메모"
            rows={2}
            className="textarea w-full text-sm resize-none"
            style={{ minHeight: 0 }}
          />
        </div>
      </div>

      {/* 구분선 */}
      <div style={{ height: 1, background: 'var(--ds-border)', margin: '14px 0 0' }} />

      {/* ━━━ 섹션 2: 주간 모드 배치표 ━━━ */}
      <div className="px-1 pt-2 pb-1 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold" style={{ color: 'var(--ds-text-primary)' }}>주간 모드 배치표</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ds-text-tertiary)' }}>{weekLabel}</p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => goWeek(-1)} aria-label="이전 주" className="tap rounded-full" style={{ color: 'var(--ds-text-secondary)', background: 'var(--ds-bg-secondary)' }}>
            <ChevronLeft size={16} />
          </button>
          {weekOffset !== 0 && (
            <button onClick={() => { setWeekOffset(0); setClickSelectStart(null); }} className="tap text-xs px-2 rounded-full font-medium" style={{ color: 'var(--ds-accent)', background: 'var(--ds-bg-secondary)' }}>
              오늘
            </button>
          )}
          <button onClick={() => goWeek(1)} aria-label="다음 주" className="tap rounded-full" style={{ color: 'var(--ds-text-secondary)', background: 'var(--ds-bg-secondary)' }}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="px-3 pb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--ds-text-secondary)' }}>
          {scheduleBlocks.length === 0 ? '시작 칸과 끝 칸을 차례로 누르면 일정이 추가돼요.' : '요일을 누르면 그날 일정을 다른 요일에 복사할 수 있어요.'}
        </p>
        <div className="flex gap-2">
          {earliestSlot > 0 && (
            <Button variant="ghost" size="sm" aria-pressed={showEarly} onClick={() => setShowEarly(v => !v)}>
              {showEarly ? '새벽 접기' : '03시부터'}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={addForSelectedDay}><Plus size={14} />일정 추가</Button>
        </div>
      </div>

      {/* 요일 헤더 (sticky) */}
      <div className="flex sticky z-10" style={{ top: 0, background: 'var(--ds-bg)', borderBottom: '1px solid var(--ds-border)', paddingLeft: TIME_COL_W }}>
        {weekDays.map((day, i) => (
          <button type="button" key={i} className="flex-1 min-h-[44px] text-center py-1.5" aria-label={`${DAY_LABELS[i]}요일 일정 복사`} onClick={() => setRepeatModal({ dayOfWeek: i })}>
            <div className="text-[12px] font-semibold leading-tight" style={{ color: i >= 5 ? 'var(--ds-danger)' : 'var(--ds-text-secondary)' }}>{DAY_LABELS[i]}</div>
            <div className="text-[12px] leading-tight" style={{ color: 'var(--ds-text-tertiary)' }}>{format(day, 'd')}</div>
          </button>
        ))}
      </div>

      {/* 시간표 그리드 */}
      <div className="flex" style={{ paddingBottom: 8 }} onMouseUp={() => { if (dragOriginRef.current) cancelDrag(); }}>
        {/* 시간 레이블 */}
        <div style={{ width: TIME_COL_W, flexShrink: 0 }}>
          {visibleSlots.map(slot => (
            <div key={slot} style={{ height: CELL_H }} className="flex items-start justify-end pr-1">
              {slot % 2 === 0 && (
                <span className="text-[12px] leading-none pt-0.5" style={{ color: 'var(--ds-text-tertiary)' }}>
                  {String(Math.floor(slotToHour(slot))).padStart(2, '0')}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* 요일 컬럼 */}
        {Array.from({ length: 7 }, (_, day) => (
          <div key={day} className="flex-1 relative" style={{ borderLeft: '1px solid var(--ds-border)' }}>
            {/* 셀 */}
            {visibleSlots.map((slot) => (
              <div
                key={slot}
                style={{
                  height: CELL_H,
                  background: isCellHighlighted(day, slot) ? 'rgba(0,117,74,0.22)' : 'transparent',
                  borderBottom:
                    slot % 12 === 11 ? '1px dashed var(--ds-border)' :  // 6시간마다
                    slot % 2  === 1  ? '1px solid rgba(122,136,164,0.1)' : 'none', // 정시마다
                  userSelect: 'none',
                  cursor: 'crosshair',
                }}
                onMouseDown={() => handleCellMouseDown(day, slot)}
                onMouseEnter={() => handleCellMouseEnter(day, slot)}
                onMouseUp={() => handleCellMouseUp(day, slot)}
                onClick={() => handleCellClick(day, slot)}
              />
            ))}

            {/* 스케줄 블록 */}
            {scheduleBlocks.filter(b => b.dayOfWeek === day).map(block => {
              const topSlot   = hourToSlot(block.startHour) - firstSlot;
              const spanSlots = (block.endHour - block.startHour) * 2;
              const blockH    = spanSlots * CELL_H - 2;

              // 칸이 좁아 루틴 이름 대신 개수만 보여준다. 이름은 블록을 누르면 보인다
              const LINE_H = 15;
              const routineCount = block.routineIds.filter(id => routines.some(r => r.id === id)).length;
              const showCount    = routineCount > 0 && blockH >= LINE_H * 2;
              const labelLines   = Math.max(1, Math.floor(blockH / LINE_H) - (showCount ? 1 : 0));

              return (
                <button
                  type="button"
                  key={block.id}
                  aria-label={`${DAY_LABELS[day]}요일 ${formatHour(block.startHour)} ${block.label || '제목 없는 일정'} 상세`}
                  className="flex flex-col items-stretch text-left"
                  style={{
                    position: 'absolute',
                    top: topSlot * CELL_H + 1,
                    height: blockH,
                    left: 1, right: 1,
                    backgroundColor: blockColor(block.color) + '55',
                    borderLeft: `3px solid ${blockColor(block.color)}CC`,
                    borderRadius: 4, overflow: 'hidden', cursor: 'pointer',
                  }}
                  onClick={e => { e.stopPropagation(); setDetailBlock(block); }}
                >
                  {spanSlots >= 2 && (
                    <span className="text-[12px] font-bold px-0.5 break-all overflow-hidden" style={{ color: 'var(--ds-text-primary)', lineHeight: `${LINE_H}px`, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: labelLines }}>
                      {block.label || '─'}
                    </span>
                  )}
                  {showCount && (
                    <span className="block text-[12px] px-0.5 whitespace-nowrap overflow-hidden" style={{ color: 'var(--ds-text-secondary)', lineHeight: `${LINE_H}px` }}>
                      루틴{routineCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* 범위 선택 안내 토스트 */}
      {clickSelectStart && (
        <div className="fixed bottom-24 left-0 right-0 flex justify-center pointer-events-none z-20">
          <div className="text-xs px-4 py-2 rounded-full" style={{ background: 'var(--ds-toast)', color: 'var(--ds-on-accent)' }}>
            종료 셀을 탭하거나 드래그하여 범위 완성
          </div>
        </div>
      )}

      {/* 요일 일정 복사 모달 */}
      {repeatModal && renderCopyModal(repeatModal)}

      {/* 블록 상세 패널 */}
      {detailBlock && (
        <Modal
          open
          size="sm"
          title={detailBlock.label || '(제목 없음)'}
          description={`${DAY_LABELS[detailBlock.dayOfWeek]}요일 ${formatHour(detailBlock.startHour)} ~ ${formatHour(detailBlock.endHour)}`}
          onClose={() => setDetailBlock(null)}
          footer={
            <>
              <Button variant="secondary" size="lg" fullWidth onClick={() => openEdit(detailBlock)}>수정</Button>
              <Button variant="danger" size="lg" onClick={() => { deleteScheduleBlock(detailBlock.id); setDetailBlock(null); }}>삭제</Button>
            </>
          }
        >
          {detailBlock.routineIds.length > 0 && (
            <div>
              <p className="text-xs font-semibold mb-2" style={{ color: 'var(--ds-text-tertiary)' }}>배치된 루틴</p>
              <div className="flex flex-wrap gap-1.5">
                {detailBlock.routineIds.map(id => {
                  const r = routines.find(r => r.id === id);
                  return r ? (
                    <span key={id} className="flex items-center gap-1 text-xs px-2 py-1 rounded-full" style={{ background: 'var(--ds-bg-secondary)', color: 'var(--ds-text-primary)' }}>
                      <IconDisplay icon={r.icon} size={12} />{r.name}
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* 블록 생성/수정 모달 */}
      {modal && (
        <Modal
          open
          title={`${DAY_LABELS[modal.day]}요일 일정 ${modal.editId ? '수정' : '추가'}`}
          onClose={() => setModal(null)}
          footer={<Button variant="primary" size="lg" fullWidth onClick={saveBlock}>저장</Button>}
        >
          {/* 시간 선택 */}
          <div className="field" style={{ marginBottom: 16 }}>
            <span className="field__label">시간</span>
            <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
              <select value={formStartHour} aria-label="시작 시각"
                onChange={e => { const h = Number(e.target.value); setFormStartHour(h); if (h >= formEndHour) setFormEndHour(h + 0.5); }}
                className="input flex-1 text-sm">
                {TIME_OPTIONS.filter(h => h < 24).map(h => <option key={h} value={h}>{formatHour(h)}</option>)}
              </select>
              <span className="text-sm" style={{ color: 'var(--ds-text-secondary)' }}>~</span>
              <select value={formEndHour} aria-label="종료 시각"
                onChange={e => { const h = Number(e.target.value); setFormEndHour(h); if (h <= formStartHour) setFormStartHour(h - 0.5); }}
                className="input flex-1 text-sm">
                {TIME_OPTIONS.filter(h => h > formStartHour).map(h => <option key={h} value={h}>{formatHour(h)}</option>)}
              </select>
            </div>
          </div>

          {/* 모드 선택 */}
          <div className="field" style={{ marginBottom: 16 }}>
            <span className="field__label">모드</span>
            <div className="flex gap-2 flex-wrap" style={{ marginTop: 6 }}>
              {MODES.map(m => {
                const sel = formLabel === m.label;
                return (
                  <button key={m.label} className="tap px-4 rounded-full text-sm font-medium" aria-pressed={sel}
                    style={{ background: sel ? m.color + '2E' : 'var(--ds-bg-secondary)', color: sel ? 'var(--ds-text-primary)' : 'var(--ds-text-secondary)', border: `1.5px solid ${sel ? m.color : 'var(--ds-border)'}` }}
                    onClick={() => { setFormLabel(m.label); setFormColor(m.color); }}>
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 색상 선택 */}
          <div className="field" style={{ marginBottom: 16 }}>
            <span className="field__label">색상</span>
            <div className="grid grid-cols-4 justify-items-center gap-1" style={{ marginTop: 6 }}>
              {BLOCK_COLORS.map(({ name, value: c }) => (
                <button key={c} className="tap rounded-full" aria-label={`${name} 색`} aria-pressed={formColor === c} onClick={() => setFormColor(c)}>
                  <span style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: c, boxShadow: formColor === c ? `0 0 0 2px var(--ds-bg), 0 0 0 4px ${c}` : 'none' }} />
                </button>
              ))}
            </div>
          </div>

          {/* 루틴 배치 */}
          {routines.length > 0 && (
            <div className="field">
              <span className="field__label">루틴 배치</span>
              <div className="flex flex-wrap gap-1.5" style={{ marginTop: 6 }}>
                {routines.map(r => {
                  const sel = formRoutines.includes(r.id);
                  return (
                    <button key={r.id} className="tap gap-1 px-3 rounded-full text-xs font-medium" aria-pressed={sel}
                      style={{ background: sel ? formColor + '22' : 'var(--ds-bg-secondary)', color: sel ? 'var(--ds-text-primary)' : 'var(--ds-text-secondary)', border: `1px solid ${sel ? formColor : 'var(--ds-border)'}` }}
                      onClick={() => setFormRoutines(prev => sel ? prev.filter(id => id !== r.id) : [...prev, r.id])}>
                      <IconDisplay icon={r.icon} size={12} />
                      <span>{r.name}</span>
                      {sel && <Check size={12} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
