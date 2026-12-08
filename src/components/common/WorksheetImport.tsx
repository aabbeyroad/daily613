import { useState } from 'react';
import { Upload } from 'lucide-react';
import { useRoutineStore } from '../../stores/routineStore';
import { parseWorksheetFile } from '../../utils/worksheetImport';

export default function WorksheetImport({ label = '파일 선택' }: { label?: string }) {
  const importRoutines = useRoutineStore((s) => s.importRoutines);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseWorksheetFile(await file.text());
    if (!parsed.ok) { setMessage({ ok: false, text: parsed.error }); return; }
    const { added, skipped } = importRoutines(parsed.routines);
    setMessage({ ok: true, text: added ? `루틴 ${added}개를 추가했어요.${skipped ? ` 이미 있는 ${skipped}개는 건너뛰었어요.` : ''}` : '모두 이미 있는 루틴이라 추가한 게 없어요.' });
  };

  return (
    <>
      <label className="rounded-xl border border-border flex min-h-[48px] cursor-pointer items-center justify-center gap-2 px-4 text-[13px] font-semibold focus-within:ring-2" style={{ color: 'var(--ds-text-primary)' }}>
        <Upload size={17} /><span>{label}</span>
        <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {message && <p role="status" className="mt-2 text-[13px]" style={{ color: message.ok ? 'var(--ds-text-primary)' : 'var(--ds-danger)' }}>{message.text}</p>}
    </>
  );
}
