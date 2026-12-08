import { useState, useMemo } from 'react';
import { Trophy, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays, subDays } from 'date-fns';
import { useRoutineStore } from '../../stores/routineStore';
import { formatDate, formatDisplayDate } from '../../utils/date';
import RoutineCheckItem from './RoutineCheckItem';
import KeywordFilter from '../common/KeywordFilter';
import WorksheetImport from '../common/WorksheetImport';
import RoutineForm from '../settings/RoutineForm';
import { Button } from '../ui/primitives';
import type { CheckLevel } from '../../types';

export default function TodayTab() {
  const routines = useRoutineStore((s) => s.routines);
  const records = useRoutineStore((s) => s.records);
  const setCheck = useRoutineStore((s) => s.setCheck);
  const selectedKeyword = useRoutineStore((s) => s.selectedKeyword);
  const getFilteredRoutines = useRoutineStore((s) => s.getFilteredRoutines);

  const setSelectedKeyword = useRoutineStore((s) => s.setSelectedKeyword);
  const [showForm, setShowForm] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  const todayStr = formatDate(new Date());
  const dateStr = formatDate(currentDate);
  const isToday = dateStr === todayStr;
  const dayRecord = records.find((r) => r.date === dateStr);

  const activeRoutines = useMemo(() => {
    return getFilteredRoutines().sort((a, b) => a.order - b.order);
  }, [routines, selectedKeyword]);

  const { completedCount, rate } = useMemo(() => {
    const total = activeRoutines.length;
    if (total === 0) return { completedCount: 0, rate: 0 };
    const completed = activeRoutines.filter((r) => dayRecord?.checks[r.id] && dayRecord.checks[r.id] !== 'none').length;
    return { completedCount: completed, rate: Math.round((completed / total) * 100) };
  }, [activeRoutines, dayRecord]);

  const handleToggle = (routineId: string, level: CheckLevel) => {
    setCheck(dateStr, routineId, level);
  };

  const goToToday = () => setCurrentDate(new Date());

  return (
    <div>
      {/* 날짜 네비게이션 */}
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => setCurrentDate((d) => subDays(d, 1))} aria-label="이전 날짜" className="tap rounded-xl hover:bg-surface-secondary transition-colors">
          <ChevronLeft size={20} className="text-text-secondary" />
        </button>
        <button onClick={goToToday} className={`tap px-3 text-[15px] font-medium transition-colors ${isToday ? 'text-text-secondary' : 'text-primary-600'}`}>
          {formatDisplayDate(currentDate)}
        </button>
        <div className="flex items-center gap-1">
          {rate === 100 && activeRoutines.length > 0 && (
            <div className="flex items-center gap-1 text-done mr-1">
              <Trophy size={16} />
              <span className="text-xs font-bold">모두 완료</span>
            </div>
          )}
          <button onClick={() => setCurrentDate((d) => addDays(d, 1))} aria-label="다음 날짜" className="tap rounded-xl hover:bg-surface-secondary transition-colors">
            <ChevronRight size={20} className="text-text-secondary" />
          </button>
        </div>
      </div>

      {/* 진행률 카드 */}
      <div className="mb-5 rounded-xl p-4 text-white" style={{ background: 'var(--ds-house)' }}>
        <div className="flex items-end justify-between mb-3">
          <div>
            <span className="text-[40px] font-bold text-white leading-none tracking-tight">{rate}<span className="text-lg text-white/70 font-medium">%</span></span>
          </div>
          <span className="text-[13px] text-white/70 mb-1">
            {selectedKeyword ? `${selectedKeyword}` : ''} {completedCount}/{activeRoutines.length}
          </span>
        </div>
        <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
          <div
            className="h-full origin-left transition-transform duration-500 ease-out"
            style={{ transform: `scaleX(${rate / 100})`, background: rate === 100 ? 'var(--color-max)' : 'var(--ds-accent-soft)' }}
          />
        </div>
      </div>

      {/* 키워드 필터 */}
      <div className="mb-4">
        <KeywordFilter />
      </div>

      {/* 루틴 목록 */}
      {activeRoutines.length === 0 ? (
        selectedKeyword ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-text-secondary text-[15px]">'{selectedKeyword}' 루틴이 없습니다</p>
            <Button variant="secondary" size="md" onClick={() => setSelectedKeyword(null)}>전체 루틴 보기</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 py-8 text-center">
            <p className="text-text-primary text-[15px] font-semibold">아직 루틴이 없습니다</p>
            <p className="text-text-secondary text-[13px] leading-relaxed">
              루틴마다 목표를 세 단계로 정해요.<br />
              <b className="text-done">Done</b>은 최소, <b className="text-more">Enough</b>는 충분히, <b className="text-max">Full</b>은 최대예요.
            </p>
            <Button variant="primary" size="lg" fullWidth onClick={() => setShowForm(true)}><Plus size={16} />루틴 추가</Button>
            <WorksheetImport label="워크시트에서 가져오기" />
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2.5 pb-4">
          {activeRoutines.map((routine) => (
            <RoutineCheckItem key={routine.id} routine={routine} currentLevel={dayRecord?.checks[routine.id] || 'none'} onToggle={handleToggle} />
          ))}
        </div>
      )}

      {showForm && <RoutineForm onClose={() => setShowForm(false)} />}
    </div>
  );
}
