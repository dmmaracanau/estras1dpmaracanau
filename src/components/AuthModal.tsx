import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Mail, Lock, ShieldAlert, KeyRound, User, CreditCard } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { ref, set, get } from 'firebase/database';
import { auth, db, googleProvider } from '../firebase';
import { UserProfile, UserRole } from '../types';
import { formatMatriculaCpf } from '../utils/formatters';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register' | 'forgot';
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
  onRequestGoogleNamePrompt: (firebaseUser: any) => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onSuccess,
  onRequestGoogleNamePrompt,
  onShowToast,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [matriculaCpfInput, setMatriculaCpfInput] = useState('');
  const [identifier, setIdentifier] = useState(''); // Email or simple Name for login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdminRole, setIsAdminRole] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  // Format password for Firebase Auth (min 6 chars required by Firebase, preserving user's 4-digit entry)
  const formatPasswordForAuth = (pwd: string) => {
    if (pwd.length < 6) {
      return pwd.padEnd(6, '0') + '_oip_secret';
    }
    return pwd;
  };

  // Format single simple name: capitalized first letter (e.g. "Maria")
  const formatSimpleName = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return '';
    const firstWord = trimmed.split(' ')[0];
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const formattedName = formatSimpleName(name);
      if (!formattedName) {
        throw new Error('Informe seu nome simples (ex: Maria).');
      }
      let normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) {
        throw new Error('Informe um endereço de e-mail válido.');
      }
      if (!normalizedEmail.includes('@')) {
        normalizedEmail = `${normalizedEmail}@pc.ce.gov.br`;
      } else if (normalizedEmail.endsWith('@')) {
        normalizedEmail = `${normalizedEmail}pc.ce.gov.br`;
      }
      normalizedEmail = normalizedEmail.replace(/@+/g, '@');
      if (!password || password.length < 4) {
        throw new Error('A senha deve ter no mínimo 4 dígitos.');
      }

      const authPass = formatPasswordForAuth(password);
      const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, authPass);
      const uid = userCredential.user.uid;
      const role: UserRole = isAdminRole ? 'admin' : 'officer';

      const userProfile: UserProfile = {
        uid,
        name: formattedName,
        fullName: fullNameInput.trim() || formattedName,
        matriculaCpf: matriculaCpfInput.trim() || undefined,
        email: normalizedEmail,
        role,
        createdAt: Date.now(),
      };

      await set(ref(db, `users/${uid}`), userProfile);

      onShowToast(`Conta criada com sucesso! Bem-vindo(a), ${formattedName}.`, 'success');
      onSuccess(userProfile);
      onClose();
    } catch (err: any) {
      console.error('Registration error:', err);
      let msg = err.message || 'Erro ao realizar cadastro.';
      if (err.code === 'auth/invalid-email') msg = 'Endereço de e-mail inválido.';
      if (err.code === 'auth/email-already-in-use') msg = 'Este e-mail já está cadastrado no sistema.';
      setErrorMsg(msg);
      onShowToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const idTrimmed = identifier.trim();
      if (!idTrimmed) {
        throw new Error('Informe o seu Nome de Usuário ou E-mail.');
      }
      if (!password) {
        throw new Error('Digite sua senha.');
      }

      const cleanInput = idTrimmed.toLowerCase();
      let matchedUser: UserProfile | undefined = undefined;

      // 1. Fetch current users from Realtime Database to find matching account
      const usersSnapshot = await get(ref(db, 'users'));
      if (usersSnapshot.exists()) {
        const usersMap = usersSnapshot.val();
        matchedUser = Object.values(usersMap).find((u: any) => {
          const matchName = u.name && u.name.trim().toLowerCase() === cleanInput;
          const matchEmail = u.email && u.email.trim().toLowerCase() === cleanInput;
          return matchName || matchEmail;
        }) as UserProfile | undefined;
      }

      let targetEmail = cleanInput;
      if (matchedUser && matchedUser.email) {
        targetEmail = matchedUser.email.toLowerCase();
      } else if (!cleanInput.includes('@')) {
        throw new Error(`Usuário "${idTrimmed}" não encontrado. Verifique o nome/e-mail ou cadastre-se.`);
      }

      const inputAuthPass = formatPasswordForAuth(password);
      const customPwd = matchedUser?.customPasswordOverride?.trim();
      const expectedPass = customPwd || '1234';

      let loggedInProfile: UserProfile | null = null;

      // 2. Try Firebase Auth Login first
      try {
        const userCredential = await signInWithEmailAndPassword(auth, targetEmail, inputAuthPass);
        const uid = userCredential.user.uid;

        const snapshot = await get(ref(db, `users/${uid}`));
        if (snapshot.exists()) {
          loggedInProfile = snapshot.val();
        } else if (matchedUser) {
          loggedInProfile = { ...matchedUser, uid };
          await set(ref(db, `users/${uid}`), loggedInProfile);
        } else {
          const fallbackName = formatSimpleName(targetEmail.split('@')[0]);
          loggedInProfile = {
            uid,
            name: fallbackName || 'Policial',
            email: targetEmail,
            role: 'officer',
            createdAt: Date.now(),
          };
          await set(ref(db, `users/${uid}`), loggedInProfile);
        }
      } catch (authError: any) {
        // If Firebase Auth failed because account doesn't exist yet in Auth (e.g. batch created in DB)
        const isUserNotFound =
          authError.code === 'auth/user-not-found' || authError.code === 'auth/invalid-credential';

        const isPasswordCorrectForDBUser =
          matchedUser &&
          (password.trim() === expectedPass ||
            password.trim() === customPwd ||
            password.trim() === '1234');

        if (matchedUser && isPasswordCorrectForDBUser) {
          // Provision account in Firebase Auth automatically
          try {
            const newAuthCredential = await createUserWithEmailAndPassword(
              auth,
              targetEmail,
              inputAuthPass
            );
            const uid = newAuthCredential.user.uid;

            loggedInProfile = {
              ...matchedUser,
              uid,
              email: targetEmail,
            };

            await set(ref(db, `users/${uid}`), loggedInProfile);
          } catch (createErr: any) {
            if (createErr.code === 'auth/email-already-in-use') {
              // Email exists in Auth, try customPwd formatted
              if (customPwd) {
                const altAuthPass = formatPasswordForAuth(customPwd);
                const cred = await signInWithEmailAndPassword(auth, targetEmail, altAuthPass);
                const uid = cred.user.uid;
                loggedInProfile = { ...matchedUser, uid };
              } else {
                throw new Error('E-mail já registrado. Verifique sua senha.');
              }
            } else {
              throw createErr;
            }
          }
        } else if (matchedUser && !isPasswordCorrectForDBUser) {
          throw new Error('Senha incorreta. Verifique a senha digitada.');
        } else {
          throw authError;
        }
      }

      if (loggedInProfile) {
        onShowToast(
          `Login realizado com sucesso! Bem-vindo(a), ${loggedInProfile.name}.`,
          'success'
        );
        onSuccess(loggedInProfile);
        onClose();
      }
    } catch (err: any) {
      console.error('Login Error:', err);
      let msg = err.message || 'Erro ao realizar login.';
      if (err.code === 'auth/invalid-email') msg = 'Formato de e-mail inválido.';
      if (
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/invalid-credential'
      ) {
        msg = 'Nome/E-mail ou senha incorretos.';
      }
      setErrorMsg(msg);
      onShowToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const firebaseUser = result.user;
      const uid = firebaseUser.uid;

      const snapshot = await get(ref(db, `users/${uid}`));
      if (snapshot.exists()) {
        const profile = snapshot.val();
        onShowToast(`Login com Google realizado! Olá, ${profile.name}.`, 'success');
        onSuccess(profile);
        onClose();
      } else {
        onClose();
        onRequestGoogleNamePrompt(firebaseUser);
      }
    } catch (err: any) {
      console.error('Google Sign In Error:', err);
      setErrorMsg('Falha ao autenticar com a conta Google.');
      onShowToast('Falha ao autenticar com a conta Google.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const targetEmail = email.trim().toLowerCase();
      if (!targetEmail) {
        throw new Error('Informe o endereço de e-mail cadastrado.');
      }

      await sendPasswordResetEmail(auth, targetEmail);
      onShowToast(`E-mail de redefinição de senha enviado para ${targetEmail}!`, 'success');
      alert(`Um e-mail para recuperar a senha foi enviado para ${targetEmail}.\n\nPara alterar a senha diretamente, você também pode entrar em contato com o administrador.`);
      setMode('login');
    } catch (err: any) {
      console.error('Password Reset Error:', err);
      let msg = err.message || 'Erro ao enviar e-mail de recuperação.';
      if (err.code === 'auth/user-not-found') msg = 'Nenhum usuário cadastrado com este e-mail.';
      setErrorMsg(msg);
      onShowToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative ring-1 ring-slate-800">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-indigo-600/20 border border-indigo-500/30 rounded-xl text-indigo-400 shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              {mode === 'register'
                ? 'Criar Nova Conta'
                : mode === 'forgot'
                ? 'Recuperar Senha'
                : 'Acessar o Sistema'}
            </h2>
            <p className="text-xs text-slate-400">
              {mode === 'register'
                ? 'Nome simples (Ex: Maria), e-mail e senha de 4 dígitos'
                : mode === 'forgot'
                ? 'Enviaremos instruções para o e-mail cadastrado'
                : 'Entre com seu nome/e-mail e senha ou via Google'}
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Forms depending on mode */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                Nome de Usuário <span className="text-indigo-400">(Nome simples. Ex: Maria)</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                Nome Completo
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria da Silva de Oliveira"
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                Matrícula ou CPF <span className="text-slate-500 font-normal">(Opcional)</span>
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Matrícula (XXX.XXX-X-X) ou CPF (XXX.XXX.XXX-XX)"
                  value={matriculaCpfInput}
                  onChange={(e) => setMatriculaCpfInput(formatMatriculaCpf(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">E-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  placeholder="Ex: maria@pc.ce.gov.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                Senha <span className="text-slate-500 font-normal">(Mínimo 4 dígitos)</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  placeholder="••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            {/* Discrete Admin Role Toggle */}
            <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl flex items-start gap-2.5">
              <input
                type="checkbox"
                id="admin-role-checkbox"
                checked={isAdminRole}
                onChange={(e) => setIsAdminRole(e.target.checked)}
                className="mt-1 w-4 h-4 text-amber-500 border-slate-700 rounded focus:ring-amber-500 focus:ring-offset-slate-900 bg-slate-900 cursor-pointer"
              />
              <label htmlFor="admin-role-checkbox" className="text-xs text-slate-300 cursor-pointer select-none">
                <span className="font-bold block text-amber-400">Ativar Perfil Administrador (Adm)</span>
                <span className="text-[11px] text-slate-400">
                  Por padrão é criado como usuário <strong>OIP</strong>. Marque aqui apenas para conceder acesso de Administrador (Adm).
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2"
            >
              {loading ? 'Carregando...' : 'Finalizar Cadastro'}
            </button>
          </form>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">
                Nome de Usuário ou E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria ou maria@gmail.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-bold text-slate-400">Senha</label>
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-xs text-indigo-400 hover:underline"
                >
                  Esqueceu a senha?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  placeholder="••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2"
            >
              {loading ? 'Entrando...' : 'Entrar no Sistema'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">E-mail Cadastrado</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  placeholder="Ex: maria@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-400 leading-relaxed">
              <span className="font-bold text-slate-200 block mb-1">💡 Dica de Recuperação</span>
              O sistema enviará um e-mail com as instruções de redefinição de senha. Para trocar de senha diretamente, você também pode entrar em contato com o administrador.
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'Enviando...' : 'Enviar E-mail de Recuperação'}</span>
            </button>
          </form>
        )}

        {/* Google Sign-In Divider & Button */}
        {mode !== 'forgot' && (
          <>
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-800"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-slate-900 px-3 text-slate-500 font-semibold">ou continue com</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 font-bold py-2.5 rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.2 9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15s.7 5.3 1.9 7.7l3.7-2.9z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.2-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"
                />
              </svg>
              <span>Entrar com a Conta Google</span>
            </button>
          </>
        )}

        {/* Mode Toggle Switcher */}
        <div className="mt-5 pt-4 border-t border-slate-800 text-center">
          {mode === 'register' && (
            <p className="text-xs text-slate-400">
              Já possui conta cadastrada?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className="font-bold text-indigo-400 hover:underline"
              >
                Fazer login
              </button>
            </p>
          )}

          {mode === 'login' && (
            <p className="text-xs text-slate-400">
              Ainda não possui cadastro?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
                className="font-bold text-indigo-400 hover:underline"
              >
                Criar nova conta
              </button>
            </p>
          )}

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className="text-xs font-bold text-indigo-400 hover:underline"
            >
              ← Voltar para o Login
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
