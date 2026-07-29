import React, { useState } from 'react';
import { Shield, LogOut, Settings, LogIn, Calendar, FileText, FileSpreadsheet, CheckCircle2, Award, Upload } from 'lucide-react';
import { UserProfile } from '../types';

interface NavbarProps {
  currentUser: UserProfile | null;
  institutionLogo?: string | null;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenAdminModal: () => void;
  onLogout: () => void;
  onConnectGoogleCalendar: () => void;
  isCalendarConnected: boolean;
  onDownloadUserCalendarPDF: () => void;
  onExportGeneralPDF?: () => void;
  onExportExcel?: () => void;
  onUpdateLogo?: (url: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  institutionLogo,
  onOpenLogin,
  onOpenRegister,
  onOpenAdminModal,
  onLogout,
  onConnectGoogleCalendar,
  isCalendarConnected,
  onDownloadUserCalendarPDF,
  onExportGeneralPDF,
  onExportExcel,
}) => {
  const [imageError, setImageError] = useState(false);
  const DEFAULT_LOGO = 'https://i.ibb.co/BKjZRd4h/images.webp';
  
  // Resolve valid direct image URL
  const logoUrl = React.useMemo(() => {
    if (!institutionLogo) return DEFAULT_LOGO;
    if (institutionLogo.includes('ibb.co/') && !institutionLogo.includes('i.ibb.co/')) {
      return DEFAULT_LOGO;
    }
    return institutionLogo;
  }, [institutionLogo]);

  return (
    <header className="max-w-7xl mx-auto flex flex-col gap-4 mb-6 bg-slate-950 border border-slate-800/90 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 rounded-2xl p-4 sm:p-5 shadow-2xl ring-1 ring-slate-800/80">
      {/* Top Header Row */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 w-full">
        {/* Left: Escudo + Organization Brand & Title */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 w-full lg:w-auto">
          {/* Custom Escudo / Institution Logo */}
          <div className="relative group shrink-0">
            {!imageError ? (
              <img
                src={logoUrl}
                alt="Escudo da Polícia Civil - 1º DP Maracanaú"
                className="w-12 h-12 sm:w-16 sm:h-16 object-contain rounded-xl border border-amber-500/40 p-1 bg-slate-950 shadow-2xl ring-2 ring-amber-500/20"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="p-2.5 sm:p-3 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-indigo-500/40 rounded-2xl text-indigo-400 shrink-0 shadow-xl shadow-indigo-950/40 ring-1 ring-amber-500/20">
                <Shield className="w-6 h-6 sm:w-8 sm:h-8 text-indigo-400" />
                <Award className="w-3.5 h-3.5 text-amber-400 absolute -top-1 -right-1" />
              </div>
            )}
          </div>

          {/* Org Titles */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 shadow-sm">
                PCCE • POLÍCIA CIVIL CE
              </span>
              <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-300 bg-slate-800/90 px-2 py-0.5 rounded border border-slate-700/60 shadow-sm">
                1ª DP DE MARACANAÚ
              </span>
              <div className="inline-flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold text-emerald-400 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>online</span>
              </div>
            </div>

            <h1 className="text-sm sm:text-xl lg:text-2xl font-black text-white tracking-tight mt-1 leading-snug break-words drop-shadow-sm">
              Escalas de Serviço Extra - Maracanaú
            </h1>
          </div>
        </div>

        {/* Right: Actions & User Info Area */}
        <div className="flex items-center gap-2 flex-wrap self-stretch lg:self-auto shrink-0 justify-end">
          {/* Quick PDF & Excel Export Actions (hidden on tiny screens as they are in mobile sheet) */}
          {onExportGeneralPDF && (
            <button
              onClick={onExportGeneralPDF}
              className="hidden sm:flex bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 px-3 py-1.5 rounded-xl text-xs font-bold transition items-center gap-1.5 shadow-sm"
              title="Exportar PDF Geral da Escala"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>PDF Geral</span>
            </button>
          )}
          {onExportExcel && (
            <button
              onClick={onExportExcel}
              className="hidden sm:flex bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 px-3 py-1.5 rounded-xl text-xs font-bold transition items-center gap-1.5 shadow-sm"
              title="Exportar Planilha Excel Completa"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Planilha Excel</span>
            </button>
          )}

          {/* Auth Controls */}
          {currentUser ? (
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl shadow-xl">
              {/* User Profile Badge */}
              <div className="flex items-center gap-2 px-3 py-1 bg-gradient-to-r from-indigo-950/80 to-slate-900 border border-indigo-800/50 rounded-xl">
                <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-black shadow-md">
                  {currentUser.name.substring(0, 1).toUpperCase()}
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-black text-amber-300 tracking-wide max-w-[110px] truncate">
                      {currentUser.name}
                    </span>
                    <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  </div>
                  <span
                    className={`text-[8px] font-black uppercase tracking-wider ${
                      currentUser.role === 'admin' ? 'text-amber-400' : 'text-indigo-300'
                    }`}
                  >
                    {currentUser.role === 'admin' ? 'Adm 1º DP' : 'Policial'}
                  </span>
                </div>
              </div>

              {/* Google Calendar Sync Button */}
              <button
                onClick={onConnectGoogleCalendar}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-md border ${
                  isCalendarConnected
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400/30 shadow-indigo-600/30'
                }`}
                title="Sincronizar minhas datas com o Google Agenda"
              >
                <Calendar className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">
                  {isCalendarConnected ? 'Agenda Conectada' : 'Google Agenda'}
                </span>
              </button>

              {/* Download "Meu Calendário" PDF */}
              <button
                onClick={onDownloadUserCalendarPDF}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 transition"
                title="Baixar Meu Calendário (PDF)"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden md:inline text-xs">Meu Calendário</span>
              </button>

              {/* Admin Panel Access */}
              {currentUser.role === 'admin' && (
                <button
                  onClick={onOpenAdminModal}
                  className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-xl text-xs font-bold transition shadow-sm"
                  title="Painel do Administrador"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}

              {/* Logout Button */}
              <button
                onClick={onLogout}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition"
                title="Sair da Conta"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={onOpenLogin}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs sm:text-sm transition shadow-lg shadow-indigo-600/30 border border-indigo-400/30"
              >
                <LogIn className="w-4 h-4" />
                <span>ENTRAR NO SISTEMA</span>
              </button>

              <button
                onClick={onOpenRegister}
                className="text-xs font-bold text-slate-400 hover:text-indigo-300 transition underline underline-offset-2"
              >
                Cadastrar-se
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
