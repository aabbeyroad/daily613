import { useState, type ReactNode } from 'react';
import { ChevronLeft, Settings } from 'lucide-react';
import TabBar from './TabBar';
import { TAB_LABELS } from './tabs';
import { AppShell } from '../ui/primitives';
import BrandLogo from '../common/BrandLogo';
import { useRoutineStore } from '../../stores/routineStore';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const activeTab = useRoutineStore((s) => s.activeTab);
  const setActiveTab = useRoutineStore((s) => s.setActiveTab);
  const inSettings = activeTab === 'settings';

  // 설정에서 '뒤로'를 누르면 직전에 보던 탭으로 돌아간다
  const [returnTab, setReturnTab] = useState(activeTab);
  if (!inSettings && returnTab !== activeTab) setReturnTab(activeTab);

  return (
    <AppShell>
      <header className="app-header">
        {inSettings ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="app-header__button -ml-3"
              aria-label={`${TAB_LABELS[returnTab]} 화면으로 돌아가기`}
              onClick={() => setActiveTab(returnTab)}
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="app-header__title">{TAB_LABELS.settings}</h1>
          </div>
        ) : (
          <>
            <BrandLogo className="h-10" />
            {/* 현재 위치는 하단 탭이 보여주므로 제목은 화면 낭독기에만 남긴다 */}
            <h1 className="sr-only">{TAB_LABELS[activeTab]}</h1>
            <button
              type="button"
              className="app-header__button -mr-3"
              aria-label={TAB_LABELS.settings}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={22} />
            </button>
          </>
        )}
      </header>
      <main>{children}</main>
      <TabBar />
    </AppShell>
  );
}
