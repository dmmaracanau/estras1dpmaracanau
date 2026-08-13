import React from 'react';
import { Calendar, Users, ClipboardList, MoreHorizontal } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

interface MobileBottomNavProps {
  activeSheet: 'none' | 'officers' | 'dayDetails' | 'menu';
  onSelectTab: (tab: 'none' | 'officers' | 'dayDetails' | 'menu') => void;
  selectedDate: string | null;
  availableVacanciesCount: number;
  selectedOfficersCount: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSheet,
  onSelectTab,
  selectedDate,
  availableVacanciesCount,
  selectedOfficersCount,
}) => {
  const formattedDate = selectedDate ? selectedDate.split('-').slice(1).reverse().join('/') : '';

  const handleTabClick = (tab: 'none' | 'officers' | 'dayDetails' | 'menu') => {
    triggerHaptic(15);
    onSelectTab(tab);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-slate-950/90 backdrop-blur-xl border-t border-slate-800/90 px-2 py-2 pb-safe-bottom shadow-2xl flex items-center justify-around">
      {/* Tab 1: Calendário */}
      <button
        onClick={() => handleTabClick('none')}
        className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition touch-manipulation active:scale-95 ${
          activeSheet === 'none'
            ? 'text-indigo-400 font-extrabold bg-indigo-950/60 ring-1 ring-indigo-500/40 shadow-md'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <Calendar className="w-5 h-5" />
        <span className="text-[10px] tracking-tight">Calendário</span>
      </button>

      {/* Tab 2: Efetivo / OIPs */}
      <button
        onClick={() => handleTabClick('officers')}
        className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition relative touch-manipulation active:scale-95 ${
          activeSheet === 'officers'
            ? 'text-indigo-400 font-extrabold bg-indigo-950/60 ring-1 ring-indigo-500/40 shadow-md'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <div className="relative">
          <Users className="w-5 h-5" />
          {selectedOfficersCount > 0 && (
            <span className="absolute -top-1.5 -right-2 bg-amber-500 text-slate-950 text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-slate-950">
              {selectedOfficersCount}
            </span>
          )}
        </div>
        <span className="text-[10px] tracking-tight">Efetivo</span>
      </button>

      {/* Tab 3: Vagas do Dia */}
      <button
        onClick={() => handleTabClick('dayDetails')}
        className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition relative touch-manipulation active:scale-95 ${
          activeSheet === 'dayDetails'
            ? 'text-indigo-400 font-extrabold bg-indigo-950/60 ring-1 ring-indigo-500/40 shadow-md'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <div className="relative">
          <ClipboardList className="w-5 h-5" />
          {availableVacanciesCount > 0 && (
            <span className="absolute -top-1.5 -right-2 bg-emerald-500 text-slate-950 text-[9px] font-black min-w-4 px-1 h-4 rounded-full flex items-center justify-center ring-2 ring-slate-950 animate-pulse">
              {availableVacanciesCount}
            </span>
          )}
        </div>
        <span className="text-[10px] tracking-tight">
          Vagas {formattedDate ? `(${formattedDate})` : ''}
        </span>
      </button>

      {/* Tab 4: Mais / Opções */}
      <button
        onClick={() => handleTabClick('menu')}
        className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition touch-manipulation active:scale-95 ${
          activeSheet === 'menu'
            ? 'text-indigo-400 font-extrabold bg-indigo-950/60 ring-1 ring-indigo-500/40 shadow-md'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <MoreHorizontal className="w-5 h-5" />
        <span className="text-[10px] tracking-tight">Opções</span>
      </button>
    </div>
  );
};
