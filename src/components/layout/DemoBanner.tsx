import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { RotateCcw, UserCheck, Shield, LogOut, Zap } from 'lucide-react';
import {
  isDemoMode,
  exitDemoMode,
  DEMO_ASSOCIATION_ID,
  DEMO_ASSOCIATION_SLUG,
  DEMO_ADMIN_EMAIL,
  DEMO_CONSULTOR_EMAIL,
  getAdminSessionKey,
  getConsultorSessionKey,
} from '../../lib/demoMode';
import { resetDemoDb, getDemoDb } from '../../lib/demoStore';

export const DemoBanner: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  if (!isDemoMode()) return null;

  const isConsultorArea = location.pathname.startsWith('/consultor');

  const switchToAdmin = () => {
    const db = getDemoDb();
    const assoc = db.associations[0];
    sessionStorage.setItem(
      getAdminSessionKey(),
      JSON.stringify({
        id: assoc?.id || DEMO_ASSOCIATION_ID,
        nome: assoc?.nome || 'Cote AI Proteção Veicular',
        admin_email: assoc?.admin_email || DEMO_ADMIN_EMAIL,
        slug: assoc?.slug || DEMO_ASSOCIATION_SLUG,
      })
    );
    window.location.href = '/';
  };

  const switchToConsultor = () => {
    const db = getDemoDb();
    const cons = db.consultants[0] || {
      id: 'demo-cons-1',
      nome: 'Ana Paula Ferreira',
      email: DEMO_CONSULTOR_EMAIL,
      whatsapp: '(31) 99811-2201',
      tema_cor: 'emerald',
      association_id: DEMO_ASSOCIATION_ID,
    };
    sessionStorage.setItem(
      getConsultorSessionKey(),
      JSON.stringify({
        id: cons.id,
        nome: cons.nome,
        email: cons.email,
        whatsapp: cons.whatsapp,
        tema_cor: cons.tema_cor || 'emerald',
        association_id: cons.association_id || DEMO_ASSOCIATION_ID,
      })
    );
    window.location.href = '/consultor';
  };

  const handleReset = () => {
    resetDemoDb();
    window.location.reload();
  };

  const handleExit = () => {
    exitDemoMode();
    window.location.href = '/admin/login';
  };

  return (
    <div className="w-full bg-blue-50/90 border-b border-blue-200 px-3 md:px-6 py-2 flex flex-wrap items-center justify-between gap-2 z-50 relative shrink-0">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-300 text-[10px] font-mono font-bold uppercase tracking-wider text-blue-700">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
          Ambiente Espelho • Dados Fictícios
        </span>
        <span className="hidden lg:inline text-[11px] text-slate-600 font-medium">
          Cotações liberadas sem limite de valor FIPE (R$ 1M+)
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={switchToAdmin}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${
            !isConsultorArea
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Shield size={12} />
          <span>Visão Diretoria</span>
        </button>

        <button
          type="button"
          onClick={switchToConsultor}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${
            isConsultorArea
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <UserCheck size={12} />
          <span>Visão Consultor</span>
        </button>

        <button
          type="button"
          onClick={() => navigate(isConsultorArea ? '/consultor/cotacao' : '/quote/new')}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 transition-all shadow-2xs"
        >
          <Zap size={12} className="text-blue-600" />
          <span>Cotar Veículo</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 transition-all"
          title="Restaurar dados fictícios originais"
        >
          <RotateCcw size={11} />
          <span className="hidden sm:inline">Resetar</span>
        </button>

        {import.meta.env.VITE_DEMO_MODE !== 'true' && (
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-all"
            title="Sair do modo espelho"
          >
            <LogOut size={11} />
            <span className="hidden sm:inline">Sair</span>
          </button>
        )}
      </div>
    </div>
  );
};
