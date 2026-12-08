import type { ScheduleBlock } from '../types';
import { blockColor } from '../constants/blockColors';

const signature = (b: ScheduleBlock) =>
  JSON.stringify([b.startHour, b.endHour, blockColor(b.color), b.label, b.routineIds]);

/**
 * 한 요일의 일정을 다른 요일들에 복사한 결과를 계산한다.
 * 이미 똑같은 블록은 그대로 두어 id(와 id에 묶인 평가 기록)를 보존한다.
 * 원본이 비어 있으면 아무것도 지우지 않는다.
 */
export function planDayCopy(
  blocks: ScheduleBlock[],
  sourceDay: number,
  targetDays: number[],
  makeId: () => string,
) {
  const source = blocks.filter(b => b.dayOfWeek === sourceDay);
  const added: ScheduleBlock[] = [];
  const removed: ScheduleBlock[] = [];

  if (source.length > 0) {
    for (const day of targetDays) {
      if (day === sourceDay) continue;
      const unmatched = blocks.filter(b => b.dayOfWeek === day);
      for (const block of source) {
        const same = unmatched.findIndex(b => signature(b) === signature(block));
        if (same >= 0) unmatched.splice(same, 1);
        else added.push({ ...block, id: makeId(), dayOfWeek: day, routineIds: [...block.routineIds] });
      }
      removed.push(...unmatched);
    }
  }

  const removedIds = new Set(removed.map(b => b.id));
  return { blocks: [...blocks.filter(b => !removedIds.has(b.id)), ...added], added, removed };
}
