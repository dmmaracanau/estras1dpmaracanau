import React, { useState } from 'react';
import { User, Check, ShieldAlert } from 'lucide-react';

interface GoogleNameModalProps {
  isOpen: boolean;
  defaultName?: string;
  onSubmit: (formattedName: string) => void;
}

export const GoogleNameModal: React.FC<GoogleNameModalProps> = ({
  isOpen,
  defaultName = '',
  onSubmit,
}) => {
  const [name, setName] = useState(defaultName);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = name.trim();
    if (!raw) {
      setErrorMsg('Por favor, informe seu nome de usuário.');
      return;
    }

    // Format single simple name: capitalized first letter (e.g., "Maria")
    const cleanWord = raw.split(' ')[0]; // Take first name if multiple given
    const formatted = cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1).toLowerCase();

    onSubmit(formatted);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl relative">
        <div className="text-center mb-5">
          <div className="w-12 h-12 bg-indigo-600/20 border border-indigo-500/30 rounded-2xl mx-auto flex items-center justify-center text-indigo-400 mb-3">
            <User className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Nome de Usuário</h2>
          <p className="text-xs text-slate-400 mt-1">
            Para finalizar o login com o Google, defina seu nome simples de exibição (Ex: Maria).
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">
              Nome de Usuário <span className="text-indigo-400">(Primeira letra maiúscula)</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Maria"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>Confirmar e Acessar</span>
          </button>
        </form>
      </div>
    </div>
  );
};
