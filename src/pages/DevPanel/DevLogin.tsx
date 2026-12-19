import React, { useState } from 'react';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Shield, Mail, Lock, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useSuperAdminAuth } from '../../contexts/SuperAdminAuthContext';
import Logo from '../../components/common/Logo';
import InstallAppButton from '../../components/common/InstallAppButton';

const DEV_ACCENT = '#6366f1'; // Indigo

const DevLogin = () => {
  const { login, superAdmin, loading: authLoading } = useSuperAdminAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && superAdmin) {
      navigate('/dev', { replace: true });
    }
  }, [authLoading, navigate, superAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(email, senha);
    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      navigate('/dev');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute right-4 top-4 z-20">
        <InstallAppButton accentColor={DEV_ACCENT} />
      </div>

      {/* Background glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[500px] blur-[160px] rounded-full" style={{ background: `radial-gradient(circle, ${DEV_ACCENT}15 0%, transparent 70%)` }} />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[300px] blur-[120px] rounded-full" style={{ backgroundColor: `${DEV_ACCENT}08` }} />
        {/* Subtle grid */}
        <div className="absolute inset-0 opacity-[0.45]" style={{ backgroundImage: `linear-gradient(rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.04) 1px, transparent 1px)`, backgroundSize: '60px 60px' }} />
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
          <div className="h-1 w-full" style={{ background: `linear-gradient(to right, transparent, ${DEV_ACCENT}, transparent)` }} />

          {/* Header */}
          <div className="px-10 pt-12 pb-8 text-center border-b border-slate-100">
            {/* Logo */}
            <div className="mb-8 flex justify-center">
              <Logo size="xl" />
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight mb-1">
              Dev Console
            </h1>
            <p className="text-xs text-slate-500 font-black uppercase tracking-widest mt-2">
              Acesso restrito
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-10 py-8 space-y-5">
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
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">E-mail</label>
              <div className="relative">
                <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="dev-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dev@coteai.com"
                  required
                  autoComplete="username"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white transition-all font-medium"
                  style={{ '--tw-ring-color': `${DEV_ACCENT}30` } as any}
                  onFocus={(e) => e.target.style.borderColor = DEV_ACCENT}
                  onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                />
              </div>
            </div>

            {/* Senha */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">Senha</label>
              <div className="relative">
                <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="dev-senha"
                  type={showPassword ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-12 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white transition-all font-medium"
                  onFocus={(e) => e.target.style.borderColor = DEV_ACCENT}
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
              id="dev-login-btn"
              type="submit"
              disabled={loading}
              className="w-full py-3.5 font-black rounded-xl transition-all active:scale-[0.98] flex items-center justify-center space-x-2 mt-2 text-sm uppercase tracking-wider text-white border shadow-md hover:brightness-110"
              style={{
                backgroundColor: DEV_ACCENT,
                borderColor: `${DEV_ACCENT}60`,
                opacity: loading ? 0.6 : 1,
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <Shield size={16} />
                  <span>Acessar Painel Dev</span>
                </>
              )}
            </button>

            <p className="text-center text-xs text-slate-500 pt-2">
              Cote AI — Sistema Multi-Tenant v1.0
            </p>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default DevLogin;
