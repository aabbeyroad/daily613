import { useCallback, useEffect, useRef, useState } from 'react';
import { useRoutineStore } from '../stores/routineStore';
import { useAuth } from '../contexts/AuthContext';
import { sendDiscordReport } from '../utils/discord';
import { formatDate, getWeekKey } from '../utils/date';

export type ReportStatus = 'idle' | 'sending' | 'success' | 'success-noimage' | 'error' | 'no-webhook';

/** 헤더의 전송 버튼용: 오늘 리포트를 Discord로 바로 보낸다. */
export function useSendTodayReport() {
  const routines = useRoutineStore((s) => s.routines);
  const records = useRoutineStore((s) => s.records);
  const reflections = useRoutineStore((s) => s.reflections);
  const settings = useRoutineStore((s) => s.settings);
  const { user } = useAuth();
  const [status, setStatus] = useState<ReportStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (next: ReportStatus) => {
    setStatus(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), 3000);
  };

  const send = useCallback(async () => {
    if (status === 'sending') return;
    if (!settings.discordWebhookUrl) return flash('no-webhook');
    setStatus('sending');
    const today = new Date();
    const date = formatDate(today);
    const record = records.find((r) => r.date === date);
    const reflection = reflections.find((r) => r.date === date && r.type === 'daily');
    const weeklyReflection = reflections.find((r) => r.date === getWeekKey(today) && r.type === 'weekly');
    const result = await sendDiscordReport(settings.discordWebhookUrl, {
      date, routines, checks: record?.checks || {}, reflection, weeklyReflection,
      username: settings.username || user?.displayName || '', records,
    });
    flash(result.ok ? (result.hasImage ? 'success' : 'success-noimage') : 'error');
  }, [status, settings, records, reflections, routines, user]);

  return { status, send };
}

export const REPORT_MESSAGES: Partial<Record<ReportStatus, string>> = {
  success: '오늘 리포트를 Discord로 보냈어요',
  'success-noimage': '텍스트만 전송됐어요 (이미지 생성 실패)',
  error: '전송 실패. 설정에서 Webhook URL을 확인해주세요',
  'no-webhook': '설정에서 Discord Webhook URL을 먼저 등록해주세요',
};
