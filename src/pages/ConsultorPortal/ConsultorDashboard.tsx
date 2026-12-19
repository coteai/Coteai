import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp, FileText, CheckCircle2, DollarSign, Clock, Zap, RefreshCw,
  Loader2, Send, XCircle, Sparkles, AlertTriangle, ArrowUpRight, ChevronRight,
  Calendar, Share2, BarChart3
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/supabasePagination';
import { useConsultorAuth } from '../../contexts/ConsultorAuthContext';
import { useAssociation } from '../../contexts/AssociationContext';
import { getThemeConfig } from '../../utils/themePresets';
import { useNavigate } from 'react-router-dom';
import type { CrmMetrics, CommercialStatus } from '../../utils/crmStatus';
import {
  calculateCrmMetrics,
  COMMERCIAL_STATUSES,
  normalizeCommercialStatus,
} from '../../utils/crmStatus';
import { DailyClosingSection } from '../../components/crm/DailyClosingSection';
import { PendingQuotesSection } from '../../components/crm/PendingQuotesSection';
import { CrmPipeline } from '../../components/crm/CrmPipeline';
import { QuoteObservationsModal } from '../../components/crm/QuoteObservationsModal';
import { ProposalShareModal } from '../../components/quotes/ProposalShareModal';
import {
  PERIOD_OPTIONS,
  getDateRangeForPreset,
  filterByDateRange,
  toLocalDateInputValue,
  type PeriodPreset,
} from '../../utils/datePeriods';
// CoteAiAssistantModal hosted in ConsultorLayout

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(val || 0);

interface MetricCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  accentColor: string;
  delay?: number;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  sub,
  icon: Icon,
  accentColor,
  delay = 0,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.3 }}
    className="glass-card p-4 rounded-2xl border border-slate-200 bg-white relative overflow-hidden group hover:border-slate-300 transition-all"
  >
    <div
      className="absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl pointer-events-none opacity-10 group-hover:opacity-25 transition-opacity"
      style={{ backgroundColor: accentColor }}
    />
    <div className="flex items-center justify-between mb-3 relative z-10">
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">
        {title}
      </span>
      <div
        className="p-1.5 rounded-lg border"
        style={{
          backgroundColor: `${accentColor}15`,
          borderColor: `${accentColor}30`,
          color: accentColor,
        }}
      >
        <Icon size={14} />
      </div>
    </div>
    <div className="relative z-10">
      <h3 className="text-2xl font-black text-slate-900 tracking-tight">{value}</h3>
      {sub && <p className="text-[11px] text-slate-500 font-medium mt-0.5">{sub}</p>}
    </div>
  </motion.div>
);

const ConsultorDashboard = () => {
  const { consultor } = useConsultorAuth();
  const { associationData } = useAssociation();
  const navigate = useNavigate();

  const [quotes, setQuotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedQuote, setSelectedQuote] = useState<any | null>(null);
  const [shareQuote, setShareQuote] = useState<any | null>(null);
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('tudo');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toLocalDateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toLocalDateInputValue(new Date()));

  const [activeTab, setActiveTab] = useState<'pipeline' | 'fechamento' | 'pendentes'>('pipeline');

  const theme = getThemeConfig(consultor?.tema_cor || 'emerald');
  const accentHex = theme.colors.glowHex;

  const fetchQuotes = useCallback(async () => {
    if (!consultor?.id || !associationData?.id) return;
    setLoading(true);

    try {
      // Isolamento estrito: busca apenas cotacoes deste consultor nesta associacao
      const { data, error } = await fetchAllRows((from, to) =>
        supabase
          .from('quotes')
          .select('*')
          .eq('consultant_id', consultor.id)
          .eq('association_id', associationData.id)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      );

      if (!error && data) {
        setQuotes(data);
      }
    } catch (err) {
      console.error('Erro ao buscar cotações do consultor:', err);
    } finally {
      setLoading(false);
    }
  }, [consultor?.id, associationData?.id]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  // Atualização local de cotação sem precisar de reload completo
  const handleQuoteUpdated = (updatedQuote: any) => {
    setQuotes((prev) =>
      prev.map((q) => (q.id === updatedQuote.id ? { ...q, ...updatedQuote } : q))
    );
  };

  // Filtragem por período + Métricas comerciais reais calculadas diretamente sobre as cotações do consultor
  const dateRange = useMemo(
    () => getDateRangeForPreset(periodPreset, customStart, customEnd),
    [periodPreset, customStart, customEnd]
  );

  const periodQuotes = useMemo(
    () => filterByDateRange(quotes, dateRange),
    [quotes, dateRange]
  );

  const metrics: CrmMetrics = useMemo(
    () => calculateCrmMetrics(periodQuotes),
    [periodQuotes]
  );

  const chartData = useMemo(() => {
    const map: Record<string, { label: string; sortKey: string; cotacoes: number; vendas: number }> = {};
    periodQuotes.forEach((q) => {
      if (!q.created_at) return;
      const d = new Date(q.created_at);
      if (Number.isNaN(d.getTime())) return;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!map[sortKey]) {
        map[sortKey] = { label, sortKey, cotacoes: 0, vendas: 0 };
      }
      map[sortKey].cotacoes += 1;
      if (normalizeCommercialStatus(q.status) === 'convertida') {
        map[sortKey].vendas += 1;
      }
    });
    return Object.values(map)
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-14);
  }, [periodQuotes]);

  const getStatusBadge = (status: string) => {
    const s = normalizeCommercialStatus(status);
    const cfg = COMMERCIAL_STATUSES[s];
    return (
      <span
        className={`inline-flex items-center text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.borderColor}`}
      >
        <span
          className="w-1.5 h-1.5 rounded-full mr-1.5"
          style={{ backgroundColor: cfg.dotColor }}
        />
        {cfg.shortLabel}
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header do Consultor */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center space-x-2 mb-1">
            <span
              className="text-xs font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md border"
              style={{
                color: accentHex,
                borderColor: `${accentHex}30`,
                backgroundColor: `${accentHex}10`,
              }}
            >
              Portal Comercial
            </span>
            <span className="text-slate-400 text-xs">•</span>
            <span className="text-slate-500 text-xs font-mono">
              {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight uppercase">
            Olá, {consultor?.nome ? consultor.nome.split(' ')[0] : 'Consultor'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Acompanhe seu funil comercial, cotações pendentes e fechamento diário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800">
            <Calendar size={13} className="text-slate-600 shrink-0" />
            <select
              value={periodPreset}
              onChange={(e) => setPeriodPreset(e.target.value as PeriodPreset)}
              className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer pr-1"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-white text-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={fetchQuotes}
            disabled={loading}
            className="p-2.5 bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-all active:scale-95 disabled:opacity-50"
            title="Atualizar dados"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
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

      {periodPreset === 'personalizado' && (
        <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-xl bg-slate-50/80 border border-slate-200 text-xs">
          <span className="text-slate-600 font-bold uppercase text-[10px]">Período Personalizado:</span>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 outline-none"
          />
          <span className="text-slate-500">até</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 outline-none"
          />
          <span className="text-[11px] text-slate-600 ml-auto font-mono">{dateRange.label}</span>
        </div>
      )}

            

      {/* Grid de Resumo Comercial (Métricas Reais) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <MetricCard
          title="Total Cotações"
          value={metrics.total}
          sub="No histórico"
          icon={FileText}
          accentColor="#94a3b8"
          delay={0.05}
        />
        <MetricCard
          title="Novas"
          value={metrics.novas}
          sub="Aguardando contato"
          icon={Sparkles}
          accentColor="#3b82f6"
          delay={0.1}
        />
        <MetricCard
          title="Em Negociação"
          value={metrics.negociacoes}
          sub="Em tratativas"
          icon={Clock}
          accentColor="#f59e0b"
          delay={0.15}
        />
        <MetricCard
          title="Propostas Env."
          value={metrics.propostas_enviadas}
          sub="Em decisão"
          icon={Send}
          accentColor="#6366f1"
          delay={0.2}
        />
        <MetricCard
          title="Convertidas"
          value={metrics.convertidas}
          sub="Vendas fechadas"
          icon={CheckCircle2}
          accentColor="#10b981"
          delay={0.25}
        />
        <MetricCard
          title="Não Convert."
          value={metrics.nao_convertidas}
          sub="Sem fechamento"
          icon={XCircle}
          accentColor="#f43f5e"
          delay={0.3}
        />
        <MetricCard
          title="Taxa Conversão"
          value={`${metrics.taxa_conversao}%`}
          sub={`Ticket médio: ${formatCurrency(metrics.valor_medio_propostas)}`}
          icon={TrendingUp}
          accentColor={accentHex}
          delay={0.35}
        />
      </div>

      {/* Navegação entre Áreas Principais do CRM */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('pipeline')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
            activeTab === 'pipeline'
              ? 'bg-slate-100 text-slate-900 border border-slate-300 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
          }`}
        >
          <Sparkles size={14} style={{ color: accentHex }} />
          <span>Pipeline Comercial</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('fechamento')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 relative ${
            activeTab === 'fechamento'
              ? 'bg-slate-100 text-slate-900 border border-slate-300 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
          }`}
        >
          <Clock size={14} className="text-amber-600" />
          <span>Fechamento do Dia</span>
          {metrics.pendentes_total > 0 && (
            <span className="w-5 h-5 rounded-full bg-amber-50 text-amber-600 border border-amber-200 text-[10px] font-black flex items-center justify-center">
              {metrics.pendentes_total}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pendentes')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 relative ${
            activeTab === 'pendentes'
              ? 'bg-slate-100 text-slate-900 border border-slate-300 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
          }`}
        >
          <AlertTriangle size={14} className={metrics.sem_atualizacao_48h > 0 ? 'text-rose-600' : 'text-slate-600'} />
          <span>Cotações Pendentes</span>
          {metrics.sem_atualizacao_48h > 0 && (
            <span className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-black flex items-center justify-center animate-pulse">
              {metrics.sem_atualizacao_48h}
            </span>
          )}
        </button>
      </div>

      {/* Conteúdo Dinâmico por Aba */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={36} className="animate-spin text-slate-500" />
        </div>
      ) : (
        <>
          {/* Aba 1: Pipeline Comercial */}
          {activeTab === 'pipeline' && (
            <div className="space-y-6">
              {/* Alerta inteligente se houver cotações sem atualização */}
              {metrics.sem_atualizacao_48h > 0 && (
                <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                    <span className="text-rose-700 font-semibold">
                      Você possui <strong>{metrics.sem_atualizacao_48h} cotações sem atualização há mais de 48 horas</strong>.
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveTab('fechamento')}
                    className="px-3 py-1 bg-rose-50 text-rose-700 hover:bg-rose-500 hover:text-white font-black uppercase text-[10px] tracking-wider rounded-lg border border-rose-200 transition-all shrink-0"
                  >
                    Fazer Fechamento Rápido →
                  </button>
                </div>
              )}

              <CrmPipeline
                quotes={periodQuotes}
                onQuoteUpdated={handleQuoteUpdated}
                accentHex={accentHex}
              />
            </div>
          )}

          {/* Gráfico de Produção do Consultor */}
          {chartData.length > 0 && (
            <div className="glass-card p-4 sm:p-6 rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} style={{ color: accentHex }} />
                  <div>
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      Sua Produção no Período
                    </h3>
                    <p className="text-xs text-slate-500">{dateRange.label} • Cotações emitidas vs vendas</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="flex items-center gap-1.5 text-slate-700 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    Cotações ({metrics.total})
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-600 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    Vendas ({metrics.convertidas})
                  </span>
                </div>
              </div>

              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="consultorGradQuotes" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="consultorGradSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e2e8f0',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#0f172a',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cotacoes"
                      name="Cotações"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#consultorGradQuotes)"
                    />
                    <Area
                      type="monotone"
                      dataKey="vendas"
                      name="Vendas"
                      stroke="#10b981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#consultorGradSales)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Aba 2: Fechamento do Dia */}
          {activeTab === 'fechamento' && (
            <DailyClosingSection
              quotes={quotes}
              onQuoteUpdated={handleQuoteUpdated}
              accentHex={accentHex}
            />
          )}

          {/* Aba 3: Cotações Pendentes */}
          {activeTab === 'pendentes' && (
            <PendingQuotesSection
              quotes={quotes}
              onOpenDetails={(q) => setSelectedQuote(q)}
              accentHex={accentHex}
            />
          )}

          {/* Histórico Recente das Cotações */}
          <div className="glass-card p-4 sm:p-6 rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Histórico Recente
                </h3>
                <p className="text-xs text-slate-500">Últimas cotações emitidas por você</p>
              </div>
              <button
                onClick={() => navigate('/consultor/vendas')}
                className="text-xs font-bold uppercase tracking-wider flex items-center gap-1 hover:opacity-80 transition-opacity"
                style={{ color: accentHex }}
              >
                Ver todas no CRM <ChevronRight size={14} />
              </button>
            </div>

            <div className="space-y-2">
              {periodQuotes.slice(0, 6).length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  Nenhuma cotação encontrada no período selecionado.{' '}
                  <button
                    onClick={() => navigate('/consultor/cotacao')}
                    className="underline font-bold"
                    style={{ color: accentHex }}
                  >
                    Gerar nova cotação
                  </button>
                </div>
              ) : (
                periodQuotes.slice(0, 6).map((q) => (
                  <div
                    key={q.id}
                    onClick={() => setSelectedQuote(q)}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-200 hover:bg-slate-100/80 transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 text-xs truncate">
                          {q.cliente_nome || 'Cliente não informado'}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          #{q.id.substring(0, 6).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-600">
                        {q.placa && (
                          <span className="font-mono text-slate-700 font-bold">{q.placa}</span>
                        )}
                        <span className="truncate">{q.modelo}</span>
                        <span className="text-slate-400">•</span>
                        <span className="font-bold text-emerald-600">{formatCurrency(q.mensalidade)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">
                        {new Date(q.created_at).toLocaleDateString('pt-BR')}
                      </span>
                      {getStatusBadge(q.status)}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShareQuote(q);
                        }}
                        title="Recompartilhar Proposta (WhatsApp / PDF)"
                        className="p-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 border border-slate-200 transition-colors"
                      >
                        <Share2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Modal de Recompartilhamento de Proposta Salva */}
      {shareQuote && (
        <ProposalShareModal
          quote={shareQuote}
          isOpen={!!shareQuote}
          onClose={() => setShareQuote(null)}
          onQuoteUpdated={handleQuoteUpdated}
          onOpenCrmEdit={() => {
            const q = shareQuote;
            setShareQuote(null);
            setSelectedQuote(q);
          }}
          accentHex={accentHex}
        />
      )}

            {/* CoteAiAssistantModal is hosted globally in ConsultorLayout */}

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
    </div>
  );
};

export default ConsultorDashboard;




