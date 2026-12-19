import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Settings, LogOut, Bell, Briefcase, Zap,
  Users, ListTree, Calculator, MoreHorizontal, X, Sparkles,
  ShieldAlert, TrendingUp, Wallet, Trophy, ClipboardCheck
} from 'lucide-react';
import Logo from '../common/Logo';
import InstallAppButton from '../common/InstallAppButton';
import { useAssociation } from '../../contexts/AssociationContext';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { useNavigate } from 'react-router-dom';
import { CoteAiAssistantModal } from '../assistant/CoteAiAssistantModal';
import { DemoBanner } from './DemoBanner';
import { isDemoMode } from '../../lib/demoMode';

const AdminLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { associationData, theme } = useAssociation();
  const { admin, logout } = useAdminAuth();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const accentHex = theme.colors.glowHex;
  const accentShadow = theme.colors.shadow;
  const bgClass = theme.colors.bg;

  const mainNavItems = [
    { name: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/', end: true },
    { name: 'CRM & Vendas', icon: <Briefcase size={20} />, path: '/sales' },
    { name: 'Vistorias', icon: <ClipboardCheck size={20} />, path: '/vistorias' },
    { name: 'Ranking Comercial', icon: <Trophy size={20} />, path: '/ranking' },
    { name: 'Eventos', icon: <ShieldAlert size={20} />, path: '/events' },
    { name: 'Indicadores', icon: <TrendingUp size={20} />, path: '/indicators' },
    ...(isDemoMode() ? [{ name: 'Financeiro', icon: <Wallet size={20} />, path: '/financeiro' }] : []),
    { name: 'Equipe', icon: <Users size={20} />, path: '/consultants' },
    { name: 'Planos', icon: <ListTree size={20} />, path: '/plans' },
    { name: 'Precificação', icon: <Calculator size={20} />, path: '/pricing' },
    { name: 'Configurações', icon: <Settings size={20} />, path: '/config' },
  ];

  // LEFT of FAB (2 items)
  const bottomLeft = [
    { name: 'Painel', icon: <LayoutDashboard size={22} />, path: '/', end: true },
    { name: 'Vendas', icon: <Briefcase size={22} />, path: '/sales' },
  ];

  // RIGHT of FAB (1 visible + More button = 2 slots)
  const bottomRight = [
    { name: 'Equipe', icon: <Users size={22} />, path: '/consultants' },
  ];

  // Inside "..." menu
  const moreItems = [
    { name: 'Vistorias', icon: <ClipboardCheck size={18} />, path: '/vistorias' },
    { name: 'Ranking Comercial', icon: <Trophy size={18} />, path: '/ranking' },
    { name: 'Eventos', icon: <ShieldAlert size={18} />, path: '/events' },
    { name: 'Indicadores', icon: <TrendingUp size={18} />, path: '/indicators' },
    ...(isDemoMode() ? [{ name: 'Financeiro', icon: <Wallet size={18} />, path: '/financeiro' }] : []),
    { name: 'Planos', icon: <ListTree size={18} />, path: '/plans' },
    { name: 'Precificação', icon: <Calculator size={18} />, path: '/pricing' },
    { name: 'Configurações', icon: <Settings size={18} />, path: '/config' },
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

  useEffect(() => {
    const handleOpenAssistant = (e: any) => {
      setAssistantOpen(true);
    };
    window.addEventListener('open-coteai-assistant', handleOpenAssistant);
    return () => window.removeEventListener('open-coteai-assistant', handleOpenAssistant);
  }, []);

  return (
    <div
      className="flex flex-col h-[100dvh] overflow-hidden bg-white md:bg-[var(--color-background)]"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <DemoBanner />
      <div className="flex flex-1 min-h-0 overflow-hidden bg-[var(--color-background)]">
      {/* ── Sidebar (Desktop) ─────────────────────────────────── */}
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
              to="/quote/new"
              className={({ isActive }) =>
                `group flex items-center justify-center space-x-2 w-full py-3 px-4 rounded-xl font-black transition-all ${
                  isActive ? `${bgClass} text-white` : 'bg-slate-900 text-white hover:bg-slate-800 shadow-sm'
                }`
              }
              style={location.pathname === '/quote/new' ? { boxShadow: `0 4px 16px ${accentShadow}` } : {}}
            >
              {({ isActive }) => (
                <>
                  <Zap size={18} className="fill-white text-white" />
                  <span>Nova Cotação</span>
                </>
              )}
            </NavLink>
          </div>
          <nav className="p-4 space-y-1.5 overflow-y-auto max-h-[calc(100vh-280px)] styled-scrollbar">
            {mainNavItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-4 py-3 rounded-xl font-bold transition-all ${
                    isActive
                      ? 'text-slate-900 border shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`
                }
                style={({ isActive }) =>
                  isActive
                    ? {
                        backgroundColor: `${accentHex}12`,
                        borderColor: `${accentHex}35`,
                        color: accentHex,
                      }
                    : {}
                }
              >
                {({ isActive }) => (
                  <>
                    <span style={isActive ? { color: accentHex } : {}}>{item.icon}</span>
                    <span className="text-sm font-semibold tracking-wide">{item.name}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* User Card */}
        <div className="p-4 border-t border-slate-200/80 bg-slate-50/90">
          <div className="flex items-center justify-between p-2 rounded-xl">
            <div className="flex items-center space-x-3">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-black text-sm border"
                style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}35`, color: accentHex }}
              >
                {admin?.nome?.charAt(0) || 'A'}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-bold text-slate-900 truncate max-w-[100px]">{admin?.nome || 'Admin'}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">Gestor</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Sair"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main View Area ───────────────────────────────────── */}
      <main className="flex-1 flex flex-col h-full min-h-0 overflow-hidden relative">
        {/* Top Header */}
        <header className="h-14 sm:h-16 md:h-20 px-3 sm:px-4 md:px-8 flex items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 backdrop-blur-xl shrink-0 z-10 relative">
          <div
            className="absolute top-0 left-0 right-0 h-px"
            style={{ background: `linear-gradient(to right, transparent, ${accentHex}40, transparent)` }}
          />
          <div className="flex items-center space-x-2 sm:space-x-3 relative z-10 shrink-0">
            <Logo className="md:hidden" size="sm" />
            <div className="hidden md:flex items-center space-x-4">
              <h2 className="text-xl premium-title uppercase">{associationData?.nome || 'Cote AI'}</h2>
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
              title="Abrir Cote AI Manager"
            >
              <Sparkles size={13} className="animate-pulse shrink-0" />
              <span className="font-extrabold text-[11px] sm:text-xs sm:hidden">Cote AI</span>
              <span className="font-extrabold text-[11px] sm:text-xs hidden sm:inline">Cote AI Manager</span>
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
                <p className="text-sm font-bold text-slate-900">{admin?.nome || 'Admin'}</p>
                <p className="text-xs text-slate-500 truncate max-w-[130px]">{admin?.admin_email}</p>
              </div>
              <div
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black text-xs sm:text-sm border shrink-0"
                style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}35`, color: accentHex }}
              >
                {admin?.nome?.charAt(0) || 'A'}
              </div>
              <button onClick={handleLogout} className="hidden md:flex ml-1 p-1.5 text-slate-400 hover:text-red-600 transition-colors rounded-lg hover:bg-slate-100" title="Sair">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div
          className="flex-1 rounded-2xl overflow-y-auto overflow-x-hidden p-3.5 sm:p-4 md:p-8 bg-transparent styled-scrollbar"
          style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom) + 84px), 92px)' }}
        >
          <Outlet />
        </div>
      </main>

      {/* ── Mobile Bottom Nav ────────────────────────────────── */}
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
            {moreItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={() => setMoreMenuOpen(false)}
                  className="flex items-center space-x-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                  style={isActive ? { color: accentHex } : { color: '#475569' }}
                >
                  {item.icon}
                  <span className="text-sm font-semibold">{item.name}</span>
                </NavLink>
              );
            })}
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
              className="flex flex-col items-center justify-center py-2 px-2 transition-all flex-1"
              style={({ isActive }) => isActive ? { color: accentHex } : { color: '#64748b' }}
            >
              {item.icon}
              <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">{item.name}</span>
            </NavLink>
          ))}

          {/* CENTER: FAB */}
          <div className="flex flex-col items-center justify-end pb-1 flex-1" style={{ marginTop: '-14px' }}>
            <NavLink
              to="/quote/new"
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

          {/* RIGHT: Equipe */}
          {bottomRight.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className="flex flex-col items-center justify-center py-2 px-2 transition-all flex-1"
              style={({ isActive }) => isActive ? { color: accentHex } : { color: '#64748b' }}
            >
              {item.icon}
              <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">{item.name}</span>
            </NavLink>
          ))}

          {/* More */}
          <button
            onClick={() => setMoreMenuOpen((v) => !v)}
            className="flex flex-col items-center justify-center py-2 px-2 transition-all flex-1"
            style={{
              color: moreMenuOpen || moreItems.some((i) => location.pathname === i.path)
                ? accentHex
                : '#64748b',
            }}
          >
            <MoreHorizontal size={22} />
            <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">Mais</span>
          </button>
        </div>
      </nav>

      {/* Assistente Flutuante Cote AI Manager */}
      <CoteAiAssistantModal
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        context={{
          role: 'manager',
          associationId: associationData?.id || '',
        }}
        accentHex={accentHex}
      />
      </div>
    </div>
  );
};

export default AdminLayout;
