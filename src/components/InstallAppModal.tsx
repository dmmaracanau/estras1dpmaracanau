import React from 'react';
import { Download, Smartphone, X, Check, Share, MoreVertical, PlusSquare, Shield, Sparkles } from 'lucide-react';
import { triggerHaptic, triggerHapticSuccess } from '../utils/haptics';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPromptAvailable: boolean;
  onInstallNative: () => Promise<boolean | void>;
  institutionLogo?: string;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  deferredPromptAvailable,
  onInstallNative,
  institutionLogo,
}) => {
  const [imageError, setImageError] = React.useState(false);
  const DEFAULT_LOGO = 'https://i.ibb.co/BKjZRd4h/images.webp';

  const logoUrl = React.useMemo(() => {
    if (!institutionLogo) return DEFAULT_LOGO;
    if (institutionLogo.includes('ibb.co/') && !institutionLogo.includes('i.ibb.co/')) {
      return DEFAULT_LOGO;
    }
    return institutionLogo;
  }, [institutionLogo]);

  if (!isOpen) return null;

  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1));

  const handleNativeClick = async () => {
    triggerHapticSuccess();
    const success = await onInstallNative();
    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-slate-900 border border-amber-500/30 rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl relative overflow-hidden ring-1 ring-white/10">
        {/* Glow effect */}
        <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-950 border border-amber-500/40 p-1 flex items-center justify-center shadow-lg shrink-0 overflow-hidden">
              {!imageError ? (
                <img
                  src={logoUrl}
                  alt="Escudo PCCE"
                  className="w-full h-full object-contain"
                  onError={() => setImageError(true)}
                />
              ) : (
                <Shield className="w-6 h-6 text-amber-400" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                PCCE • 1ª DP Maracanaú
              </span>
              <h3 className="text-lg font-black text-white tracking-tight mt-0.5">Instalar Aplicativo</h3>
            </div>
          </div>

          <button
            onClick={() => {
              triggerHaptic(10);
              onClose();
            }}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed mb-4">
          Instale o sistema de <strong className="text-amber-300">Escalas de Serviço Extra</strong> diretamente na área de trabalho do seu celular para acesso em 1 toque sem precisar digitar o link!
        </p>

        {/* Action Button if Browser native prompt is ready */}
        {deferredPromptAvailable && (
          <button
            onClick={handleNativeClick}
            className="w-full mb-5 py-3 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-2xl text-sm shadow-xl shadow-amber-500/20 border border-amber-300/40 flex items-center justify-center gap-2 active:scale-95 transition"
          >
            <Download className="w-4 h-4 stroke-[2.5]" />
            <span>Instalar Agora no Celular</span>
          </button>
        )}

        {/* Instructions for iOS vs Android */}
        <div className="space-y-3 bg-slate-950/80 border border-slate-800 p-3.5 rounded-2xl">
          <h4 className="text-xs font-bold text-amber-300 flex items-center gap-1.5 uppercase tracking-wider">
            <Smartphone className="w-3.5 h-3.5" />
            <span>Como instalar manualmente no seu celular:</span>
          </h4>

          {isIOS ? (
            <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside pl-1">
              <li className="leading-snug">
                Toque no botão <strong className="text-white flex-inline items-center"><Share className="w-3 h-3 inline mx-0.5 text-indigo-400" /> Compartilhar</strong> no rodapé do Safari.
              </li>
              <li className="leading-snug">
                Role para baixo e selecione <strong className="text-white"><PlusSquare className="w-3 h-3 inline mx-0.5 text-amber-400" /> Adicionar à Tela de Início</strong>.
              </li>
              <li className="leading-snug">
                Toque em <strong className="text-amber-300">Adicionar</strong> no canto superior direito.
              </li>
            </ol>
          ) : (
            <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside pl-1">
              <li className="leading-snug">
                Toque no menu de <strong className="text-white"><MoreVertical className="w-3 h-3 inline mx-0.5 text-indigo-400" /> 3 pontinhos</strong> no canto superior do navegador (Chrome).
              </li>
              <li className="leading-snug">
                Selecione a opção <strong className="text-amber-300"><Smartphone className="w-3 h-3 inline mx-0.5" /> Instalar aplicativo</strong> ou <strong>Adicionar à Tela inicial</strong>.
              </li>
              <li className="leading-snug">
                Confirme a instalação no popup do Android.
              </li>
            </ol>
          )}
        </div>

        {/* Benefits list */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Acesso rápido e sem barra de navegação</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Notificações e atualização rápida</span>
          </div>
        </div>

        <button
          onClick={() => {
            triggerHaptic(10);
            onClose();
          }}
          className="w-full mt-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition"
        >
          Entendi
        </button>
      </div>
    </div>
  );
};
