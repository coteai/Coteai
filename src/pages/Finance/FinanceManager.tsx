import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wallet, ArrowUpRight, ArrowDownRight, TrendingUp, Search, Plus,
  CheckCircle2, Clock, Users,
  Loader2, X, Save, Receipt, CreditCard, RefreshCw, MessageSquare, ChevronDown
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { useAssociation } from '../../contexts/AssociationContext';
import { normalizeCommercialStatus } from '../../utils/crmStatus';
import { fetchAllRows } from '@/lib/supabasePagination';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

type FinanceTab = 'fluxo' | 'receber' | 'pagar' | 'comissoes';

const FinanceManager: React.FC = () => {
  const { associationData } = useAssociation();
  const associationId = associationData?.id || '';

  const [activeTab, setActiveTab] = useState<FinanceTab>('fluxo');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [receberFilter, setReceberFilter] = useState<'all' | 'paga' | 'aberta' | 'atrasada'>('all');
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Dados carregados
  const [mensalidades, setMensalidades] = useState<any[]>([]);
  const [lancamentos, setLancamentos] = useState<any[]>([]);
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [eventos, setEventos] = useState<any[]>([]);
  const [consultants, setConsultants] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [repasses, setRepasses] = useState<any[]>([]);

  // Modal Novo Lançamento
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [savingLancamento, setSavingLancamento] = useState(false);
  const [novoLancamento, setNovoLancamento] = useState({
    tipo: 'saida' as 'entrada' | 'saida',
    categoria: 'Sinistros & Oficinas',
    descricao: '',
    centro_custo: 'Operacional',
    valor: '',
    vencimento: new Date().toISOString().slice(0, 10),
    status: 'pendente' as 'pago' | 'pendente',
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const loadFinanceData = useCallback(async () => {
    if (!associationId) return;
    setLoading(true);
    try {
      const [
        { data: mensData },
        { data: lancData },
        { data: snapData },
        { data: evtData },
        { data: consData },
        { data: quotesData },
        { data: repData },
      ] = await Promise.all([
        supabase.from('sga_mensalidades').select('*').eq('associacao_id', associationId).order('data_vencimento', { ascending: true }),
        supabase.from('financeiro_lancamentos').select('*').eq('associacao_id', associationId).order('vencimento', { ascending: false }),
        supabase.from('snapshots_mensais').select('*').eq('associacao_id', associationId).order('competencia', { ascending: true }),
        supabase.from('eventos').select('*').eq('associacao_id', associationId),
        supabase.from('consultants').select('*').eq('association_id', associationId),
        fetchAllRows<any>((from, to) =>
          supabase
            .from('quotes')
            .select('id, consultant_id, status, mensalidade, created_at')
            .eq('association_id', associationId)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)
        ),
        supabase.from('financeiro_repasses').select('*').eq('associacao_id', associationId),
      ]);

      setMensalidades(mensData || []);
      setLancamentos(lancData || []);
      setSnapshots(snapData || []);
      setEventos(evtData || []);
      setConsultants(consData || []);
      setQuotes(quotesData || []);
      setRepasses(repData || []);
    } catch (err) {
      console.error('Erro ao carregar dados financeiros:', err);
    } finally {
      setLoading(false);
    }
  }, [associationId]);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  // Cálculos Executivos
  const totalEntradasPagas = lancamentos
    .filter((l) => l.tipo === 'entrada' && l.status === 'pago')
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalSaidasPagas = lancamentos
    .filter((l) => l.tipo === 'saida' && l.status === 'pago')
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalSaidasPendentes = lancamentos
    .filter((l) => l.tipo === 'saida' && l.status === 'pendente')
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalEntradasPendentes = lancamentos
    .filter((l) => l.tipo === 'entrada' && l.status === 'pendente')
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalMensalidadesPagasCarteira = mensalidades
    .filter((m) => m.situacao === 'paga')
    .reduce((acc, m) => acc + (Number(m.valor) || 0), 0);

  const totalReceberAberto = mensalidades
    .filter((m) => m.situacao === 'aberta' || m.situacao === 'atrasada')
    .reduce((acc, m) => acc + (Number(m.valor) || 0), 0);

  const totalEmAbertoNoPrazo = mensalidades
    .filter((m) => m.situacao === 'aberta')
    .reduce((acc, m) => acc + (Number(m.valor) || 0), 0);

  const totalAtrasado = mensalidades
    .filter((m) => m.situacao === 'atrasada')
    .reduce((acc, m) => acc + (Number(m.valor) || 0), 0);

  const qtdPagas = mensalidades.filter((m) => m.situacao === 'paga').length;
  const qtdAbertas = mensalidades.filter((m) => m.situacao === 'aberta').length;
  const qtdAtrasadas = mensalidades.filter((m) => m.situacao === 'atrasada').length;

  const custoEventosAprovados = eventos.reduce((acc, e) => acc + (Number(e.valor_total_aprovado) || 0), 0);

  const totalAdesoes = lancamentos
    .filter((l) => l.tipo === 'entrada' && String(l.categoria || '').toLowerCase().includes('ades'))
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalMensalidadesLote = lancamentos
    .filter((l) => l.tipo === 'entrada' && !String(l.categoria || '').toLowerCase().includes('ades'))
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalAssistenciaRastreador = lancamentos
    .filter((l) => l.tipo === 'saida' && String(l.categoria || '').toLowerCase().includes('assist'))
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalDespesasAdm = lancamentos
    .filter((l) => l.tipo === 'saida' && String(l.categoria || '').toLowerCase().includes('admin'))
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const totalSinistrosLancamentos = lancamentos
    .filter((l) => l.tipo === 'saida' && String(l.categoria || '').toLowerCase().includes('sinistr'))
    .reduce((acc, l) => acc + (Number(l.valor) || 0), 0);

  const outrasSaidas = Math.max(
    0,
    totalSaidasPagas + totalSaidasPendentes - totalAssistenciaRastreador - totalDespesasAdm - totalSinistrosLancamentos
  );

  // Dados do Gráfico de Fluxo de Caixa (6 meses)
  const cashFlowChart = snapshots.map((s) => {
    const [, m] = String(s.competencia || '').split('-');
    const monthNames: Record<string, string> = {
      '05': 'Mai', '06': 'Jun', '07': 'Jul', '08': 'Ago', '09': 'Set', '10': 'Out', '11': 'Nov', '12': 'Dez',
    };
    const entradas = Number(s.receita_recebida) || 0;
    const custos = (Number(s.custo_eventos) || 0) + 46000;
    return {
      mes: monthNames[m] || m || 'Mês',
      Receitas: entradas,
      Despesas: custos,
      Saldo: Math.max(0, entradas - custos),
    };
  });

  // Comissões por Consultor (calculadas direto das vendas convertidas)
  const commissionList = consultants
    .map((cons) => {
      const consQuotes = quotes.filter((q) => q.consultant_id === cons.id);
      const sales = consQuotes.filter((q) => normalizeCommercialStatus(q.status) === 'convertida');
      const valorMensalidades = sales.reduce((acc, s) => acc + (Number(s.mensalidade) || 0), 0);
      // Regra padrão: 100% da adesão/1ª mensalidade + bônus por volume
      const comissaoTotal = valorMensalidades;
      const rep = repasses.find((r) => r.consultant_id === cons.id);
      return {
        ...cons,
        totalCotacoes: consQuotes.length,
        vendasCount: sales.length,
        valorMensalidades,
        comissaoTotal,
        repasseStatus: rep?.status || 'pendente',
        pagoEm: rep?.pago_em || null,
      };
    })
    .sort((a, b) => b.comissaoTotal - a.comissaoTotal);

  const totalComissoesGeradas = commissionList.reduce((acc, item) => acc + item.comissaoTotal, 0);
  const totalComissoesPagas = commissionList
    .filter((item) => item.repasseStatus === 'pago')
    .reduce((acc, item) => acc + item.comissaoTotal, 0);
  const totalComissoesPendentes = totalComissoesGeradas - totalComissoesPagas;

  const receitaBrutaPrevista = totalEntradasPagas + totalEntradasPendentes + totalReceberAberto;
  const totalCustosOperacao = totalSaidasPagas + totalSaidasPendentes + totalComissoesGeradas;
  const saldoLiquido = totalEntradasPagas - totalCustosOperacao;
  const saldoProjetado = totalEntradasPagas + totalEntradasPendentes + totalEmAbertoNoPrazo - totalCustosOperacao;
  const margemPct = totalEntradasPagas > 0 ? ((saldoLiquido / totalEntradasPagas) * 100).toFixed(1) : '0.0';
  const indiceSinistralidadeCaixa = totalEntradasPagas > 0 ? ((Math.max(custoEventosAprovados, totalSinistrosLancamentos) / totalEntradasPagas) * 100).toFixed(1) : '0.0';
  const taxaAdimplenciaCarteira = mensalidades.length > 0 ? ((qtdPagas / mensalidades.length) * 100).toFixed(1) : '0.0';

  // Ações Interativas
  const handleBaixaMensalidade = async (m: any) => {
    const hoje = new Date().toISOString().slice(0, 10);
    await supabase
      .from('sga_mensalidades')
      .update({ situacao: 'paga', data_pagamento: hoje })
      .eq('id', m.id);
    showToast(`Baixa registrada para ${m.associado_nome} (${formatCurrency(m.valor)}).`);
    await loadFinanceData();
  };

  const handleToggleLancamentoPago = async (l: any) => {
    const nextStatus = l.status === 'pago' ? 'pendente' : 'pago';
    await supabase
      .from('financeiro_lancamentos')
      .update({ status: nextStatus })
      .eq('id', l.id);
    showToast(`Lançamento marcado como ${nextStatus === 'pago' ? 'Pago' : 'Pendente'}.`);
    await loadFinanceData();
  };

  const handleSaveLancamento = async () => {
    const val = parseFloat(String(novoLancamento.valor).replace(/\./g, '').replace(',', '.'));
    if (!novoLancamento.descricao.trim() || isNaN(val) || val <= 0) return;

    setSavingLancamento(true);
    await supabase.from('financeiro_lancamentos').insert([
      {
        associacao_id: associationId,
        tipo: novoLancamento.tipo,
        categoria: novoLancamento.categoria,
        descricao: novoLancamento.descricao.trim(),
        centro_custo: novoLancamento.centro_custo,
        valor: val,
        vencimento: novoLancamento.vencimento,
        status: novoLancamento.status,
        referencia: 'MANUAL',
      },
    ]);
    setSavingLancamento(false);
    setIsModalOpen(false);
    setNovoLancamento({
      tipo: 'saida',
      categoria: 'Sinistros & Oficinas',
      descricao: '',
      centro_custo: 'Operacional',
      valor: '',
      vencimento: new Date().toISOString().slice(0, 10),
      status: 'pendente',
    });
    showToast('Lançamento financeiro registrado com sucesso.');
    await loadFinanceData();
  };

  const handleLiberarRepasse = async (consId: string, nome: string) => {
    const existing = repasses.find((r) => r.consultant_id === consId);
    const nowIso = new Date().toISOString();
    if (existing) {
      await supabase
        .from('financeiro_repasses')
        .update({ status: 'pago', pago_em: nowIso })
        .eq('id', existing.id);
    } else {
      await supabase.from('financeiro_repasses').insert([
        {
          associacao_id: associationId,
          consultant_id: consId,
          status: 'pago',
          pago_em: nowIso,
        },
      ]);
    }
    showToast(`Repasse de comissão liberado para ${nome}.`);
    await loadFinanceData();
  };

  const filteredMensalidades = mensalidades.filter((m) => {
    const matchesStatus = receberFilter === 'all' || m.situacao === receberFilter;
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      String(m.associado_nome || '').toLowerCase().includes(term) ||
      String(m.veiculo_placa || '').toLowerCase().includes(term) ||
      String(m.id_externo || '').toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  const filteredLancamentos = lancamentos.filter((l) => {
    const term = searchTerm.toLowerCase().trim();
    return (
      !term ||
      String(l.descricao || '').toLowerCase().includes(term) ||
      String(l.categoria || '').toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Toast Feedback */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-16 right-6 z-50 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shadow-2xl backdrop-blur-xl flex items-center gap-2"
          >
            <CheckCircle2 size={15} />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="premium-label mb-1 text-slate-600">Controladoria &amp; Caixa da Associação</p>
          <h1 className="premium-title text-2xl md:text-4xl uppercase tracking-tighter text-slate-900">
            Gestão Financeira
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadFinanceData}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl glass-card border border-slate-200 text-xs font-bold text-slate-700 hover:text-slate-900 flex items-center gap-2"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Atualizar</span>
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="premium-button text-xs flex items-center gap-2 py-2.5 px-5"
          >
            <Plus size={16} />
            <span>Novo Lançamento</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={36} className="animate-spin text-blue-500" />
        </div>
      ) : (
        <>
          {/* 4 KPI Cards Principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card p-5 border border-emerald-200 bg-emerald-500/[0.04]">
              <div className="flex items-center justify-between mb-3">
                <span className="premium-label text-emerald-600">Receita Realizada</span>
                <ArrowUpRight size={17} className="text-emerald-600" />
              </div>
              <p className="text-2xl font-black font-mono text-slate-900">{formatCurrency(totalEntradasPagas)}</p>
              <p className="text-xs text-slate-600 mt-1">Mensalidades + adesões liquidadas</p>
            </div>

            <div className="glass-card p-5 border border-amber-200 bg-amber-500/[0.04]">
              <div className="flex items-center justify-between mb-3">
                <span className="premium-label text-amber-600">A Receber / Atrasado</span>
                <Clock size={17} className="text-amber-600" />
              </div>
              <p className="text-2xl font-black font-mono text-slate-900">{formatCurrency(totalReceberAberto)}</p>
              <p className="text-xs text-rose-600 mt-1 font-semibold">
                {qtdAtrasadas} em atraso ({formatCurrency(totalAtrasado)})
              </p>
            </div>

            <div className="glass-card p-5 border border-rose-200 bg-rose-500/[0.04]">
              <div className="flex items-center justify-between mb-3">
                <span className="premium-label text-rose-600">Saídas &amp; Sinistros</span>
                <ArrowDownRight size={17} className="text-rose-600" />
              </div>
              <p className="text-2xl font-black font-mono text-slate-900">
                {formatCurrency(totalCustosOperacao)}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Eventos aprovados: {formatCurrency(custoEventosAprovados)}
              </p>
            </div>

            <div className="glass-card p-5 border border-blue-200 bg-blue-500/[0.06]">
              <div className="flex items-center justify-between mb-3">
                <span className="premium-label text-blue-600">Saldo Líquido Operacional</span>
                <TrendingUp size={17} className="text-blue-600" />
              </div>
              <p className="text-2xl font-black font-mono text-slate-900">{formatCurrency(saldoLiquido)}</p>
              <p className="text-xs text-emerald-600 mt-1 font-bold">Margem líquida: {margemPct}%</p>
            </div>
          </div>

          {/* Sub-abas */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200">
              {[
                { id: 'fluxo', label: 'Resumo Completo & Fluxo', icon: <Wallet size={14} /> },
                { id: 'receber', label: `Contas a Receber (${mensalidades.length})`, icon: <CreditCard size={14} /> },
                { id: 'pagar', label: `Lançamentos & Saídas (${lancamentos.length})`, icon: <Receipt size={14} /> },
                { id: 'comissoes', label: 'Comissões da Equipe', icon: <Users size={14} /> },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as FinanceTab)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                    activeTab === tab.id
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {(activeTab === 'receber' || activeTab === 'pagar') && (
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nome, placa ou descrição..."
                  className="w-full bg-slate-100/90 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500/50"
                />
              </div>
            )}
          </div>

          {/* TAB 1: RESUMO COMPLETO DA OPERAÇÃO & FLUXO DE CAIXA */}
          {activeTab === 'fluxo' && (
            <div className="space-y-6">
              {/* Bloco 1: DRE Gerencial Completa + Gráfico */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* DRE Gerencial Completa (5 colunas) */}
                <div className="lg:col-span-5 glass-card p-6 border border-slate-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-base font-extrabold text-slate-900">Resumo Completo da Operação (DRE)</h3>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        Consolidado
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mb-4">Demonstrativo de receitas, sinistros, comissões e resultado líquido</p>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center py-2 border-b border-slate-200">
                        <span className="text-slate-700 font-semibold">(+) Receita Bruta Faturada / Prevista</span>
                        <span className="font-mono font-bold text-slate-900">{formatCurrency(receitaBrutaPrevista)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 pl-3 text-slate-600">
                        <span>• Mensalidades Liquidadas (Lote SGA)</span>
                        <span className="font-mono text-emerald-600">{formatCurrency(totalMensalidadesLote)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 pl-3 text-slate-600">
                        <span>• Adesões Comerciais</span>
                        <span className="font-mono text-emerald-600">{formatCurrency(totalAdesoes)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 pl-3 border-b border-slate-200 text-amber-700/90">
                        <span>(-) Em Aberto / Inadimplência da Carteira</span>
                        <span className="font-mono">-{formatCurrency(totalReceberAberto)}</span>
                      </div>

                      <div className="flex justify-between items-center py-2 px-3 rounded-lg bg-emerald-50 border border-emerald-200">
                        <span className="text-emerald-700 font-bold">(=) Receita Líquida Realizada</span>
                        <span className="font-mono font-black text-emerald-700">{formatCurrency(totalEntradasPagas)}</span>
                      </div>

                      <div className="flex justify-between items-center py-1.5 pl-3 text-slate-700">
                        <span>(-) Sinistros, Oficinas &amp; Peças</span>
                        <span className="font-mono text-rose-700">-{formatCurrency(totalSinistrosLancamentos)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 pl-3 text-slate-700">
                        <span>(-) Assistência 24h &amp; Rastreadores</span>
                        <span className="font-mono text-rose-700">-{formatCurrency(totalAssistenciaRastreador)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 pl-3 text-slate-700">
                        <span>(-) Comissões Comerciais (Equipe)</span>
                        <span className="font-mono text-rose-700">-{formatCurrency(totalComissoesGeradas)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 pl-3 border-b border-slate-200 text-slate-700">
                        <span>(-) Despesas Administrativas &amp; Outras</span>
                        <span className="font-mono text-rose-700">-{formatCurrency(totalDespesasAdm + outrasSaidas)}</span>
                      </div>

                      <div className="flex justify-between items-center py-2.5 px-3 rounded-xl bg-blue-50 border border-blue-500/35 mt-2">
                        <div>
                          <span className="text-slate-900 font-extrabold block">(=) Resultado Líquido Realizado</span>
                          <span className="text-[10px] text-blue-700">Margem operacional: {margemPct}%</span>
                        </div>
                        <span className="font-mono text-base font-black text-slate-900">{formatCurrency(saldoLiquido)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-600">Projeção após recebimentos no prazo:</span>
                    <span className="font-mono font-bold text-blue-700">{formatCurrency(saldoProjetado)}</span>
                  </div>
                </div>

                {/* Gráfico Comparativo Mensal (7 colunas) */}
                <div className="lg:col-span-7 glass-card p-6 border border-slate-200 flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">Evolução de Receitas vs. Saídas</h3>
                      <p className="text-xs text-slate-600">Histórico consolidado dos últimos meses e comportamento do caixa</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100/90 border border-slate-200 text-slate-700 font-mono">
                        Sinistralidade Caixa: <strong className="text-blue-600">{indiceSinistralidadeCaixa}%</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100/90 border border-slate-200 text-slate-700 font-mono">
                        Adimplência: <strong className="text-emerald-600">{taxaAdimplenciaCarteira}%</strong>
                      </span>
                    </div>
                  </div>

                  <div className="h-[310px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={cashFlowChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                        <XAxis dataKey="mes" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis
                          tick={{ fill: '#94A3B8', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            borderColor: '#e2e8f0',
                            borderRadius: '12px',
                            color: '#0f172a',
                            fontSize: '12px',
                          }}
                          formatter={(value: any) => formatCurrency(Number(value))}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="Receitas" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Despesas" fill="#1E293B" stroke="#64748B" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Bloco 2: Resumo Executivo por Frente Operacional (3 Cards Clicáveis) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Carteira de Cobranças */}
                <div
                  onClick={() => setActiveTab('receber')}
                  className="glass-card p-5 border border-slate-200 hover:border-blue-200 cursor-pointer transition-all"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="premium-label text-blue-600">Carteira de Mensalidades</span>
                    <span className="text-[11px] font-bold text-blue-600">Abrir aba →</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Pagas ({qtdPagas})</span>
                      <span className="font-mono font-bold text-emerald-600">{formatCurrency(totalMensalidadesPagasCarteira)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Em Aberto no Prazo ({qtdAbertas})</span>
                      <span className="font-mono font-bold text-amber-700">{formatCurrency(totalEmAbertoNoPrazo)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Em Atraso ({qtdAtrasadas})</span>
                      <span className="font-mono font-bold text-rose-600">{formatCurrency(totalAtrasado)}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Compromissos & Pagamentos */}
                <div
                  onClick={() => setActiveTab('pagar')}
                  className="glass-card p-5 border border-slate-200 hover:border-blue-200 cursor-pointer transition-all"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="premium-label text-slate-700">Contas a Pagar &amp; Eventos</span>
                    <span className="text-[11px] font-bold text-blue-600">Abrir aba →</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Saídas Liquidadas</span>
                      <span className="font-mono font-bold text-slate-900">{formatCurrency(totalSaidasPagas)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Saídas Pendentes</span>
                      <span className="font-mono font-bold text-amber-700">{formatCurrency(totalSaidasPendentes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Eventos Aprovados ({eventos.length})</span>
                      <span className="font-mono font-bold text-blue-700">{formatCurrency(custoEventosAprovados)}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Comissões da Força de Vendas */}
                <div
                  onClick={() => setActiveTab('comissoes')}
                  className="glass-card p-5 border border-slate-200 hover:border-blue-200 cursor-pointer transition-all"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="premium-label text-emerald-600">Comissões da Equipe</span>
                    <span className="text-[11px] font-bold text-blue-600">Abrir aba →</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Gerado em Vendas</span>
                      <span className="font-mono font-bold text-slate-900">{formatCurrency(totalComissoesGeradas)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Repasses Já Pagos</span>
                      <span className="font-mono font-bold text-emerald-600">{formatCurrency(totalComissoesPagas)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Aguardando Liberação</span>
                      <span className="font-mono font-bold text-amber-700">{formatCurrency(totalComissoesPendentes)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CONTAS A RECEBER */}
          {activeTab === 'receber' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'atrasada', label: 'Atrasadas' },
                  { id: 'aberta', label: 'Em Aberto' },
                  { id: 'paga', label: 'Pagas' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReceberFilter(f.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      receberFilter === f.id
                        ? 'bg-blue-600/20 border-blue-500 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="glass-panel rounded-2xl overflow-hidden">
                {/* Mobile compact list (tap to reveal details) */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredMensalidades.map((m) => {
                    const key = `m-${m.id}`;
                    const isExpanded = expandedMobileId === key;
                    return (
                      <div key={m.id}>
                        <button
                          type="button"
                          onClick={() => setExpandedMobileId(isExpanded ? null : key)}
                          className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-900 truncate">{m.associado_nome}</p>
                            <p className="text-[11px] text-slate-600 truncate mt-0.5">
                              {m.veiculo_placa} • Venc. {new Date(m.data_vencimento + 'T12:00:00').toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <p className="font-mono text-xs font-bold text-slate-900">{formatCurrency(m.valor)}</p>
                              <span className={`text-[10px] font-bold ${
                                m.situacao === 'paga' ? 'text-emerald-600' : m.situacao === 'atrasada' ? 'text-rose-600' : 'text-amber-600'
                              }`}>
                                {m.situacao === 'paga' ? 'Paga' : m.situacao === 'atrasada' ? 'Atrasada' : 'Em Aberto'}
                              </span>
                            </div>
                            <ChevronDown size={15} className={`text-slate-600 transition-transform ${isExpanded ? 'rotate-180 text-slate-900' : ''}`} />
                          </div>
                        </button>
                        {isExpanded && (
                          <div className="px-3.5 pb-3.5 pt-2 bg-slate-50 border-t border-slate-200 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between text-slate-600">
                              <span className="font-mono">{m.id_externo} ({m.forma_pagamento || 'PIX/Boleto'})</span>
                              <span className="truncate ml-2">{m.veiculo_modelo}</span>
                            </div>
                            {m.situacao !== 'paga' ? (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => showToast(`Lembrete de pagamento enviado no WhatsApp para ${m.associado_nome}.`)}
                                  className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5"
                                >
                                  <MessageSquare size={13} />
                                  <span>Cobrar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleBaixaMensalidade(m)}
                                  className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-200 text-xs font-bold text-emerald-700"
                                >
                                  Dar Baixa
                                </button>
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-600 font-mono">
                                Pago em {m.data_pagamento ? new Date(m.data_pagamento + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr>
                        <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Cobrança</th>
                        <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Associado / Veículo</th>
                        <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Vencimento</th>
                        <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Valor</th>
                        <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Situação</th>
                        <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMensalidades.map((m) => (
                        <tr key={m.id} className="border-b border-slate-200 hover:bg-slate-100/80">
                          <td className="p-3.5 font-mono text-xs text-slate-600">
                            {m.id_externo}
                            <div className="text-[10px] text-slate-500">{m.forma_pagamento || 'PIX/Boleto'}</div>
                          </td>
                          <td className="p-3.5">
                            <p className="text-sm font-bold text-slate-900">{m.associado_nome}</p>
                            <p className="text-xs text-slate-600">{m.veiculo_placa} • {m.veiculo_modelo}</p>
                          </td>
                          <td className="p-3.5 font-mono text-xs text-slate-700">
                            {new Date(m.data_vencimento + 'T12:00:00').toLocaleDateString('pt-BR')}
                          </td>
                          <td className="p-3.5 font-mono text-sm font-bold text-slate-900">{formatCurrency(m.valor)}</td>
                          <td className="p-3.5">
                            {m.situacao === 'paga' ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200">
                                Paga
                              </span>
                            ) : m.situacao === 'atrasada' ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200">
                                Atrasada
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-600 border border-amber-200">
                                Em Aberto
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-right">
                            {m.situacao !== 'paga' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => showToast(`Lembrete de pagamento enviado no WhatsApp para ${m.associado_nome}.`)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                                >
                                  <MessageSquare size={12} />
                                  <span>Cobrar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleBaixaMensalidade(m)}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-200 text-xs font-bold text-emerald-700"
                                >
                                  Dar Baixa
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500 font-mono">
                                Pago em {m.data_pagamento ? new Date(m.data_pagamento + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONTAS A PAGAR & LANÇAMENTOS */}
          {activeTab === 'pagar' && (
            <div className="glass-panel rounded-2xl overflow-hidden">
              {/* Mobile compact list */}
              <div className="md:hidden divide-y divide-slate-200">
                {filteredLancamentos.map((l) => {
                  const key = `l-${l.id}`;
                  const isExpanded = expandedMobileId === key;
                  return (
                    <div key={l.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedMobileId(isExpanded ? null : key)}
                        className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-900 truncate">{l.descricao}</p>
                          <p className="text-[11px] text-slate-600 truncate mt-0.5">
                            {l.categoria} • {new Date(l.vencimento + 'T12:00:00').toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <p className={`font-mono text-xs font-bold ${l.tipo === 'entrada' ? 'text-emerald-600' : 'text-slate-900'}`}>
                              {l.tipo === 'entrada' ? '+' : '-'} {formatCurrency(l.valor)}
                            </p>
                            <span className={`text-[10px] font-bold ${l.status === 'pago' ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {l.status === 'pago' ? 'Liquidado' : 'Pendente'}
                            </span>
                          </div>
                          <ChevronDown size={15} className={`text-slate-600 transition-transform ${isExpanded ? 'rotate-180 text-slate-900' : ''}`} />
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-3.5 pb-3.5 pt-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
                          <div className="text-slate-600">
                            <span className="font-semibold text-slate-800">{l.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span> • {l.centro_custo}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleLancamentoPago(l)}
                            className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 shrink-0"
                          >
                            {l.status === 'pago' ? 'Reabrir' : 'Marcar Pago'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Tipo / Categoria</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Descrição</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Data</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Valor</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Status</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLancamentos.map((l) => (
                      <tr key={l.id} className="border-b border-slate-200 hover:bg-slate-100/80">
                        <td className="p-3.5">
                          <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md border ${
                            l.tipo === 'entrada'
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                              : 'bg-rose-50 text-rose-600 border-rose-200'
                          }`}>
                            {l.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                          </span>
                          <p className="text-xs text-slate-700 font-semibold mt-1">{l.categoria}</p>
                        </td>
                        <td className="p-3.5">
                          <p className="text-sm font-semibold text-slate-900">{l.descricao}</p>
                          <p className="text-[11px] text-slate-500">{l.centro_custo}</p>
                        </td>
                        <td className="p-3.5 font-mono text-xs text-slate-700">
                          {new Date(l.vencimento + 'T12:00:00').toLocaleDateString('pt-BR')}
                        </td>
                        <td className={`p-3.5 font-mono text-sm font-bold ${l.tipo === 'entrada' ? 'text-emerald-600' : 'text-slate-900'}`}>
                          {l.tipo === 'entrada' ? '+' : '-'} {formatCurrency(l.valor)}
                        </td>
                        <td className="p-3.5">
                          {l.status === 'pago' ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200">
                              Liquidado
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-600 border border-amber-200">
                              Pendente
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleLancamentoPago(l)}
                            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800"
                          >
                            {l.status === 'pago' ? 'Reabrir' : 'Marcar Pago'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: COMISSÕES DA EQUIPE */}
          {activeTab === 'comissoes' && (
            <div className="glass-panel rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-blue-50 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-700">
                  Cálculo automático baseado nas <strong>vendas convertidas</strong> no CRM (regra demonstração: 100% da 1ª mensalidade por adesão confirmada).
                </p>
              </div>
              {/* Mobile compact list */}
              <div className="md:hidden divide-y divide-slate-200">
                {commissionList.map((c) => {
                  const key = `c-${c.id}`;
                  const isExpanded = expandedMobileId === key;
                  return (
                    <div key={c.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedMobileId(isExpanded ? null : key)}
                        className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-900 truncate">{c.nome}</p>
                          <p className="text-[11px] text-slate-600 font-mono mt-0.5">
                            {c.totalCotacoes} cot. • <span className="text-emerald-600 font-bold">{c.vendasCount} vendas</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <p className="font-mono text-xs font-black text-slate-900">{formatCurrency(c.comissaoTotal)}</p>
                            <span className={`text-[10px] font-bold ${c.repasseStatus === 'pago' ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {c.repasseStatus === 'pago' ? 'Pago' : 'Aguardando'}
                            </span>
                          </div>
                          <ChevronDown size={15} className={`text-slate-600 transition-transform ${isExpanded ? 'rotate-180 text-slate-900' : ''}`} />
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-3.5 pb-3.5 pt-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-600 font-mono truncate">{c.whatsapp || 'Sem WhatsApp'}</span>
                          {c.repasseStatus !== 'pago' && c.comissaoTotal > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleLiberarRepasse(c.id, c.nome)}
                              className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-200 text-xs font-bold text-blue-700 shrink-0"
                            >
                              Liberar Repasse
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500 font-mono shrink-0">
                              {c.pagoEm ? new Date(c.pagoEm).toLocaleDateString('pt-BR') : '—'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[650px]">
                  <thead>
                    <tr>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Consultor</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600 text-center">Cotações</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600 text-center">Vendas Convertidas</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Comissão Gerada</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">Status Repasse</th>
                      <th className="p-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commissionList.map((c) => (
                      <tr key={c.id} className="border-b border-slate-200 hover:bg-slate-100/80">
                        <td className="p-3.5">
                          <p className="text-sm font-bold text-slate-900">{c.nome}</p>
                          <p className="text-xs text-slate-500">{c.whatsapp}</p>
                        </td>
                        <td className="p-3.5 text-center font-mono text-sm text-slate-700">{c.totalCotacoes}</td>
                        <td className="p-3.5 text-center font-mono text-sm font-bold text-emerald-600">{c.vendasCount}</td>
                        <td className="p-3.5 font-mono text-sm font-black text-slate-900">{formatCurrency(c.comissaoTotal)}</td>
                        <td className="p-3.5">
                          {c.repasseStatus === 'pago' ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200">
                              Repasse Pago
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-600 border border-amber-200">
                              Aguardando Liberação
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          {c.repasseStatus !== 'pago' && c.comissaoTotal > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleLiberarRepasse(c.id, c.nome)}
                              className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-200 text-xs font-bold text-blue-700"
                            >
                              Liberar Repasse
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500 font-mono">
                              {c.pagoEm ? new Date(c.pagoEm).toLocaleDateString('pt-BR') : '—'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Novo Lançamento */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900">Novo Lançamento Financeiro</h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setNovoLancamento({ ...novoLancamento, tipo: 'entrada', categoria: 'Mensalidades (Avulso)' })}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      novoLancamento.tipo === 'entrada'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-slate-100/90 border-slate-200 text-slate-600'
                    }`}
                  >
                    + Entrada / Receita
                  </button>
                  <button
                    type="button"
                    onClick={() => setNovoLancamento({ ...novoLancamento, tipo: 'saida', categoria: 'Sinistros & Oficinas' })}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      novoLancamento.tipo === 'saida'
                        ? 'bg-rose-50 border-rose-500 text-rose-700'
                        : 'bg-slate-100/90 border-slate-200 text-slate-600'
                    }`}
                  >
                    - Saída / Despesa
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Descrição *</label>
                  <input
                    type="text"
                    value={novoLancamento.descricao}
                    onChange={(e) => setNovoLancamento({ ...novoLancamento, descricao: e.target.value })}
                    placeholder="Ex: Pagamento Oficina Credenciada ou Adesão Avulsa"
                    className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Categoria</label>
                    <input
                      type="text"
                      value={novoLancamento.categoria}
                      onChange={(e) => setNovoLancamento({ ...novoLancamento, categoria: e.target.value })}
                      className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Valor (R$) *</label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      value={novoLancamento.valor}
                      onChange={(e) => setNovoLancamento({ ...novoLancamento, valor: e.target.value })}
                      placeholder="Ex: 1500.00"
                      className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Vencimento</label>
                    <input
                      type="date"
                      value={novoLancamento.vencimento}
                      onChange={(e) => setNovoLancamento({ ...novoLancamento, vencimento: e.target.value })}
                      className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Status</label>
                    <select
                      value={novoLancamento.status}
                      onChange={(e) => setNovoLancamento({ ...novoLancamento, status: e.target.value as any })}
                      className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                    >
                      <option value="pendente">Pendente</option>
                      <option value="pago">Liquidado / Pago</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="p-5 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveLancamento}
                  disabled={savingLancamento || !novoLancamento.descricao.trim() || !novoLancamento.valor}
                  className="premium-button text-xs py-2.5 px-5 flex items-center gap-2 disabled:opacity-50"
                >
                  {savingLancamento ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Registrar Lançamento</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FinanceManager;
