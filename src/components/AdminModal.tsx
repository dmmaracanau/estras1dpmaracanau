import React, { useState, useEffect } from 'react';
import {
  X,
  Users,
  Shield,
  Trash2,
  PlusCircle,
  Sparkles,
  KeyRound,
  Edit3,
  Check,
  UserPlus,
  Search,
  CheckSquare,
  Square,
  UserCheck,
  Mail,
  Lock,
  Globe,
  AlertCircle,
} from 'lucide-react';
import { ref, onValue, update, remove, set } from 'firebase/database';
import { db } from '../firebase';
import { UserProfile, Shift } from '../types';
import { formatDateToISO } from '../utils/dateUtils';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShiftsUpdated: () => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  onShiftsUpdated,
  onShowToast,
}) => {
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'batch_users' | 'batch_shifts'>('users');

  // Search & Bulk Selection State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);

  // Bulk Edit Actions State
  const [showBatchPwdModal, setShowBatchPwdModal] = useState(false);
  const [batchNewPassword, setBatchNewPassword] = useState('');
  const [showBatchDomainModal, setShowBatchDomainModal] = useState(false);
  const [batchNewDomain, setBatchNewDomain] = useState('@pc.ce.gov.br');

  // Edit Single User State
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'officer'>('officer');
  const [editPassword, setEditPassword] = useState('');

  // Password reset modal for single user
  const [pwdUserUid, setPwdUserUid] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Batch User Creation State
  const [rawUserNamesInput, setRawUserNamesInput] = useState('');
  const [batchDefaultDomain, setBatchDefaultDomain] = useState('@pm.ce.gov.br');
  const [batchUserRole, setBatchUserRole] = useState<'officer' | 'admin'>('officer');
  const [batchDefaultPassword, setBatchDefaultPassword] = useState('1234');
  const [batchUserStatusMsg, setBatchUserStatusMsg] = useState('');

  // Batch vacancy state
  const [batchMonth, setBatchMonth] = useState<number>(new Date().getMonth());
  const [batchYear, setBatchYear] = useState<number>(new Date().getFullYear());
  const [batchPeriodo, setBatchPeriodo] = useState<'Diurno' | 'Noturno' | 'Ambos'>('Diurno');
  const [batchHorario, setBatchHorario] = useState('08:00 as 20:00');
  const [batchMotivo, setBatchMotivo] = useState('Escala Extra OIP');
  const [batchSpotsCount, setBatchSpotsCount] = useState<number>(1);
  const [batchStatusMsg, setBatchStatusMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const usersRef = ref(db, 'users');
    const unsubscribe = onValue(usersRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const list: UserProfile[] = Object.values(data);
        setUsersList(list);
      } else {
        setUsersList([]);
      }
    });

    return () => unsubscribe();
  }, [isOpen]);

  if (!isOpen) return null;

  // Filtered Users
  const filteredUsers = usersList.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Toggle selection
  const toggleSelectUser = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSelectAll = () => {
    if (selectedUids.length === filteredUsers.length) {
      setSelectedUids([]);
    } else {
      setSelectedUids(filteredUsers.map((u) => u.uid));
    }
  };

  // Bulk actions
  const handleBulkChangeRole = async (newRole: 'admin' | 'officer') => {
    if (selectedUids.length === 0) return;
    const updates: Record<string, any> = {};
    selectedUids.forEach((uid) => {
      updates[`users/${uid}/role`] = newRole;
      updates[`users/${uid}/updatedAt`] = Date.now();
    });

    try {
      await update(ref(db), updates);
      onShowToast(
        `Função de ${selectedUids.length} usuário(s) alterada para ${
          newRole === 'admin' ? 'Adm' : 'OIP'
        }.`,
        'success'
      );
      setSelectedUids([]);
    } catch (err) {
      console.error('Error bulk updating role:', err);
      onShowToast('Erro ao atualizar usuários em lote.', 'error');
    }
  };

  const handleBulkChangePassword = async () => {
    if (selectedUids.length === 0) return;
    if (!batchNewPassword || batchNewPassword.trim().length < 4) {
      onShowToast('A senha deve ter no mínimo 4 dígitos.', 'error');
      return;
    }

    const updates: Record<string, any> = {};
    selectedUids.forEach((uid) => {
      updates[`users/${uid}/customPasswordOverride`] = batchNewPassword.trim();
      updates[`users/${uid}/updatedAt`] = Date.now();
    });

    try {
      await update(ref(db), updates);
      onShowToast(`Senha de ${selectedUids.length} usuário(s) alterada com sucesso!`, 'success');
      setSelectedUids([]);
      setShowBatchPwdModal(false);
      setBatchNewPassword('');
    } catch (err) {
      console.error('Error bulk updating passwords:', err);
      onShowToast('Erro ao redefinir senhas em lote.', 'error');
    }
  };

  const handleBulkChangeEmailDomain = async () => {
    if (selectedUids.length === 0) return;
    const cleanDomain = batchNewDomain.trim().toLowerCase();
    if (!cleanDomain || !cleanDomain.includes('.')) {
      onShowToast('Informe um domínio de e-mail válido (ex: @pm.ce.gov.br).', 'error');
      return;
    }

    const domainToUse = cleanDomain.startsWith('@') ? cleanDomain : `@${cleanDomain}`;
    const updates: Record<string, any> = {};

    selectedUids.forEach((uid) => {
      const user = usersList.find((u) => u.uid === uid);
      if (user) {
        const username = user.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const newEmail = `${username}${domainToUse}`;
        updates[`users/${uid}/email`] = newEmail;
        updates[`users/${uid}/updatedAt`] = Date.now();
      }
    });

    try {
      await update(ref(db), updates);
      onShowToast(`Domínio do e-mail de ${selectedUids.length} usuário(s) atualizado!`, 'success');
      setSelectedUids([]);
      setShowBatchDomainModal(false);
    } catch (err) {
      console.error('Error bulk updating email domain:', err);
      onShowToast('Erro ao alterar e-mails em lote.', 'error');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedUids.length === 0) return;
    if (!window.confirm(`Tem certeza que deseja remover ${selectedUids.length} usuário(s) selecionado(s)?`)) return;

    const updates: Record<string, any> = {};
    selectedUids.forEach((uid) => {
      updates[`users/${uid}`] = null;
    });

    try {
      await update(ref(db), updates);
      onShowToast(`${selectedUids.length} usuário(s) removido(s) com sucesso.`, 'info');
      setSelectedUids([]);
    } catch (err) {
      console.error('Error bulk deleting users:', err);
      onShowToast('Erro ao remover usuários em lote.', 'error');
    }
  };

  // Start Editing Single User
  const startEditUser = (user: UserProfile) => {
    setEditingUid(user.uid);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditPassword(user.customPasswordOverride || '');
  };

  const handleSaveUserEdit = async (uid: string) => {
    const rawName = editName.trim();
    if (!rawName) {
      onShowToast('Informe o nome do usuário.', 'error');
      return;
    }
    const cleanWord = rawName.split(' ')[0];
    const formattedName = cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();

    const cleanEmail = editEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      onShowToast('Informe um e-mail válido.', 'error');
      return;
    }

    const updates: Record<string, any> = {
      name: formattedName,
      email: cleanEmail,
      role: editRole,
      updatedAt: Date.now(),
    };

    if (editPassword.trim()) {
      updates.customPasswordOverride = editPassword.trim();
    }

    try {
      await update(ref(db, `users/${uid}`), updates);
      onShowToast(`Dados de ${formattedName} atualizados com sucesso!`, 'success');
      setEditingUid(null);
    } catch (err) {
      console.error('Error updating user:', err);
      onShowToast('Erro ao atualizar usuário no banco de dados.', 'error');
    }
  };

  const handleUpdateUserPassword = async (uid: string, targetName: string) => {
    if (!newPassword || newPassword.trim().length < 4) {
      onShowToast('A nova senha deve ter no mínimo 4 dígitos.', 'error');
      return;
    }

    try {
      await update(ref(db, `users/${uid}`), {
        customPasswordOverride: newPassword.trim(),
        updatedAt: Date.now(),
      });
      onShowToast(`Senha do usuário ${targetName} alterada com sucesso!`, 'success');
      setPwdUserUid(null);
      setNewPassword('');
    } catch (err) {
      console.error('Error setting user password:', err);
      onShowToast('Erro ao alterar senha do usuário.', 'error');
    }
  };

  const handleDeleteUser = async (uid: string, name: string) => {
    if (!window.confirm(`Tem certeza que deseja remover o usuário "${name}" do sistema?`)) return;
    try {
      await remove(ref(db, `users/${uid}`));
      onShowToast(`Usuário ${name} removido com sucesso.`, 'info');
    } catch (err) {
      console.error('Error deleting user:', err);
      onShowToast('Erro ao remover usuário.', 'error');
    }
  };

  // Helper to parse line for Batch Users
  const parseBatchUserLine = (line: string, defaultDomain: string) => {
    const trimmed = line.trim();
    if (!trimmed) return null;

    let extractedName = '';
    let extractedEmail = '';

    // Check comma or tab separation: "Carlos Silva, carlos@pm.ce.gov.br"
    if (trimmed.includes(',')) {
      const parts = trimmed.split(',');
      extractedName = parts[0].trim();
      extractedEmail = parts[1].trim();
    } else if (trimmed.includes('<') && trimmed.includes('>')) {
      // Format "Carlos Silva <carlos@pm.ce.gov.br>"
      const namePart = trimmed.substring(0, trimmed.indexOf('<')).trim();
      const emailPart = trimmed.substring(trimmed.indexOf('<') + 1, trimmed.indexOf('>')).trim();
      extractedName = namePart;
      extractedEmail = emailPart;
    } else if (trimmed.includes('@')) {
      // Contains email without comma
      const parts = trimmed.split(/\s+/);
      extractedEmail = parts.find((p) => p.includes('@')) || '';
      extractedName = parts.filter((p) => !p.includes('@')).join(' ').trim();
    } else {
      // Just name, auto-generate email using defaultDomain
      extractedName = trimmed;
    }

    const firstWord = extractedName.split(' ')[0] || 'Policial';
    const formattedName = firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();

    const domainToUse = defaultDomain.startsWith('@') ? defaultDomain : `@${defaultDomain}`;

    if (!extractedEmail || !extractedEmail.includes('@')) {
      const cleanUsername = formattedName.toLowerCase().replace(/[^a-z0-9]/g, '');
      extractedEmail = `${cleanUsername}${domainToUse}`;
    }

    return {
      rawInput: trimmed,
      formattedName,
      email: extractedEmail.toLowerCase(),
    };
  };

  const parsedBatchUsers = rawUserNamesInput
    .split('\n')
    .map((line) => parseBatchUserLine(line, batchDefaultDomain))
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Create Users in Batch
  const handleBatchCreateUsers = async () => {
    setBatchUserStatusMsg('');

    if (parsedBatchUsers.length === 0) {
      onShowToast('Digite pelo menos um usuário/e-mail para cadastrar.', 'error');
      return;
    }

    const updates: Record<string, any> = {};
    let createdCount = 0;

    parsedBatchUsers.forEach((usr, idx) => {
      const generatedUid = `usr-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 6)}`;

      const newUser: UserProfile = {
        uid: generatedUid,
        name: usr.formattedName,
        email: usr.email,
        role: batchUserRole,
        createdAt: Date.now(),
        customPasswordOverride: batchDefaultPassword.trim() || '1234',
      };

      updates[`users/${generatedUid}`] = newUser;
      createdCount++;
    });

    try {
      await update(ref(db), updates);
      const msg = `${createdCount} usuário(s) cadastrado(s) com sucesso no Firebase Realtime Database com a senha inicial "${
        batchDefaultPassword.trim() || '1234'
      }"!`;
      setBatchUserStatusMsg(`✅ ${msg}`);
      onShowToast(msg, 'success');
      setRawUserNamesInput('');
    } catch (err) {
      console.error('Error creating batch users:', err);
      setBatchUserStatusMsg('❌ Erro ao criar usuários em lote no Firebase.');
      onShowToast('Erro ao cadastrar usuários em lote.', 'error');
    }
  };

  // Batch Shift Generator
  const handleBatchPeriodoChange = (p: 'Diurno' | 'Noturno' | 'Ambos') => {
    setBatchPeriodo(p);
    if (p === 'Diurno') {
      setBatchHorario('08:00 as 20:00');
    } else {
      setBatchHorario('20:00 as 08:00');
    }
  };

  const handleGenerateBatchShifts = async () => {
    setBatchStatusMsg('');
    const daysInMonth = new Date(batchYear, batchMonth + 1, 0).getDate();
    const updates: Record<string, Shift[]> = {};

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatDateToISO(batchYear, batchMonth, d);
      const newShiftsForDay: Shift[] = [];

      const addShiftItem = (period: 'Diurno' | 'Noturno', hor: string) => {
        for (let i = 0; i < batchSpotsCount; i++) {
          newShiftsForDay.push({
            id: `batch-${Date.now()}-${d}-${i}-${Math.random().toString(36).substr(2, 4)}`,
            label: `${period} ${hor}`,
            name: '',
            periodo: period,
            horario: hor,
            motivo: batchMotivo,
            createdAt: Date.now(),
          });
        }
      };

      if (batchPeriodo === 'Diurno' || batchPeriodo === 'Ambos') {
        addShiftItem('Diurno', '08:00 as 20:00');
      }
      if (batchPeriodo === 'Noturno' || batchPeriodo === 'Ambos') {
        const nightHor = batchHorario.includes('19:00') ? '19:00 as 07:00' : '20:00 as 08:00';
        addShiftItem('Noturno', nightHor);
      }

      updates[dateStr] = newShiftsForDay;
    }

    try {
      const shiftsRef = ref(db, 'escala_dados/shifts');
      await update(shiftsRef, updates);
      const msg = `Vagas criadas com sucesso para todos os ${daysInMonth} dias do mês!`;
      setBatchStatusMsg(`✅ ${msg}`);
      onShowToast(msg, 'success');
      onShiftsUpdated();
    } catch (err) {
      console.error('Error creating batch shifts:', err);
      setBatchStatusMsg('❌ Erro ao criar vagas em lote.');
      onShowToast('Erro ao gerar vagas em lote.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      {/* Larger Modal Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full p-6 shadow-2xl relative max-h-[92vh] min-h-[580px] flex flex-col ring-1 ring-slate-800">
        {/* Header */}
        <div className="flex justify-between items-center mb-5 pb-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                Painel do Administrador PMCE
                <span className="text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded">
                  Gestão Total
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Administração de policiais, e-mails, senhas, edições em lote e criação de escala
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 mb-5 gap-2 overflow-x-auto pb-1 shrink-0">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-lg flex items-center gap-2 border-b-2 transition shrink-0 ${
              activeTab === 'users'
                ? 'border-indigo-500 text-indigo-400 bg-slate-800/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Gerenciar Usuários ({usersList.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('batch_users')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-lg flex items-center gap-2 border-b-2 transition shrink-0 ${
              activeTab === 'batch_users'
                ? 'border-emerald-500 text-emerald-400 bg-slate-800/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Cadastrar Usuários em Lote</span>
          </button>

          <button
            onClick={() => setActiveTab('batch_shifts')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-lg flex items-center gap-2 border-b-2 transition shrink-0 ${
              activeTab === 'batch_shifts'
                ? 'border-amber-500 text-amber-400 bg-slate-800/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Gerar Vagas do Mês</span>
          </button>
        </div>

        {/* Tab 1: Registered Users & Full Editing */}
        {activeTab === 'users' && (
          <div className="flex-grow flex flex-col min-h-0 space-y-3">
            {/* Search and Bulk Controls Bar */}
            <div className="flex flex-col sm:flex-row gap-2 items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800 shrink-0">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou e-mail..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
                />
              </div>

              {/* Bulk Selection Toolbar */}
              <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
                <button
                  onClick={handleSelectAll}
                  className="text-xs text-slate-300 hover:text-white flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 rounded-lg border border-slate-800 font-bold"
                >
                  {selectedUids.length === filteredUsers.length && filteredUsers.length > 0 ? (
                    <CheckSquare className="w-4 h-4 text-indigo-400" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-500" />
                  )}
                  <span>
                    {selectedUids.length > 0 ? `${selectedUids.length} selecionado(s)` : 'Selecionar Todos'}
                  </span>
                </button>

                {selectedUids.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => handleBulkChangeRole('admin')}
                      className="px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition"
                    >
                      Tornar Adm
                    </button>

                    <button
                      onClick={() => handleBulkChangeRole('officer')}
                      className="px-2.5 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 rounded-lg text-xs font-bold transition"
                    >
                      Tornar OIP
                    </button>

                    <button
                      onClick={() => setShowBatchPwdModal(true)}
                      className="px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Senha em Lote</span>
                    </button>

                    <button
                      onClick={() => setShowBatchDomainModal(true)}
                      className="px-2.5 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Domínio E-mail</span>
                    </button>

                    <button
                      onClick={handleBulkDelete}
                      className="p-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/40 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                      title="Excluir Selecionados"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir ({selectedUids.length})</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Batch Password Modal Overlay */}
            {showBatchPwdModal && (
              <div className="p-3 bg-slate-950 border border-emerald-500/40 rounded-xl space-y-2 animate-fade-in shrink-0">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    <span>Redefinir Senha de {selectedUids.length} Usuário(s) Selecionado(s)</span>
                  </span>
                  <button
                    onClick={() => setShowBatchPwdModal(false)}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    Fechar
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="Digite a nova senha para todos os selecionados (Ex: 1234)"
                    value={batchNewPassword}
                    onChange={(e) => setBatchNewPassword(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white flex-grow outline-none focus:border-emerald-500"
                  />
                  <button
                    onClick={handleBulkChangePassword}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shrink-0"
                  >
                    Aplicar Senha
                  </button>
                </div>
              </div>
            )}

            {/* Batch Email Domain Modal Overlay */}
            {showBatchDomainModal && (
              <div className="p-3 bg-slate-950 border border-blue-500/40 rounded-xl space-y-2 animate-fade-in shrink-0">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                    <Globe className="w-4 h-4" />
                    <span>Atualizar Domínio de E-mail para {selectedUids.length} Usuário(s)</span>
                  </span>
                  <button
                    onClick={() => setShowBatchDomainModal(false)}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    Fechar
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ex: @pm.ce.gov.br"
                    value={batchNewDomain}
                    onChange={(e) => setBatchNewDomain(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white flex-grow outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleBulkChangeEmailDomain}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shrink-0"
                  >
                    Aplicar Domínio
                  </button>
                </div>
              </div>
            )}

            {/* Users List */}
            <div className="flex-grow overflow-y-auto pr-1 space-y-2.5 min-h-[280px]">
              {filteredUsers.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs">
                  Nenhum usuário encontrado.
                </div>
              ) : (
                filteredUsers.map((user) => {
                  const isEditing = editingUid === user.uid;
                  const isChangingPwd = pwdUserUid === user.uid;
                  const isSelected = selectedUids.includes(user.uid);

                  return (
                    <div
                      key={user.uid}
                      className={`p-4 bg-slate-950 border rounded-xl space-y-2 transition ${
                        isSelected
                          ? 'border-indigo-500/80 bg-indigo-950/20'
                          : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {isEditing ? (
                        /* Editing Full User Form: Name, Email, Role, Password */
                        <div className="space-y-3 bg-slate-900 p-4 rounded-xl border border-indigo-500/50 shadow-lg">
                          <span className="text-xs font-black text-indigo-400 uppercase tracking-wider block">
                            Editar Cadastro Completo: {user.name}
                          </span>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 mb-1 block">
                                Nome Simples
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-slate-400 mb-1 block">
                                Endereço de E-mail
                              </label>
                              <input
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-slate-400 mb-1 block">
                                Perfil / Função
                              </label>
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value as any)}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
                              >
                                <option value="officer">OIP (Seleção de Vagas)</option>
                                <option value="admin">Adm (Acesso Total)</option>
                              </select>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-slate-400 mb-1 block">
                                Senha do Usuário
                              </label>
                              <input
                                type="text"
                                placeholder="Manter atual se em branco"
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
                              />
                            </div>
                          </div>

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              onClick={() => setEditingUid(null)}
                              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold"
                            >
                              Cancelar
                            </button>
                            <button
                              onClick={() => handleSaveUserEdit(user.uid)}
                              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-indigo-600/30"
                            >
                              <Check className="w-4 h-4" />
                              <span>Salvar Todas Alterações</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Display User Profile Card */
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => toggleSelectUser(user.uid)}
                              className="text-slate-500 hover:text-indigo-400 p-0.5"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-indigo-400" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-600" />
                              )}
                            </button>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white text-sm">{user.name}</span>
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                                    user.role === 'admin'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                  }`}
                                >
                                  {user.role === 'admin' ? 'Adm PMCE' : 'OIP'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5 flex-wrap">
                                <span className="flex items-center gap-1 text-slate-300">
                                  <Mail className="w-3 h-3 text-slate-500" />
                                  {user.email}
                                </span>
                                {user.customPasswordOverride && (
                                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/60 border border-emerald-800/40 px-1.5 py-0.2 rounded">
                                    Senha: {user.customPasswordOverride}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              onClick={() => startEditUser(user)}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition flex items-center gap-1 px-2.5"
                              title="Editar Tudo"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Editar Cadastro</span>
                            </button>

                            <button
                              onClick={() => {
                                setPwdUserUid(pwdUserUid === user.uid ? null : user.uid);
                                setNewPassword('');
                              }}
                              className="p-1.5 bg-indigo-950 hover:bg-indigo-900 border border-indigo-700/50 text-indigo-300 rounded-lg text-xs font-bold transition flex items-center gap-1 px-2.5"
                              title="Trocar Senha"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>Senha</span>
                            </button>

                            <button
                              onClick={() => handleDeleteUser(user.uid, user.name)}
                              className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition"
                              title="Remover Usuário"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Password Change Form */}
                      {isChangingPwd && (
                        <div className="p-3 bg-slate-900 rounded-xl border border-indigo-500/30 flex items-center gap-2 mt-2">
                          <input
                            type="password"
                            placeholder="Nova senha (mín 4 dígitos)"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white flex-grow outline-none focus:border-indigo-500"
                          />
                          <button
                            onClick={() => handleUpdateUserPassword(user.uid, user.name)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shrink-0 shadow-md shadow-emerald-600/20"
                          >
                            Salvar Senha
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Batch User Creation with Explicit E-mail support */}
        {activeTab === 'batch_users' && (
          <div className="flex-grow overflow-y-auto pr-1 space-y-4">
            <div className="p-5 bg-slate-950 border border-slate-800 rounded-xl space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-emerald-400 flex items-center gap-2">
                    <UserPlus className="w-4 h-4" />
                    <span>Cadastrar Policiais/Servidores em Lote</span>
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed mt-1">
                    Cole a lista de nomes e/ou e-mails. O sistema vincula e-mails e senhas automaticamente e envia para o Firebase.
                  </p>
                </div>
              </div>

              {batchUserStatusMsg && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 font-bold">
                  {batchUserStatusMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Domínio de E-mail Padrão
                  </label>
                  <input
                    type="text"
                    value={batchDefaultDomain}
                    onChange={(e) => setBatchDefaultDomain(e.target.value)}
                    placeholder="Ex: @pm.ce.gov.br"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  />
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    Usado se o e-mail não for digitado na linha.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Função / Perfil</label>
                  <select
                    value={batchUserRole}
                    onChange={(e) => setBatchUserRole(e.target.value as 'officer' | 'admin')}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  >
                    <option value="officer">OIP (Seleção de Vagas)</option>
                    <option value="admin">Adm PMCE (Acesso Total)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Senha Inicial Padrão
                  </label>
                  <input
                    type="text"
                    value={batchDefaultPassword}
                    onChange={(e) => setBatchDefaultPassword(e.target.value)}
                    placeholder="Ex: 1234"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold text-slate-300">
                    Lista de Policiais (Um por linha. Aceita: "Nome, Email" ou "Nome &lt;Email&gt;" ou só "Nome")
                  </label>
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/40">
                    {parsedBatchUsers.length} usuário(s) detectado(s)
                  </span>
                </div>

                <textarea
                  rows={6}
                  value={rawUserNamesInput}
                  onChange={(e) => setRawUserNamesInput(e.target.value)}
                  placeholder={`Formatos Aceitos (Um por linha):\n1. Carlos Silva, carlos.silva@pm.ce.gov.br\n2. Fernanda Oliveira <fernanda@pm.ce.gov.br>\n3. João Santos\n4. Juliana Lima`}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-600 outline-none focus:border-emerald-500 leading-relaxed font-mono"
                />
              </div>

              {/* Live Preview Table */}
              {parsedBatchUsers.length > 0 && (
                <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                    <UserCheck className="w-4 h-4" />
                    <span>Prévia das Contas Prontas para Salvar no Firebase:</span>
                  </span>

                  <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-lg">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase font-bold sticky top-0 border-b border-slate-800">
                        <tr>
                          <th className="p-2">#</th>
                          <th className="p-2">Nome Formatado</th>
                          <th className="p-2">E-mail Cadastrado</th>
                          <th className="p-2">Perfil</th>
                          <th className="p-2">Senha Padrão</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {parsedBatchUsers.map((usr, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            <td className="p-2 text-slate-500 font-mono text-[10px]">{idx + 1}</td>
                            <td className="p-2 font-bold text-white">{usr.formattedName}</td>
                            <td className="p-2 text-emerald-300 font-mono text-[11px]">{usr.email}</td>
                            <td className="p-2">
                              <span className="bg-indigo-500/20 text-indigo-300 text-[10px] px-1.5 py-0.5 rounded font-bold">
                                {batchUserRole === 'admin' ? 'Adm' : 'OIP'}
                              </span>
                            </td>
                            <td className="p-2 font-mono text-[10px] text-amber-300">
                              {batchDefaultPassword || '1234'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <button
                onClick={handleBatchCreateUsers}
                disabled={parsedBatchUsers.length === 0}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-extrabold py-3.5 rounded-xl text-xs sm:text-sm transition shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 mt-2"
              >
                <UserCheck className="w-4 h-4" />
                <span>Salvar {parsedBatchUsers.length} Usuário(s) Diretamente no Firebase</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Batch Vacancies Generator */}
        {activeTab === 'batch_shifts' && (
          <div className="flex-grow overflow-y-auto pr-1 space-y-4">
            <div className="space-y-4 p-5 bg-slate-950 border border-slate-800 rounded-xl">
              <h3 className="text-sm font-extrabold text-amber-400 flex items-center gap-2">
                <PlusCircle className="w-4 h-4" />
                <span>Gerador Automático de Escala Mensal PMCE</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Esta ferramenta cria automaticamente as vagas de extra para todos os dias do mês selecionado na base do Firebase.
              </p>

              {batchStatusMsg && (
                <div className="p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-xs text-indigo-300 font-bold">
                  {batchStatusMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Mês</label>
                  <select
                    value={batchMonth}
                    onChange={(e) => setBatchMonth(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-amber-500"
                  >
                    {[
                      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
                      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
                    ].map((m, idx) => (
                      <option key={idx} value={idx}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Ano</label>
                  <select
                    value={batchYear}
                    onChange={(e) => setBatchYear(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-amber-500"
                  >
                    <option value={2026}>2026</option>
                    <option value={2027}>2027</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Período</label>
                  <select
                    value={batchPeriodo}
                    onChange={(e) => handleBatchPeriodoChange(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-amber-500"
                  >
                    <option value="Diurno">Apenas Diurno (Verde)</option>
                    <option value="Noturno">Apenas Noturno (Azul)</option>
                    <option value="Ambos">Diurno e Noturno</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    {batchPeriodo === 'Diurno' ? 'Horário (Diurno)' : 'Horário (Noturno)'}
                  </label>
                  <select
                    value={batchHorario}
                    onChange={(e) => setBatchHorario(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-amber-500"
                  >
                    {batchPeriodo === 'Diurno' ? (
                      <option value="08:00 as 20:00">08:00 às 20:00</option>
                    ) : (
                      <>
                        <option value="20:00 as 08:00">20:00 às 08:00</option>
                        <option value="19:00 as 07:00">19:00 às 07:00</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Vagas por Dia/Período</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={batchSpotsCount}
                    onChange={(e) => setBatchSpotsCount(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Motivo / Descrição</label>
                  <input
                    type="text"
                    value={batchMotivo}
                    onChange={(e) => setBatchMotivo(e.target.value)}
                    placeholder="Ex: Escala Extra OIP PMCE"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white placeholder-slate-600 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <button
                onClick={handleGenerateBatchShifts}
                className="w-full bg-amber-600 hover:bg-amber-500 text-white font-extrabold py-3.5 rounded-xl text-xs sm:text-sm transition shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2 mt-4"
              >
                <Sparkles className="w-4 h-4" />
                <span>Gerar Vagas Para Todo o Mês no Firebase</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

