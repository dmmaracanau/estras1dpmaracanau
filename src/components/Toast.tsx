import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed bottom-5 left-5 z-[100000] flex flex-col gap-2.5 w-60 max-w-[240px] pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: (id: string) => void }> = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const bgBorder =
    toast.type === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
      : toast.type === 'error'
      ? 'bg-red-950/95 border-red-500/60 text-red-100 shadow-[0_0_20px_rgba(239,68,68,0.25)]'
      : 'bg-indigo-950/95 border-indigo-500/60 text-indigo-100 shadow-[0_0_20px_rgba(99,102,241,0.2)]';

  const icon =
    toast.type === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
    ) : toast.type === 'error' ? (
      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
    ) : (
      <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
    );

  const titleText =
    toast.type === 'success' ? 'Sucesso' : toast.type === 'error' ? 'Atenção / Erro' : 'Informativo';

  return (
    <div
      className={`pointer-events-auto p-3.5 rounded-2xl border shadow-2xl flex flex-col gap-2 backdrop-blur-md animate-slide-up transition-all ${bgBorder}`}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-1.5 gap-2">
        <div className="flex items-center gap-1.5">
          {icon}
          <span className="text-[10px] font-black uppercase tracking-wider opacity-90">{titleText}</span>
        </div>
        <button
          onClick={() => onDismiss(toast.id)}
          className="text-slate-400 hover:text-white transition p-0.5 rounded-lg hover:bg-white/10"
          title="Fechar"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-xs font-medium leading-snug break-words whitespace-normal text-slate-200">
        {toast.message}
      </p>
    </div>
  );
};
