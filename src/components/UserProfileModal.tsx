import React, { useState, useEffect } from 'react';
import { X, User, Check, ShieldAlert, Mail, CreditCard } from 'lucide-react';
import { ref, update } from 'firebase/database';
import { db } from '../firebase';
import { UserProfile } from '../types';
import { formatMatriculaCpf } from '../utils/formatters';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onShowToast,
}) => {
  const [name, setName] = useState('');
  const [fullName, setFullName] = useState('');
  const [matriculaCpf, setMatriculaCpf] = useState('');
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || '');
      setFullName(currentUser.fullName || currentUser.name || '');
      setMatriculaCpf(currentUser.matriculaCpf || '');
      setEmail(currentUser.email || '');
      setErrorMsg('');
    }
  }, [currentUser, isOpen]);

  if (!isOpen || !currentUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const rawName = name.trim();
    if (!rawName) {
      setErrorMsg('Informe seu nome simples de exibição.');
      return;
    }

    const cleanWord = rawName.split(' ')[0];
    const formattedName = cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();

    const rawFullName = fullName.trim();
    if (!rawFullName) {
      setErrorMsg('Informe seu nome completo para a impressão do PDF.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Informe um e-mail válido.');
      return;
    }

    setIsSaving(true);
    try {
      await update(ref(db, `users/${currentUser.uid}`), {
        name: formattedName,
        fullName: rawFullName,
        matriculaCpf: matriculaCpf.trim(),
        email: cleanEmail,
        updatedAt: Date.now(),
      });

      onShowToast('Perfil e Nome Completo salvos com sucesso no banco de dados!', 'success');
      setIsSaving(false);
      onClose();
    } catch (err: any) {
      console.error('Error updating user profile:', err);
      setErrorMsg('Erro ao salvar alterações no banco de dados.');
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative ring-1 ring-slate-800">
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600/20 border border-indigo-500/30 rounded-xl flex items-center justify-center text-indigo-400">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Meu Perfil de Servidor</h2>
              <p className="text-xs text-slate-400">Gerenciar nome de usuário e Nome Completo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Nome de Usuário <span className="text-indigo-400">(Exibição simples no calendário)</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Maria"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Nome Completo
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Maria da Silva de Oliveira"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Matrícula ou CPF <span className="text-slate-500 font-normal">(Opcional)</span>
            </label>
            <div className="relative">
              <CreditCard className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Matrícula (XXX.XXX-X-X) ou CPF (XXX.XXX.XXX-XX)"
                value={matriculaCpf}
                onChange={(e) => setMatriculaCpf(formatMatriculaCpf(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Endereço de E-mail</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white font-extrabold py-3 rounded-xl text-sm transition shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 mt-2"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'Salvando...' : 'Salvar Nome Completo e Perfil'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
