import React, { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { Shift } from '../types';
import { getEquipe, isDateInPast, formatDateToISO, formatClaimedAt } from '../utils/dateUtils';
import { getOfficerDisplayName } from '../utils/formatters';
import { triggerHaptic } from '../utils/haptics';

type StatHoverType = 'totais' | 'diurnas' | 'noturnas' | 'preenchidas' | null;

const isNightShift = (s: Shift) =>
  s.periodo === 'Noturno' ||
  (s.periodo !== 'Diurno' &&
    ((s.horario && (s.horario.startsWith('20:') || s.horario.startsWith('19:'))) ||
      (s.label && s.label.toLowerCase().includes('noturno'))));

const isFilledShift = (s: Shift) => Boolean(s.name && s.name.trim() !== '');

interface CalendarViewProps {
  currentView: Date;
  onChangeMonth: (dir: number) => void;
  onSetToday: () => void;
  selectedDate: string | null;
  onSelectDate: (dateStr: string) => void;
  shiftsData: Record<string, Shift[]>;
  selectedOfficers: string[];
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  currentView,
  onChangeMonth,
  onSetToday,
  selectedDate,
  onSelectDate,
  shiftsData,
  selectedOfficers,
}) => {
  const [hoveredStat, setHoveredStat] = useState<StatHoverType>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;

    // Detect horizontal swipe (>50px and x movement > y movement)
    if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
      triggerHaptic(20);
      if (deltaX < 0) {
        onChangeMonth(1); // Swipe left -> Next month
      } else {
        onChangeMonth(-1); // Swipe right -> Previous month
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
  };

  const year = currentView.getFullYear();
  const month = currentView.getMonth();

  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthYearLabel = currentView.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });

  // Calculate monthly stats
  let totalVagas = 0;
  let vagasPreenchidas = 0;
  let vagasDiurnasRestantes = 0;
  let vagasNoturnasRestantes = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatDateToISO(year, month, d);
    const shifts = shiftsData[dateStr] || [];
    shifts.forEach((s) => {
      totalVagas++;
      const isFilled = isFilledShift(s);
      const isNight = isNightShift(s);

      if (isFilled) {
        vagasPreenchidas++;
      } else {
        if (isNight) {
          vagasNoturnasRestantes++;
        } else {
          vagasDiurnasRestantes++;
        }
      }
    });
  }

  return (
    <section
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="flex-grow bg-slate-900 border border-slate-800 rounded-2xl p-2.5 sm:p-5 md:p-6 shadow-xl flex flex-col justify-between overflow-hidden w-full select-none"
    >
      {/* Calendar Header Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3 mb-3 sm:mb-6">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onChangeMonth(-1)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition active:scale-95 touch-manipulation"
              title="Mês Anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <h2 className="text-lg sm:text-xl font-black text-white capitalize flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-indigo-400 shrink-0" />
              <span className="whitespace-nowrap">{monthYearLabel}</span>
            </h2>

            <button
              onClick={() => onChangeMonth(1)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition active:scale-95 touch-manipulation"
              title="Próximo Mês"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Compact 'H' Button for Hoje */}
            <button
              onClick={onSetToday}
              className="w-8 h-8 flex items-center justify-center text-xs bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/50 rounded-xl font-black transition shrink-0 ml-1 active:scale-95 touch-manipulation"
              title="Ir para o dia de Hoje (H)"
            >
              H
            </button>
          </div>

          {/* 2-Column Symmetrical Stats Box beside Month */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 bg-slate-950/80 border border-slate-800/80 px-3 py-1.5 rounded-xl text-[11px] font-bold text-slate-300 shadow-inner select-none">
            {/* Col 1, Row 1: Cinza - Vagas Totais */}
            <div
              onMouseEnter={() => setHoveredStat('totais')}
              onMouseLeave={() => setHoveredStat(null)}
              onClick={() => setHoveredStat((prev) => (prev === 'totais' ? null : 'totais'))}
              className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded-lg transition-all active:scale-95 touch-manipulation select-none ${
                hoveredStat === 'totais' ? 'bg-slate-800/90 ring-1 ring-slate-500 scale-105' : 'hover:bg-slate-900/60'
              }`}
              title="Toque/Passe o mouse para destacar no calendário todos os dias com vagas"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0 ring-1 ring-slate-600" />
              <span className="text-slate-400 font-medium select-none">Totais:</span>
              <span className="text-white font-black select-none">{totalVagas}</span>
            </div>

            {/* Col 2, Row 1: Verde - Vagas Diurnas Restantes */}
            <div
              onMouseEnter={() => setHoveredStat('diurnas')}
              onMouseLeave={() => setHoveredStat(null)}
              onClick={() => setHoveredStat((prev) => (prev === 'diurnas' ? null : 'diurnas'))}
              className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded-lg transition-all active:scale-95 touch-manipulation select-none ${
                hoveredStat === 'diurnas' ? 'bg-emerald-950/80 ring-1 ring-emerald-500 scale-105' : 'hover:bg-slate-900/60'
              }`}
              title="Toque/Passe o mouse para destacar os dias com vagas diurnas disponíveis"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 ring-1 ring-emerald-700 animate-pulse" />
              <span className="text-slate-400 font-medium select-none">Diurnas:</span>
              <span className="text-emerald-400 font-black select-none">{vagasDiurnasRestantes}</span>
            </div>

            {/* Col 1, Row 2: Azul - Vagas Noturnas Restantes */}
            <div
              onMouseEnter={() => setHoveredStat('noturnas')}
              onMouseLeave={() => setHoveredStat(null)}
              onClick={() => setHoveredStat((prev) => (prev === 'noturnas' ? null : 'noturnas'))}
              className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded-lg transition-all active:scale-95 touch-manipulation select-none ${
                hoveredStat === 'noturnas' ? 'bg-blue-950/80 ring-1 ring-blue-500 scale-105' : 'hover:bg-slate-900/60'
              }`}
              title="Toque/Passe o mouse para destacar os dias com vagas noturnas disponíveis"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0 ring-1 ring-blue-700 animate-pulse" />
              <span className="text-slate-400 font-medium select-none">Noturnas:</span>
              <span className="text-blue-400 font-black select-none">{vagasNoturnasRestantes}</span>
            </div>

            {/* Col 2, Row 2: Vermelha - Vagas Preenchidas */}
            <div
              onMouseEnter={() => setHoveredStat('preenchidas')}
              onMouseLeave={() => setHoveredStat(null)}
              onClick={() => setHoveredStat((prev) => (prev === 'preenchidas' ? null : 'preenchidas'))}
              className={`flex items-center gap-1.5 cursor-pointer px-1.5 py-0.5 rounded-lg transition-all active:scale-95 touch-manipulation select-none ${
                hoveredStat === 'preenchidas' ? 'bg-red-950/80 ring-1 ring-red-500 scale-105' : 'hover:bg-slate-900/60'
              }`}
              title="Toque/Passe o mouse para destacar os dias com vagas já preenchidas"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0 ring-1 ring-red-700" />
              <span className="text-slate-400 font-medium select-none">Preenchidas:</span>
              <span className="text-red-400 font-black select-none">{vagasPreenchidas}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="calendar-grid text-center text-xs font-black text-slate-500 mb-2">
        <div>DOM</div>
        <div>SEG</div>
        <div>TER</div>
        <div>QUA</div>
        <div>QUI</div>
        <div>SEX</div>
        <div>SÁB</div>
      </div>

      {/* Calendar Grid */}
      <div className="calendar-grid gap-1.5 sm:gap-2 flex-grow">
        {/* Empty cells before month start */}
        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-13 sm:h-16 bg-slate-950/40 rounded-xl border border-slate-900/50" />
        ))}

        {/* Day Cells */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const d = i + 1;
          const dateStr = formatDateToISO(year, month, d);
          const eq = getEquipe(dateStr);
          const shifts = shiftsData[dateStr] || [];

          const hasShiftForOfficer =
            selectedOfficers.length > 0 &&
            shifts.some((s) => s.name && selectedOfficers.includes(s.name.trim()));

          const isEmpty = shifts.length === 0;
          const isPast = isDateInPast(year, month, d);
          const isSelected = selectedDate === dateStr;

          // Check hover highlight logic
          const dayMatchesHover = (() => {
            if (!hoveredStat) return false;
            if (hoveredStat === 'totais') return shifts.length > 0;
            if (hoveredStat === 'diurnas') return shifts.some((s) => !isFilledShift(s) && !isNightShift(s));
            if (hoveredStat === 'noturnas') return shifts.some((s) => !isFilledShift(s) && isNightShift(s));
            if (hoveredStat === 'preenchidas') return shifts.some((s) => isFilledShift(s));
            return false;
          })();

          let statHighlightClass = '';
          if (hoveredStat !== null) {
            if (dayMatchesHover) {
              if (hoveredStat === 'totais') {
                statHighlightClass = 'ring-2 ring-slate-300 bg-slate-800 shadow-[0_0_18px_rgba(203,213,225,0.4)] scale-[1.03] z-10';
              } else if (hoveredStat === 'diurnas') {
                statHighlightClass = 'ring-2 ring-emerald-400 bg-emerald-950/70 shadow-[0_0_20px_rgba(16,185,129,0.5)] scale-[1.03] z-10';
              } else if (hoveredStat === 'noturnas') {
                statHighlightClass = 'ring-2 ring-blue-400 bg-blue-950/70 shadow-[0_0_20px_rgba(59,130,246,0.5)] scale-[1.03] z-10';
              } else if (hoveredStat === 'preenchidas') {
                statHighlightClass = 'ring-2 ring-red-400 bg-red-950/70 shadow-[0_0_20px_rgba(239,68,68,0.5)] scale-[1.03] z-10';
              }
            } else {
              statHighlightClass = 'opacity-25 grayscale-[40%] scale-[0.98] transition-all';
            }
          }

          const totalShifts = shifts.length;
          // Responsive sizing for mobile screens: smaller dots when many shifts exist to fit inside the tile
          const dotSizeClass = totalShifts > 4 ? 'w-1.5 h-1.5 sm:w-2 sm:h-2' : 'w-1.5 h-1.5 sm:w-2 sm:h-2';

          return (
            <div
              key={dateStr}
              onClick={() => {
                triggerHaptic(12);
                onSelectDate(dateStr);
              }}
              className={`h-13 sm:h-16 bg-slate-800/80 rounded-xl p-1 sm:p-1.5 cursor-pointer hover:ring-2 hover:ring-indigo-500 transition-all flex flex-col justify-between relative overflow-hidden select-none ${
                isSelected ? 'ring-2 ring-indigo-500 bg-slate-800 shadow-lg' : ''
              } ${hasShiftForOfficer ? 'highlight-day' : ''} ${isEmpty ? 'empty-day' : ''} ${
                isPast ? 'past-day' : ''
              } ${statHighlightClass}`}
            >
              {/* Day Number and Team Badge */}
              <div className="flex justify-between items-start leading-none">
                <span className={`font-black text-xs sm:text-base ${isSelected ? 'text-indigo-400' : 'text-white'}`}>
                  {d}
                </span>
                <span className={`text-[9px] sm:text-[11px] font-black eq-${eq}`}>
                  {eq}
                </span>
              </div>

              {/* Shift Indicator Dots - Responsive & mobile-friendly spacing */}
              <div className="flex flex-wrap gap-0.5 sm:gap-1 items-end justify-start min-h-[10px] sm:min-h-[12px] w-full pt-0.5 overflow-hidden">
                {shifts.map((s, idx) => {
                  const isFilled = isFilledShift(s);
                  const isNight = isNightShift(s);

                  let dotColor = 'bg-emerald-500'; // Default Green (Day)
                  if (isFilled) {
                    dotColor = 'bg-red-500'; // Red = Preenchida
                  } else if (isNight) {
                    dotColor = 'bg-blue-500'; // Blue = Noturno
                  }

                  const periodText = isNight ? 'Noturno' : 'Diurno';
                  const claimedInfo = isFilled && s.claimedAt ? ` | Escolhida em: ${formatClaimedAt(s.claimedAt)}` : '';

                  // Highlight matching dot on hover/tap
                  const isDotHighlighted =
                    hoveredStat === 'totais' ||
                    (hoveredStat === 'preenchidas' && isFilled) ||
                    (hoveredStat === 'diurnas' && !isFilled && !isNight) ||
                    (hoveredStat === 'noturnas' && !isFilled && isNight);

                  return (
                    <div
                      key={idx}
                      className={`${dotSizeClass} rounded-full ${dotColor} ring-1 ring-slate-900 shadow-sm transition-all shrink-0 ${
                        isDotHighlighted ? 'scale-150 ring-2 ring-white z-20 animate-pulse' : 'hover:scale-125'
                      }`}
                      title={`${periodText} ${s.horario || ''}${s.name ? ` (Preenchida por: ${getOfficerDisplayName(s)}${claimedInfo})` : ' (Vaga Disponível)'}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
