import React, { useState } from 'react';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Zap, Mail, Lock, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useConsultorAuth } from '../../contexts/ConsultorAuthContext';
import { isDemoMode, DEMO_CONSULTOR_EMAIL, DEMO_CONSULTOR_PASS } from '../../lib/demoMode';
import { useAssociation } from '../../contexts/AssociationContext';
import Logo from '../../components/common/Logo';
import InstallAppButton from '../../components/common/InstallAppButton';

const ConsultorLogin = () => {
  const { login, consultor, loading: authLoading } = useConsultorAuth();
  const { associationData, theme } = useAssociation();
  const navigate = useNavigate();

  const accentHex = theme?.colors?.glowHex || '#3B82F6';

  React.useEffect(() => {
    console.log("Configuração Consultor Portal:", {
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL ? 'Ok' : 'Faltando',
      supabaseKey: import.meta.env.VITE_SUPABASE_ANON_KEY ? 'Ok' : 'Faltando',
      associationData: associationData?.slug || 'Pendente'
    });
  }, [associationData]);

  useEffect(() => {
    if (!authLoading && consultor) {
      navigate('/consultor', { replace: true });
    }
  }, [consultor, authLoading, navigate]);

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, senha);

    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      navigate('/consultor');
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
              Portal do Consultor
            </h1>
            <p className="text-xs text-slate-500 font-black uppercase tracking-widest mt-2">
              Área Restrita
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
                E-mail
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="consultor-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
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
                  id="consultor-senha"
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
              id="consultor-login-btn"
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
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <Zap size={16} className="fill-white" />
                  <span>Entrar no Portal</span>
                </>
              )}
            </button>

            <p className="text-center text-xs text-slate-500 pt-2">
              Problemas de acesso? Fale com o administrador.
            </p>

            {isDemoMode() && (
              <div className="mt-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-left space-y-2">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-blue-700">
                  Consultor Espelho (Demonstração)
                </p>
                <p className="text-xs text-slate-700 font-mono">
                  E-mail: {DEMO_CONSULTOR_EMAIL}<br />
                  Senha: {DEMO_CONSULTOR_PASS}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    setEmail(DEMO_CONSULTOR_EMAIL);
                    setSenha(DEMO_CONSULTOR_PASS);
                    setLoading(true);
                    const res = await login(DEMO_CONSULTOR_EMAIL, DEMO_CONSULTOR_PASS);
                    if (!res.error) navigate('/consultor');
                    else setLoading(false);
                  }}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Entrar como Consultor Demo
                </button>
              </div>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default ConsultorLogin;
