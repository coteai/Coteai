import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Settings, LogOut, Bell, Briefcase, Zap,
  MoreHorizontal, X, Sparkles, ShieldAlert, ClipboardCheck
} from 'lucide-react';
import Logo from '../common/Logo';
import InstallAppButton from '../common/InstallAppButton';
import { useAssociation } from '../../contexts/AssociationContext';
import { useConsultorAuth } from '../../contexts/ConsultorAuthContext';
import { useNavigate } from 'react-router-dom';
import { CoteAiAssistantModal } from '../assistant/CoteAiAssistantModal';
import { DemoBanner } from './DemoBanner';

const ConsultorLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { associationData, theme } = useAssociation();
  const { consultor, logout } = useConsultorAuth();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => { logout(); navigate('/consultor/login'); };

  const accentHex = theme.colors.glowHex;
  const accentShadow = theme.colors.shadow;
  const bgClass = theme.colors.bg;

  const mainNavItems = [
    { name: 'Painel', icon: <LayoutDashboard size={20} />, path: '/consultor', end: true },
    { name: 'Minhas Vendas', icon: <Briefcase size={20} />, path: '/consultor/vendas' },
    { name: 'Vistorias', icon: <ClipboardCheck size={20} />, path: '/consultor/vistorias' },
    { name: 'Meus Eventos', icon: <ShieldAlert size={20} />, path: '/consultor/eventos' },
    { name: 'Configurações', icon: <Settings size={20} />, path: '/consultor/config' },
  ];

  // Mobile bottom bar (Preservada exatamente como o original)
  const bottomLeft = [
    { name: 'Painel', icon: <LayoutDashboard size={22} />, path: '/consultor', end: true },
    { name: 'Vendas', icon: <Briefcase size={22} />, path: '/consultor/vendas' },
  ];

  const bottomRight = [
    { name: 'Config', icon: <Settings size={22} />, path: '/consultor/config' },
  ];

  const moreItems = [
    { name: 'Vistorias', icon: <ClipboardCheck size={18} />, path: '/consultor/vistorias' },
    { name: 'Meus Eventos', icon: <ShieldAlert size={18} />, path: '/consultor/eventos' },
    { name: 'Configurações', icon: <Settings size={18} />, path: '/consultor/config' },
  ];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div
      className="flex flex-col h-[100dvh] overflow-hidden bg-white md:bg-[var(--color-background)]"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <DemoBanner />
      <div className="flex flex-1 min-h-0 overflow-hidden bg-[var(--color-background)]">
      {/* ── Sidebar (Desktop) ────────────────────────────────── */}
      <aside className="w-64 m-4 flex-col justify-between hidden md:flex relative z-20 glass-panel rounded-3xl overflow-hidden shrink-0">
        <div
          className="absolute top-0 left-0 right-0 h-px"
          style={{ background: `linear-gradient(to right, transparent, ${accentHex}60, transparent)` }}
        />
        <div>
          <div className="p-8 flex items-center justify-start border-b border-slate-200/80">
            <Logo size="lg" />
          </div>
          <div className="px-4 mb-4 mt-4">
            <NavLink
              to="/consultor/cotacao"
              className={({ isActive }) =>
                `group flex items-center justify-center space-x-2 w-full py-3 px-4 rounded-xl font-black transition-all ${
                  isActive ? `${bgClass} text-white` : 'bg-slate-900 text-white hover:bg-slate-800 shadow-sm'
                }`
              }
              style={location.pathname === '/consultor/cotacao' ? { boxShadow: `0 4px 16px ${accentShadow}` } : {}}
            >
              {() => (
                <>
                  <Zap size={18} className="fill-white text-white" />
                  <span>Nova Cotação</span>
                </>
              )}
            </NavLink>
          </div>
          <nav className="mt-8 space-y-2">
            {mainNavItems.map((item) => (
              <NavLink key={item.name} to={item.path} end={item.end}>
                {({ isActive }) => (
                  <div
                    className={`mx-4 px-4 py-3 rounded-xl transition-all duration-300 flex items-center space-x-3 group border ${
                      isActive
                        ? 'text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border-transparent'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: `${accentHex}12`,
                            borderColor: `${accentHex}35`,
                            color: accentHex,
                          }
                        : {}
                    }
                  >
                    <div className={`${isActive ? theme.colors.primary : 'text-slate-400 group-hover:text-slate-700'}`}>
                      {item.icon}
                    </div>
                    <span className="font-sans font-semibold text-sm tracking-wide">{item.name}</span>
                  </div>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="p-6 border-t border-slate-200/80 bg-slate-50/80">
          <div className="flex items-center space-x-3 mb-4">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm border shrink-0"
              style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}35`, color: accentHex }}
            >
              {consultor?.nome?.charAt(0) ?? '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{consultor?.nome}</p>
              <p className="text-xs text-slate-500 truncate">Consultor</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center space-x-2 text-slate-500 hover:text-red-600 transition-all text-xs font-bold uppercase tracking-widest group"
          >
            <LogOut size={14} className="group-hover:translate-x-0.5 transition-transform" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* ── Main Content ─────────────────────────────────────── */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative z-10 pt-2.5 px-3 pb-3 md:p-4 md:pl-0">
        <header className="h-14 md:h-16 mb-3 md:mb-4 flex items-center justify-between gap-2 px-3 sm:px-4 md:px-8 glass-panel rounded-2xl relative overflow-hidden shrink-0">
          <div
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ background: `linear-gradient(to right, ${accentHex}08, transparent, ${accentHex}08)` }}
          />
          <div className="flex items-center space-x-2 sm:space-x-3 relative z-10 shrink-0">
            <Logo className="md:hidden" size="sm" />
            <div className="hidden md:flex items-center space-x-4">
              <h2 className="text-xl premium-title uppercase">{associationData?.nome || 'Cote AI'}</h2>
              <span
                className="text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border"
                style={{ color: accentHex, borderColor: `${accentHex}35`, backgroundColor: `${accentHex}12` }}
              >
                Consultor
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-1.5 sm:space-x-2.5 relative z-10 min-w-0">
            {/* Widget Superior do Assistente */}
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border font-bold text-xs uppercase tracking-wider transition-all hover:scale-105 active:scale-95 shadow-xs whitespace-nowrap shrink-0"
              style={{
                backgroundColor: `${accentHex}12`,
                borderColor: `${accentHex}35`,
                color: accentHex,
              }}
              title="Abrir Cote AI"
            >
              <Sparkles size={13} className="animate-pulse shrink-0" />
              <span className="font-extrabold text-[11px] sm:text-xs">Cote AI</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 shrink-0">
                IA
              </span>
            </button>

            <InstallAppButton accentColor={accentHex} />
            <button className="relative p-1.5 sm:p-2 text-slate-500 hover:text-slate-900 transition-colors shrink-0">
              <Bell size={18} className="sm:w-5 sm:h-5" />
              <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full border-2 border-white" style={{ backgroundColor: accentHex }} />
            </button>
            <div className="flex items-center space-x-2 sm:space-x-3 pl-2 sm:pl-3 border-l border-slate-200 shrink-0">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-slate-900">{consultor?.nome}</p>
                <p className="text-xs text-slate-500">Consultor</p>
              </div>
              <div
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black text-xs sm:text-sm border shrink-0"
                style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}35`, color: accentHex }}
              >
                {consultor?.nome?.charAt(0) ?? '?'}
              </div>
              <button onClick={handleLogout} className="hidden md:flex ml-1 p-1.5 text-slate-400 hover:text-red-600 transition-colors rounded-lg hover:bg-slate-100" title="Sair">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div
          className="flex-1 rounded-2xl overflow-y-auto overflow-x-hidden p-4 md:p-8 bg-transparent styled-scrollbar"
          style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom) + 90px), 100px)' }}
        >
          <Outlet />
        </div>
      </main>

      {/* ── Mobile Bottom Navigation ────────────────────────── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50">
        {/* More popup */}
        {moreMenuOpen && (
          <div
            ref={moreMenuRef}
            className="absolute bottom-full right-4 mb-2 bg-white rounded-2xl overflow-hidden border border-slate-200 w-52"
            style={{ boxShadow: `0 -8px 30px rgba(15,23,42,0.12)` }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-500">Menu</span>
              <button onClick={() => setMoreMenuOpen(false)} className="text-slate-400 hover:text-slate-900 transition-colors"><X size={14} /></button>
            </div>
            {moreItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={() => setMoreMenuOpen(false)}
                className="flex items-center space-x-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                style={location.pathname === item.path ? { color: accentHex } : { color: '#475569' }}
              >
                {item.icon}
                <span className="text-sm font-semibold">{item.name}</span>
              </NavLink>
            ))}
            <button
              onClick={() => { handleLogout(); setMoreMenuOpen(false); }}
              className="flex items-center space-x-3 px-4 py-3 text-slate-500 hover:text-red-600 hover:bg-red-50/60 transition-colors w-full border-t border-slate-100"
            >
              <LogOut size={18} />
              <span className="text-sm font-semibold">Sair</span>
            </button>
          </div>
        )}

        {/* Bar */}
        <div
          className="flex items-end justify-around px-2 pt-2 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
          style={{
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(24px)',
            borderTop: '1px solid rgba(15,23,42,0.08)',
            paddingBottom: 'max(env(safe-area-inset-bottom), 10px)',
          }}
        >
          {/* LEFT: 2 items */}
          {bottomLeft.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.end}
              className="flex flex-col items-center justify-center py-2 px-3 transition-all flex-1"
              style={({ isActive }) => isActive ? { color: accentHex } : { color: '#64748b' }}
            >
              {item.icon}
              <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">{item.name}</span>
            </NavLink>
          ))}

          {/* CENTER: FAB */}
          <div className="flex flex-col items-center justify-end pb-1 flex-1" style={{ marginTop: '-14px' }}>
            <NavLink
              to="/consultor/cotacao"
              className="flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full text-white border-4 transition-transform active:scale-90"
              style={{
                backgroundColor: accentHex,
                borderColor: '#ffffff',
                boxShadow: `0 6px 20px ${accentShadow}, 0 0 0 1px ${accentHex}30`,
              }}
            >
              <Zap size={22} className="fill-white sm:w-[26px] sm:h-[26px]" />
            </NavLink>
            <span className="text-[9px] font-bold mt-1.5 uppercase tracking-wider" style={{ color: accentHex }}>
              Cotação
            </span>
          </div>

          {/* RIGHT: Config */}
          {bottomRight.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className="flex flex-col items-center justify-center py-2 px-3 transition-all flex-1"
              style={({ isActive }) => isActive ? { color: accentHex } : { color: '#64748b' }}
            >
              {item.icon}
              <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">{item.name}</span>
            </NavLink>
          ))}

          {/* RIGHT: More button */}
          <button
            onClick={() => setMoreMenuOpen((v) => !v)}
            className="flex flex-col items-center justify-center py-2 px-3 transition-all flex-1"
            style={{ color: moreMenuOpen ? accentHex : '#64748b' }}
          >
            <MoreHorizontal size={22} />
            <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">Mais</span>
          </button>
        </div>
      </nav>

      {/* Assistente Flutuante Cote AI (Consultor) */}
      <CoteAiAssistantModal
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        context={{
          role: 'consultor',
          associationId: associationData?.id || '',
          consultantId: consultor?.id,
          consultantName: consultor?.nome,
        }}
        accentHex={accentHex}
      />
      </div>
    </div>
  );
};

export default ConsultorLayout;
