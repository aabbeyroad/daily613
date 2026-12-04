// 데일리613 워크시트의 "루틴트래커용 파일"을 읽어 루틴 목록으로 바꾼다. 형식은 워크시트의 tracker-export.ts와 같다.
export const WORKSHEET_FORMAT = 'daily613-worksheet-routines';

export interface ImportedRoutine {
  name: string;
  keywords: string[];
  doneGoal: string;
  moreGoal: string;
  maxGoal: string;
}

const text = (v: unknown, max = 200): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

export type ParseResult = { ok: true; routines: ImportedRoutine[] } | { ok: false; error: string };

export function parseWorksheetFile(raw: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: '파일을 읽지 못했어요. 워크시트에서 내려받은 .json 파일인지 확인해주세요.' };
  }
  const file = data as { format?: unknown; routines?: unknown };
  if (!file || file.format !== WORKSHEET_FORMAT || !Array.isArray(file.routines)) {
    return { ok: false, error: '워크시트의 "루틴트래커용 파일"이 아니에요.' };
  }
  if ((file as { version?: unknown }).version !== 1) {
    return { ok: false, error: '파일 버전이 맞지 않아요. 워크시트에서 파일을 다시 내려받아 주세요.' };
  }
  const routines: ImportedRoutine[] = [];
  for (const item of file.routines.slice(0, 200)) {
    const r = item as Record<string, unknown>;
    const name = text(r?.name);
    if (!name) continue;
    const keywords = Array.isArray(r.keywords)
      ? Array.from(new Set(r.keywords.map((k) => text(k, 30)).filter(Boolean)))
      : [];
    routines.push({
      name,
      keywords,
      doneGoal: text(r.doneGoal),
      moreGoal: text(r.moreGoal),
      maxGoal: text(r.maxGoal),
    });
  }
  if (routines.length === 0) return { ok: false, error: '가져올 루틴이 없어요.' };
  return { ok: true, routines };
}
