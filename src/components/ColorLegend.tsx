import React from 'react';
import { Info, Sun, Moon, CheckCircle2 } from 'lucide-react';

export const ColorLegend: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto mb-2.5 sm:mb-4 bg-slate-900/90 border border-slate-800/90 rounded-xl sm:rounded-2xl p-2 sm:p-3 shadow-md flex items-center justify-between gap-2 overflow-x-auto text-[10px] sm:text-xs no-scrollbar">
      <div className="hidden sm:flex items-center gap-1.5 text-slate-400 font-bold uppercase tracking-wider text-[11px] shrink-0">
        <Info className="w-4 h-4 text-amber-400" />
        <span>Legenda:</span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-4 font-semibold text-slate-300 w-full sm:w-auto justify-between sm:justify-start shrink-0">
        {/* Verde = Diurno Disponivel */}
        <div className="flex items-center gap-1 sm:gap-2 bg-emerald-950/60 border border-emerald-500/30 px-2 sm:px-3 py-1 rounded-lg sm:rounded-xl shrink-0">
          <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-400/40 shrink-0" />
          <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
          <span className="text-emerald-300 font-bold">Diurno Livre</span>
        </div>

        {/* Azul = Noturno Disponivel */}
        <div className="flex items-center gap-1 sm:gap-2 bg-blue-950/60 border border-blue-500/30 px-2 sm:px-3 py-1 rounded-lg sm:rounded-xl shrink-0">
          <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-blue-500 ring-2 ring-blue-400/40 shrink-0" />
          <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-400 shrink-0" />
          <span className="text-blue-300 font-bold">Noturno Livre</span>
        </div>

        {/* Vermelho = Preenchida */}
        <div className="flex items-center gap-1 sm:gap-2 bg-red-950/60 border border-red-500/30 px-2 sm:px-3 py-1 rounded-lg sm:rounded-xl shrink-0">
          <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-500 ring-2 ring-red-400/40 shrink-0" />
          <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-400 shrink-0" />
          <span className="text-red-300 font-bold">Preenchida</span>
        </div>
      </div>
    </div>
  );
};
