import React from 'react';
import { LayoutDashboard, List, Target, BarChart3 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface MobileNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ activeTab, setActiveTab }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'activities', label: 'Historial', icon: List },
    { id: 'goals', label: 'Objetivos', icon: Target },
    { id: 'stats', label: 'Análisis', icon: BarChart3 },
  ];

  return (
    <nav aria-label="Navegación móvil" className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-border bg-background/95 px-2 py-2 backdrop-blur-lg lg:hidden">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "flex min-h-12 min-w-14 flex-col items-center justify-center rounded-xl px-2 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              isActive ? "text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            {item.id === 'dashboard' ? <img src="/brand/01-rundash-R-transparente.png" alt="" className="size-5" /> : <Icon size={20} />}
            <span className="mt-1 text-[10px] font-bold tracking-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default MobileNav;
