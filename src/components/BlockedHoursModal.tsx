import React from 'react';
import { ShieldAlert, Star, AlertTriangle, CheckCircle2, Lock } from 'lucide-react';

interface BlockedHoursModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentHours: number;
  maxLimit: number;
  hasStar: boolean;
  userName: string;
}

export const BlockedHoursModal: React.FC<BlockedHoursModalProps> = ({
  isOpen,
  onClose,
  currentHours,
  maxLimit,
  hasStar,
  userName,
}) => {
  if (!isOpen) return null;

  const isAt84 = maxLimit === 84;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn">
      <div className="bg-slate-900 border-2 border-red-500/80 rounded-2xl max-w-md w-full p-6 shadow-[0_0_50px_rgba(239,68,68,0.3)] relative text-slate-100 overflow-hidden">
        {/* Top Glow Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-red-600 animate-pulse" />

        {/* Header Icon */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0 shadow-lg">
            {isAt84 ? <Lock className="w-6 h-6 text-red-400" /> : <ShieldAlert className="w-6 h-6 text-amber-400" />}
          </div>
          <div>
            <span className="text-[10px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-red-500/20 border border-red-500/30 text-red-300">
              {isAt84 ? 'Limite Absoluto 84h Alcançado' : 'Limite de 48h Alcançado'}
            </span>
            <h2 className="text-base font-bold text-white mt-0.5">
              Acesso a Vagas Bloqueado
            </h2>
          </div>
        </div>

        {/* Current Hours Badge */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3 mb-4 flex items-center justify-between">
          <div className="text-xs text-slate-300">
            Carga horária acumulada (<span className="font-bold text-white">{userName}</span>):
          </div>
          <div className="text-sm font-black text-red-400 bg-red-950/80 border border-red-500/40 px-3 py-1 rounded-lg">
            {currentHours}h / {maxLimit}h
          </div>
        </div>

        {/* Explanation Message */}
        <div className="space-y-3 text-xs text-slate-300 leading-relaxed mb-6 bg-red-950/20 border border-red-500/20 p-3.5 rounded-xl">
          {!hasStar ? (
            <>
              <p className="font-bold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Você atingiu o limite padrão de 48 horas de escala no mês.</span>
              </p>
              <p>
                O sistema bloqueou a seleção de novas vagas para evitar extrapolação de horas.
              </p>
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="flex items-start gap-1.5 text-slate-200">
                  <Star className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5 fill-amber-400" />
                  <span>
                    <strong>Acesso Irrestrito (até 84h):</strong> Peça ao administrador para ativar o ícone de estrela (⭐) no seu nome na barra lateral para liberar vagas até 84 horas.
                  </span>
                </div>
                <div className="flex items-start gap-1.5 text-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Liberar Vagas:</strong> Você pode desistir de uma das suas vagas cadastradas para liberar horário.
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="font-bold text-red-400 flex items-center gap-1.5">
                <Lock className="w-4 h-4 shrink-0 text-red-400" />
                <span>Você atingiu o limite MÁXIMO ABSOLUTO de 84 horas no mês.</span>
              </p>
              <p>
                Mesmo com a permissão de acesso irrestrito (⭐), o limite máximo estipulado de 84 horas foi alcançado.
              </p>
              <p className="text-slate-200 pt-1 border-t border-slate-800">
                Para escolher uma nova vaga, é necessário desistir de alguma das vagas cadastradas no mês.
              </p>
            </>
          )}
        </div>

        {/* Action Button */}
        <button
          onClick={onClose}
          type="button"
          className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-2 border border-red-400/30 active:scale-95 cursor-pointer"
        >
          <span>OK, Entendi</span>
        </button>
      </div>
    </div>
  );
};
