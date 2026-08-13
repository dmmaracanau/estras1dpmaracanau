import React, { useState, useEffect } from 'react';
import { onValue, set, ref, get } from 'firebase/database';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db, dbShiftsRef } from './firebase';
import { Shift, UserProfile, EscalaData } from './types';
import { Navbar } from './components/Navbar';
import { ColorLegend } from './components/ColorLegend';
import { OfficerSidebar } from './components/OfficerSidebar';
import { CalendarView } from './components/CalendarView';
import { DayDetailsSidebar } from './components/DayDetailsSidebar';
import { AuthModal } from './components/AuthModal';
import { AdminModal } from './components/AdminModal';
import { UserProfileModal } from './components/UserProfileModal';
import { GoogleNameModal } from './components/GoogleNameModal';
import { BlockedHoursModal } from './components/BlockedHoursModal';
import { ToastContainer, ToastMessage } from './components/Toast';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileBottomSheet } from './components/MobileBottomSheet';
import { QuickActionBar } from './components/QuickActionBar';
import { PullToRefresh } from './components/PullToRefresh';
import { InstallAppModal } from './components/InstallAppModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { triggerHaptic, triggerHapticSuccess } from './utils/haptics';
import { FileText, FileSpreadsheet, Calendar, Settings, LogOut, LogIn, UserPlus, User, Smartphone, Download } from 'lucide-react';
import { formatDateToISO } from './utils/dateUtils';
import { getOfficerDisplayName } from './utils/formatters';
import {
  connectGoogleCalendar,
  addShiftToGoogleCalendar,
  removeShiftFromGoogleCalendar,
} from './utils/googleCalendar';
import { exportUserPersonalCalendarPDF, exportGeneralScalePDF, exportSelectedOfficersPDF } from './utils/pdfExport';
import { exportMonthToCSV } from './utils/csvExport';

export default function App() {
  const [shiftsData, setShiftsData] = useState<Record<string, Shift[]>>({});
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const DEFAULT_LOGO = 'https://i.ibb.co/BKjZRd4h/images.webp';

  const [institutionLogo, setInstitutionLogo] = useState<string>(() => {
    return localStorage.getItem('institution_logo') || DEFAULT_LOGO;
  });

  const [currentView, setCurrentView] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(() => {
    const today = new Date();
    return formatDateToISO(today.getFullYear(), today.getMonth(), today.getDate());
  });

  const [selectedOfficers, setSelectedOfficers] = useState<string[]>([]);
  const [isCalendarConnected, setIsCalendarConnected] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('gcal_token'));
  });

  // Mobile sheet active state
  const [mobileActiveSheet, setMobileActiveSheet] = useState<'none' | 'officers' | 'dayDetails' | 'menu'>('none');
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);

  // PWA Hook
  const { isStandalone, installApp, deferredPromptAvailable } = usePWAInstall();

  const selectedDateShifts = selectedDate ? shiftsData[selectedDate] || [] : [];
  const availableVacanciesCount = selectedDateShifts.filter((s) => !s.name || s.name.trim() === '').length;
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState<boolean>(false);
  const [isBlockedModalOpen, setIsBlockedModalOpen] = useState<boolean>(false);
  const [hasShownBlockedModalKey, setHasShownBlockedModalKey] = useState<string | null>(null);

  // Google name modal
  const [googleAuthUser, setGoogleAuthUser] = useState<any | null>(null);
  const [isGoogleNameModalOpen, setIsGoogleNameModalOpen] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const newToast: ToastMessage = {
      id: `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      message,
      type,
    };
    setToasts((prev) => [...prev, newToast]);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleOpenLogin = () => {
    setAuthModalMode('login');
    setIsAuthModalOpen(true);
  };

  const handleOpenRegister = () => {
    setAuthModalMode('register');
    setIsAuthModalOpen(true);
  };

  // 1. Firebase Realtime DB Shift Listener
  useEffect(() => {
    const unsubscribe = onValue(dbShiftsRef, (snapshot) => {
      const val: EscalaData | null = snapshot.val();
      if (val && val.shifts) {
        const normalized: Record<string, Shift[]> = {};
        Object.keys(val.shifts).forEach((dateKey) => {
          const item = val.shifts[dateKey];
          if (Array.isArray(item)) {
            normalized[dateKey] = item.filter(Boolean);
          } else if (item && typeof item === 'object') {
            normalized[dateKey] = Object.values(item).filter(
              (s): s is Shift => Boolean(s && typeof s === 'object')
            );
          } else {
            normalized[dateKey] = [];
          }
        });
        setShiftsData(normalized);
      } else {
        setShiftsData({});
      }
    });

    return () => unsubscribe();
  }, []);

  // 2. Firebase Realtime DB Users & Settings Listener
  useEffect(() => {
    const usersRef = ref(db, 'users');
    const unsubscribeUsers = onValue(usersRef, (snapshot) => {
      const val = snapshot.val();
      if (val) {
        setUsersList(Object.values(val));
      } else {
        setUsersList([]);
      }
    });

    const settingsRef = ref(db, 'settings/institutionLogo');
    const unsubscribeSettings = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists() && snapshot.val()) {
        let logoUrl = snapshot.val();
        if (typeof logoUrl === 'string' && logoUrl.includes('ibb.co/') && !logoUrl.includes('i.ibb.co/')) {
          logoUrl = DEFAULT_LOGO;
        }
        setInstitutionLogo(logoUrl);
        localStorage.setItem('institution_logo', logoUrl);
      }
    });

    return () => {
      unsubscribeUsers();
      unsubscribeSettings();
    };
  }, []);

  // 3. Firebase Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const snapshot = await get(ref(db, `users/${firebaseUser.uid}`));
          if (snapshot.exists()) {
            setCurrentUser(snapshot.val());
          } else {
            const raw = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Policial';
            const firstWord = raw.trim().split(' ')[0];
            const cleanName = firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();

            const fallbackProfile: UserProfile = {
              uid: firebaseUser.uid,
              name: cleanName,
              email: firebaseUser.email || '',
              role: 'officer',
              createdAt: Date.now(),
            };
            await set(ref(db, `users/${firebaseUser.uid}`), fallbackProfile);
            setCurrentUser(fallbackProfile);
          }
        } catch (err) {
          console.error('Error loading user profile:', err);
        }
      } else {
        setCurrentUser(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // 4. Real-time User Profile Sync (e.g. Star/Unrestricted Access changes by admin)
  useEffect(() => {
    if (currentUser && usersList.length > 0) {
      const updated = usersList.find((u) => u.uid === currentUser.uid);
      if (
        updated &&
        (updated.unrestrictedAccess !== currentUser.unrestrictedAccess ||
          updated.role !== currentUser.role ||
          updated.name !== currentUser.name)
      ) {
        setCurrentUser(updated);
      }
    }
  }, [usersList, currentUser]);

  // Calculate current user's total hours in the currently viewed month
  const currentUserHoursInViewMonth = React.useMemo(() => {
    if (!currentUser) return 0;
    const monthPrefix = `${currentView.getFullYear()}-${String(currentView.getMonth() + 1).padStart(2, '0')}`;
    let hours = 0;
    Object.keys(shiftsData).forEach((d) => {
      if (d.startsWith(monthPrefix)) {
        (shiftsData[d] || []).forEach((s) => {
          if (
            (s.officerUid && s.officerUid === currentUser.uid) ||
            (s.name && s.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
          ) {
            hours += 12;
          }
        });
      }
    });
    return hours;
  }, [currentUser, shiftsData, currentView]);

  const maxAllowedHours = currentUser?.unrestrictedAccess ? 84 : 48;
  const isUserBlocked = Boolean(
    currentUser && currentUser.role !== 'admin' && currentUserHoursInViewMonth >= maxAllowedHours
  );

  // Automatically trigger Popup Modal when user becomes blocked or logs in while blocked
  useEffect(() => {
    if (isUserBlocked && currentUser) {
      const blockKey = `${currentUser.uid}_${currentUserHoursInViewMonth}_${maxAllowedHours}`;
      if (hasShownBlockedModalKey !== blockKey) {
        setIsBlockedModalOpen(true);
        setHasShownBlockedModalKey(blockKey);
      }
    } else if (!isUserBlocked) {
      setHasShownBlockedModalKey(null);
    }
  }, [isUserBlocked, currentUser, currentUserHoursInViewMonth, maxAllowedHours, hasShownBlockedModalKey]);

  // Admin Logo Update Handler
  const handleUpdateLogo = async (newUrl: string) => {
    try {
      await set(ref(db, 'settings/institutionLogo'), newUrl);
      setInstitutionLogo(newUrl);
      localStorage.setItem('institution_logo', newUrl);
      addToast('Escudo da instituição atualizado com sucesso!', 'success');
    } catch (err) {
      console.error('Error updating logo:', err);
      addToast('Erro ao atualizar escudo.', 'error');
    }
  };

  // Google Calendar Connection Handler
  const handleConnectGoogleCalendar = async () => {
    try {
      const token = await connectGoogleCalendar();
      if (token) {
        setIsCalendarConnected(true);
        addToast('Google Agenda sincronizado com sucesso!', 'success');
      }
    } catch (err: any) {
      console.error('Google Calendar Error:', err);
      addToast('Erro ao vincular conta do Google Agenda.', 'error');
    }
  };

  // User "Meu Calendário" PDF Download
  const handleDownloadUserCalendarPDF = () => {
    if (!currentUser) {
      handleOpenLogin();
      return;
    }
    try {
      exportUserPersonalCalendarPDF(currentUser.fullName || currentUser.name, currentUser.email, shiftsData, currentView);
      addToast('PDF "Meu Calendário" gerado com sucesso!', 'success');
    } catch (err) {
      console.error('Error generating PDF:', err);
      addToast('Erro ao gerar PDF do calendário.', 'error');
    }
  };

  // Handle Google Name Setup Modal Submission
  const handleGoogleNameSubmit = async (formattedName: string, fullName: string, matriculaCpf?: string) => {
    if (!googleAuthUser) return;
    try {
      const profile: UserProfile = {
        uid: googleAuthUser.uid,
        name: formattedName,
        fullName: fullName.trim() || formattedName,
        matriculaCpf,
        email: googleAuthUser.email || '',
        role: 'officer',
        createdAt: Date.now(),
      };
      await set(ref(db, `users/${googleAuthUser.uid}`), profile);
      setCurrentUser(profile);
      setIsGoogleNameModalOpen(false);
      setGoogleAuthUser(null);
      addToast(`Bem-vindo(a), ${formattedName}! Conta vinculada ao Google.`, 'success');
    } catch (err) {
      console.error('Error saving Google user profile:', err);
      addToast('Erro ao salvar perfil do usuário.', 'error');
    }
  };

  const sanitizeShiftForFirebase = (s: Shift): Record<string, any> => {
    return {
      id: s.id || `shift-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      label: s.label || '',
      name: s.name || '',
      periodo: s.periodo || 'Diurno',
      horario: s.horario || '',
      motivo: s.motivo || '',
      officerUid: s.officerUid || '',
      claimedAt: s.claimedAt || '',
      createdAt: s.createdAt || Date.now(),
      createdBy: s.createdBy || '',
    };
  };

  const sanitizeShiftsArray = (shifts: Shift[]): Record<string, any>[] => {
    return (shifts || []).filter(Boolean).map(sanitizeShiftForFirebase);
  };

  const getShiftsArray = (snapshot: any): Shift[] => {
    if (!snapshot || !snapshot.exists()) return [];
    const val = snapshot.val();
    if (!val) return [];
    if (Array.isArray(val)) {
      return val.filter(Boolean);
    }
    if (typeof val === 'object') {
      return Object.values(val).filter((s): s is Shift => Boolean(s && typeof s === 'object'));
    }
    return [];
  };

  const findShiftIndex = (shifts: Shift[], shiftId: string): number => {
    if (!shifts || shifts.length === 0) return -1;
    let idx = shifts.findIndex((s) => s && s.id && String(s.id) === String(shiftId));
    if (idx !== -1) return idx;

    if (!isNaN(Number(shiftId)) && shifts[Number(shiftId)]) {
      return Number(shiftId);
    }

    if (typeof shiftId === 'string' && shiftId.startsWith('shift-')) {
      const rawIdx = Number(shiftId.replace('shift-', ''));
      if (!isNaN(rawIdx) && shifts[rawIdx]) {
        return rawIdx;
      }
    }

    idx = shifts.findIndex((_, i) => `shift-${i}` === shiftId || String(i) === shiftId);
    return idx;
  };

  // Real-time Vacancy Claiming with Atomic DB check & Google Calendar Sync
  const handleClaimVacancy = async (dateStr: string, shiftId: string) => {
    if (!currentUser) {
      handleOpenLogin();
      return;
    }

    try {
      const snapshot = await get(ref(db, `escala_dados/shifts/${dateStr}`));
      let currentShifts = getShiftsArray(snapshot);

      let targetIndex = findShiftIndex(currentShifts, shiftId);
      if (targetIndex === -1) {
        addToast('Vaga não encontrada.', 'error');
        return;
      }

      const currentShift = currentShifts[targetIndex];
      if (currentShift.name && currentShift.name.trim() !== '') {
        const occupantName = getOfficerDisplayName(currentShift, usersList) || currentShift.name;
        addToast(`Atenção: Esta vaga acabou de ser preenchida por ${occupantName}.`, 'error');
        return;
      }

      // Check hour limit for current user in this month (48h standard, 84h starred)
      const monthPrefix = dateStr.substring(0, 7);
      let userHoursInMonth = 0;
      Object.keys(shiftsData).forEach((d) => {
        if (d.startsWith(monthPrefix)) {
          (shiftsData[d] || []).forEach((s) => {
            if (
              (s.officerUid && s.officerUid === currentUser.uid) ||
              (s.name && s.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
            ) {
              userHoursInMonth += 12;
            }
          });
        }
      });

      const allowedLimit = currentUser.unrestrictedAccess ? 84 : 48;
      if (userHoursInMonth >= allowedLimit && currentUser.role !== 'admin') {
        setIsBlockedModalOpen(true);
        addToast(
          `Bloqueado: Você já atingiu o limite de ${allowedLimit}h no mês.`,
          'error'
        );
        return;
      }

      // Try Google Calendar Sync if connected
      let gcalEventId: string | null = null;
      if (isCalendarConnected) {
        try {
          gcalEventId = await addShiftToGoogleCalendar(dateStr, currentShift, currentUser.email);
        } catch (calErr) {
          console.warn('Calendar sync notice:', calErr);
        }
      }

      // Update shift with current user name, uid & claimedAt timestamp
      currentShifts[targetIndex] = {
        ...currentShift,
        name: currentUser.name,
        officerUid: currentUser.uid,
        claimedAt: new Date().toISOString(),
      };

      const cleanPayload = sanitizeShiftsArray(currentShifts);
      await set(ref(db, `escala_dados/shifts/${dateStr}`), cleanPayload);
      triggerHapticSuccess();
      addToast(`Vaga escolhida com sucesso por ${currentUser.name}!${gcalEventId ? ' (Sincronizado na Google Agenda)' : ''}`, 'success');
    } catch (err) {
      console.error('Error claiming vacancy:', err);
      addToast('Erro ao selecionar vaga no servidor.', 'error');
    }
  };

  // Manual Pull-to-Refresh handler
  const handleRefreshShifts = async () => {
    try {
      const snapshot = await get(dbShiftsRef);
      const val: EscalaData | null = snapshot.val();
      if (val && val.shifts) {
        const normalized: Record<string, Shift[]> = {};
        Object.keys(val.shifts).forEach((dateKey) => {
          const item = val.shifts[dateKey];
          if (Array.isArray(item)) {
            normalized[dateKey] = item.filter(Boolean);
          } else if (item && typeof item === 'object') {
            normalized[dateKey] = Object.values(item).filter(
              (s): s is Shift => Boolean(s && typeof s === 'object')
            );
          } else {
            normalized[dateKey] = [];
          }
        });
        setShiftsData(normalized);
      }
    } catch (err) {
      console.error('Error refreshing shifts:', err);
    }
  };

  // Real-time Vacancy Forfeiture & Real-time Google Calendar Sync
  const handleForfeitVacancy = async (dateStr: string, shiftId: string) => {
    if (!currentUser) return;

    try {
      const snapshot = await get(ref(db, `escala_dados/shifts/${dateStr}`));
      let currentShifts = getShiftsArray(snapshot);

      let targetIndex = findShiftIndex(currentShifts, shiftId);
      if (targetIndex === -1) {
        targetIndex = currentShifts.findIndex(
          (s) =>
            (s.officerUid && s.officerUid === currentUser.uid) ||
            (s.name && s.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
        );
      }

      if (targetIndex === -1) {
        addToast('Vaga não encontrada.', 'error');
        return;
      }

      const previousOfficer = currentShifts[targetIndex];

      currentShifts[targetIndex] = {
        ...currentShifts[targetIndex],
        name: '',
        officerUid: '',
        claimedAt: '',
      };

      const cleanPayload = sanitizeShiftsArray(currentShifts);
      await set(ref(db, `escala_dados/shifts/${dateStr}`), cleanPayload);
      triggerHaptic(20);

      if (isCalendarConnected && previousOfficer) {
        try {
          const eventId = (previousOfficer as any).gcalEventId || previousOfficer.id;
          if (eventId) {
            await removeShiftFromGoogleCalendar(eventId);
          }
        } catch (calErr) {
          console.warn('Google Calendar remove notice:', calErr);
        }
      }

      addToast('Você desistiu da vaga.', 'info');
    } catch (err) {
      console.error('Error forfeiting vacancy:', err);
      addToast('Erro ao desistir da vaga.', 'error');
    }
  };

  // Admin: Unlink Officer / Free up Vacancy
  const handleUnlinkOfficer = async (
    dateStr: string,
    shiftId: string,
    officerTarget?: { name?: string; officerUid?: string }
  ) => {
    if (currentUser?.role !== 'admin') {
      addToast('Apenas administradores podem desvincular OIP.', 'error');
      return;
    }

    try {
      const snapshot = await get(ref(db, `escala_dados/shifts/${dateStr}`));
      let currentShifts = getShiftsArray(snapshot);

      if (!currentShifts || currentShifts.length === 0) {
        addToast('Nenhuma vaga cadastrada para este dia.', 'error');
        return;
      }

      let targetIndex = -1;

      // 1. First check if shiftId matches a valid shift card
      if (shiftId) {
        targetIndex = findShiftIndex(currentShifts, shiftId);
      }

      // Check if targetIndex points to a filled shift
      const isTargetFilled =
        targetIndex !== -1 &&
        Boolean(currentShifts[targetIndex]?.name && currentShifts[targetIndex]?.name.trim() !== '');

      // 2. If shiftId match was not filled or not found, search by officerTarget details
      if (!isTargetFilled && officerTarget) {
        const { officerUid, name } = officerTarget;
        const targetNameClean = name ? name.trim().toLowerCase() : '';

        targetIndex = currentShifts.findIndex((s) => {
          if (!s || !s.name || s.name.trim() === '') return false;
          if (officerUid && s.officerUid === officerUid) return true;
          if (targetNameClean && s.name.trim().toLowerCase() === targetNameClean) return true;
          if (targetNameClean && usersList.length > 0) {
            const sDispName = getOfficerDisplayName(s, usersList).toLowerCase();
            if (sDispName === targetNameClean) return true;
          }
          return false;
        });
      }

      // 3. Fallback: search for any shift that is filled on that day
      if (targetIndex === -1) {
        targetIndex = currentShifts.findIndex((s) => Boolean(s && s.name && s.name.trim() !== ''));
      }

      if (targetIndex === -1 || !currentShifts[targetIndex]) {
        addToast('Nenhum OIP vinculado a esta vaga.', 'error');
        return;
      }

      const previousOfficer = currentShifts[targetIndex];
      const previousOfficerName = previousOfficer.name;

      currentShifts[targetIndex] = {
        ...currentShifts[targetIndex],
        name: '',
        officerUid: '',
        claimedAt: '',
      };

      const cleanPayload = sanitizeShiftsArray(currentShifts);
      await set(ref(db, `escala_dados/shifts/${dateStr}`), cleanPayload);

      if (isCalendarConnected && previousOfficer) {
        try {
          const eventId = (previousOfficer as any).gcalEventId || previousOfficer.id;
          if (eventId) {
            await removeShiftFromGoogleCalendar(eventId);
          }
        } catch (calErr) {
          console.warn('Google Calendar remove notice:', calErr);
        }
      }

      const displayName = getOfficerDisplayName(previousOfficer, usersList) || previousOfficerName || 'OIP';

      addToast(
        `OIP (${displayName}) desvinculado(a) com sucesso! Vaga liberada.`,
        'success'
      );
    } catch (err: any) {
      console.error('Error unlinking officer from vacancy:', err);
      addToast('Erro ao desvincular OIP da vaga: ' + (err?.message || ''), 'error');
    }
  };

  // Admin: Assign Officer (Indicar OIP) to a specific shift vacancy
  const handleAssignOfficerToVacancy = async (
    dateStr: string,
    shiftId: string,
    officer: { name: string; officerUid?: string }
  ) => {
    if (currentUser?.role !== 'admin') {
      addToast('Apenas administradores podem indicar OIP para vagas.', 'error');
      return;
    }

    try {
      const snapshot = await get(ref(db, `escala_dados/shifts/${dateStr}`));
      let currentShifts = getShiftsArray(snapshot);

      let targetIndex = findShiftIndex(currentShifts, shiftId);
      if (targetIndex === -1) {
        targetIndex = currentShifts.findIndex((s) => !s.name || s.name.trim() === '');
      }

      if (targetIndex === -1) {
        addToast('Vaga não encontrada.', 'error');
        return;
      }

      const currentShift = currentShifts[targetIndex];

      let shortName = officer.name.trim();
      if (officer.officerUid) {
        const found = usersList.find((u) => u.uid === officer.officerUid);
        if (found && found.name) {
          shortName = found.name.trim();
        }
      }

      currentShifts[targetIndex] = {
        ...currentShift,
        name: shortName,
        officerUid: officer.officerUid || '',
        claimedAt: new Date().toISOString(),
      };

      const cleanPayload = sanitizeShiftsArray(currentShifts);
      await set(ref(db, `escala_dados/shifts/${dateStr}`), cleanPayload);
      const dateFormatted = dateStr.split('-').reverse().join('/');
      addToast(`Vaga do dia ${dateFormatted} preenchida com sucesso para o OIP (${shortName})!`, 'success');
    } catch (err) {
      console.error('Error assigning officer to vacancy:', err);
      addToast('Erro ao indicar OIP para a vaga.', 'error');
    }
  };

  // Admin: Toggle Unrestricted Access (Star Icon)
  const handleToggleUnrestrictedAccess = async (officerName: string, currentStatus: boolean, userUid?: string) => {
    if (currentUser?.role !== 'admin') return;

    try {
      let targetUid = userUid;
      if (!targetUid) {
        const foundUser = usersList.find((u) => u.name.trim().toLowerCase() === officerName.trim().toLowerCase());
        targetUid = foundUser?.uid;
      }

      if (!targetUid) {
        addToast(`Policial "${officerName}" não possui conta registrada no banco de dados.`, 'error');
        return;
      }

      const newStatus = !currentStatus;
      await set(ref(db, `users/${targetUid}/unrestrictedAccess`), newStatus);
      addToast(
        newStatus
          ? `Acesso irrestrito LIBERADO para ${officerName}! (Sem limite de 48h)`
          : `Limite padrão de 48h REATIVADO para ${officerName}.`,
        'info'
      );
    } catch (err) {
      console.error('Error toggling unrestricted access:', err);
      addToast('Erro ao atualizar permissão do policial.', 'error');
    }
  };

  // Export Selected Officers PDF
  const handleExportSelectedPDF = () => {
    if (selectedOfficers.length === 0) {
      addToast('Selecione ao menos um OIP na barra lateral.', 'info');
      return;
    }
    try {
      exportSelectedOfficersPDF(selectedOfficers, shiftsData, currentView, undefined, usersList);
      addToast(`PDF da escala para ${selectedOfficers.length} OIP(s) gerado com sucesso!`, 'success');
    } catch (err) {
      console.error('Error exporting selected officers PDF:', err);
      addToast('Erro ao gerar PDF dos OIPs selecionados.', 'error');
    }
  };

  // Admin: Add Single Shift
  const addShift = async (periodo: 'Diurno' | 'Noturno', horario: string, motivo: string) => {
    if (!selectedDate || currentUser?.role !== 'admin') return;

    try {
      const labelTexto = `${periodo} ${horario}`;
      const snapshot = await get(ref(db, `escala_dados/shifts/${selectedDate}`));
      let currentShifts = getShiftsArray(snapshot);

      const newShift: Shift = {
        id: `shift-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        label: labelTexto,
        name: '',
        periodo,
        horario,
        motivo,
        createdAt: Date.now(),
        createdBy: currentUser.uid,
      };

      currentShifts.push(newShift);
      const cleanPayload = sanitizeShiftsArray(currentShifts);
      await set(ref(db, `escala_dados/shifts/${selectedDate}`), cleanPayload);
      addToast('Vaga criada com sucesso!', 'success');
    } catch (err) {
      console.error('Error adding shift:', err);
      addToast('Erro ao criar vaga.', 'error');
    }
  };

  // Admin: Delete Shift
  const deleteShift = async (dateStr: string, idx: number) => {
    if (currentUser?.role !== 'admin') return;

    try {
      const snapshot = await get(ref(db, `escala_dados/shifts/${dateStr}`));
      let currentShifts = getShiftsArray(snapshot);

      if (currentShifts[idx]) {
        currentShifts.splice(idx, 1);
        const cleanPayload = sanitizeShiftsArray(currentShifts);
        await set(ref(db, `escala_dados/shifts/${dateStr}`), cleanPayload);
        addToast('Vaga excluída com sucesso.', 'info');
      }
    } catch (err) {
      console.error('Error deleting shift:', err);
      addToast('Erro ao excluir vaga.', 'error');
    }
  };

  // Admin: Edit Shift
  const editShift = async (dateStr: string, idx: number, updatedData: Partial<Shift>) => {
    if (currentUser?.role !== 'admin') return;

    try {
      const snapshot = await get(ref(db, `escala_dados/shifts/${dateStr}`));
      let currentShifts = getShiftsArray(snapshot);

      if (currentShifts[idx]) {
        const existing = currentShifts[idx];
        let claimedAt = updatedData.claimedAt ?? existing.claimedAt;

        if (
          updatedData.name &&
          updatedData.name.trim() !== '' &&
          (!existing.name || updatedData.name.trim() !== existing.name.trim()) &&
          !updatedData.claimedAt
        ) {
          claimedAt = new Date().toISOString();
        } else if (updatedData.name === '') {
          claimedAt = '';
        }

        currentShifts[idx] = {
          ...existing,
          ...updatedData,
          claimedAt,
        };
        const cleanPayload = sanitizeShiftsArray(currentShifts);
        await set(ref(db, `escala_dados/shifts/${dateStr}`), cleanPayload);
        addToast('Vaga atualizada com sucesso!', 'success');
      }
    } catch (err) {
      console.error('Error editing shift:', err);
      addToast('Erro ao editar vaga.', 'error');
    }
  };

  const handleToggleOfficerSelect = (officerName: string) => {
    setSelectedOfficers((prev) =>
      prev.includes(officerName) ? prev.filter((o) => o !== officerName) : [...prev, officerName]
    );
  };

  const handleClearOfficerSelection = () => {
    setSelectedOfficers([]);
  };

  const handleChangeMonth = (dir: number) => {
    const nextView = new Date(currentView);
    nextView.setMonth(nextView.getMonth() + dir);
    setCurrentView(nextView);
  };

  const handleSetToday = () => {
    const now = new Date();
    setCurrentView(now);
    setSelectedDate(formatDateToISO(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
      addToast('Você saiu da sua conta.', 'info');
    } catch (err) {
      console.error('Error signing out:', err);
    }
  };

  return (
    <PullToRefresh onRefresh={handleRefreshShifts}>
      <div className="bg-slate-950 min-h-screen text-slate-200 p-2 sm:p-6 md:p-8 font-sans selection:bg-indigo-500 selection:text-white relative">
        {/* Site-wide oscillating red border overlay when blocked */}
        {isUserBlocked && (
          <div className="blocked-hours-border" title="Bloqueado: Limite de horas de vagas atingido" />
        )}

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Top Header Navigation */}
      <Navbar
        currentUser={currentUser}
        institutionLogo={institutionLogo}
        onOpenLogin={handleOpenLogin}
        onOpenRegister={handleOpenRegister}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        onOpenUserProfile={() => setIsUserProfileModalOpen(true)}
        onLogout={handleLogout}
        onConnectGoogleCalendar={handleConnectGoogleCalendar}
        isCalendarConnected={isCalendarConnected}
        onDownloadUserCalendarPDF={handleDownloadUserCalendarPDF}
        onExportGeneralPDF={() => exportGeneralScalePDF(shiftsData, currentView, undefined, usersList)}
        onExportExcel={() => exportMonthToCSV(shiftsData, currentView)}
        onUpdateLogo={handleUpdateLogo}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        isStandalonePWA={isStandalone}
      />

      {/* Visible Color Legend Bar */}
      <ColorLegend />

      {/* Main Responsive Grid Layout */}
      <main className="max-w-7xl mx-auto flex flex-col md:flex-row gap-5 items-start pb-20 md:pb-12">
        {/* Left Sidebar - Officers with Selected Shifts List (Desktop view) */}
        <div className="hidden md:block shrink-0 w-64 md:sticky md:top-20">
          <OfficerSidebar
            shiftsData={shiftsData}
            usersList={usersList}
            currentUser={currentUser}
            currentView={currentView}
            selectedOfficers={selectedOfficers}
            onToggleOfficerSelect={handleToggleOfficerSelect}
            onClearSelection={handleClearOfficerSelection}
            onToggleUnrestrictedAccess={handleToggleUnrestrictedAccess}
            onExportSelectedPDF={handleExportSelectedPDF}
          />
        </div>

        {/* Center Section - Interactive Calendar Grid */}
        <div className="flex-1 min-w-0">
          <CalendarView
            currentView={currentView}
            onChangeMonth={handleChangeMonth}
            onSetToday={handleSetToday}
            selectedDate={selectedDate}
            onSelectDate={(d) => {
              setSelectedDate(d);
              if (typeof window !== 'undefined' && window.innerWidth < 768) {
                setMobileActiveSheet('dayDetails');
              }
            }}
            shiftsData={shiftsData}
            selectedOfficers={selectedOfficers}
          />
        </div>

        {/* Right Sidebar - Day Shift Vacancies (Desktop view) */}
        <div className="hidden md:block shrink-0 w-80 md:sticky md:top-20">
          <DayDetailsSidebar
            selectedDate={selectedDate}
            shifts={selectedDate ? shiftsData[selectedDate] || [] : []}
            shiftsData={shiftsData}
            currentUser={currentUser}
            usersList={usersList}
            onClaimVacancy={handleClaimVacancy}
            onForfeitVacancy={handleForfeitVacancy}
            onUnlinkOfficer={handleUnlinkOfficer}
            onAssignOfficerToVacancy={handleAssignOfficerToVacancy}
            onAddShift={addShift}
            onDeleteShift={deleteShift}
            onEditShift={editShift}
            onOpenAuth={handleOpenLogin}
          />
        </div>
      </main>

      {/* Quick Floating Action Bar for Mobile */}
      <QuickActionBar
        currentUser={currentUser}
        shiftsData={shiftsData}
        currentView={currentView}
        onSelectDate={(d) => {
          setSelectedDate(d);
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            setMobileActiveSheet('dayDetails');
          }
        }}
        onOpenDayDetails={() => setMobileActiveSheet('dayDetails')}
        onOpenAuth={handleOpenLogin}
        onHighlightUserShifts={(userName) => {
          setSelectedOfficers([userName]);
        }}
        addToast={addToast}
      />

      {/* Sticky Mobile Bottom Navigation */}
      <MobileBottomNav
        activeSheet={mobileActiveSheet}
        onSelectTab={(tab) => setMobileActiveSheet(tab)}
        selectedDate={selectedDate}
        availableVacanciesCount={availableVacanciesCount}
        selectedOfficersCount={selectedOfficers.length}
      />

      {/* Mobile Bottom Sheet Popins */}
      {/* 1. Officer Sidebar Sheet */}
      <MobileBottomSheet
        isOpen={mobileActiveSheet === 'officers'}
        onClose={() => setMobileActiveSheet('none')}
        title="Filtro de OIPs / Efetivo"
        subtitle={`${usersList.length} policiais cadastrados`}
      >
        <OfficerSidebar
          shiftsData={shiftsData}
          usersList={usersList}
          currentUser={currentUser}
          currentView={currentView}
          selectedOfficers={selectedOfficers}
          onToggleOfficerSelect={handleToggleOfficerSelect}
          onClearSelection={handleClearOfficerSelection}
          onToggleUnrestrictedAccess={handleToggleUnrestrictedAccess}
          onExportSelectedPDF={handleExportSelectedPDF}
        />
      </MobileBottomSheet>

      {/* 2. Day Details Sheet */}
      <MobileBottomSheet
        isOpen={mobileActiveSheet === 'dayDetails'}
        onClose={() => setMobileActiveSheet('none')}
        title={`Vagas do Dia - ${selectedDate ? selectedDate.split('-').reverse().join('/') : 'Selecione uma data'}`}
        subtitle={`${availableVacanciesCount} vaga(s) disponível(is)`}
      >
        <DayDetailsSidebar
          selectedDate={selectedDate}
          shifts={selectedDate ? shiftsData[selectedDate] || [] : []}
          shiftsData={shiftsData}
          currentUser={currentUser}
          usersList={usersList}
          onClaimVacancy={handleClaimVacancy}
          onForfeitVacancy={handleForfeitVacancy}
          onUnlinkOfficer={handleUnlinkOfficer}
          onAssignOfficerToVacancy={handleAssignOfficerToVacancy}
          onAddShift={addShift}
          onDeleteShift={deleteShift}
          onEditShift={editShift}
          onOpenAuth={handleOpenLogin}
        />
      </MobileBottomSheet>

      {/* 3. Mobile Options & Export Menu Sheet */}
      <MobileBottomSheet
        isOpen={mobileActiveSheet === 'menu'}
        onClose={() => setMobileActiveSheet('none')}
        title="Menu & Exportações"
        subtitle={currentUser ? `Logado como: ${currentUser.name}` : 'Acesse sua conta para escolher vagas'}
      >
        <div className="space-y-3 pt-1">
          {/* Prominent Install App Mobile Button */}
          {!isStandalone && (
            <button
              onClick={() => {
                triggerHapticSuccess();
                setIsInstallModalOpen(true);
                setMobileActiveSheet('none');
              }}
              className="w-full p-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-2xl flex items-center justify-between font-black text-sm shadow-xl shadow-amber-500/20 border border-amber-300/40 active:scale-95 transition"
            >
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-slate-950" />
                <span>Instalar Aplicativo no Celular</span>
              </div>
              <span className="text-[11px] bg-slate-950 text-amber-300 font-extrabold px-2 py-0.5 rounded-full border border-amber-400/30">
                APP
              </span>
            </button>
          )}

          {/* Export PDF Geral */}
          <button
            onClick={() => {
              exportGeneralScalePDF(shiftsData, currentView);
              setMobileActiveSheet('none');
            }}
            className="w-full p-3.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl flex items-center justify-between font-bold text-sm border border-slate-700 shadow-md active:scale-95 transition"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-amber-400" />
              <span>Exportar PDF Geral da Escala</span>
            </div>
            <span className="text-xs text-amber-400 font-semibold bg-amber-500/10 px-2 py-0.5 rounded">PDF</span>
          </button>

          {/* Export Excel */}
          <button
            onClick={() => {
              exportMonthToCSV(shiftsData, currentView);
              setMobileActiveSheet('none');
            }}
            className="w-full p-3.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl flex items-center justify-between font-bold text-sm border border-slate-700 shadow-md active:scale-95 transition"
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              <span>Exportar Planilha Excel (.CSV)</span>
            </div>
            <span className="text-xs text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded">XLS</span>
          </button>

          {/* Download Meu Calendário */}
          {currentUser && (
            <button
              onClick={() => {
                handleDownloadUserCalendarPDF();
                setMobileActiveSheet('none');
              }}
              className="w-full p-3.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl flex items-center justify-between font-bold text-sm border border-slate-700 shadow-md active:scale-95 transition"
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5 text-indigo-400" />
                <span>Baixar Meu Calendário (PDF)</span>
              </div>
              <span className="text-xs text-indigo-400 font-semibold bg-indigo-500/10 px-2 py-0.5 rounded">PDF</span>
            </button>
          )}

          {/* Google Agenda Sync */}
          {currentUser && (
            <button
              onClick={() => {
                handleConnectGoogleCalendar();
                setMobileActiveSheet('none');
              }}
              className="w-full p-3.5 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-700/60 text-white rounded-2xl flex items-center justify-between font-bold text-sm shadow-md active:scale-95 transition"
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5 text-amber-300" />
                <span>
                  {isCalendarConnected ? 'Agenda Conectada' : 'Sincronizar Google Agenda'}
                </span>
              </div>
              <span className="text-xs text-amber-300 font-semibold bg-amber-500/10 px-2 py-0.5 rounded">Sync</span>
            </button>
          )}

          {/* Admin Panel */}
          {currentUser?.role === 'admin' && (
            <button
              onClick={() => {
                setIsAdminModalOpen(true);
                setMobileActiveSheet('none');
              }}
              className="w-full p-3.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-2xl flex items-center justify-between font-bold text-sm shadow-md active:scale-95 transition"
            >
              <div className="flex items-center gap-3">
                <Settings className="w-5 h-5 text-amber-400" />
                <span>Painel de Administração</span>
              </div>
              <span className="text-xs text-amber-400 font-semibold bg-amber-500/10 px-2 py-0.5 rounded">Adm</span>
            </button>
          )}

          {/* Auth Controls */}
          {currentUser ? (
            <div className="space-y-2 mt-4">
              <button
                onClick={() => {
                  setIsUserProfileModalOpen(true);
                  setMobileActiveSheet('none');
                }}
                className="w-full p-3.5 bg-indigo-950/60 hover:bg-indigo-900/80 text-amber-300 border border-indigo-700/50 rounded-2xl flex items-center justify-between font-bold text-sm active:scale-95 transition"
              >
                <div className="flex items-center gap-2">
                  <User className="w-5 h-5 text-indigo-400" />
                  <span>Editar Meu Nome Completo</span>
                </div>
              </button>

              <button
                onClick={() => {
                  handleLogout();
                  setMobileActiveSheet('none');
                }}
                className="w-full p-3.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-2xl flex items-center justify-center gap-2 font-bold text-sm active:scale-95 transition"
              >
                <LogOut className="w-5 h-5" />
                <span>Sair da Conta ({currentUser.name})</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => {
                  handleOpenLogin();
                  setMobileActiveSheet('none');
                }}
                className="p-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl flex items-center justify-center gap-2 text-sm shadow-lg active:scale-95 transition"
              >
                <LogIn className="w-4 h-4" />
                <span>Entrar</span>
              </button>

              <button
                onClick={() => {
                  handleOpenRegister();
                  setMobileActiveSheet('none');
                }}
                className="p-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-2xl flex items-center justify-center gap-2 text-sm active:scale-95 transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>Cadastrar</span>
              </button>
            </div>
          )}
        </div>
      </MobileBottomSheet>

      {/* Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(profile) => setCurrentUser(profile)}
        onRequestGoogleNamePrompt={(fbUser) => {
          setGoogleAuthUser(fbUser);
          setIsGoogleNameModalOpen(true);
        }}
        onShowToast={addToast}
      />

      {/* Admin Panel Modal */}
      <AdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onShiftsUpdated={() => addToast('Vagas atualizadas no Firebase.', 'success')}
        onShowToast={addToast}
      />

      {/* Google Sign-in Username Prompt Modal */}
      <GoogleNameModal
        isOpen={isGoogleNameModalOpen}
        defaultName={googleAuthUser?.displayName || ''}
        onSubmit={handleGoogleNameSubmit}
      />

      {/* Blocked Hours Alert Modal */}
      <BlockedHoursModal
        isOpen={isBlockedModalOpen}
        onClose={() => setIsBlockedModalOpen(false)}
        currentHours={currentUserHoursInViewMonth}
        maxLimit={maxAllowedHours}
        hasStar={Boolean(currentUser?.unrestrictedAccess)}
        userName={currentUser?.name || 'Policial'}
      />

      {/* User Profile Modal for updating Full Name */}
      <UserProfileModal
        isOpen={isUserProfileModalOpen}
        onClose={() => setIsUserProfileModalOpen(false)}
        currentUser={currentUser}
        onShowToast={addToast}
      />

      {/* PWA Install Instructions Modal */}
      <InstallAppModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        deferredPromptAvailable={deferredPromptAvailable}
        onInstallNative={installApp}
        institutionLogo={institutionLogo}
      />
    </div>
    </PullToRefresh>
  );
}
