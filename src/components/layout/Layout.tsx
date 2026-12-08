import type { ReactNode } from 'react';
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

  return (
    <AppShell>
      <header className="app-header">
        <BrandLogo className="h-12" />
        <h1 className="app-header__title">{TAB_LABELS[activeTab]}</h1>
      </header>
      <main>{children}</main>
      <TabBar />
    </AppShell>
  );
}
