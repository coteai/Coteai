import React, { Suspense, useEffect, useState, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  FileText, Zap, RefreshCw, Search, Loader2,
  LayoutGrid, ListFilter, ChevronRight, Calendar, Share2, ClipboardCheck
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/supabasePagination';
import { useConsultorAuth } from '../../contexts/ConsultorAuthContext';
import { useAssociation } from '../../contexts/AssociationContext';
import { getThemeConfig } from '../../utils/themePresets';
import { useNavigate } from 'react-router-dom';
import {
  COMMERCIAL_STATUSES,
  normalizeCommercialStatus,
  calculateCrmMetrics,
} from '../../utils/crmStatus';
import {
  PERIOD_OPTIONS,
  getDateRangeForPreset,
  filterByDateRange,
  toLocalDateInputValue,
  type PeriodPreset,
} from '../../utils/datePeriods';
import { CrmPipeline } from '../../components/crm/CrmPipeline';
import { QuoteObservationsModal } from '../../components/crm/QuoteObservationsModal';
import { ProposalShareModal } from '../../components/quotes/ProposalShareModal';
import { fetchInspectionsMapByAssociation } from '../../services/inspectionService';

const InspectionDossierModal = React.lazy(() =>
  import('../../components/inspections/InspectionDossierModal').then((m) => ({ default: m.InspectionDossierModal }))
);
import { INSPECTION_STATUS_CONFIG, normalizeInspectionStatus, type InspectionRecord } from '../../types/inspection';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(val || 0);

const ConsultorVendas = () => {
  const { consultor } = useConsultorAuth();
  const { associationData } = useAssociation();
  const navigate = useNavigate();

  const [quotes, setQuotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('tudo');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return toLocalDateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toLocalDateInputValue(new Date()));
  const [viewMode, setViewMode] = useState<'table' | 'pipeline'>('table');
  const [selectedQuote, setSelectedQuote] = useState<any | null>(null);
  const [shareQuote, setShareQuote] = useState<any | null>(null);
  const [inspectionQuote, setInspectionQuote] = useState<any | null>(null);
  const [inspectionsMap, setInspectionsMap] = useState<Record<string, InspectionRecord>>({});
  const [visibleCount, setVisibleCount] = useState<number>(25);

  const theme = getThemeConfig(consultor?.tema_cor || 'emerald');
  const accentHex = theme.colors.glowHex;

  const fetchQuotes = useCallback(async () => {
    if (!consultor?.id || !associationData?.id) return;
    setLoading(true);

    try {
      // Otimização de Performance: campos necessários leves
      const selectFields = 'id, created_at, updated_at, status, mensalidade, plano_selecionado, cliente_nome, cliente_whatsapp, placa, modelo, valor_fipe, consultant_id, observacoes';
      
      let { data, error } = await fetchAllRows<any>((from, to) =>
        supabase
          .from('quotes')
          .select(selectFields)
          .eq('consultant_id', consultor.id)
          .eq('association_id', associationData.id)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      );

      if (error && (error.code === '42703' || error.code === 'PGRST204' || String(error.message || '').includes('does not exist') || String(error.message || '').includes('Could not find'))) {
        const minimalFields = 'id, created_at, status, mensalidade, plano_selecionado, cliente_nome, cliente_whatsapp, placa, modelo, valor_fipe, consultant_id';
        const retry = await fetchAllRows<any>((from, to) =>
          supabase
            .from('quotes')
            .select(minimalFields)
            .eq('consultant_id', consultor.id)
            .eq('association_id', associationData.id)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)
        );
        data = retry.data;
        error = retry.error;
      }

      if (!error && data) {
        setQuotes(data);
      }

      const inspMap = await fetchInspectionsMapByAssociation(associationData.id);
      setInspectionsMap(inspMap);
    } catch (err) {
      console.error('Erro ao buscar vendas do consultor:', err);
    } finally {
      setLoading(false);
    }
  }, [consultor?.id, associationData?.id]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  // Resetar paginação ao filtrar ou buscar
  useEffect(() => {
    setVisibleCount(25);
  }, [search, filterStatus, periodPreset, customStart, customEnd]);

  const handleQuoteUpdated = (updatedQuote: any) => {
    setQuotes((prev) =>
      prev.map((q) => (q.id === updatedQuote.id ? { ...q, ...updatedQuote } : q))
    );
  };

  const dateRange = useMemo(
    () => getDateRangeForPreset(periodPreset, customStart, customEnd),
    [periodPreset, customStart, customEnd]
  );

  const periodQuotes = useMemo(
    () => filterByDateRange(quotes, dateRange),
    [quotes, dateRange]
  );

  const periodMetrics = useMemo(
    () => calculateCrmMetrics(periodQuotes),
    [periodQuotes]
  );

  const filtered = periodQuotes.filter((q) => {
    const s = normalizeCommercialStatus(q.status);
    const matchesStatus = filterStatus === 'all' || s === filterStatus;
    const term = search.toLowerCase();
    const matchesSearch =
      (q.cliente_nome || '').toLowerCase().includes(term) ||
      (q.placa || '').toLowerCase().includes(term) ||
      (q.modelo || '').toLowerCase().includes(term) ||
      (q.id || '').toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  const paginatedList = filtered.slice(0, visibleCount);

  const getStatusBadge = (status: string) => {
    const s = normalizeCommercialStatus(status);
    const cfg = COMMERCIAL_STATUSES[s];
    return (
      <span
        className={`inline-flex items-center text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.borderColor}`}
      >
        <span className="w-1.5 h-1.5 rounded-full mr-1.5" style={{ backgroundColor: cfg.dotColor }} />
        {cfg.shortLabel}
      </span>
    );
  };

  const tabs: { label: string; value: string; count?: number }[] = [
    { label: 'Todas', value: 'all', count: periodQuotes.length },
    { label: 'Novas', value: 'nova', count: periodQuotes.filter((q) => normalizeCommercialStatus(q.status) === 'nova').length },
    { label: 'Negociação', value: 'negociacao', count: periodQuotes.filter((q) => normalizeCommercialStatus(q.status) === 'negociacao').length },
    { label: 'Propostas Env.', value: 'proposta_enviada', count: periodQuotes.filter((q) => normalizeCommercialStatus(q.status) === 'proposta_enviada').length },
    { label: 'Convertidas', value: 'convertida', count: periodQuotes.filter((q) => normalizeCommercialStatus(q.status) === 'convertida').length },
    { label: 'Não Convertidas', value: 'nao_convertida', count: periodQuotes.filter((q) => normalizeCommercialStatus(q.status) === 'nao_convertida').length },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: accentHex }}>
            CRM & Pipeline
          </p>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-tight">
            Minhas Vendas & Cotações
          </h1>
          <p className="text-slate-600 text-xs sm:text-sm">
            Histórico completo e gestão dos estágios comerciais das suas cotações.
          </p>
        </div>

        <div className="flex items-center space-x-2.5 shrink-0">
          {/* Alternador Lista / Pipeline */}
          <div className="flex items-center bg-slate-100/90 border border-slate-200 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                viewMode === 'table'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Visualizar em Lista"
            >
              <ListFilter size={15} />
              <span className="hidden sm:inline">Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pipeline')}
              className={`p-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                viewMode === 'pipeline'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Visualizar em Pipeline"
            >
              <LayoutGrid size={15} />
              <span className="hidden sm:inline">Pipeline</span>
            </button>
          </div>

          <button
            onClick={fetchQuotes}
            className="p-2.5 bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-all"
            title="Recarregar"
          >
            <RefreshCw size={16} />
          </button>

          <button
            onClick={() => navigate('/consultor/cotacao')}
            className="flex items-center space-x-2 py-2.5 px-4 rounded-xl font-black text-xs text-white uppercase tracking-wide transition-all hover:brightness-110 active:scale-95 shadow-lg"
            style={{ backgroundColor: accentHex }}
          >
            <Zap size={14} className="fill-white" />
            <span>Nova Cotação</span>
          </button>
        </div>
      </div>

      {/* Resumo Rápido do Período */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="glass-card p-3 rounded-xl border border-slate-200 bg-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-600">Cotações</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{periodMetrics.total}</p>
          <p className="text-[10px] text-slate-500 font-mono truncate">{dateRange.label}</p>
        </div>
        <div className="glass-card p-3 rounded-xl border border-slate-200 bg-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Em Aberto</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{periodMetrics.pendentes_total}</p>
          <p className="text-[10px] text-slate-500 font-mono">Novas / Negoc. / Prop.</p>
        </div>
        <div className="glass-card p-3 rounded-xl border border-slate-200 bg-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Convertidas</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{periodMetrics.convertidas}</p>
          <p className="text-[10px] text-emerald-600 font-bold">{formatCurrency(periodMetrics.valor_total_convertidas)}/mês</p>
        </div>
        <div className="glass-card p-3 rounded-xl border border-slate-200 bg-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">Conversão</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{periodMetrics.taxa_conversao}%</p>
          <p className="text-[10px] text-slate-500 font-mono">Ticket: {formatCurrency(periodMetrics.valor_medio_propostas)}</p>
        </div>
        <div className="glass-card p-3 rounded-xl border border-slate-200 bg-white col-span-2 sm:col-span-1">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-600">Período</p>
          <div className="flex items-center gap-1.5 mt-1">
            <Calendar size={13} className="text-slate-600 shrink-0" />
            <select
              value={periodPreset}
              onChange={(e) => setPeriodPreset(e.target.value as PeriodPreset)}
              className="w-full bg-slate-100/90 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900 focus:outline-none cursor-pointer"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {periodPreset === 'personalizado' && (
        <div className="glass-card p-3 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center gap-3 text-xs">
          <span className="text-slate-600 font-bold uppercase tracking-wider text-[11px]">Intervalo:</span>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 text-xs"
            />
            <span className="text-slate-500">até</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 text-xs"
            />
          </div>
        </div>
      )}

      {/* Visualização Pipeline vs Lista */}
      {viewMode === 'pipeline' ? (
        <CrmPipeline
          quotes={periodQuotes}
          onQuoteUpdated={handleQuoteUpdated}
          accentHex={accentHex}
        />
      ) : (
        <div className="space-y-4">
          {/* Barra de Filtros e Busca */}
          <div className="glass-card p-3 sm:p-4 rounded-2xl flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between border border-slate-200">
            {/* Campo de Busca */}
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente, placa, modelo, código..."
                className="w-full bg-slate-100/90 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-slate-900 placeholder:text-slate-600 text-xs sm:text-sm focus:outline-none focus:border-slate-300 transition-all font-medium"
              />
            </div>

            {/* Abas de Status Comercial */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 styled-scrollbar">
              {tabs.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setFilterStatus(t.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    filterStatus === t.value
                      ? 'bg-slate-100 text-slate-900 border border-slate-300'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="text-[10px] opacity-70 font-mono">({t.count})</span>
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 size={36} className="animate-spin text-slate-500" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="glass-panel p-12 text-center rounded-2xl border border-slate-200">
              <FileText size={40} className="text-slate-400 mx-auto mb-3" />
              <p className="text-slate-600 font-bold text-sm mb-1">
                {quotes.length === 0
                  ? 'Nenhuma cotação gerada ainda.'
                  : 'Nenhuma cotação encontrada com este filtro.'}
              </p>
              {quotes.length === 0 && (
                <button
                  onClick={() => navigate('/consultor/cotacao')}
                  className="mt-3 text-xs font-bold uppercase tracking-wider"
                  style={{ color: accentHex }}
                >
                  Gerar primeira cotação →
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* ======================================================== */}
              {/* 1. VISÃO MOBILE EM CARDS (ZERO SCROLL LATERAL, 100% VISÍVEL) */}
              {/* ======================================================== */}
              <div className="block md:hidden space-y-2.5">
                {paginatedList.map((quote) => (
                  <div
                    key={quote.id}
                    onClick={() => setSelectedQuote(quote)}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white active:bg-slate-50/80 transition-all flex flex-col gap-2.5 shadow-sm"
                  >
                    {/* Top: Cliente + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 text-sm truncate">
                          {quote.cliente_nome || 'Cliente não informado'}
                        </p>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                          #{quote.id.substring(0, 8).toUpperCase()}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {getStatusBadge(quote.status)}
                      </div>
                    </div>

                    {/* Meio: Placa + Modelo */}
                    <div className="flex items-center gap-2 text-xs">
                      {quote.placa ? (
                        <span className="font-mono bg-blue-50 text-blue-600 px-2 py-0.5 rounded font-black border border-blue-200 text-[11px] shrink-0">
                          {quote.placa}
                        </span>
                      ) : (
                        <span className="font-mono bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded text-[10px] shrink-0">
                          S/ PLACA
                        </span>
                      )}
                      <span className="text-slate-800 font-medium truncate">
                        {quote.modelo || 'Veículo não informado'}
                      </span>
                    </div>

                    {/* Rodapé: Valor + Data/Hora + Recompartilhar */}
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-black text-emerald-600 text-sm">
                          {formatCurrency(quote.mensalidade)}
                          <span className="text-[10px] text-slate-500 font-normal">/mês</span>
                        </span>
                        <span className="text-[10px] text-slate-600 block truncate max-w-[140px]">
                          {quote.plano_selecionado || 'Cotação'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectionQuote(quote);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 flex items-center gap-1 transition-all active:scale-95"
                        >
                          <ClipboardCheck size={12} />
                          <span>Vistoria</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareQuote(quote);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border flex items-center gap-1 transition-all active:scale-95"
                          style={{
                            backgroundColor: `${accentHex}15`,
                            borderColor: `${accentHex}40`,
                            color: accentHex,
                          }}
                        >
                          <Share2 size={12} />
                          <span>Proposta</span>
                        </button>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-600 font-mono block">
                            {new Date(quote.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                          </span>
                          <span className="text-[10px] font-bold text-slate-600 block">
                            CRM →
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ======================================================== */}
              {/* 2. VISÃO DESKTOP EM TABELA (SOMENTE PARA TELAS LARGAS) */}
              {/* ======================================================== */}
              <div className="hidden md:block glass-panel rounded-2xl overflow-hidden border border-slate-200 bg-white">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="p-3.5 text-[11px] font-black text-slate-500 uppercase tracking-widest">
                        Cotação
                      </th>
                      <th className="p-3.5 text-[11px] font-black text-slate-500 uppercase tracking-widest">
                        Cliente / Veículo
                      </th>
                      <th className="p-3.5 text-[11px] font-black text-slate-500 uppercase tracking-widest">
                        Plano & Proposta
                      </th>
                      <th className="p-3.5 text-[11px] font-black text-slate-500 uppercase tracking-widest text-right">
                        Status Comercial
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedList.map((quote, idx) => (
                      <motion.tr
                        key={quote.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                        onClick={() => setSelectedQuote(quote)}
                        className="border-b border-slate-200 hover:bg-slate-100/80 transition-colors cursor-pointer group"
                      >
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900 flex items-center text-xs">
                            <FileText size={14} className="text-slate-400 mr-1.5" />
                            #{quote.id.substring(0, 8).toUpperCase()}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {new Date(quote.created_at).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>

                        <td className="p-3.5">
                          <div className="font-bold text-slate-900 text-xs">
                            {quote.cliente_nome || 'Cliente não informado'}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5 truncate max-w-xs">
                            {quote.placa && (
                              <span className="font-mono bg-slate-50 px-1 py-0.2 rounded border border-slate-200 text-slate-700 font-bold mr-1.5">
                                {quote.placa}
                              </span>
                            )}
                            <span>{quote.modelo}</span>
                          </div>
                        </td>

                        <td className="p-3.5">
                          <div className="font-black text-emerald-600 text-xs">
                            {formatCurrency(quote.mensalidade)}
                            <span className="text-[10px] text-slate-500 font-normal">/mês</span>
                          </div>
                          <div className="text-[10px] text-slate-600 truncate max-w-[180px]">
                            {quote.plano_selecionado || 'Cotação'}
                          </div>
                        </td>

                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {inspectionsMap[quote.id] && (() => {
                              const ist = normalizeInspectionStatus(inspectionsMap[quote.id].status);
                              const icfg = INSPECTION_STATUS_CONFIG[ist];
                              return (
                                <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-md border ${icfg.badgeBg} ${icfg.badgeText} ${icfg.borderColor}`}>
                                  {icfg.shortLabel}
                                </span>
                              );
                            })()}
                            {getStatusBadge(quote.status)}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectionQuote(quote);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 flex items-center gap-1 transition-all active:scale-95"
                              title="Vistoria Prévia & Ficha de Cadastro"
                            >
                              <ClipboardCheck size={12} />
                              <span>Vistoria</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShareQuote(quote);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border flex items-center gap-1 transition-all hover:brightness-110 active:scale-95"
                              style={{
                                backgroundColor: `${accentHex}15`,
                                borderColor: `${accentHex}40`,
                                color: accentHex,
                              }}
                              title="Visualizar e Recompartilhar Proposta Salva"
                            >
                              <Share2 size={12} />
                              <span>Compartilhar</span>
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Botão de Paginação Progressiva (Carregar Mais) */}
              {filtered.length > visibleCount && (
                <div className="flex flex-col items-center justify-center pt-3 pb-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 25)}
                    className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-slate-100 hover:bg-slate-200/70 text-slate-900 border border-slate-300 transition-all active:scale-95 shadow-md flex items-center gap-2"
                  >
                    <span>Carregar mais cotações</span>
                    <ChevronRight size={14} />
                  </button>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Exibindo {paginatedList.length} de {filtered.length} cotações
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal de Detalhes & Observações */}
      {selectedQuote && (
        <QuoteObservationsModal
          quote={selectedQuote}
          isOpen={!!selectedQuote}
          onClose={() => setSelectedQuote(null)}
          onUpdated={(updated) => {
            handleQuoteUpdated(updated);
            setSelectedQuote(null);
          }}
          accentHex={accentHex}
        />
      )}

      {/* Modal de Visualização e Recompartilhamento da Proposta */}
      {shareQuote && (
        <ProposalShareModal
          quote={shareQuote}
          isOpen={!!shareQuote}
          onClose={() => setShareQuote(null)}
          onQuoteUpdated={handleQuoteUpdated}
          onOpenCrmEdit={(q) => {
            setShareQuote(null);
            setSelectedQuote(q);
          }}
          accentHex={accentHex}
        />
      )}

      {/* Modal de Vistoria Prévia & Ficha de Cadastro */}
      {inspectionQuote && (
        <Suspense fallback={null}>
          <InspectionDossierModal
            quote={inspectionQuote}
            isOpen={!!inspectionQuote}
            onClose={() => setInspectionQuote(null)}
            actorRole="consultor"
            onInspectionChanged={(insp) =>
              setInspectionsMap((prev) => ({ ...prev, [insp.quote_id]: insp }))
            }
            onQuoteUpdated={handleQuoteUpdated}
            accentHex={accentHex}
          />
        </Suspense>
      )}
    </div>
  );
};

export default ConsultorVendas;
