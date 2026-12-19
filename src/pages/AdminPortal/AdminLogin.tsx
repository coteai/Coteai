import React, { useState } from 'react';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Shield, Mail, Lock, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { isDemoMode, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASS } from '../../lib/demoMode';
import { useAssociation } from '../../contexts/AssociationContext';
import Logo from '../../components/common/Logo';
import InstallAppButton from '../../components/common/InstallAppButton';

const AdminLogin = () => {
  const { login, admin, loading: authLoading } = useAdminAuth();
  const { associationData, theme } = useAssociation(); // Uses the default or mapped association context theme for the login page design
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const accentHex = theme?.colors?.glowHex || '#3B82F6';

  useEffect(() => {
    if (!authLoading && admin) {
      navigate('/', { replace: true });
    }
  }, [admin, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, senha);

    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      // Successfully logged in, navigate to dashboard
      // Note: In a fully tenant-isolated app, we would reload the AssociationContext using the new admin.id (association_id)
      // Since AssociationContext currently loads based on slug, we just redirect.
      window.location.href = '/'; 
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute right-4 top-4 z-20">
        <InstallAppButton accentColor={accentHex} />
      </div>

      {/* Background glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[400px] blur-[140px] rounded-full" style={{ backgroundColor: `${accentHex}0F` }} />
        <div className="absolute bottom-0 left-1/4 w-[400px] h-[300px] blur-[120px] rounded-full" style={{ backgroundColor: `${accentHex}0A` }} />
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage: `linear-gradient(rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.04) 1px, transparent 1px)`,
            backgroundSize: '50px 50px',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md relative z-10"
      >
        {/* Card */}
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
          {/* Top accent line */}
          <div className="h-1 w-full" style={{ background: `linear-gradient(to right, transparent, ${accentHex}, transparent)` }} />

          {/* Header */}
          <div className="px-10 pt-12 pb-8 text-center border-b border-slate-100">
            <div className="mb-8 flex justify-center">
              <Logo size="xl" />
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight mb-1">
              Portal do Administrador
            </h1>
            <p className="text-xs text-slate-500 font-black uppercase tracking-widest mt-2">
              Gestão da Associação
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-10 py-8 space-y-5">
            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center space-x-3 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm"
              >
                <AlertCircle size={16} className="shrink-0" />
                <span className="font-medium">{error}</span>
              </motion.div>
            )}

            {/* Email */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
                E-mail do Admin
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@empresa.com"
                  required
                  autoComplete="username"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white transition-all font-medium"
                  onFocus={(e) => e.target.style.borderColor = accentHex}
                  onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                />
              </div>
            </div>

            {/* Senha */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
                Senha
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-senha"
                  type={showPassword ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-12 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white transition-all font-medium"
                  onFocus={(e) => e.target.style.borderColor = accentHex}
                  onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              id="admin-login-btn"
              type="submit"
              disabled={loading}
              className="w-full py-3.5 font-black rounded-xl transition-all active:scale-[0.98] flex items-center justify-center space-x-2 mt-2 text-sm uppercase tracking-wider text-white shadow-md hover:brightness-110"
              style={{
                backgroundColor: accentHex,
                opacity: loading ? 0.6 : 1,
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Autenticando...</span>
                </>
              ) : (
                <>
                  <Shield size={16} className="fill-white" />
                  <span>Acessar Painel</span>
                </>
              )}
            </button>

            <p className="text-center text-xs text-slate-500 pt-2 pb-4">
              Problemas de acesso? Contate o suporte.
            </p>

            <div className="pt-6 border-t border-slate-100 flex justify-center space-x-6">
              <button 
                type="button"
                onClick={() => window.location.href = '/consultor/login'}
                className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900 transition-colors"
              >
                Acesso Consultor
              </button>
              <button 
                type="button"
                onClick={() => window.location.href = '/dev/login'}
                className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900 transition-colors"
              >
                Acesso Dev
              </button>
            </div>

            {isDemoMode() && (
              <div className="mt-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-left space-y-2">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-blue-700">
                  Acesso Espelho (Demonstração)
                </p>
                <p className="text-xs text-slate-700 font-mono">
                  E-mail: {DEMO_ADMIN_EMAIL}<br />
                  Senha: {DEMO_ADMIN_PASS}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    setEmail(DEMO_ADMIN_EMAIL);
                    setSenha(DEMO_ADMIN_PASS);
                    setLoading(true);
                    const res = await login(DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASS);
                    if (!res.error) window.location.href = '/';
                    else setLoading(false);
                  }}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Entrar Automaticamente no Demo
                </button>
              </div>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default AdminLogin;
