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
  CreditCard,
  GitMerge,
} from 'lucide-react';
import { ref, onValue, update, remove, set, get } from 'firebase/database';
import { db } from '../firebase';
import { UserProfile, Shift } from '../types';
import { formatDateToISO } from '../utils/dateUtils';
import { formatMatriculaCpf, generateEmailFromFullName } from '../utils/formatters';
import { findDuplicateUsers, mergeUsersAtomically } from '../utils/userMergeService';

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

  // Merge Users State
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [primaryUid, setPrimaryUid] = useState<string>('');
  const [secondaryUid, setSecondaryUid] = useState<string>('');
  const [isMerging, setIsMerging] = useState(false);

  // Edit Single User State
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editMatriculaCpf, setEditMatriculaCpf] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'officer'>('officer');
  const [editPassword, setEditPassword] = useState('');

  // Password reset modal for single user
  const [pwdUserUid, setPwdUserUid] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Delete Confirmation State
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  // Batch User Creation State
  const [rawUserNamesInput, setRawUserNamesInput] = useState('');
  const [batchDefaultDomain, setBatchDefaultDomain] = useState('@pc.ce.gov.br');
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

  // Single User Creation State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newMatriculaCpf, setNewMatriculaCpf] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'officer' | 'admin'>('officer');
  const [newUserPassword, setNewUserPassword] = useState('1234');
  const [isAutoEmail, setIsAutoEmail] = useState(true);
  const [isCreatingUser, setIsCreatingUser] = useState(false);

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

  // Filtered & Alphabetically Sorted Users
  const filteredUsers = usersList
    .filter(
      (u) =>
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.matriculaCpf && u.matriculaCpf.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (u.fullName && u.fullName.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    .sort((a, b) => {
      const nameA = (a.fullName || a.name || '').trim();
      const nameB = (b.fullName || b.name || '').trim();
      return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' });
    });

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
      onShowToast('Informe um domínio de e-mail válido (ex: @pc.ce.gov.br).', 'error');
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

  const handleBulkDelete = () => {
    if (selectedUids.length === 0) return;
    setShowBulkDeleteConfirm(true);
  };

  const confirmBulkDelete = async () => {
    if (selectedUids.length === 0) return;
    setIsDeletingUser(true);

    const updates: Record<string, any> = {};
    selectedUids.forEach((uid) => {
      updates[`users/${uid}`] = null;
    });

    try {
      await update(ref(db), updates);
      onShowToast(`${selectedUids.length} usuário(s) removido(s) do banco de dados com sucesso.`, 'info');
      setSelectedUids([]);
      setShowBulkDeleteConfirm(false);
    } catch (err) {
      console.error('Error bulk deleting users:', err);
      onShowToast('Erro ao remover usuários em lote do banco de dados.', 'error');
    } finally {
      setIsDeletingUser(false);
    }
  };

  // Helper to detect potential duplicate user pairs
  const getDuplicateSuggestions = () => {
    return findDuplicateUsers(usersList).map((pair) => ({
      userA: pair.primaryUser,
      userB: pair.secondaryUser,
      reason: pair.reason,
    }));
  };

  // Unify / Merge two users and relink all shifts
  const handleMergeUsers = async () => {
    if (!primaryUid || !secondaryUid) {
      onShowToast('Selecione a conta principal (que permanecerá) e a conta duplicada (a ser removida).', 'error');
      return;
    }
    if (primaryUid === secondaryUid) {
      onShowToast('A conta principal e a conta duplicada devem ser diferentes.', 'error');
      return;
    }

    const primaryUser = usersList.find((u) => u.uid === primaryUid);
    const secondaryUser = usersList.find((u) => u.uid === secondaryUid);

    if (!primaryUser || !secondaryUser) {
      onShowToast('Um dos usuários selecionados não foi encontrado.', 'error');
      return;
    }

    setIsMerging(true);

    try {
      const result = await mergeUsersAtomically(primaryUid, secondaryUid, usersList);

      onShowToast(result.message, 'success');

      setShowMergeModal(false);
      setPrimaryUid('');
      setSecondaryUid('');
      setSelectedUids([]);
      onShiftsUpdated();
    } catch (err: any) {
      console.error('Erro ao unificar usuários:', err);
      onShowToast(err.message || 'Erro ao unificar cadastros. Tente novamente.', 'error');
    } finally {
      setIsMerging(false);
    }
  };

  // Start Editing Single User
  const startEditUser = (user: UserProfile) => {
    setEditingUid(user.uid);
    setEditName(user.name);
    setEditFullName(user.fullName || user.name);
    setEditMatriculaCpf(user.matriculaCpf || '');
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

    let cleanEmail = editEmail.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      cleanEmail = `${cleanEmail}@pc.ce.gov.br`;
    } else if (cleanEmail.endsWith('@')) {
      cleanEmail = `${cleanEmail}pc.ce.gov.br`;
    }
    cleanEmail = cleanEmail.replace(/@+/g, '@');

    const updates: Record<string, any> = {
      name: formattedName,
      fullName: editFullName.trim() || formattedName,
      matriculaCpf: editMatriculaCpf.trim(),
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

  const handleDeleteUser = (user: UserProfile) => {
    setUserToDelete(user);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    setIsDeletingUser(true);
    const targetUid = userToDelete.uid;
    const targetName = userToDelete.fullName || userToDelete.name;

    try {
      await remove(ref(db, `users/${targetUid}`));
      setSelectedUids((prev) => prev.filter((id) => id !== targetUid));
      onShowToast(`Usuário "${targetName}" excluído do banco de dados com sucesso.`, 'info');
      setUserToDelete(null);
    } catch (err) {
      console.error('Error deleting user from DB:', err);
      onShowToast('Erro ao remover usuário do banco de dados.', 'error');
    } finally {
      setIsDeletingUser(false);
    }
  };

  // Single User Creation Handlers
  const handleNewFullNameChange = (val: string) => {
    setNewFullName(val);

    const firstName = val.trim().split(' ')[0] || '';
    const formattedFirstName = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase() : '';

    if (!newDisplayName || newDisplayName === formattedFirstName.slice(0, newDisplayName.length)) {
      setNewDisplayName(formattedFirstName);
    }

    if (isAutoEmail) {
      const autoEmail = generateEmailFromFullName(val, batchDefaultDomain);
      setNewEmail(autoEmail);
    }
  };

  const handleNewEmailChange = (val: string) => {
    setNewEmail(val);
    setIsAutoEmail(false);
  };

  const handleRegenerateAutoEmail = () => {
    const autoEmail = generateEmailFromFullName(newFullName, batchDefaultDomain);
    setNewEmail(autoEmail);
    setIsAutoEmail(true);
  };

  const handleCreateSingleUser = async () => {
    if (!newFullName.trim()) {
      onShowToast('Digite o nome completo do usuário.', 'error');
      return;
    }
    if (!newEmail.trim() || !newEmail.includes('@')) {
      onShowToast('Digite um e-mail válido.', 'error');
      return;
    }

    setIsCreatingUser(true);
    try {
      const generatedUid = `usr-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
      const firstName = newFullName.trim().split(' ')[0] || 'Policial';
      const displayName = newDisplayName.trim() || (firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase());

      const newUser: UserProfile = {
        uid: generatedUid,
        name: displayName,
        fullName: newFullName.trim(),
        matriculaCpf: newMatriculaCpf.trim(),
        email: newEmail.trim().toLowerCase(),
        role: newRole,
        createdAt: Date.now(),
        customPasswordOverride: newUserPassword.trim() || '1234',
      };

      await update(ref(db, `users/${generatedUid}`), newUser);

      const msg = `Usuário ${displayName} (${newEmail}) cadastrado com sucesso!`;
      onShowToast(msg, 'success');

      // Reset form
      setNewFullName('');
      setNewMatriculaCpf('');
      setNewDisplayName('');
      setNewEmail('');
      setNewRole('officer');
      setNewUserPassword('1234');
      setIsAutoEmail(true);
      setShowCreateForm(false);
    } catch (err) {
      console.error('Error creating user:', err);
      onShowToast('Erro ao cadastrar usuário no Firebase.', 'error');
    } finally {
      setIsCreatingUser(false);
    }
  };

  // Helper to parse line for Batch Users
  const parseBatchUserLine = (line: string, defaultDomain: string) => {
    const trimmed = line.trim();
    if (!trimmed) return null;

    let extractedName = '';
    let extractedEmail = '';
    let extractedMatricula = '';

    // Check comma or tab separation: "Carlos Silva, 12345678, carlos@pc.ce.gov.br"
    if (trimmed.includes(',')) {
      const parts = trimmed.split(',').map((p) => p.trim());
      extractedName = parts[0];
      if (parts.length >= 3) {
        extractedMatricula = parts[1];
        extractedEmail = parts[2];
      } else if (parts.length === 2) {
        if (parts[1].includes('@')) {
          extractedEmail = parts[1];
        } else {
          extractedMatricula = parts[1];
        }
      }
    } else if (trimmed.includes('<') && trimmed.includes('>')) {
      // Format "Carlos Silva <carlos@pc.ce.gov.br>"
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
      // Just name
      extractedName = trimmed;
    }

    const firstWord = extractedName.split(' ')[0] || 'Policial';
    const formattedName = firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
    const fullDisplayName = extractedName.trim() || formattedName;

    let finalEmail = extractedEmail.trim().toLowerCase();

    if (!finalEmail) {
      finalEmail = generateEmailFromFullName(extractedName, defaultDomain);
    } else {
      let domainToUse = defaultDomain.trim();
      if (!domainToUse.startsWith('@')) domainToUse = `@${domainToUse}`;
      if (finalEmail.endsWith('@')) {
        finalEmail = `${finalEmail}${domainToUse.replace(/^@/, '')}`;
      } else if (!finalEmail.includes('@')) {
        finalEmail = `${finalEmail}${domainToUse}`;
      }
      finalEmail = finalEmail.replace(/@+/g, '@');
    }

    return {
      rawInput: trimmed,
      formattedName,
      fullName: fullDisplayName,
      matriculaCpf: extractedMatricula ? formatMatriculaCpf(extractedMatricula) : '',
      email: finalEmail.toLowerCase(),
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
        fullName: usr.fullName,
        matriculaCpf: usr.matriculaCpf || '',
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
                Painel do Administrador PCCE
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
            {/* Automatic Duplicate Users Detection Alert Banner */}
            {(() => {
              const duplicates = getDuplicateSuggestions();
              if (duplicates.length > 0) {
                return (
                  <div className="p-3 bg-purple-950/80 border-2 border-purple-500/60 rounded-xl flex items-center justify-between gap-3 shadow-lg shadow-purple-950/50 animate-pulse shrink-0">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-purple-900/80 rounded-lg text-purple-300">
                        <GitMerge className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-black text-purple-200 block">
                          🚨 {duplicates.length} PAR(ES) DE USUÁRIOS DUPLICADOS DETECTADOS NO BANCO!
                        </span>
                        <span className="text-[11px] text-purple-300">
                          Existem cadastros com nome, e-mail ou CPF/Matrícula idênticos. Clique para mesclar sem perder plantões.
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowMergeModal(true)}
                      className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-extrabold shrink-0 flex items-center gap-1.5 shadow-md shadow-purple-600/40"
                    >
                      <GitMerge className="w-4 h-4" />
                      <span>Unificar Agora</span>
                    </button>
                  </div>
                );
              }
              return null;
            })()}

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

                <button
                  onClick={() => setShowCreateForm(!showCreateForm)}
                  className="text-xs text-emerald-300 hover:text-white flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/50 rounded-lg font-black transition shadow-sm"
                >
                  <UserPlus className="w-4 h-4 text-emerald-400" />
                  <span>{showCreateForm ? 'Ocultar Novo' : '+ Novo Usuário'}</span>
                </button>

                <button
                  onClick={() => setShowMergeModal(true)}
                  className="text-xs text-purple-300 hover:text-white flex items-center gap-1.5 px-3 py-1.5 bg-purple-950/60 hover:bg-purple-900/80 border border-purple-500/40 rounded-lg font-bold transition shadow-sm"
                  title="Mesclar e unificar usuários duplicados"
                >
                  <GitMerge className="w-4 h-4 text-purple-400" />
                  <span>Unificar Cadastros</span>
                </button>

                {selectedUids.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedUids.length === 2 && (
                      <button
                        onClick={() => {
                          setPrimaryUid(selectedUids[0]);
                          setSecondaryUid(selectedUids[1]);
                          setShowMergeModal(true);
                        }}
                        className="px-2.5 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>Mesclar 2 Selecionados</span>
                      </button>
                    )}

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

            {/* Single User Creation Card */}
            {showCreateForm && (
              <div className="p-4 bg-slate-950 border border-emerald-500/40 rounded-xl space-y-3.5 animate-fade-in shrink-0 shadow-xl">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-emerald-900/60 rounded-lg text-emerald-400">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-emerald-300 block">
                        Cadastrar Novo Policial / Servidor
                      </span>
                      <span className="text-[10px] text-slate-400">
                        O e-mail é gerado automaticamente com o Primeiro + Último nome conforme você digita.
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowCreateForm(false)}
                    className="text-slate-400 hover:text-white text-xs font-bold px-2 py-1 rounded hover:bg-slate-800"
                  >
                    Fechar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {/* 1. Nome Completo */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      1. Nome Completo <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: João Carlos da Silva"
                      value={newFullName}
                      onChange={(e) => handleNewFullNameChange(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* 2. Matrícula / CPF */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      2. Matrícula ou CPF
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 123.456-7-X ou 123.456.789-00"
                      value={newMatriculaCpf}
                      onChange={(e) => setNewMatriculaCpf(formatMatriculaCpf(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  {/* 3. Nome de Exibição / Cargo */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      3. Nome Exibição / Guerra
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: IPC Silva, OIP Junior ou João"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* 4. E-mail com Auto-complete */}
                  <div className="sm:col-span-2 lg:col-span-1">
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[11px] font-bold text-slate-300">
                        4. E-mail <span className="text-rose-400">*</span>
                      </label>
                      {isAutoEmail && newEmail && (
                        <span className="text-[10px] font-extrabold text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800/50 flex items-center gap-1">
                          <span>⚡ Auto-completado</span>
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="email"
                        placeholder="Ex: joao.silva@pc.ce.gov.br"
                        value={newEmail}
                        onChange={(e) => handleNewEmailChange(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-emerald-300 outline-none focus:border-emerald-500 font-mono pr-16"
                      />
                      {!isAutoEmail && (
                        <button
                          type="button"
                          onClick={handleRegenerateAutoEmail}
                          className="absolute right-1 top-1 text-[10px] font-bold text-slate-400 hover:text-emerald-300 bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded"
                          title="Restaurar e-mail automático baseado no Primeiro + Último nome"
                        >
                          Auto
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 5. Função */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      5. Função / Perfil
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as 'officer' | 'admin')}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500"
                    >
                      <option value="officer">OIP (Seleção de Vagas)</option>
                      <option value="admin">Adm PCCE (Acesso Total)</option>
                    </select>
                  </div>

                  {/* 6. Senha Inicial */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      6. Senha Inicial
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 1234"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    onClick={() => setShowCreateForm(false)}
                    className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleCreateSingleUser}
                    disabled={isCreatingUser || !newFullName.trim() || !newEmail.trim()}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{isCreatingUser ? 'Salvando...' : 'Salvar Novo Usuário'}</span>
                  </button>
                </div>
              </div>
            )}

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
                    placeholder="Ex: @pc.ce.gov.br"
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

            {/* Merge / Unify Users Modal Overlay (Fixed Dialog) */}
            {showMergeModal && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md animate-fade-in">
                <div className="bg-slate-900 border border-purple-500/50 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative max-h-[88vh] flex flex-col ring-1 ring-purple-500/30 space-y-4">
                  {/* Header */}
                  <div className="flex justify-between items-center pb-3 border-b border-slate-800 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-purple-950 border border-purple-500/40 rounded-xl text-purple-400">
                        <GitMerge className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-white">Unificar e Mesclar Cadastros Duplicados</h3>
                        <p className="text-[11px] text-slate-400">
                          Transfere plantões, vagas e histórico para a conta principal e remove a duplicada.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowMergeModal(false)}
                      className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
                      title="Fechar"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Scrollable Body */}
                  <div className="overflow-y-auto flex-grow space-y-3.5 pr-1 min-h-0">
                    <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                      ℹ️ A unificação é atômica: todos os registros associados ao usuário duplicado serão atualizados instantaneamente para a conta principal no Firebase sem perda de dados.
                    </p>

                    {/* Auto-detected suggestion banner */}
                    {(() => {
                      const suggestions = getDuplicateSuggestions();
                      if (suggestions.length > 0) {
                        return (
                          <div className="p-3 bg-purple-950/50 border border-purple-500/40 rounded-xl space-y-2">
                            <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                              <AlertCircle className="w-4 h-4 text-purple-400" />
                              <span>{suggestions.length} par(es) duplicado(s) detectado(s):</span>
                            </span>
                            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                              {suggestions.map(({ userA, userB, reason }, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between text-xs bg-slate-900 p-2 rounded-lg border border-slate-800"
                                >
                                  <div className="truncate pr-2">
                                    <span className="text-white font-bold">{userA.fullName || userA.name}</span>
                                    <span className="text-slate-500 mx-1">↔</span>
                                    <span className="text-white font-bold">{userB.fullName || userB.name}</span>
                                    <span className="text-purple-400 text-[11px] ml-2 font-medium">({reason})</span>
                                  </div>
                                  <button
                                    onClick={() => {
                                      setPrimaryUid(userA.uid);
                                      setSecondaryUid(userB.uid);
                                    }}
                                    className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-md text-[11px] shrink-0 transition"
                                  >
                                    Selecionar Par
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-emerald-400 mb-1">
                          1. Conta Principal (MANTER CADASTRO):
                        </label>
                        <select
                          value={primaryUid}
                          onChange={(e) => setPrimaryUid(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-emerald-500"
                        >
                          <option value="">-- Selecione a conta a manter --</option>
                          {usersList.map((u) => (
                            <option key={u.uid} value={u.uid}>
                              {u.fullName || u.name} ({u.email}) {u.matriculaCpf ? `- ${u.matriculaCpf}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-rose-400 mb-1">
                          2. Conta Duplicada (REMOVER E UNIFICAR):
                        </label>
                        <select
                          value={secondaryUid}
                          onChange={(e) => setSecondaryUid(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-rose-500"
                        >
                          <option value="">-- Selecione a conta a excluir --</option>
                          {usersList
                            .filter((u) => u.uid !== primaryUid)
                            .map((u) => (
                              <option key={u.uid} value={u.uid}>
                                {u.fullName || u.name} ({u.email}) {u.matriculaCpf ? `- ${u.matriculaCpf}` : ''}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    {primaryUid && secondaryUid && (
                      <div className="p-3 bg-purple-950/60 border border-purple-500/40 rounded-xl space-y-1.5 text-xs text-purple-200 animate-fade-in">
                        <div className="flex items-center gap-2 font-bold text-emerald-400">
                          <span>🟢 MANTER (Principal):</span>
                          <span className="text-white">
                            {usersList.find((u) => u.uid === primaryUid)?.fullName || usersList.find((u) => u.uid === primaryUid)?.name} ({usersList.find((u) => u.uid === primaryUid)?.email})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-bold text-rose-400">
                          <span>🔴 REMOVER (Duplicada):</span>
                          <span className="text-white">
                            {usersList.find((u) => u.uid === secondaryUid)?.fullName || usersList.find((u) => u.uid === secondaryUid)?.name} ({usersList.find((u) => u.uid === secondaryUid)?.email})
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 pt-1 border-t border-purple-900/50">
                          ✓ Todos os plantões, horas e registros da conta duplicada serão reatribuídos atomicamente para a conta principal.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Pinned Footer */}
                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-800 shrink-0">
                    <button
                      onClick={() => setShowMergeModal(false)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleMergeUsers}
                      disabled={isMerging || !primaryUid || !secondaryUid}
                      className="px-5 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-lg text-xs font-black flex items-center gap-1.5 shadow-lg shadow-purple-600/30 transition"
                    >
                      <GitMerge className="w-4 h-4" />
                      <span>{isMerging ? 'Unificando...' : 'Confirmar Unificação'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Users List */}
            <div className="flex-grow overflow-y-auto custom-scrollbar pr-1 space-y-2.5 min-h-0">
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

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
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
                              <label className="text-[10px] font-bold text-amber-400 mb-1 block">
                                Nome Completo
                              </label>
                              <input
                                type="text"
                                value={editFullName}
                                onChange={(e) => setEditFullName(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-white outline-none focus:border-amber-500"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-slate-400 mb-1 block">
                                Matrícula / CPF
                              </label>
                              <input
                                type="text"
                                placeholder="XXX.XXX-X-X ou XXX..."
                                value={editMatriculaCpf}
                                onChange={(e) => setEditMatriculaCpf(formatMatriculaCpf(e.target.value))}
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
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-white text-sm">{user.name}</span>
                                {user.fullName && user.fullName !== user.name && (
                                  <span className="text-xs text-amber-300 font-medium bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                                    {user.fullName}
                                  </span>
                                )}
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                                    user.role === 'admin'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                  }`}
                                >
                                  {user.role === 'admin' ? 'Adm PCCE' : 'OIP'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5 flex-wrap">
                                {user.matriculaCpf && (
                                  <span className="flex items-center gap-1 text-slate-300 font-mono text-[11px] bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
                                    <CreditCard className="w-3 h-3 text-indigo-400" />
                                    <span>Mat/CPF: {user.matriculaCpf}</span>
                                  </span>
                                )}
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
                              onClick={() => {
                                setPrimaryUid(user.uid);
                                setSecondaryUid('');
                                setShowMergeModal(true);
                              }}
                              className="p-1.5 bg-purple-950/80 hover:bg-purple-900 border border-purple-700/50 text-purple-300 rounded-lg text-xs font-bold transition flex items-center gap-1 px-2.5"
                              title="Unificar / Mesclar este cadastro com outro"
                            >
                              <GitMerge className="w-3.5 h-3.5 text-purple-400" />
                              <span>Unificar</span>
                            </button>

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
                              onClick={() => handleDeleteUser(user)}
                              className="p-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-lg transition"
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
                    placeholder="Ex: @pc.ce.gov.br"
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
                    <option value="admin">Adm PCCE (Acesso Total)</option>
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
                    Lista de Policiais (Um por linha. Aceita: "Nome Completo", "Nome, Matrícula" ou "Nome, Matrícula, Email")
                  </label>
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/40">
                    {parsedBatchUsers.length} usuário(s) detectado(s)
                  </span>
                </div>

                <textarea
                  rows={6}
                  value={rawUserNamesInput}
                  onChange={(e) => setRawUserNamesInput(e.target.value)}
                  placeholder={`Formatos Aceitos (Um por linha):\n1. João Carlos da Silva (e-mail auto-gerado: joao.silva@pc.ce.gov.br)\n2. Carlos Eduardo Pereira, 123.456-7-X\n3. Fernanda Oliveira, 987.654-3-2, fernanda.oliveira@pc.ce.gov.br`}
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
                          <th className="p-2">Nome Completo / Exibição</th>
                          <th className="p-2">Matrícula/CPF</th>
                          <th className="p-2">E-mail (Auto/Inserido)</th>
                          <th className="p-2">Perfil</th>
                          <th className="p-2">Senha Padrão</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {parsedBatchUsers.map((usr, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            <td className="p-2 text-slate-500 font-mono text-[10px]">{idx + 1}</td>
                            <td className="p-2 font-bold text-white">
                              {usr.fullName}
                              {usr.fullName !== usr.formattedName && (
                                <span className="text-[10px] text-slate-400 font-normal ml-1">({usr.formattedName})</span>
                              )}
                            </td>
                            <td className="p-2 font-mono text-indigo-300 text-[11px]">{usr.matriculaCpf || '—'}</td>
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
                <span>Gerador Automático de Escala Mensal PCCE</span>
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
                    placeholder="Ex: Escala Extra OIP PCCE"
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

        {/* Single User Delete Confirmation Modal */}
        {userToDelete && (
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-slate-900 border border-red-500/60 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                <div className="p-2.5 bg-red-500/20 text-red-400 rounded-xl border border-red-500/30">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Confirmar Exclusão de Usuário</h3>
                  <p className="text-xs text-slate-400">Exclusão permanente do Realtime Database</p>
                </div>
              </div>

              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-slate-400">Usuário:</span>
                  <span className="text-sm font-extrabold text-amber-300">{userToDelete.fullName || userToDelete.name}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Exibição:</span>
                  <span className="text-slate-200 font-bold">{userToDelete.name}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">E-mail:</span>
                  <span className="text-emerald-400 font-mono">{userToDelete.email}</span>
                </div>
                {userToDelete.matriculaCpf && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">Matrícula/CPF:</span>
                    <span className="text-indigo-300 font-mono">{userToDelete.matriculaCpf}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-red-950/50 border border-red-500/40 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <span className="text-xs text-red-200 leading-relaxed font-medium">
                  Atenção: Tem certeza de que deseja excluir permanentemente este usuário? O registro será removido do banco de dados e ele não conseguirá mais acessar o sistema.
                </span>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setUserToDelete(null)}
                  disabled={isDeletingUser}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteUser}
                  disabled={isDeletingUser}
                  className="px-5 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-red-600/30 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingUser ? 'Excluindo...' : 'Sim, Excluir do Banco'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bulk Users Delete Confirmation Modal */}
        {showBulkDeleteConfirm && (
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-slate-900 border border-red-500/60 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                <div className="p-2.5 bg-red-500/20 text-red-400 rounded-xl border border-red-500/30">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Exclusão em Lote ({selectedUids.length} Usuários)</h3>
                  <p className="text-xs text-slate-400">Confirmação de remoção múltipla</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Tem certeza que deseja remover permanentemente os <strong className="text-amber-300 font-bold">{selectedUids.length} usuários selecionados</strong> do banco de dados Realtime Database?
              </p>

              <div className="p-3 bg-red-950/50 border border-red-500/40 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <span className="text-xs text-red-200 leading-relaxed font-medium">
                  Esta operação é irreversível. Todos os cadastros selecionados serão excluídos permanentemente.
                </span>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteConfirm(false)}
                  disabled={isDeletingUser}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmBulkDelete}
                  disabled={isDeletingUser}
                  className="px-5 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-red-600/30 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingUser ? 'Excluindo...' : 'Sim, Excluir Todos'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

