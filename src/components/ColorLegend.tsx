import React from 'react';
import { Info, Sun, Moon, CheckCircle2 } from 'lucide-react';

export const ColorLegend: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto mb-4 bg-slate-900/90 border border-slate-800/90 rounded-2xl p-3 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-wider text-[11px] shrink-0">
        <Info className="w-4 h-4 text-amber-400" />
        <span>Legenda de Cores das Vagas:</span>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-6 font-semibold text-slate-300">
        {/* Verde = Diurno Disponivel */}
        <div className="flex items-center gap-2 bg-emerald-950/60 border border-emerald-500/30 px-3 py-1 rounded-xl">
          <div className="w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-400/40 shrink-0" />
          <Sun className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-emerald-300 font-bold">Verde:</span>
          <span className="text-slate-300">Vagas Diurnas Disponíveis</span>
        </div>

        {/* Azul = Noturno Disponivel */}
        <div className="flex items-center gap-2 bg-blue-950/60 border border-blue-500/30 px-3 py-1 rounded-xl">
          <div className="w-3 h-3 rounded-full bg-blue-500 ring-2 ring-blue-400/40 shrink-0" />
          <Moon className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span className="text-blue-300 font-bold">Azul:</span>
          <span className="text-slate-300">Vagas Noturnas Disponíveis</span>
        </div>

        {/* Vermelho = Preenchida */}
        <div className="flex items-center gap-2 bg-red-950/60 border border-red-500/30 px-3 py-1 rounded-xl">
          <div className="w-3 h-3 rounded-full bg-red-500 ring-2 ring-red-400/40 shrink-0" />
          <CheckCircle2 className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span className="text-red-300 font-bold">Vermelho:</span>
          <span className="text-slate-300">Vaga Preenchida</span>
        </div>
      </div>
    </div>
  );
};
