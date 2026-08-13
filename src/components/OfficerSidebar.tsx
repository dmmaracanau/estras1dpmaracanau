import React, { useState } from 'react';
import { Search, RotateCcw, UserCheck, Shield, ChevronDown, ChevronUp, Users, Star, FileText } from 'lucide-react';
import { getHoursColor } from '../utils/dateUtils';
import { Shift, UserProfile } from '../types';

interface OfficerSidebarProps {
  shiftsData: Record<string, Shift[]>;
  usersList: UserProfile[];
  currentUser: UserProfile | null;
  currentView: Date;
  selectedOfficers: string[];
  onToggleOfficerSelect: (officerName: string) => void;
  onClearSelection: () => void;
  onToggleUnrestrictedAccess?: (officerName: string, currentStatus: boolean, userUid?: string) => void;
  onExportSelectedPDF?: () => void;
}

export const OfficerSidebar: React.FC<OfficerSidebarProps> = ({
  shiftsData,
  usersList,
  currentUser,
  currentView,
  selectedOfficers,
  onToggleOfficerSelect,
  onClearSelection,
  onToggleUnrestrictedAccess,
  onExportSelectedPDF,
}) => {
  const [searchFilter, setSearchFilter] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const currentYearStr = String(currentView.getFullYear());
  const currentMonthStr = String(currentView.getMonth() + 1).padStart(2, '0');
  const monthPrefix = `${currentYearStr}-${currentMonthStr}`;

  // 1. Calculate shift count per officer in current month
  const userCounts: Record<string, number> = {};

  Object.keys(shiftsData).forEach((dateStr) => {
    if (dateStr.startsWith(monthPrefix)) {
      const shifts = shiftsData[dateStr] || [];
      shifts.forEach((s) => {
        if (s.name && s.name.trim() !== '') {
          const nameTrimmed = s.name.trim();
          userCounts[nameTrimmed] = (userCounts[nameTrimmed] || 0) + 1;
        }
      });
    }
  });

  // ONLY include users who have chosen at least 1 vacancy in this month
  const activeOfficersWithShifts = Object.keys(userCounts)
    .filter((name) => userCounts[name] > 0)
    .filter((name) => name.toLowerCase().includes(searchFilter.toLowerCase()))
    .sort((a, b) => {
      if (userCounts[b] !== userCounts[a]) {
        return userCounts[b] - userCounts[a];
      }
      return a.localeCompare(b);
    });

  return (
    <aside className="w-full md:w-64 bg-slate-900 border border-slate-800 rounded-2xl p-4 h-fit shrink-0 shadow-xl transition-all">
      {/* Header with Collapsible Toggle */}
      <div className="flex justify-between items-center mb-3">
        <div
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex items-center gap-2 cursor-pointer select-none hover:text-white transition"
        >
          <Shield className="w-4 h-4 text-indigo-400" />
          <h2 className="text-xs font-black text-slate-300 uppercase tracking-wider">
            Escalados no Mês ({activeOfficersWithShifts.length})
          </h2>
          {isCollapsed ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          )}
        </div>

        {selectedOfficers.length > 0 && !isCollapsed && (
          <button
            onClick={onClearSelection}
            className="text-[10px] font-bold bg-slate-800 text-slate-300 px-2 py-1 rounded-lg hover:bg-slate-700 uppercase flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3 h-3" />
            Limpar
          </button>
        )}
      </div>

      {!isCollapsed && (
        <>
          {/* PDF Export Button for Selected Officers */}
          {selectedOfficers.length > 0 && (
            <button
              onClick={onExportSelectedPDF}
              className="w-full mb-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg hover:shadow-indigo-500/30 transition border border-indigo-400/30 animate-pulse hover:animate-none"
              title="Gerar PDF da escala dos OIPs selecionados"
            >
              <FileText className="w-4 h-4 text-amber-300" />
              <span>Gerar PDF Selecionados ({selectedOfficers.length})</span>
            </button>
          )}

          {/* Search Input */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Filtrar policial..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-2 py-1.5 text-xs text-slate-200 placeholder-slate-600 outline-none focus:border-indigo-500"
            />
          </div>

          {/* User / Officer List */}
          <div className="space-y-1.5 max-h-[calc(100vh-260px)] md:max-h-[480px] overflow-y-auto custom-scrollbar pr-1">
            {activeOfficersWithShifts.length === 0 ? (
              <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 text-center text-xs text-slate-500 italic">
                <Users className="w-5 h-5 mx-auto text-slate-600 mb-1" />
                Nenhum policial com vaga escolhida neste mês.
              </div>
            ) : (
              activeOfficersWithShifts.map((u) => {
                const isSelected = selectedOfficers.includes(u);
                const totalHours = userCounts[u] * 12;
                const dynamicColor = getHoursColor(totalHours);

                // Find matching user object to check unrestrictedAccess
                const userObj = usersList.find((usr) => usr.name.toLowerCase().trim() === u.toLowerCase().trim());
                const isUnrestricted = Boolean(userObj?.unrestrictedAccess);
                const isSecondStage = totalHours > 48;

                return (
                  <div
                    key={u}
                    onClick={() => onToggleOfficerSelect(u)}
                    title={isSecondStage ? `${u} (2ª Etapa de Escolhas - Ultrapassou 48h)` : u}
                    className={`text-xs p-2.5 rounded-xl cursor-pointer transition flex items-center justify-between select-none ${
                      isSelected
                        ? 'selected-officer shadow-md'
                        : 'bg-slate-800/80 hover:bg-indigo-950/60 text-slate-200'
                    } ${isSecondStage ? 'pulse-red-border' : ''}`}
                  >
                    <div className="flex items-center gap-1.5 truncate mr-1">
                      {/* Admin Star Button for Unrestricted Access */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (currentUser?.role === 'admin') {
                            onToggleUnrestrictedAccess?.(u, isUnrestricted, userObj?.uid);
                          }
                        }}
                        className={`p-1 rounded-md transition ${
                          currentUser?.role === 'admin'
                            ? 'hover:bg-amber-500/20 cursor-pointer'
                            : 'cursor-default'
                        }`}
                        title={
                          currentUser?.role === 'admin'
                            ? isUnrestricted
                              ? 'Acesso irrestrito ATIVO (clique para revogar)'
                              : 'Limite de 48h ativo (clique para conceder acesso irrestrito sem limite)'
                            : isUnrestricted
                            ? 'Acesso Irrestrito Liberado'
                            : 'Limite Padrão 48h'
                        }
                      >
                        <Star
                          className={`w-3.5 h-3.5 transition-transform ${
                            isUnrestricted
                              ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.8)] scale-110'
                              : 'text-slate-600 hover:text-amber-400/80'
                          }`}
                        />
                      </button>

                      <UserCheck className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-amber-400' : 'text-indigo-400/70'}`} />
                      <span className="truncate font-bold">{u}</span>
                    </div>

                    <span
                      className="font-black text-xs drop-shadow-md shrink-0 px-2 py-0.5 rounded-md bg-slate-950/80"
                      style={{ color: dynamicColor }}
                    >
                      {totalHours}h
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </aside>
  );
};
