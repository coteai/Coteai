import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import {
  activateDemoMode,
  DEMO_ADMIN_EMAIL,
  DEMO_ASSOCIATION_ID,
  DEMO_ASSOCIATION_SLUG,
  DEMO_CONSULTOR_EMAIL,
  getAdminSessionKey,
  getConsultorSessionKey,
} from '../../lib/demoMode';
import { getDemoDb } from '../../lib/demoStore';

const DemoEntry: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    activateDemoMode();
    const db = getDemoDb();
    const assoc = db.associations[0];
    const isConsultorEntry = location.pathname.includes('consultor');

    if (isConsultorEntry) {
      const cons = db.consultants[0];
      sessionStorage.setItem(
        getConsultorSessionKey(),
        JSON.stringify({
          id: cons?.id || 'demo-cons-1',
          nome: cons?.nome || 'Ana Paula Ferreira',
          email: cons?.email || DEMO_CONSULTOR_EMAIL,
          whatsapp: cons?.whatsapp || '(31) 99811-2201',
          tema_cor: cons?.tema_cor || 'emerald',
          association_id: assoc?.id || DEMO_ASSOCIATION_ID,
        })
      );
      window.location.replace('/consultor');
      return;
    }

    sessionStorage.setItem(
      getAdminSessionKey(),
      JSON.stringify({
        id: assoc?.id || DEMO_ASSOCIATION_ID,
        nome: assoc?.nome || 'Cote AI Proteção Veicular',
        admin_email: assoc?.admin_email || DEMO_ADMIN_EMAIL,
        slug: assoc?.slug || DEMO_ASSOCIATION_SLUG,
      })
    );
    window.location.replace('/');
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-6">
      <Loader2 className="animate-spin text-blue-600 mb-4" size={38} />
      <p className="text-sm font-semibold text-slate-900">Preparando ambiente espelho Cote AI...</p>
      <p className="text-xs text-slate-500 mt-1">Carregando dados fictícios e cotações liberadas.</p>
    </div>
  );
};

export default DemoEntry;
