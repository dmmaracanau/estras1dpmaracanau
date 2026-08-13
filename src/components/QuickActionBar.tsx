import React, { useState } from 'react';
import { User, Zap, Sparkles, X, ChevronUp, CalendarCheck } from 'lucide-react';
import { UserProfile, Shift } from '../types';
import { triggerHaptic, triggerHapticSuccess } from '../utils/haptics';

interface QuickActionBarProps {
  currentUser: UserProfile | null;
  shiftsData: Record<string, Shift[]>;
  currentView: Date;
  onSelectDate: (dateStr: string) => void;
  onOpenDayDetails: () => void;
  onOpenAuth: () => void;
  onHighlightUserShifts: (userName: string) => void;
  addToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const QuickActionBar: React.FC<QuickActionBarProps> = ({
  currentUser,
  shiftsData,
  currentView,
  onSelectDate,
  onOpenDayDetails,
  onOpenAuth,
  onHighlightUserShifts,
  addToast,
}) => {
  const [isDismissed, setIsDismissed] = useState(false);

  // Count user's claimed shifts in the current month
  const year = currentView.getFullYear();
  const month = currentView.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let userClaimedCount = 0;
  const userClaimedDates: string[] = [];

  let nextAvailableDate: string | null = null;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayShifts = shiftsData[dateStr] || [];

    // Check user claimed shifts
    if (currentUser) {
      const isClaimedByMe = dayShifts.some(
        (s) =>
          (s.officerUid && s.officerUid === currentUser.uid) ||
          (s.name && currentUser.fullName && s.name.trim().toLowerCase() === currentUser.fullName.trim().toLowerCase())
      );
      if (isClaimedByMe) {
        userClaimedCount++;
        userClaimedDates.push(dateStr);
      }
    }

    // Find next available vacancy
    if (!nextAvailableDate) {
      const hasEmptyVacancy = dayShifts.some((s) => !s.name || s.name.trim() === '');
      if (hasEmptyVacancy) {
        nextAvailableDate = dateStr;
      }
    }
  }

  // Handle clicking "Minhas Vagas"
  const handleMyShiftsClick = () => {
    triggerHaptic(15);
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (userClaimedCount === 0) {
      addToast('Você não possui vagas preenchidas neste mês.', 'info');
      return;
    }

    // Highlight user shifts & select first claimed date
    onHighlightUserShifts(currentUser.fullName);
    if (userClaimedDates.length > 0) {
      onSelectDate(userClaimedDates[0]);
    }
    addToast(`Destacando suas ${userClaimedCount} vaga(s) deste mês!`, 'success');
  };

  // Handle clicking "Inscrição Rápida / Próxima Vaga"
  const handleQuickSignupClick = () => {
    triggerHapticSuccess();
    if (!nextAvailableDate) {
      addToast('Não há vagas disponíveis neste mês.', 'info');
      return;
    }

    onSelectDate(nextAvailableDate);
    onOpenDayDetails();
    const formatted = nextAvailableDate.split('-').slice(1).reverse().join('/');
    addToast(`Vaga disponível encontrada no dia ${formatted}!`, 'success');
  };

  if (isDismissed) {
    return (
      <button
        onClick={() => {
          triggerHaptic(10);
          setIsDismissed(false);
        }}
        className="fixed bottom-16 right-3 z-30 md:hidden bg-indigo-600/90 text-white p-2.5 rounded-full shadow-lg border border-indigo-400/40 backdrop-blur-md active:scale-95 transition flex items-center gap-1 text-xs font-bold"
        title="Restaurar Barra de Ação Rápida"
      >
        <Zap className="w-4 h-4 text-amber-300 animate-pulse" />
        <span>Ações</span>
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 z-30 md:hidden w-[92%] max-w-sm pointer-events-auto">
      <div className="bg-slate-900/95 border border-indigo-500/30 rounded-2xl p-2 shadow-2xl backdrop-blur-xl ring-1 ring-white/10 flex items-center justify-between gap-1.5 transition-all">
        {/* Button 1: Minhas Vagas */}
        <button
          onClick={handleMyShiftsClick}
          className="flex-1 flex items-center justify-center gap-1.5 bg-slate-800/90 hover:bg-slate-700/90 active:scale-95 text-slate-200 px-2.5 py-2 rounded-xl text-xs font-extrabold transition border border-slate-700/60 shadow-sm"
        >
          <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className="truncate">
            {currentUser ? `Minhas Vagas` : 'Minhas Vagas'}
          </span>
          {currentUser && userClaimedCount > 0 && (
            <span className="bg-indigo-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-sm shrink-0">
              {userClaimedCount}
            </span>
          )}
        </button>

        {/* Button 2: Inscrição Rápida / Próxima Vaga */}
        <button
          onClick={handleQuickSignupClick}
          className="flex-1 flex items-center justify-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white px-2.5 py-2 rounded-xl text-xs font-extrabold transition shadow-lg shadow-emerald-600/20 border border-emerald-400/30"
        >
          <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0 animate-pulse" />
          <span className="truncate">Vaga Rápida</span>
        </button>

        {/* Close Button */}
        <button
          onClick={() => {
            triggerHaptic(10);
            setIsDismissed(true);
          }}
          className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800/60 transition shrink-0"
          title="Minimizar"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
