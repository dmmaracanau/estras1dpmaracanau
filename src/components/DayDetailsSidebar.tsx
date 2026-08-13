import React, { useState } from 'react';
import { Plus, Trash2, Edit, CalendarDays, CheckCircle2, UserCheck, Shield, Clock, XCircle, User, UserX, Info, ChevronDown, ChevronUp, Sun, Moon, Check, X, UserPlus, Search } from 'lucide-react';
import { Shift, UserProfile } from '../types';
import { getEquipe, formatClaimedAt } from '../utils/dateUtils';
import { getOfficerDisplayName } from '../utils/formatters';

interface DayDetailsSidebarProps {
  selectedDate: string | null;
  shifts: Shift[];
  shiftsData?: Record<string, Shift[]>;
  currentUser: UserProfile | null;
  usersList?: UserProfile[];
  onClaimVacancy: (dateStr: string, shiftId: string) => void;
  onForfeitVacancy: (dateStr: string, shiftId: string) => void;
  onUnlinkOfficer?: (dateStr: string, shiftId: string, officerTarget?: { name?: string; officerUid?: string }) => void;
  onAssignOfficerToVacancy?: (dateStr: string, shiftId: string, officer: { name: string; officerUid?: string }) => void;
  onAddShift: (periodo: 'Diurno' | 'Noturno', horario: string, motivo: string) => void;
  onDeleteShift: (dateStr: string, idx: number) => void;
  onEditShift?: (dateStr: string, idx: number, updatedData: Partial<Shift>) => void;
  onOpenAuth: () => void;
}

export const DayDetailsSidebar: React.FC<DayDetailsSidebarProps> = ({
  selectedDate,
  shifts,
  shiftsData,
  currentUser,
  usersList = [],
  onClaimVacancy,
  onForfeitVacancy,
  onUnlinkOfficer,
  onAssignOfficerToVacancy,
  onAddShift,
  onDeleteShift,
  onEditShift,
  onOpenAuth,
}) => {
  // Add shift state (Admin only)
  const [newPeriodo, setNewPeriodo] = useState<'Diurno' | 'Noturno'>('Noturno');
  const [newHorario, setNewHorario] = useState('20:00 as 08:00');
  const [newMotivo, setNewMotivo] = useState('');

  // Edit shift state (Admin only)
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editPeriodo, setEditPeriodo] = useState<'Diurno' | 'Noturno'>('Noturno');
  const [editHorario, setEditHorario] = useState('20:00 as 08:00');
  const [editMotivo, setEditMotivo] = useState('');
  const [editName, setEditName] = useState('');

  // Admin: Indicar OIP state
  const [assigningShiftId, setAssigningShiftId] = useState<string | null>(null);
  const [searchOfficerQuery, setSearchOfficerQuery] = useState('');
  const [customOfficerName, setCustomOfficerName] = useState('');

  // Admin: Confirm Unlink Officer state modal
  const [unlinkConfirmData, setUnlinkConfirmData] = useState<{
    shiftId: string;
    displayName: string;
    officerTarget: { name?: string; officerUid?: string };
  } | null>(null);

  // Track expanded card IDs (empty by default so ALL cards start collapsed as requested)
  const [expandedShiftIds, setExpandedShiftIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedShiftIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const startEditing = (idx: number, s: Shift, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingIdx(idx);
    setEditPeriodo((s.periodo as 'Diurno' | 'Noturno') || 'Noturno');
    setEditHorario(s.horario || '20:00 as 08:00');
    setEditMotivo(s.motivo || '');
    setEditName(s.name || '');
  };

  const cancelEditing = () => {
    setEditingIdx(null);
  };

  const handleSaveEditing = (idx: number, e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate || !onEditShift) return;
    onEditShift(selectedDate, idx, {
      periodo: editPeriodo,
      horario: editHorario,
      motivo: editMotivo,
      name: editName,
      label: `${editPeriodo} ${editHorario}`,
    });
    setEditingIdx(null);
  };

  if (!selectedDate) {
    return (
      <aside className="w-full md:w-80 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-center text-center text-slate-500 shrink-0 h-full min-h-[500px] shadow-xl">
        <CalendarDays className="w-12 h-12 text-indigo-500/40 mb-3 animate-pulse" />
        <h2 className="font-bold text-lg text-slate-300 mb-1">Selecione uma data</h2>
        <p className="text-xs text-slate-500 max-w-[220px] leading-relaxed">
          Clique em qualquer dia do calendário para visualizar as vagas disponíveis e se candidatar.
        </p>
      </aside>
    );
  }

  const eq = getEquipe(selectedDate);
  const formattedDate = selectedDate.split('-').reverse().join('/');

  const handleAddShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddShift(newPeriodo, newHorario, newMotivo.trim());
    setNewMotivo('');
  };

  const handlePeriodoChange = (p: 'Diurno' | 'Noturno') => {
    setNewPeriodo(p);
    if (p === 'Diurno') {
      setNewHorario('08:00 as 20:00');
    } else {
      setNewHorario('20:00 as 08:00');
    }
  };

  // Calculate current user's total hours in the selected month
  let currentUserHoursInMonth = 0;
  if (currentUser && selectedDate && shiftsData) {
    const monthPrefix = selectedDate.substring(0, 7);
    Object.keys(shiftsData).forEach((d) => {
      if (d.startsWith(monthPrefix)) {
        (shiftsData[d] || []).forEach((s) => {
          if (
            (s.officerUid && s.officerUid === currentUser.uid) ||
            (s.name && s.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
          ) {
            currentUserHoursInMonth += 12;
          }
        });
      }
    });
  }
  const maxLimit = currentUser?.unrestrictedAccess ? 84 : 48;
  const isLimitReached = currentUserHoursInMonth >= maxLimit && currentUser?.role !== 'admin';

  return (
    <aside className="w-full md:w-80 bg-slate-900/95 border border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-2xl shrink-0 flex flex-col justify-between ring-1 ring-slate-800/80 md:min-h-[580px]">
      <div>
        {/* Date Header & Team Badge */}
        <div className="mb-4 pb-3 border-b border-slate-800/80">
          <span className="text-[10px] font-black uppercase text-indigo-400 block tracking-wider">
            Detalhamento das Vagas
          </span>
          <div className="flex justify-between items-baseline mt-1">
            <h2 className="font-black text-xl text-white">Dia {formattedDate}</h2>
            <span className={`font-black text-lg tracking-wider eq-${eq}`}>
              EQUIPE {eq}
            </span>
          </div>
        </div>

        {/* Limit Reached Warning Banner */}
        {isLimitReached && (
          <div className="p-3 mb-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 text-xs flex items-start gap-2 shadow">
            <Shield className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">
                {maxLimit === 84 ? 'Limite Absoluto de 84h Atingido' : 'Limite de 48h Atingido'} ({currentUserHoursInMonth}h)
              </span>
              <span className="text-[10px] text-slate-300 leading-tight block mt-0.5">
                {maxLimit === 84
                  ? 'Você atingiu o limite máximo de 84h no mês. Desista de uma vaga para liberar espaço.'
                  : 'Você atingiu 48 horas neste mês. Solicite acesso irrestrito (⭐) com a administração para estender até 84h.'}
              </span>
            </div>
          </div>
        )}

        {/* Vacancies Collapsible Cards List */}
        <div className="space-y-2.5 mb-4 max-h-[calc(100vh-320px)] md:max-h-[460px] overflow-y-auto custom-scrollbar pr-1">
          {shifts.length === 0 ? (
            <div className="p-6 bg-slate-950/70 border border-slate-800/80 rounded-2xl text-center text-xs text-slate-500 italic leading-relaxed">
              <Info className="w-6 h-6 text-slate-600 mx-auto mb-2" />
              Nenhuma vaga criada para este dia.
            </div>
          ) : (
            shifts.map((s, idx) => {
              const shiftId = s.id || `shift-${idx}`;
              const isExpanded = Boolean(expandedShiftIds[shiftId]);

              const isFilled = Boolean(s.name && s.name.trim() !== '');
              const isOccupiedByCurrent =
                currentUser &&
                ((s.officerUid && s.officerUid === currentUser.uid) ||
                  (s.name && s.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase()));

              const isNight =
                s.periodo === 'Noturno' ||
                (s.periodo !== 'Diurno' &&
                  ((s.horario && (s.horario.startsWith('20:') || s.horario.startsWith('19:'))) ||
                    (s.label && s.label.toLowerCase().includes('noturno'))));
              const motivoText = s.motivo || 'Escala de Serviço Extra OIP';

              const periodText = isNight ? 'Noturno' : 'Diurno';

              // Color Theme:
              // - Green: Diurno Disponível
              // - Blue: Noturno Disponível
              // - Red: Preenchida
              let cardBgBorder = 'bg-slate-950 border-emerald-900/50 hover:border-emerald-500/60';
              let badgeBgText = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

              if (isOccupiedByCurrent) {
                cardBgBorder = 'bg-slate-950 border-emerald-500/60 ring-1 ring-emerald-500/30';
                badgeBgText = 'bg-red-500/20 text-red-300 border-red-500/40';
              } else if (isFilled) {
                cardBgBorder = 'bg-slate-950 border-red-500/40';
                badgeBgText = 'bg-red-500/20 text-red-300 border-red-500/40';
              } else if (isNight) {
                cardBgBorder = 'bg-slate-950 border-blue-900/50 hover:border-blue-500/60';
                badgeBgText = 'bg-blue-500/20 text-blue-300 border-blue-500/40';
              }

              return (
                <div
                  key={shiftId}
                  className={`rounded-2xl border transition-all shadow-md overflow-hidden ${cardBgBorder}`}
                >
                  {/* CARD TOP HEADER - Symmetrical & non-overlapping */}
                  <div
                    onClick={() => toggleExpand(shiftId)}
                    className="px-3.5 py-2.5 bg-slate-900/90 border-b border-slate-800/60 flex items-center justify-between gap-2 cursor-pointer select-none hover:bg-slate-900 transition"
                  >
                    {/* Left: Turno & Horário (Horário no topo, Turno abaixo) */}
                    <div className="flex items-center gap-2.5">
                      {isNight ? (
                        <Moon className="w-4 h-4 text-blue-400 shrink-0" />
                      ) : (
                        <Sun className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      <div className="flex flex-col items-start leading-none gap-1">
                        <span className="text-xs font-black text-slate-100 tracking-tight">
                          {s.horario || '08:00 - 20:00'}
                        </span>
                        <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${badgeBgText}`}>
                          {periodText}
                        </span>
                      </div>
                    </div>

                    {/* Right: Status Badge & Collapse Toggle */}
                    <div className="flex items-center gap-2 shrink-0">
                      {isFilled ? (
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          Preenchida
                        </span>
                      ) : (
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          Disponível
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => toggleExpand(shiftId, e)}
                        className="p-1 text-slate-400 hover:text-white transition rounded-lg hover:bg-slate-800"
                        title={isExpanded ? 'Recolher card' : 'Expandir detalhes'}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* CARD MAIN BODY */}
                  <div className="p-3.5 space-y-2.5">
                    {isFilled ? (
                      /* FILLED VACANCY BLOCK */
                      <div className="space-y-2">
                        {/* Officer Info & Choice Timestamp inline */}
                        <div className="bg-slate-900/90 border border-amber-500/30 p-2.5 rounded-xl shadow-sm">
                          <div className="flex items-start gap-2">
                            <User className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">
                                Policial Escalado:
                              </span>
                              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                                <span className="text-xs sm:text-sm font-black text-amber-300 break-words leading-tight">
                                  {getOfficerDisplayName(s, usersList)}
                                </span>
                                {s.claimedAt && (
                                  <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1 shrink-0">
                                    <Clock className="w-3 h-3 text-indigo-400 inline shrink-0" />
                                    <span>({formatClaimedAt(s.claimedAt)})</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons for Filled Vacancy (Desistir / Desvincular) */}
                        {(isOccupiedByCurrent || currentUser?.role === 'admin') && (
                          <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                            {isOccupiedByCurrent && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onForfeitVacancy(selectedDate, shiftId);
                                }}
                                className="flex-1 bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/50 font-bold py-1.5 px-3 rounded-xl text-xs transition shadow flex items-center justify-center gap-1.5 active:scale-95"
                              >
                                <XCircle className="w-3.5 h-3.5 text-red-400" />
                                <span>Desistir da Vaga</span>
                              </button>
                            )}

                            {currentUser?.role === 'admin' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const displayName = getOfficerDisplayName(s, usersList);
                                  setUnlinkConfirmData({
                                    shiftId,
                                    displayName,
                                    officerTarget: { name: s.name, officerUid: s.officerUid },
                                  });
                                }}
                                className={`bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-bold py-1.5 px-3 rounded-xl text-xs transition shadow flex items-center justify-center gap-1.5 active:scale-95 ${
                                  isOccupiedByCurrent ? 'flex-1' : 'w-full'
                                }`}
                                title="Desvincular OIP e liberar a vaga"
                              >
                                <UserX className="w-3.5 h-3.5 text-amber-400" />
                                <span>Desvincular OIP</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* VACANT / AVAILABLE BLOCK */
                      <div>
                        {currentUser ? (
                          <div className="flex flex-col sm:flex-row items-stretch gap-2">
                            {isLimitReached ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onClaimVacancy(selectedDate, shiftId);
                                }}
                                className="flex-1 bg-red-950/70 hover:bg-red-900/80 text-red-300 font-bold py-2 px-3 rounded-xl text-xs border border-red-500/50 flex items-center justify-center gap-2 transition shadow"
                                title={`Limite de ${maxLimit}h atingido no mês`}
                              >
                                <Shield className="w-4 h-4 text-red-400 shrink-0" />
                                <span>Bloqueado ({maxLimit}h)</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onClaimVacancy(selectedDate, shiftId);
                                }}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2 px-3 rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-1.5 active:scale-95"
                              >
                                <UserCheck className="w-4 h-4 shrink-0" />
                                <span>Escolher Vaga</span>
                              </button>
                            )}

                            {/* ADMIN OPTION: Indicar OIP */}
                            {currentUser.role === 'admin' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAssigningShiftId(shiftId);
                                  setSearchOfficerQuery('');
                                  setCustomOfficerName('');
                                }}
                                className="bg-purple-600 hover:bg-purple-500 text-white font-black py-2 px-3 rounded-xl text-xs transition shadow-lg flex items-center justify-center gap-1.5 active:scale-95 shrink-0"
                                title="Atribuir / Indicar um policial para preencher esta vaga"
                              >
                                <UserPlus className="w-4 h-4 text-purple-200 shrink-0" />
                                <span>Indicar OIP</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenAuth();
                            }}
                            className="w-full bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/50 font-bold py-2 px-3 rounded-xl text-xs transition flex items-center justify-center gap-2"
                          >
                            <User className="w-4 h-4 text-indigo-400" />
                            <span>Entrar para Escolher</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* INLINE EDIT FORM FOR ADMIN */}
                  {editingIdx === idx ? (
                    <form onSubmit={(e) => handleSaveEditing(idx, e)} className="p-3 bg-slate-900 border-t border-amber-500/40 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-amber-400 border-b border-slate-800 pb-1">
                        <span className="flex items-center gap-1">
                          <Edit className="w-3.5 h-3.5" /> Editar Vaga (Admin)
                        </span>
                        <button type="button" onClick={cancelEditing} className="text-slate-400 hover:text-white p-0.5">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Período</label>
                          <select
                            value={editPeriodo}
                            onChange={(e) => {
                              const p = e.target.value as 'Diurno' | 'Noturno';
                              setEditPeriodo(p);
                              if (p === 'Diurno') setEditHorario('08:00 as 20:00');
                              else setEditHorario('20:00 as 08:00');
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-white outline-none focus:border-amber-500"
                          >
                            <option value="Noturno">Noturno</option>
                            <option value="Diurno">Diurno</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Horário</label>
                          <input
                            type="text"
                            value={editHorario}
                            onChange={(e) => setEditHorario(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-white outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <label className="block text-[10px] font-bold text-slate-400">OIP / Policial Escalado</label>
                          {editName && (
                            <button
                              type="button"
                              onClick={() => setEditName('')}
                              className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-0.5"
                              title="Limpar OIP para liberar a vaga"
                            >
                              <UserX className="w-3 h-3" />
                              <span>Liberar Vaga</span>
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Nome do OIP ou em branco..."
                          className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-amber-300 font-bold placeholder-slate-600 outline-none focus:border-amber-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Motivo / Observação</label>
                        <input
                          type="text"
                          value={editMotivo}
                          onChange={(e) => setEditMotivo(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-white outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-bold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded font-extrabold flex items-center gap-1 shadow"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Salvar</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* EXPANDED CARD DETAILS */
                    isExpanded && (
                      <div className="p-3 border-t border-slate-800/80 bg-slate-900/80 space-y-2.5 text-xs">
                        {/* Reason / Motivo */}
                        <div className="bg-slate-950/80 border border-slate-800 p-2.5 rounded-xl leading-relaxed">
                          <span className="font-bold text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                            Motivo / Observação
                          </span>
                          <p className="text-slate-200">{motivoText}</p>
                        </div>

                        {/* Admin Edit / Delete Actions */}
                        {currentUser?.role === 'admin' && (
                          <div className="flex justify-end gap-2 pt-1 border-t border-slate-800/60">
                            <button
                              onClick={(e) => startEditing(idx, s, e)}
                              className="text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 px-2.5 py-1 rounded-lg transition text-[11px] font-bold flex items-center gap-1 border border-amber-500/30"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>Editar (Admin)</span>
                            </button>

                            <button
                              onClick={() => onDeleteShift(selectedDate, idx)}
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10 px-2.5 py-1 rounded-lg transition text-[11px] font-bold flex items-center gap-1 border border-red-500/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Excluir</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Admin Only: Create Shift Form */}
      {currentUser?.role === 'admin' && (
        <form onSubmit={handleAddShiftSubmit} className="border-t border-slate-800/90 pt-3 space-y-2 mt-auto">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
            <Shield className="w-3.5 h-3.5" />
            <span>Criar Vaga (Modo Adm)</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Período</label>
              <select
                value={newPeriodo}
                onChange={(e) => handlePeriodoChange(e.target.value as 'Diurno' | 'Noturno')}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
              >
                <option value="Noturno">Noturno</option>
                <option value="Diurno">Diurno</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Horário</label>
              <select
                value={newHorario}
                onChange={(e) => setNewHorario(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
              >
                {newPeriodo === 'Noturno' ? (
                  <>
                    <option value="20:00 as 08:00">20:00 às 08:00</option>
                    <option value="19:00 as 07:00">19:00 às 07:00</option>
                  </>
                ) : (
                  <option value="08:00 as 20:00">08:00 às 20:00</option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Motivo da Vaga</label>
            <input
              type="text"
              value={newMotivo}
              onChange={(e) => setNewMotivo(e.target.value)}
              placeholder="Ex: Cobertura de atestado"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white placeholder-slate-600 outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-2 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-md shadow-amber-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar Vaga</span>
          </button>
        </form>
      )}

      {/* Modal Indicar OIP (Admin) */}
      {assigningShiftId && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-purple-500/50 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col text-left">
            {/* Header */}
            <div className="flex justify-between items-center pb-3 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-500/20 text-purple-300 rounded-xl border border-purple-500/30">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Indicar OIP para a Vaga</h3>
                  <p className="text-xs text-slate-400">
                    Selecione um policial cadastrado ou digite o nome para vinculá-lo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAssigningShiftId(null);
                  setSearchOfficerQuery('');
                  setCustomOfficerName('');
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Buscar policial por nome, e-mail ou matrícula/CPF..."
                value={searchOfficerQuery}
                onChange={(e) => setSearchOfficerQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-purple-500"
              />
            </div>

            {/* Officers List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1 min-h-[180px] max-h-[300px]">
              {usersList.filter((u) => {
                if (!searchOfficerQuery.trim()) return true;
                const q = searchOfficerQuery.trim().toLowerCase();
                const nameMatch = u.name ? u.name.toLowerCase().includes(q) : false;
                const fullNameMatch = u.fullName ? u.fullName.toLowerCase().includes(q) : false;
                const emailMatch = u.email ? u.email.toLowerCase().includes(q) : false;
                const matMatch = u.matriculaCpf ? u.matriculaCpf.toLowerCase().includes(q) : false;
                return nameMatch || fullNameMatch || emailMatch || matMatch;
              }).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  Nenhum policial encontrado com esta busca.
                </div>
              ) : (
                usersList
                  .filter((u) => {
                    if (!searchOfficerQuery.trim()) return true;
                    const q = searchOfficerQuery.trim().toLowerCase();
                    const nameMatch = u.name ? u.name.toLowerCase().includes(q) : false;
                    const fullNameMatch = u.fullName ? u.fullName.toLowerCase().includes(q) : false;
                    const emailMatch = u.email ? u.email.toLowerCase().includes(q) : false;
                    const matMatch = u.matriculaCpf ? u.matriculaCpf.toLowerCase().includes(q) : false;
                    return nameMatch || fullNameMatch || emailMatch || matMatch;
                  })
                  .map((usr) => (
                    <div
                      key={usr.uid}
                      className="p-3 bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-purple-500/50 rounded-xl flex items-center justify-between gap-3 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-white text-xs sm:text-sm">{usr.name}</span>
                          {usr.fullName && usr.fullName !== usr.name && (
                            <span className="text-[10px] text-amber-300 font-medium bg-amber-500/10 px-1.5 py-0.5 rounded">
                              {usr.fullName}
                            </span>
                          )}
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                              usr.role === 'admin'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                            }`}
                          >
                            {usr.role === 'admin' ? 'Adm' : 'OIP'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5 flex-wrap">
                          {usr.matriculaCpf && (
                            <span className="text-slate-300 font-mono">Mat/CPF: {usr.matriculaCpf}</span>
                          )}
                          <span className="truncate">{usr.email}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (selectedDate && assigningShiftId && onAssignOfficerToVacancy) {
                            onAssignOfficerToVacancy(selectedDate, assigningShiftId, {
                              name: usr.name,
                              officerUid: usr.uid,
                            });
                          }
                          setAssigningShiftId(null);
                          setSearchOfficerQuery('');
                          setCustomOfficerName('');
                        }}
                        className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-extrabold flex items-center gap-1 shadow-md shadow-purple-600/30 transition shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Indicar</span>
                      </button>
                    </div>
                  ))
              )}
            </div>

            {/* Manual Name Fallback */}
            <div className="pt-3 border-t border-slate-800 space-y-2 shrink-0">
              <label className="block text-xs font-bold text-slate-300">
                Ou digite um nome manualmente (caso não esteja cadastrado):
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ex: SGT Carlos Silva"
                  value={customOfficerName}
                  onChange={(e) => setCustomOfficerName(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-500"
                />
                <button
                  type="button"
                  disabled={!customOfficerName.trim()}
                  onClick={() => {
                    if (selectedDate && assigningShiftId && onAssignOfficerToVacancy && customOfficerName.trim()) {
                      onAssignOfficerToVacancy(selectedDate, assigningShiftId, {
                        name: customOfficerName.trim(),
                      });
                    }
                    setAssigningShiftId(null);
                    setSearchOfficerQuery('');
                    setCustomOfficerName('');
                  }}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs transition shadow shrink-0"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmation for Unlink Officer (Admin) */}
      {unlinkConfirmData && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-500/60 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl text-left">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
              <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                <UserX className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Desvincular OIP da Vaga</h3>
                <p className="text-xs text-slate-400">Confirmação de liberação de vaga</p>
              </div>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-bold">Policial Escalado:</span>
                <span className="text-amber-300 font-extrabold text-sm">{unlinkConfirmData.displayName}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Data da Vaga:</span>
                <span className="text-slate-200 font-mono font-bold">{selectedDate ? selectedDate.split('-').reverse().join('/') : ''}</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Deseja desvincular <strong className="text-amber-300 font-bold">{unlinkConfirmData.displayName}</strong> desta vaga? A vaga será liberada imediatamente para novas candidaturas e o banco de horas será recalculado.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setUnlinkConfirmData(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedDate && unlinkConfirmData) {
                    onUnlinkOfficer?.(selectedDate, unlinkConfirmData.shiftId, unlinkConfirmData.officerTarget);
                  }
                  setUnlinkConfirmData(null);
                }}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-amber-600/30 transition"
              >
                <UserX className="w-4 h-4" />
                <span>Sim, Desvincular OIP</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
