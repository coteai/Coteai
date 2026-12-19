import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award, BarChart3, Calendar, CheckCircle2, ChevronRight, Clock, DollarSign,
  Download, Eye, FileText, Filter, Loader2, RefreshCw, Search, Share2,
  TrendingUp, Trophy, Users, AlertTriangle, X, Car, Bike, Truck
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/supabasePagination';
import { useAssociation } from '../../contexts/AssociationContext';
import {
  COMMERCIAL_STATUSES,
  normalizeCommercialStatus,
  updateQuoteCommercialStatus,
  getTimeSinceLastUpdate,
} from '../../utils/crmStatus';
import {
  PERIOD_OPTIONS,
  getDateRangeForPreset,
  filterByDateRange,
  toLocalDateInputValue,
  type PeriodPreset,
} from '../../utils/datePeriods';
import { QuoteObservationsModal } from '../../components/crm/QuoteObservationsModal';
import { ProposalShareModal } from '../../components/quotes/ProposalShareModal';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(val || 0);

type ChartMetricMode = 'volume' | 'conversao' | 'receita';
type SortField = 'convertidas' | 'total' | 'taxaConversao' | 'valorConvertido' | 'pendentes';

interface ConsultantRow {
  id: string;
  nome: string;
  ativo: boolean;
  total: number;
  novas: number;
  negociacao: number;
  proposta_enviada: number;
  convertidas: number;
  nao_convertidas: number;
  emAberto: number;
  pendentes48h: number;
  taxaConversao: number;
  valorCotado: number;
  valorConvertido: number;
  ticketMedio: number;
}

const CommercialRanking: React.FC = () => {
  const { associationData, theme } = useAssociation();
  const associationId = associationData?.id;
  const accentHex = theme?.colors?.glowHex || '#3B82F6';

  const [loading, setLoading] = useState(true);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [consultants, setConsultants] = useState<any[]>([]);

  // Filtros
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('tudo');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return toLocalDateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toLocalDateInputValue(new Date()));
  const [vehicleFilter, setVehicleFilter] = useState<'all' | 'carro' | 'moto' | 'caminhao'>('all');
  const [searchConsultant, setSearchConsultant] = useState('');
  const [includeDirect, setIncludeDirect] = useState(false);

  // Gráficos & Ordenação
  const [chartMode, setChartMode] = useState<ChartMetricMode>('volume');
  const [sortBy, setSortBy] = useState<SortField>('convertidas');

  // Drill-down do Consultor
  const [selectedConsultantId, setSelectedConsultantId] = useState<string | null>(null);
  const [drillSearch, setDrillSearch] = useState('');
  const [drillStatus, setDrillStatus] = useState<string>('all');
  const [drillVisibleCount, setDrillVisibleCount] = useState<number>(20);
  const drillSectionRef = useRef<HTMLDivElement>(null);

  // Modais
  const [selectedQuote, setSelectedQuote] = useState<any | null>(null);
  const [shareQuote, setShareQuote] = useState<any | null>(null);

  const fetchData = useCallback(async () => {
    if (!associationId) return;
    setLoading(true);
    try {
      const selectFields =
        'id, created_at, updated_at, converted_at, status, mensalidade, plano_selecionado, cliente_nome, cliente_whatsapp, placa, modelo, valor_fipe, consultant_id, observacoes, consultants(id, nome), vehicle_categories(tipo_veiculo)';

      let { data: qData, error: qError } = await fetchAllRows<any>((from, to) =>
        supabase
          .from('quotes')
          .select(selectFields)
          .eq('association_id', associationId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      );

      if (
        qError &&
        (qError.code === '42703' ||
          qError.code === 'PGRST204' ||
          String(qError.message || '').includes('does not exist') ||
          String(qError.message || '').includes('Could not find'))
      ) {
        const minimalFields =
          'id, created_at, status, mensalidade, plano_selecionado, cliente_nome, cliente_whatsapp, placa, modelo, valor_fipe, consultant_id, consultants(id, nome), vehicle_categories(tipo_veiculo)';
        const retry = await fetchAllRows<any>((from, to) =>
          supabase
            .from('quotes')
            .select(minimalFields)
            .eq('association_id', associationId)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)
        );
        qData = retry.data as any;
        qError = retry.error;
      }

      const { data: cData } = await supabase
        .from('consultants')
        .select('id, nome, ativo, email, whatsapp')
        .eq('association_id', associationId)
        .order('nome');

      if (!qError && qData) setQuotes(qData);
      if (cData) setConsultants(cData);
    } catch (err) {
      console.error('Erro ao carregar ranking comercial:', err);
    } finally {
      setLoading(false);
    }
  }, [associationId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setDrillVisibleCount(20);
  }, [selectedConsultantId, drillSearch, drillStatus, periodPreset, customStart, customEnd]);

  const handleQuoteUpdated = (updatedQuote: any) => {
    setQuotes((prev) =>
      prev.map((q) => (q.id === updatedQuote.id ? { ...q, ...updatedQuote } : q))
    );
  };

  const handleQuickConvert = async (quote: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await updateQuoteCommercialStatus(supabase, quote.id, 'convertida');
    if (res.success) {
      handleQuoteUpdated({
        ...quote,
        status: 'convertida',
        updated_at: new Date().toISOString(),
        converted_at: new Date().toISOString(),
      });
    }
  };

  // 1. Filtragem por Período & Tipo de Veículo
  const dateRange = useMemo(
    () => getDateRangeForPreset(periodPreset, customStart, customEnd),
    [periodPreset, customStart, customEnd]
  );

  const filteredQuotes = useMemo(() => {
    const inRange = filterByDateRange(quotes, dateRange);
    return inRange.filter((q) => {
      if (vehicleFilter !== 'all') {
        const tipo = q.vehicle_categories?.tipo_veiculo || 'carro';
        if (tipo !== vehicleFilter) return false;
      }
      if (!includeDirect && !q.consultant_id) return false;
      return true;
    });
  }, [quotes, dateRange, vehicleFilter, includeDirect]);

  // 2. Construção das métricas completas por consultor
  const consultantRows = useMemo<ConsultantRow[]>(() => {
    const map = new Map<string, ConsultantRow>();

    consultants.forEach((c) => {
      map.set(c.id, {
        id: c.id,
        nome: c.nome,
        ativo: c.ativo !== false,
        total: 0,
        novas: 0,
        negociacao: 0,
        proposta_enviada: 0,
        convertidas: 0,
        nao_convertidas: 0,
        emAberto: 0,
        pendentes48h: 0,
        taxaConversao: 0,
        valorCotado: 0,
        valorConvertido: 0,
        ticketMedio: 0,
      });
    });

    if (includeDirect) {
      map.set('__direct__', {
        id: '__direct__',
        nome: 'Direto / Admin (Sem Consultor)',
        ativo: true,
        total: 0,
        novas: 0,
        negociacao: 0,
        proposta_enviada: 0,
        convertidas: 0,
        nao_convertidas: 0,
        emAberto: 0,
        pendentes48h: 0,
        taxaConversao: 0,
        valorCotado: 0,
        valorConvertido: 0,
        ticketMedio: 0,
      });
    }

    filteredQuotes.forEach((q) => {
      const cid = q.consultant_id || (includeDirect ? '__direct__' : null);
      if (!cid) return;

      if (!map.has(cid)) {
        map.set(cid, {
          id: cid,
          nome: q.consultants?.nome || 'Consultor Removido',
          ativo: false,
          total: 0,
          novas: 0,
          negociacao: 0,
          proposta_enviada: 0,
          convertidas: 0,
          nao_convertidas: 0,
          emAberto: 0,
          pendentes48h: 0,
          taxaConversao: 0,
          valorCotado: 0,
          valorConvertido: 0,
          ticketMedio: 0,
        });
      }

      const row = map.get(cid)!;
      const status = normalizeCommercialStatus(q.status);
      const val = Number(q.mensalidade) || 0;

      row.total += 1;
      row.valorCotado += val;

      if (status === 'nova') row.novas += 1;
      else if (status === 'negociacao') row.negociacao += 1;
      else if (status === 'proposta_enviada') row.proposta_enviada += 1;
      else if (status === 'convertida') {
        row.convertidas += 1;
        row.valorConvertido += val;
      } else if (status === 'nao_convertida') {
        row.nao_convertidas += 1;
      }

      const isPending = status === 'nova' || status === 'negociacao' || status === 'proposta_enviada';
      if (isPending) {
        row.emAberto += 1;
        if (getTimeSinceLastUpdate(q.updated_at || q.created_at).isCritical) {
          row.pendentes48h += 1;
        }
      }
    });

    const list = Array.from(map.values()).map((r) => ({
      ...r,
      taxaConversao: r.total > 0 ? Number(((r.convertidas / r.total) * 100).toFixed(1)) : 0,
      ticketMedio: r.convertidas > 0 ? Math.round(r.valorConvertido / r.convertidas) : 0,
    }));

    const term = searchConsultant.trim().toLowerCase();
    const filteredList = term
      ? list.filter((r) => r.nome.toLowerCase().includes(term))
      : list;

    filteredList.sort((a, b) => {
      if (sortBy === 'convertidas') {
        return b.convertidas - a.convertidas || b.total - a.total || b.valorConvertido - a.valorConvertido;
      }
      if (sortBy === 'total') {
        return b.total - a.total || b.convertidas - a.convertidas;
      }
      if (sortBy === 'taxaConversao') {
        return b.taxaConversao - a.taxaConversao || b.convertidas - a.convertidas;
      }
      if (sortBy === 'valorConvertido') {
        return b.valorConvertido - a.valorConvertido || b.convertidas - a.convertidas;
      }
      return b.pendentes48h - a.pendentes48h || b.emAberto - a.emAberto;
    });

    return filteredList;
  }, [consultants, filteredQuotes, includeDirect, searchConsultant, sortBy]);

  // 3. KPIs consolidados do período
  const summary = useMemo(() => {
    const totalCotacoes = filteredQuotes.length;
    let convertidas = 0;
    let emAberto = 0;
    let pendentes48h = 0;
    let receitaConvertida = 0;
    let valorCotado = 0;

    filteredQuotes.forEach((q) => {
      const s = normalizeCommercialStatus(q.status);
      const val = Number(q.mensalidade) || 0;
      valorCotado += val;
      if (s === 'convertida') {
        convertidas += 1;
        receitaConvertida += val;
      } else if (s === 'nova' || s === 'negociacao' || s === 'proposta_enviada') {
        emAberto += 1;
        if (getTimeSinceLastUpdate(q.updated_at || q.created_at).isCritical) {
          pendentes48h += 1;
        }
      }
    });

    const taxaConversao = totalCotacoes > 0 ? Number(((convertidas / totalCotacoes) * 100).toFixed(1)) : 0;
    const ticketMedio = convertidas > 0 ? Math.round(receitaConvertida / convertidas) : 0;
    const ativosComProducao = consultantRows.filter((r) => r.id !== '__direct__' && r.total > 0).length;
    const lider = consultantRows.find((r) => r.id !== '__direct__' && r.total > 0) || null;

    return {
      totalCotacoes,
      convertidas,
      emAberto,
      pendentes48h,
      receitaConvertida,
      valorCotado,
      taxaConversao,
      ticketMedio,
      ativosComProducao,
      lider,
    };
  }, [filteredQuotes, consultantRows]);

  // 4. Dados para o Gráfico Comparativo dos Consultores (top 12 ativos/com produção)
  const consultantChartData = useMemo(() => {
    return consultantRows
      .filter((r) => r.total > 0 || r.ativo)
      .slice(0, 14)
      .map((r) => ({
        id: r.id,
        nomeCurto: r.nome.split(' ').slice(0, 2).join(' '),
        nomeCompleto: r.nome,
        cotacoes: r.total,
        emAberto: r.emAberto,
        convertidas: r.convertidas,
        naoConvertidas: r.nao_convertidas,
        taxaConversao: r.taxaConversao,
        valorConvertido: r.valorConvertido,
        valorCotado: r.valorCotado,
      }));
  }, [consultantRows]);

  // 5. Gráfico de Evolução Temporal no Período (Equipe ou Consultor Selecionado)
  const timelineChartData = useMemo(() => {
    const sourceQuotes = selectedConsultantId
      ? filteredQuotes.filter((q) =>
          selectedConsultantId === '__direct__' ? !q.consultant_id : q.consultant_id === selectedConsultantId
        )
      : filteredQuotes;

    if (sourceQuotes.length === 0) return [];

    const sorted = [...sourceQuotes].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const firstMs = new Date(sorted[0].created_at).getTime();
    const lastMs = new Date(sorted[sorted.length - 1].created_at).getTime();
    const spanDays = (lastMs - firstMs) / (1000 * 60 * 60 * 24);
    const groupByMonth = spanDays > 45;

    const buckets = new Map<string, { name: string; cotacoes: number; convertidas: number; emAberto: number }>();
    sorted.forEach((q) => {
      const d = new Date(q.created_at);
      const key = groupByMonth
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = groupByMonth
        ? d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
        : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

      if (!buckets.has(key)) {
        buckets.set(key, { name: label, cotacoes: 0, convertidas: 0, emAberto: 0 });
      }
      const b = buckets.get(key)!;
      b.cotacoes += 1;
      const s = normalizeCommercialStatus(q.status);
      if (s === 'convertida') b.convertidas += 1;
      else if (s !== 'nao_convertida') b.emAberto += 1;
    });

    return Array.from(buckets.values());
  }, [filteredQuotes, selectedConsultantId]);

  // 6. Cotações do Drill-Down (Consultor selecionado ou todos)
  const selectedConsultantObj = useMemo(
    () => consultantRows.find((c) => c.id === selectedConsultantId) || null,
    [consultantRows, selectedConsultantId]
  );

  const drillQuotes = useMemo(() => {
    const byConsultant = selectedConsultantId
      ? filteredQuotes.filter((q) =>
          selectedConsultantId === '__direct__' ? !q.consultant_id : q.consultant_id === selectedConsultantId
        )
      : filteredQuotes;

    return byConsultant.filter((q) => {
      const s = normalizeCommercialStatus(q.status);
      if (drillStatus !== 'all' && s !== drillStatus) return false;
      const term = drillSearch.trim().toLowerCase();
      if (!term) return true;
      return (
        (q.cliente_nome || '').toLowerCase().includes(term) ||
        (q.placa || '').toLowerCase().includes(term) ||
        (q.modelo || '').toLowerCase().includes(term) ||
        (q.consultants?.nome || '').toLowerCase().includes(term)
      );
    });
  }, [filteredQuotes, selectedConsultantId, drillStatus, drillSearch]);

  const handleSelectConsultant = (consultantId: string) => {
    setSelectedConsultantId((prev) => (prev === consultantId ? null : consultantId));
    setTimeout(() => {
      drillSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const exportRows = consultantRows.map((r, i) => ({
      Posição: i + 1,
      Consultor: r.nome,
      Status: r.ativo ? 'Ativo' : 'Inativo',
      'Cotações Totais': r.total,
      Novas: r.novas,
      'Em Negociação': r.negociacao,
      'Proposta Enviada': r.proposta_enviada,
      Convertidas: r.convertidas,
      'Não Convertidas': r.nao_convertidas,
      'Taxa de Conversão (%)': r.taxaConversao,
      'Valor Cotado (R$/mês)': r.valorCotado,
      'Valor Convertido (R$/mês)': r.valorConvertido,
      'Ticket Médio (R$)': r.ticketMedio,
      'Alertas >48h': r.pendentes48h,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ranking Comercial');
    XLSX.writeFile(wb, `Ranking_Comercial_${dateRange.label.replace(/[^a-zA-Z0-9_-]/g, '_')}.xlsx`);
  };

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

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-xs font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md border"
              style={{
                color: accentHex,
                borderColor: `${accentHex}30`,
                backgroundColor: `${accentHex}10`,
              }}
            >
              Controle de Equipe
            </span>
            <span className="text-slate-400 text-xs">•</span>
            <span className="text-slate-600 text-xs font-mono">{dateRange.label}</span>
          </div>
          <h1 className="premium-title text-2xl md:text-4xl uppercase tracking-tighter text-slate-900 flex items-center gap-3">
            <Trophy size={28} style={{ color: accentHex }} />
            <span>Ranking Comercial</span>
          </h1>
          <p className="text-slate-600 text-xs sm:text-sm mt-1">
            Gráficos de desempenho, controle completo de cotações por período, funil CRM e propostas por consultor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || consultantRows.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-50 text-emerald-600 border border-emerald-200 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-40"
          >
            <Download size={14} />
            <span>Exportar Excel</span>
          </button>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS AVANÇADA */}
      <div className="glass-card p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Período */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">
              Período de Análise
            </label>
            <div className="flex items-center gap-2 bg-slate-100/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900">
              <Calendar size={14} className="text-slate-600 shrink-0" />
              <select
                value={periodPreset}
                onChange={(e) => setPeriodPreset(e.target.value as PeriodPreset)}
                className="w-full bg-transparent focus:outline-none cursor-pointer text-slate-900 font-semibold"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Segmento / Veículo */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">
              Tipo de Veículo
            </label>
            <div className="flex items-center gap-1 bg-slate-100/90 border border-slate-200 rounded-xl p-1">
              {[
                { id: 'all', label: 'Todos', Icon: Filter },
                { id: 'carro', label: 'Carros', Icon: Car },
                { id: 'moto', label: 'Motos', Icon: Bike },
                { id: 'caminhao', label: 'Pesados', Icon: Truck },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVehicleFilter(id as any)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-all ${
                    vehicleFilter === id
                      ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon size={12} />
                  <span className="hidden xl:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Busca Consultor */}
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">
              Filtrar Consultor
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchConsultant}
                onChange={(e) => setSearchConsultant(e.target.value)}
                placeholder="Nome do consultor..."
                className="w-full bg-slate-100/90 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-slate-300"
              />
            </div>
          </div>

          {/* Ordenação + Diretas */}
          <div className="flex flex-col justify-between">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">
              Ordenar Ranking Por
            </label>
            <div className="flex items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                className="flex-1 bg-slate-100/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none cursor-pointer"
              >
                <option value="convertidas" className="bg-white">Vendas Convertidas</option>
                <option value="total" className="bg-white">Volume de Cotações</option>
                <option value="taxaConversao" className="bg-white">Taxa de Conversão (%)</option>
                <option value="valorConvertido" className="bg-white">Valor Fechado (R$/mês)</option>
                <option value="pendentes" className="bg-white">Alertas Pendentes (+48h)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Intervalo Personalizado & Toggle Cotações Diretas */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
          {periodPreset === 'personalizado' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-600 font-bold uppercase text-[10px]">Intervalo:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 text-xs"
              />
              <span className="text-slate-500">até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="bg-slate-100/90 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 text-xs"
              />
            </div>
          ) : (
            <span className="text-[11px] text-slate-500">
              Clique em uma barra do gráfico ou em qualquer consultor na tabela para abrir suas cotações detalhadas.
            </span>
          )}

          <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] text-slate-600 hover:text-slate-900">
            <input
              type="checkbox"
              checked={includeDirect}
              onChange={(e) => setIncludeDirect(e.target.checked)}
              className="rounded border-slate-300 bg-slate-100/90 accent-blue-500"
            />
            <span>Incluir cotações diretas (sem consultor)</span>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={40} className="animate-spin text-blue-500" />
        </div>
      ) : (
        <>
          {/* KPIs CONSOLIDADOS */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="glass-card p-4 rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between text-slate-600 text-[10px] font-black uppercase tracking-widest mb-1.5">
                <span>Cotações no Período</span>
                <FileText size={15} style={{ color: accentHex }} />
              </div>
              <p className="text-2xl font-black text-slate-900">{summary.totalCotacoes}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {summary.ativosComProducao} consultores com produção
              </p>
            </div>

            <div className="glass-card p-4 rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between text-amber-600 text-[10px] font-black uppercase tracking-widest mb-1.5">
                <span>Em Aberto (CRM)</span>
                <Clock size={15} className="text-amber-600" />
              </div>
              <p className="text-2xl font-black text-slate-900">{summary.emAberto}</p>
              <p className="text-[11px] text-rose-600 mt-0.5 font-semibold">
                {summary.pendentes48h > 0 ? `${summary.pendentes48h} paradas >48h` : 'Sem atrasos >48h'}
              </p>
            </div>

            <div className="glass-card p-4 rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between text-emerald-600 text-[10px] font-black uppercase tracking-widest mb-1.5">
                <span>Vendas Convertidas</span>
                <CheckCircle2 size={15} className="text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900">{summary.convertidas}</p>
              <p className="text-[11px] text-emerald-600 font-bold mt-0.5">
                Conversão: {summary.taxaConversao}%
              </p>
            </div>

            <div className="glass-card p-4 rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between text-blue-600 text-[10px] font-black uppercase tracking-widest mb-1.5">
                <span>Receita Fechada</span>
                <DollarSign size={15} className="text-blue-600" />
              </div>
              <p className="text-2xl font-black text-slate-900">{formatCurrency(summary.receitaConvertida)}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Ticket médio: {formatCurrency(summary.ticketMedio)}/mês
              </p>
            </div>

            <div className="glass-card p-4 rounded-2xl border border-emerald-200 bg-emerald-500/[0.04] col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-emerald-600 text-[10px] font-black uppercase tracking-widest mb-1.5">
                <span>Líder do Período</span>
                <Award size={15} className="text-emerald-600" />
              </div>
              <p className="text-lg font-black text-slate-900 truncate">
                {summary.lider ? summary.lider.nome : '—'}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {summary.lider
                  ? `${summary.lider.convertidas} vendas • ${summary.lider.total} cotações`
                  : 'Sem produção no período'}
              </p>
            </div>
          </div>

          {/* GRÁFICOS DOS CONSULTORES + EVOLUÇÃO */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Gráfico Comparativo dos Consultores */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="lg:col-span-7 glass-card p-5 rounded-2xl border border-slate-200 bg-white flex flex-col"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <BarChart3 size={16} style={{ color: accentHex }} />
                    <span>Gráfico Comparativo dos Consultores</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Desempenho individual da equipe em {dateRange.label.toLowerCase()}
                  </p>
                </div>

                {/* Alternador de Métrica do Gráfico */}
                <div className="flex items-center bg-slate-100/90 border border-slate-200 rounded-xl p-1 self-start sm:self-auto">
                  {[
                    { key: 'volume', label: 'Cotações x Vendas' },
                    { key: 'conversao', label: 'Conversão %' },
                    { key: 'receita', label: 'Valor R$' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setChartMode(tab.key as ChartMetricMode)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                        chartMode === tab.key
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {consultantChartData.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  Sem dados de consultores para exibir no gráfico neste período.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={consultantChartData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 20 }}
                      onClick={(state: any) => {
                        const clickedId = state?.activePayload?.[0]?.payload?.id;
                        if (clickedId) handleSelectConsultant(clickedId);
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                      <XAxis
                        dataKey="nomeCurto"
                        stroke="#71717A"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                        interval={0}
                        angle={consultantChartData.length > 6 ? -20 : 0}
                        textAnchor={consultantChartData.length > 6 ? 'end' : 'middle'}
                        height={45}
                      />
                      <YAxis
                        stroke="#71717A"
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                        tickFormatter={(val) =>
                          chartMode === 'conversao'
                            ? `${val}%`
                            : chartMode === 'receita'
                            ? `R$${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}`
                            : String(val)
                        }
                      />
                      <Tooltip
                        cursor={{ fill: '#64748b' }}
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#0f172a',
                        }}
                        formatter={(val: any, name: any) => {
                          if (chartMode === 'conversao') return [`${val}%`, name];
                          if (chartMode === 'receita') return [formatCurrency(Number(val)), name];
                          return [val, name];
                        }}
                        labelFormatter={(_label, payload) => payload?.[0]?.payload?.nomeCompleto || _label}
                      />

                      {chartMode === 'volume' && (
                        <>
                          <Bar dataKey="cotacoes" name="Cotações Geradas" fill="#3B82F6" radius={[4, 4, 0, 0]} className="cursor-pointer">
                            {consultantChartData.map((entry) => (
                              <Cell
                                key={entry.id}
                                fill={selectedConsultantId && selectedConsultantId !== entry.id ? '#3B82F644' : '#3B82F6'}
                              />
                            ))}
                          </Bar>
                          <Bar dataKey="emAberto" name="Em Aberto (CRM)" fill="#F59E0B" radius={[4, 4, 0, 0]} className="cursor-pointer">
                            {consultantChartData.map((entry) => (
                              <Cell
                                key={entry.id}
                                fill={selectedConsultantId && selectedConsultantId !== entry.id ? '#F59E0B44' : '#F59E0B'}
                              />
                            ))}
                          </Bar>
                          <Bar dataKey="convertidas" name="Vendas Convertidas" fill="#10B981" radius={[4, 4, 0, 0]} className="cursor-pointer">
                            {consultantChartData.map((entry) => (
                              <Cell
                                key={entry.id}
                                fill={selectedConsultantId && selectedConsultantId !== entry.id ? '#10B98144' : '#10B981'}
                              />
                            ))}
                          </Bar>
                        </>
                      )}

                      {chartMode === 'conversao' && (
                        <Bar dataKey="taxaConversao" name="Taxa de Conversão (%)" fill="#8B5CF6" radius={[6, 6, 0, 0]} className="cursor-pointer">
                          {consultantChartData.map((entry) => (
                            <Cell
                              key={entry.id}
                              fill={selectedConsultantId && selectedConsultantId !== entry.id ? '#8B5CF644' : '#8B5CF6'}
                            />
                          ))}
                        </Bar>
                      )}

                      {chartMode === 'receita' && (
                        <>
                          <Bar dataKey="valorCotado" name="Valor Cotado (R$/mês)" fill="#3B82F6" radius={[4, 4, 0, 0]} className="cursor-pointer" />
                          <Bar dataKey="valorConvertido" name="Valor Fechado (R$/mês)" fill="#10B981" radius={[4, 4, 0, 0]} className="cursor-pointer" />
                        </>
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </motion.div>

            {/* Gráfico de Evolução Temporal */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-5 glass-card p-5 rounded-2xl border border-slate-200 bg-white flex flex-col"
            >
              <div className="flex items-start justify-between gap-2 mb-5">
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <TrendingUp size={16} className="text-emerald-600" />
                    <span>
                      {selectedConsultantObj
                        ? `Evolução: ${selectedConsultantObj.nome.split(' ')[0]}`
                        : 'Evolução da Equipe'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cotações vs Vendas ao longo de {dateRange.label.toLowerCase()}
                  </p>
                </div>
                {selectedConsultantId && (
                  <button
                    type="button"
                    onClick={() => setSelectedConsultantId(null)}
                    className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-900 flex items-center gap-1 shrink-0"
                  >
                    <X size={11} /> Ver Equipe
                  </button>
                )}
              </div>

              {timelineChartData.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  Sem movimentação registrada no período selecionado.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timelineChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="rankCot" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="rankConv" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                      <XAxis dataKey="name" stroke="#71717A" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="#71717A" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#0f172a',
                        }}
                      />
                      <Area type="monotone" dataKey="cotacoes" name="Cotações" stroke="#3B82F6" strokeWidth={2} fill="url(#rankCot)" />
                      <Area type="monotone" dataKey="convertidas" name="Convertidas" stroke="#10B981" strokeWidth={2} fill="url(#rankConv)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </motion.div>
          </div>

          {/* TABELA COMPLETA DE CONTROLE POR CONSULTOR */}
          <div className="glass-panel rounded-2xl overflow-hidden border border-slate-200 bg-white">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Users size={16} style={{ color: accentHex }} />
                  <span>Controle Detalhado por Consultor</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Panorama completo de cotações, estágios do funil CRM, conversão e faturamento no período.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">
                {consultantRows.length} consultor(es) listado(s)
              </span>
            </div>

            {consultantRows.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                Nenhum consultor encontrado.
              </div>
            ) : (
              <div className="overflow-x-auto styled-scrollbar">
                <table className="w-full text-left min-w-[860px]">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="p-3.5 text-[10px] font-black text-slate-500 uppercase tracking-widest">#</th>
                      <th className="p-3.5 text-[10px] font-black text-slate-500 uppercase tracking-widest">Consultor</th>
                      <th className="p-3.5 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Cotações</th>
                      <th className="p-3.5 text-[10px] font-black text-blue-600 uppercase tracking-widest text-center">Novas</th>
                      <th className="p-3.5 text-[10px] font-black text-amber-600 uppercase tracking-widest text-center">Negoc.</th>
                      <th className="p-3.5 text-[10px] font-black text-indigo-600 uppercase tracking-widest text-center">Prop. Env.</th>
                      <th className="p-3.5 text-[10px] font-black text-emerald-600 uppercase tracking-widest text-center">Convert.</th>
                      <th className="p-3.5 text-[10px] font-black text-rose-600 uppercase tracking-widest text-center">Não Conv.</th>
                      <th className="p-3.5 text-[10px] font-black text-slate-500 uppercase tracking-widest">Conversão</th>
                      <th className="p-3.5 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">Fechado / mês</th>
                      <th className="p-3.5 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">Controle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consultantRows.map((c, idx) => {
                      const pos = idx + 1;
                      const isSelected = selectedConsultantId === c.id;
                      return (
                        <tr
                          key={c.id}
                          onClick={() => handleSelectConsultant(c.id)}
                          className={`border-b border-slate-200 transition-colors cursor-pointer ${
                            isSelected ? 'bg-blue-50' : 'hover:bg-slate-100/80'
                          }`}
                        >
                          <td className="p-3.5">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-black border ${
                                pos === 1
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                  : pos === 2
                                  ? 'bg-blue-50 border-blue-200 text-blue-600'
                                  : pos === 3
                                  ? 'bg-amber-50 border-amber-200 text-amber-600'
                                  : 'bg-slate-50 border-slate-200 text-slate-500'
                              }`}
                            >
                              {pos}
                            </div>
                          </td>

                          <td className="p-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-xs font-black text-slate-900 shrink-0">
                                {c.nome.charAt(0)}
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                  <span>{c.nome}</span>
                                  {!c.ativo && (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 uppercase">
                                      Inativo
                                    </span>
                                  )}
                                </p>
                                {c.pendentes48h > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 font-semibold mt-0.5">
                                    <AlertTriangle size={10} /> {c.pendentes48h} parada(s) &gt;48h
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="p-3.5 text-center font-mono text-sm font-black text-slate-900">{c.total}</td>
                          <td className="p-3.5 text-center font-mono text-xs font-bold text-blue-600">{c.novas}</td>
                          <td className="p-3.5 text-center font-mono text-xs font-bold text-amber-600">{c.negociacao}</td>
                          <td className="p-3.5 text-center font-mono text-xs font-bold text-indigo-600">{c.proposta_enviada}</td>
                          <td className="p-3.5 text-center font-mono text-xs font-black text-emerald-600">{c.convertidas}</td>
                          <td className="p-3.5 text-center font-mono text-xs text-rose-600">{c.nao_convertidas}</td>

                          <td className="p-3.5">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-emerald-400"
                                  style={{ width: `${Math.min(100, c.taxaConversao)}%` }}
                                />
                              </div>
                              <span className="font-mono text-xs font-bold text-slate-900">{c.taxaConversao}%</span>
                            </div>
                          </td>

                          <td className="p-3.5 text-right">
                            <div className="font-mono text-xs font-black text-emerald-600">
                              {formatCurrency(c.valorConvertido)}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              Cotado: {formatCurrency(c.valorCotado)}
                            </div>
                          </td>

                          <td className="p-3.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectConsultant(c.id);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border inline-flex items-center gap-1 transition-all ${
                                isSelected
                                  ? 'bg-blue-500 text-white border-blue-600'
                                  : 'bg-slate-50 hover:bg-slate-200/70 text-slate-800 border-slate-200'
                              }`}
                            >
                              <Eye size={12} />
                              <span>{isSelected ? 'Selecionado' : 'Ver Cotações'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* PAINEL DE DRILL-DOWN: HISTÓRICO & CRM DAS COTAÇÕES DO CONSULTOR SELECIONADO */}
          <div ref={drillSectionRef} className="glass-panel rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-wider">
                    {selectedConsultantObj
                      ? `Histórico & CRM — ${selectedConsultantObj.nome}`
                      : 'Todas as Cotações do Período'}
                  </h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                    {drillQuotes.length} cotações
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clique em qualquer cotação para editar estágio CRM/observações ou visualize e recompartilhe a proposta salva.
                </p>
              </div>

              {selectedConsultantId && (
                <button
                  type="button"
                  onClick={() => setSelectedConsultantId(null)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-200/70 text-xs font-bold text-slate-700 border border-slate-200 flex items-center gap-1.5 self-start md:self-auto"
                >
                  <X size={13} /> Mostrar todos os consultores
                </button>
              )}
            </div>

            {/* Busca & Filtro de Status do Drill-down */}
            <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={drillSearch}
                  onChange={(e) => setDrillSearch(e.target.value)}
                  placeholder="Buscar por cliente, placa, modelo ou consultor..."
                  className="w-full bg-slate-100/90 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 styled-scrollbar">
                {[
                  { label: 'Todas', value: 'all' },
                  { label: 'Novas', value: 'nova' },
                  { label: 'Negociação', value: 'negociacao' },
                  { label: 'Prop. Env.', value: 'proposta_enviada' },
                  { label: 'Convertidas', value: 'convertida' },
                  { label: 'Não Conv.', value: 'nao_convertida' },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setDrillStatus(tab.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                      drillStatus === tab.value
                        ? 'bg-slate-100 text-slate-900 border border-slate-300'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {drillQuotes.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-500">
                Nenhuma cotação encontrada para este filtro no período.
              </div>
            ) : (
              <div className="space-y-2.5">
                {drillQuotes.slice(0, drillVisibleCount).map((quote) => {
                  const s = normalizeCommercialStatus(quote.status);
                  return (
                    <div
                      key={quote.id}
                      onClick={() => setSelectedQuote(quote)}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-slate-100/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {quote.cliente_nome || 'Cliente não informado'}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            #{quote.id.substring(0, 8).toUpperCase()}
                          </span>
                          {quote.consultants?.nome && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                              {quote.consultants.nome}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600">
                          {quote.placa && (
                            <span className="font-mono bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200 text-slate-700 font-bold text-[11px]">
                              {quote.placa}
                            </span>
                          )}
                          <span className="truncate">{quote.modelo || 'Veículo'}</span>
                          <span className="text-slate-400">•</span>
                          <span className="font-black text-emerald-600">{formatCurrency(quote.mensalidade)}/mês</span>
                          <span className="text-slate-400">•</span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {new Date(quote.created_at).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {getStatusBadge(quote.status)}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareQuote(quote);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-50 hover:bg-slate-200/70 text-slate-800 border border-slate-200 flex items-center gap-1 transition-all"
                        >
                          <Share2 size={12} />
                          <span>Proposta</span>
                        </button>
                        {s !== 'convertida' && (
                          <button
                            type="button"
                            onClick={(e) => handleQuickConvert(quote, e)}
                            className="px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white border border-emerald-200 transition-all"
                          >
                            Aprovar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {drillQuotes.length > drillVisibleCount && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setDrillVisibleCount((prev) => prev + 20)}
                      className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-slate-100 hover:bg-slate-200/70 text-slate-900 border border-slate-300 flex items-center gap-1.5"
                    >
                      <span>Carregar mais ({drillQuotes.length - drillVisibleCount} restantes)</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal CRM */}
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

      {/* Modal Proposta Salva */}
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
    </div>
  );
};

export default CommercialRanking;
