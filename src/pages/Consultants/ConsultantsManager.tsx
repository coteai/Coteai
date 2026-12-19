import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Plus, Edit3, Trash2, CheckCircle, X, Save, AlertCircle, Loader2, Search, Zap, TrendingUp, Award, DollarSign, FileText, ChevronDown } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/supabasePagination';
import { useAssociation } from '../../contexts/AssociationContext';
import { normalizeCommercialStatus } from '../../utils/crmStatus';

type Consultant = {
  id: string;
  association_id: string;
  nome: string;
  whatsapp: string;
  email: string;
  senha?: string;
  ativo: boolean;
  created_at: string;
  quotesCount?: number;
  salesCount?: number;
  revenue?: number;
  convRateNum?: number;
  convRate?: string;
};

const ConsultantsManager = () => {
  const { associationData } = useAssociation();
  const associationId = associationData?.id;
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingConsultant, setEditingConsultant] = useState<Partial<Consultant> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedConsultantId, setExpandedConsultantId] = useState<string | null>(null);

  // Fetch Consultores e Estatísticas de Conversão
  useEffect(() => {
    if (associationId) {
      fetchConsultants();
    }
  }, [associationId]);

  const fetchConsultants = async () => {
    if (!associationId) return;
    setLoading(true);
    try {
      const [{ data: consData }, { data: quotesData }] = await Promise.all([
        supabase
          .from('consultants')
          .select('*')
          .eq('association_id', associationId)
          .order('created_at', { ascending: false }),
        fetchAllRows((from, to) =>
          supabase
            .from('quotes')
            .select('id, consultant_id, status, mensalidade')
            .eq('association_id', associationId)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)
        ),
      ]);

      const quotes = quotesData || [];
      const statsMap: Record<string, { quotes: number; sales: number; revenue: number }> = {};

      quotes.forEach((q) => {
        if (q.consultant_id) {
          if (!statsMap[q.consultant_id]) {
            statsMap[q.consultant_id] = { quotes: 0, sales: 0, revenue: 0 };
          }
          statsMap[q.consultant_id].quotes++;
          const st = normalizeCommercialStatus(q.status);
          if (st === 'convertida') {
            statsMap[q.consultant_id].sales++;
            statsMap[q.consultant_id].revenue += Number(q.mensalidade) || 0;
          }
        }
      });

      const enriched: Consultant[] = (consData || []).map((c: any) => {
        const stats = statsMap[c.id] || { quotes: 0, sales: 0, revenue: 0 };
        const rate = stats.quotes > 0 ? (stats.sales / stats.quotes) * 100 : 0;
        return {
          ...c,
          quotesCount: stats.quotes,
          salesCount: stats.sales,
          revenue: stats.revenue,
          convRateNum: rate,
          convRate: rate.toFixed(1),
        };
      });

      setConsultants(enriched);
    } catch (err) {
      console.error('Erro ao buscar consultores:', err);
    } finally {
      setLoading(false);
    }
  };

  const openNew = () => {
    setEditingConsultant({
      nome: '',
      whatsapp: '',
      email: '',
      senha: '',
      ativo: true,
    });
    setError('');
  };

  const handleSave = async () => {
    if (!associationId || !editingConsultant || !editingConsultant.nome?.trim()) {
      setError('O nome é obrigatório.');
      return;
    }

    setSaving(true);
    setError('');

    const payload = {
      association_id: associationId,
      nome: editingConsultant.nome.trim(),
      whatsapp: editingConsultant.whatsapp?.trim() || null,
      email: editingConsultant.email?.trim() || null,
      senha: editingConsultant.senha?.trim() || null,
      ativo: editingConsultant.ativo ?? true,
    };

    let err;
    if (editingConsultant.id) {
      ({ error: err } = await supabase.from('consultants').update(payload).eq('id', editingConsultant.id));
    } else {
      ({ error: err } = await supabase.from('consultants').insert(payload));
    }

    if (err) {
      setError(err.message);
    } else {
      setEditingConsultant(null);
      await fetchConsultants();
    }
    setSaving(false);
  };

  const toggleActive = async (consultant: Consultant) => {
    await supabase.from('consultants').update({ ativo: !consultant.ativo }).eq('id', consultant.id);
    await fetchConsultants();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente remover este consultor? O histórico de vendas pode ser afetado.')) return;
    await supabase.from('consultants').delete().eq('id', id);
    await fetchConsultants();
  };

  const filteredConsultants = consultants.filter((c) =>
    c.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Métricas agregadas da equipe
  const totalConsultants = consultants.length;
  const activeConsultants = consultants.filter((c) => c.ativo).length;
  const totalTeamQuotes = consultants.reduce((acc, c) => acc + (c.quotesCount || 0), 0);
  const totalTeamSales = consultants.reduce((acc, c) => acc + (c.salesCount || 0), 0);
  const teamAvgRate = totalTeamQuotes > 0 ? ((totalTeamSales / totalTeamQuotes) * 100).toFixed(1) : '0.0';
  const topPerformer = [...consultants]
    .filter((c) => (c.quotesCount || 0) > 0)
    .sort((a, b) => (b.convRateNum || 0) - (a.convRateNum || 0))[0] || null;

  return (
    <div className="space-y-5 md:space-y-8 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3">
        <div>
          <h1 className="premium-title text-2xl md:text-4xl uppercase tracking-tighter mb-1">Gestão de Equipe</h1>
          <p className="text-slate-600 text-sm">Acompanhe a performance, taxa de conversão e acessos dos consultores.</p>
        </div>
        <button onClick={openNew} className="premium-button flex items-center space-x-2 shrink-0 w-full sm:w-auto justify-center">
          <Plus size={18} />
          <span>+ Novo Consultor</span>
        </button>
      </div>

      {/* KPI Cards de Performance da Equipe */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="glass-card p-4 rounded-2xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Total da Equipe</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{totalConsultants}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{activeConsultants} ativos na plataforma</p>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Total de Cotações</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{totalTeamQuotes}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{totalTeamSales} vendas convertidas</p>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-emerald-200 bg-emerald-50">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Taxa Média da Equipe</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{teamAvgRate}%</p>
          <p className="text-[11px] text-slate-600 mt-0.5">Eficiência comercial geral</p>
        </div>

        <div className="glass-card p-4 rounded-2xl border border-violet-200 bg-violet-50">
          <p className="text-[10px] font-bold uppercase tracking-wider text-violet-600">Top Conversão</p>
          <p className="text-xl font-black text-slate-900 mt-1 truncate">
            {topPerformer ? topPerformer.nome.split(' ')[0] : '—'}
          </p>
          <p className="text-[11px] text-violet-600 font-bold mt-0.5 font-mono">
            {topPerformer ? `${topPerformer.convRate}% (${topPerformer.salesCount} vendas)` : 'Sem vendas'}
          </p>
        </div>
      </div>

      {/* FILTER TRAY */}
      <div className="glass-card p-3 rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3 border border-slate-200">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Buscar consultor por nome ou e-mail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-100/90 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-slate-900 text-sm focus:outline-none focus:border-slate-300 transition-all font-medium"
          />
        </div>
        <div className="text-sm text-slate-500 font-medium">
          Total: <span className="text-slate-900">{filteredConsultants.length}</span>
        </div>
      </div>

      {/* MOBILE: LISTA COMPACTADA (TOQUE PARA EXPANDIR) */}
      <div className="md:hidden glass-panel rounded-2xl overflow-hidden border border-slate-200 divide-y divide-slate-200">
        {loading ? (
          <div className="p-10 text-center">
            <Loader2 size={28} className="animate-spin text-slate-600 mx-auto" />
          </div>
        ) : filteredConsultants.length === 0 ? (
          <div className="p-10 text-center">
            <Users size={36} className="text-slate-400 mx-auto mb-3" />
            <p className="text-slate-900 font-bold text-sm">Nenhum consultor encontrado</p>
            <p className="text-slate-500 text-xs mt-1">Cadastre sua equipe para que eles gerem cotações.</p>
          </div>
        ) : (
          filteredConsultants.map((consultant) => {
            const isExpanded = expandedConsultantId === consultant.id;
            return (
              <div key={consultant.id} className="transition-colors">
                <button
                  type="button"
                  onClick={() => setExpandedConsultantId(isExpanded ? null : consultant.id)}
                  className="w-full p-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 active:bg-slate-50/80"
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border uppercase font-black text-xs relative
                      ${consultant.ativo ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                      {consultant.nome.charAt(0)}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0B1120] ${
                          consultant.ativo ? 'bg-emerald-400' : 'bg-red-400'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 text-sm truncate">{consultant.nome}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5 font-mono">
                        {consultant.quotesCount || 0} cot. • <span className="text-emerald-600 font-bold">{consultant.salesCount || 0} vendas</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-mono border ${
                      (consultant.convRateNum || 0) >= 15
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        : (consultant.convRateNum || 0) >= 5
                        ? 'bg-blue-50 text-blue-600 border-blue-200'
                        : (consultant.quotesCount || 0) > 0
                        ? 'bg-slate-50 text-slate-700 border-slate-200'
                        : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}>
                      {consultant.convRate || '0.0'}%
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-slate-600 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-slate-900' : ''}`}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2 bg-slate-50 border-t border-slate-200 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-200">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Status & Cadastro</span>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className={`font-bold text-xs ${consultant.ativo ? 'text-emerald-600' : 'text-red-600'}`}>
                            {consultant.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                          <span className="text-[11px] text-slate-600 font-mono">
                            {new Date(consultant.created_at).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-200">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Desempenho</span>
                        <div className="mt-1 font-mono font-bold text-slate-900 text-xs">
                          {consultant.quotesCount || 0} cot. / {consultant.salesCount || 0} vendas
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-200 text-xs space-y-1">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Contato</span>
                      <p className="text-slate-800 font-medium">{consultant.whatsapp || 'Sem WhatsApp'}</p>
                      <p className="text-slate-600 font-mono text-[11px] break-all">{consultant.email || 'Sem e-mail'}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => toggleActive(consultant)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors ${
                          consultant.ativo
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        <CheckCircle size={13} />
                        <span>{consultant.ativo ? 'Bloquear' : 'Liberar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingConsultant(consultant)}
                        className="px-2.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-bold flex items-center justify-center space-x-1.5"
                      >
                        <Edit3 size={13} />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(consultant.id)}
                        className="px-2.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold flex items-center justify-center space-x-1.5"
                      >
                        <Trash2 size={13} />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* LIST/TABLE COM TAXA DE CONVERSÃO (DESKTOP) */}
      <div className="hidden md:block glass-panel overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-600 uppercase tracking-widest">Consultor</th>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-600 uppercase tracking-widest text-center">Cotações</th>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-600 uppercase tracking-widest text-center">Vendas</th>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-emerald-600 uppercase tracking-widest text-center">Taxa de Conversão</th>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-600 uppercase tracking-widest hidden md:table-cell">Contato</th>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-600 uppercase tracking-widest text-center">Status</th>
                <th className="p-3.5 border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-600 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center">
                    <Loader2 size={32} className="animate-spin text-slate-600 mx-auto" />
                  </td>
                </tr>
              ) : filteredConsultants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center">
                    <Users size={40} className="text-slate-400 mx-auto mb-3" />
                    <p className="text-slate-900 font-bold">Nenhum consultor encontrado</p>
                    <p className="text-slate-500 text-sm">Cadastre sua equipe para que eles gerem cotações.</p>
                  </td>
                </tr>
              ) : (
                filteredConsultants.map((consultant) => (
                  <tr key={consultant.id} className="hover:bg-slate-100/80 transition-colors border-b border-slate-200 group">
                    <td className="p-3.5">
                      <div className="flex items-center space-x-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border uppercase font-black text-xs
                          ${consultant.ativo ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                          {consultant.nome.charAt(0)}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-slate-900 text-sm truncate">{consultant.nome}</span>
                          <span className="text-xs text-slate-500">{new Date(consultant.created_at).toLocaleDateString('pt-BR')}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="font-mono text-sm text-slate-800 font-bold">{consultant.quotesCount || 0}</span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="font-mono text-sm text-emerald-600 font-extrabold">{consultant.salesCount || 0}</span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold font-mono border ${
                        (consultant.convRateNum || 0) >= 15
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                          : (consultant.convRateNum || 0) >= 5
                          ? 'bg-blue-50 text-blue-600 border-blue-200'
                          : (consultant.quotesCount || 0) > 0
                          ? 'bg-slate-50 text-slate-700 border-slate-200'
                          : 'bg-slate-100 text-slate-500 border-slate-300'
                      }`}>
                        {consultant.convRate || '0.0'}%
                      </span>
                    </td>
                    <td className="p-3.5 hidden md:table-cell">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-slate-700">{consultant.whatsapp || '—'}</span>
                        <span className="text-xs text-slate-500 font-mono">{consultant.email || '—'}</span>
                      </div>
                    </td>
                    <td className="p-3.5 text-center">
                      {consultant.ativo ? (
                        <span className="inline-flex items-center space-x-1.5 px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-600">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                          <span>Ativo</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 px-2 py-1 rounded-lg border border-red-200 bg-red-50 text-xs font-bold text-red-600">
                          <div className="w-1.5 h-1.5 rounded-full bg-red-400"></div>
                          <span>Inativo</span>
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <button
                          onClick={() => toggleActive(consultant)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            consultant.ativo
                              ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                              : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={consultant.ativo ? 'Bloquear' : 'Liberar'}
                        >
                          <CheckCircle size={15} />
                        </button>
                        <button
                          onClick={() => setEditingConsultant(consultant)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Editar Consultor"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(consultant.id)}
                          className="p-1.5 text-red-500/50 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
                          title="Remover Consultor"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Novo/Editar Consultor */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {editingConsultant && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-white backdrop-blur-sm">
              <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
                className="bg-white border border-slate-200 shadow-[0_0_60px_rgba(15,23,42,0.12)] rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden relative">
                <div className="absolute top-0 w-full h-px bg-slate-100"></div>

                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-slate-200 flex justify-between items-center shrink-0">
                  <h3 className="text-lg sm:text-xl font-black text-slate-900">{editingConsultant.id ? 'Editar Consultor' : 'Novo Consultor'}</h3>
                  <button onClick={() => setEditingConsultant(null)} className="p-2 text-slate-600 hover:text-slate-900 bg-slate-50 rounded-full hover:bg-red-50 transition-all">
                    <X size={20} />
                  </button>
                </div>

                {/* Body */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5">
                {error && (
                  <div className="flex items-center space-x-3 bg-red-50 border border-red-200 text-red-600 rounded-xl px-4 py-3 text-sm">
                    <AlertCircle size={16} className="shrink-0" /><span>{error}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Nome Completo *</label>
                  <input type="text" value={editingConsultant.nome || ''}
                    onChange={e => setEditingConsultant({ ...editingConsultant, nome: e.target.value })}
                    placeholder="Ex: João da Silva"
                    className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-slate-300 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Login / E-mail</label>
                  <input type="email" value={editingConsultant.email || ''}
                    onChange={e => setEditingConsultant({ ...editingConsultant, email: e.target.value })}
                    placeholder="E-mail de acesso ao CRM"
                    className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-slate-300 transition-colors"
                  />
                  <p className="text-xs text-slate-400 mt-1">Este e-mail será usado para o consultor logar na plataforma.</p>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">WhatsApp</label>
                  <input type="text" value={editingConsultant.whatsapp || ''}
                    onChange={e => setEditingConsultant({ ...editingConsultant, whatsapp: e.target.value })}
                    placeholder="(00) 00000-0000"
                    className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-slate-300 transition-colors font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Senha de Acesso</label>
                  <div className="flex space-x-2">
                    <input type="text" value={editingConsultant.senha || ''}
                      onChange={e => setEditingConsultant({ ...editingConsultant, senha: e.target.value })}
                      placeholder="••••••••"
                      className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-slate-300 transition-colors font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingConsultant({ ...editingConsultant, senha: Math.random().toString(36).slice(-8) })}
                      className="px-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center shrink-0"
                      title="Gerar Senha"
                    >
                      <Zap size={18} />
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Senha que o consultor usará para logar no portal.</p>
                </div>

                <div className="pt-2">
                  <label className="flex items-center space-x-3 cursor-pointer group">
                    <input type="checkbox" checked={editingConsultant.ativo}
                      onChange={e => setEditingConsultant({ ...editingConsultant, ativo: e.target.checked })}
                      className="hidden"
                    />
                    <div className={`w-12 h-6 rounded-full flex items-center p-1 transition-colors ${editingConsultant.ativo ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                      <div className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${editingConsultant.ativo ? 'translate-x-6' : ''}`}></div>
                    </div>
                    <span className="text-sm font-bold text-slate-900">Acesso Ativo</span>
                  </label>
                  <p className="text-xs text-slate-500 mt-2">
                    {editingConsultant.ativo ? 'Consultor poderá logar e gerar novas cotações.' : 'Acesso bloqueado. O consultor não poderá logar na plataforma.'}
                  </p>
                </div>
              </div>

                {/* Footer */}
                <div className="shrink-0 p-5 sm:p-6 border-t border-slate-200 bg-slate-50 flex justify-end space-x-3">
                  <button onClick={() => setEditingConsultant(null)} className="px-5 py-3 text-slate-600 font-bold hover:text-slate-900 transition-colors">
                    Cancelar
                  </button>
                  <button onClick={handleSave} disabled={saving} className="premium-button flex items-center space-x-2 disabled:opacity-50 min-w-[140px] justify-center">
                    {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    <span>{saving ? 'Salvando...' : 'Salvar Dados'}</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};

export default ConsultantsManager;
