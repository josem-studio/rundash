import React from 'react';
import { LayoutDashboard, List, Target, BarChart3, LogOut, Settings, Bell } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'activities', label: 'Historial', icon: List },
    { id: 'goals', label: 'Objetivos', icon: Target },
    { id: 'stats', label: 'Análisis', icon: BarChart3 },
  ];

  return (
    <div className="sticky top-0 flex h-screen w-64 flex-col border-r border-border bg-background">
      <div className="px-6 py-7">
        <img src="/brand/01-rundash-R-transparente.png" alt="RUNDASH" className="mx-auto h-14 w-auto" />
      </div>

      <nav aria-label="Navegación principal" className="mt-2 flex-1 space-y-2 px-4">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "group relative flex min-h-12 w-full items-center space-x-3 rounded-xl px-4 py-3 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              activeTab === item.id
                ? "border border-primary/25 bg-accent text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            {activeTab === item.id && (
              <div className="absolute left-0 h-5 w-1 rounded-r-full bg-primary" />
            )}
            <item.icon size={18} className={cn(
              "transition-colors duration-200",
              activeTab === item.id ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
            )} />
            <span className="font-bold text-sm tracking-tight">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="space-y-5 border-t border-border p-5">
        <div className="flex items-center justify-around px-2">
          <button aria-label="Configuración" className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Settings size={18} />
          </button>
          <button aria-label="Notificaciones" className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Bell size={18} />
            <span className="absolute -right-1 -top-1 size-2 rounded-full border-2 border-background bg-primary" />
          </button>
          <button aria-label="Cerrar sesión" className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <LogOut size={18} />
          </button>
        </div>

        <div className="flex items-center space-x-3 rounded-xl border border-border bg-card p-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10">
            <img src="/brand/01-rundash-R-transparente.png" alt="" className="size-7" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate text-xs font-bold uppercase tracking-wide text-foreground">SG Running Club</p>
            <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Train · Track · Progress</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
