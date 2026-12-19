import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck, Search, RefreshCw, Loader2, Plus, Camera, FileText,
  MessageSquare, Copy, Check, Download, ExternalLink, AlertTriangle, CheckCircle2, Clock
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/supabasePagination';
import { useAssociation } from '../../contexts/AssociationContext';
import { useConsultorAuth } from '../../contexts/ConsultorAuthContext';
import {
  getOrCreateInspectionForQuote,
  getPublicInspectionUrl,
} from '../../services/inspectionService';
import {
  downloadInspectionPdfBlob,
  generateInspectionDossierPdf,
} from '../../utils/inspectionDossierPdf';
import {
  INSPECTION_REQUIRED_DOCS,
  INSPECTION_REQUIRED_PHOTOS,
  INSPECTION_STATUS_CONFIG,
  normalizeInspectionStatus,
  type InspectionRecord,
} from '../../types/inspection';

const InspectionDossierModal = React.lazy(() =>
  import('../../components/inspections/InspectionDossierModal').then((m) => ({
    default: m.InspectionDossierModal,
  }))
);

interface InspectionsManagerProps {
  mode?: 'admin' | 'consultor';
}

const InspectionsManager: React.FC<InspectionsManagerProps> = ({ mode = 'admin' }) => {
  const { associationData, theme } = useAssociation();
  const { consultor } = useConsultorAuth();
  const associationId = associationData?.id;
  const accentHex = theme?.colors?.glowHex || '#2563eb';

  const [loading, setLoading] = useState(true);
  const [tableMissingError, setTableMissingError] = useState('');
  const [inspections, setInspections] = useState<Array<InspectionRecord & { quote?: any }>>([]);
  const [quotes, setQuotes] = useState<any[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Modal de seleção de cotação para Nova Vistoria
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [creatingFromQuoteId, setCreatingFromQuoteId] = useState<string | null>(null);

  // Modal Dossiê / Preenchimento
  const [activeQuote, setActiveQuote] = useState<any | null>(null);

  const fetchData = useCallback(async () => {
    if (!associationId) return;
    setLoading(true);
    setTableMissingError('');

    try {
      // 1. Buscar cotações da associação (ou apenas do consultor se portal consultor)
      const qQuery = fetchAllRows<any>((from, to) => {
        let builder = supabase
          .from('quotes')
          .select('id, created_at, status, mensalidade, plano_selecionado, cliente_nome, cliente_whatsapp, placa, modelo, ano, valor_fipe, consultant_id, consultants(id, nome)')
          .eq('association_id', associationId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false });

        if (mode === 'consultor' && consultor?.id) {
          builder = builder.eq('consultant_id', consultor.id);
        }
        return builder.range(from, to);
      });

      // 2. Buscar vistorias
      let vBuilder = supabase
        .from('vistorias')
        .select('*')
        .eq('association_id', associationId)
        .order('updated_at', { ascending: false });

      if (mode === 'consultor' && consultor?.id) {
        vBuilder = vBuilder.eq('consultant_id', consultor.id);
      }

      const [quotesRes, vRes] = await Promise.all([qQuery, vBuilder]);

      const quotesList = quotesRes.data || [];
      setQuotes(quotesList);

      if (vRes.error) {
        const msg = String(vRes.error.message || '').toLowerCase();
        const code = String(vRes.error.code || '');
        if (code === '42P01' || code === 'PGRST205' || msg.includes('vistorias')) {
          setTableMissingError(
            'A tabela "vistorias" ainda não foi criada no Supabase. Rode o SQL do arquivo migration_vistorias.sql no SQL Editor do Supabase.'
          );
        }
        setInspections([]);
      } else {
        const qMap = new Map(quotesList.map((q: any) => [q.id, q]));
        const merged = (vRes.data || []).map((v: any) => ({
          ...v,
          quote: qMap.get(v.quote_id) || null,
        }));
        setInspections(merged);
      }
    } finally {
      setLoading(false);
    }
  }, [associationId, mode, consultor?.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const metrics = useMemo(() => {
    const total = inspections.length;
    const pendentes = inspections.filter((i) => {
      const s = normalizeInspectionStatus(i.status);
      return s === 'pendente' || s === 'em_preenchimento';
    }).length;
    const analise = inspections.filter((i) => normalizeInspectionStatus(i.status) === 'aguardando_analise').length;
    const aprovadas = inspections.filter((i) => normalizeInspectionStatus(i.status) === 'aprovada').length;
    return { total, pendentes, analise, aprovadas };
  }, [inspections]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return inspections.filter((insp) => {
      const s = normalizeInspectionStatus(insp.status);
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'pendentes' ? s === 'pendente' || s === 'em_preenchimento' : s === statusFilter);
      if (!matchStatus) return false;
      if (!term) return true;

      const nome = (insp.dados_associado?.nome || insp.quote?.cliente_nome || '').toLowerCase();
      const placa = (insp.dados_veiculo?.placa || insp.quote?.placa || '').toLowerCase();
      const modelo = (insp.dados_veiculo?.modelo || insp.quote?.modelo || '').toLowerCase();
      const token = (insp.token_publico || '').toLowerCase();
      return nome.includes(term) || placa.includes(term) || modelo.includes(term) || token.includes(term);
    });
  }, [inspections, statusFilter, search]);

  const quotesForPicker = useMemo(() => {
    const term = pickerSearch.trim().toLowerCase();
    return quotes
      .filter((q) => {
        if (!term) return true;
        return (
          (q.cliente_nome || '').toLowerCase().includes(term) ||
          (q.placa || '').toLowerCase().includes(term) ||
          (q.modelo || '').toLowerCase().includes(term)
        );
      })
      .slice(0, 30);
  }, [quotes, pickerSearch]);

  const handleStartFromQuote = async (quote: any) => {
    if (!associationId) return;
    setCreatingFromQuoteId(quote.id);
    const res = await getOrCreateInspectionForQuote(quote, associationId, mode);
    setCreatingFromQuoteId(null);

    if (res.error) {
      setTableMissingError(res.error);
      setShowPickerModal(false);
      return;
    }

    setShowPickerModal(false);
    await fetchData();
    setActiveQuote(quote);
  };

  const handleCopyLink = async (insp: InspectionRecord) => {
    const url = getPublicInspectionUrl(insp.token_publico);
    await navigator.clipboard.writeText(url);
    setCopiedId(insp.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleWhatsAppLink = (insp: InspectionRecord & { quote?: any }) => {
    const url = getPublicInspectionUrl(insp.token_publico);
    const assocName = associationData?.nome_fantasia || associationData?.nome || 'Associação';
    const nome = insp.dados_associado?.nome || insp.quote?.cliente_nome || 'Cliente';
    const veiculo = insp.dados_veiculo?.modelo || insp.quote?.modelo || 'seu veículo';
    const msg =
      `Olá ${nome}! 👋\n\n` +
      `Segue o link da *${assocName}* para preencher seus dados cadastrais, enviar os documentos e tirar as fotos da vistoria do veículo *${veiculo}*:\n\n` +
      `🔗 ${url}`;
    const phone = String(insp.dados_associado?.whatsapp || insp.quote?.cliente_whatsapp || '').replace(/\D/g, '');
    window.open(`${phone ? `https://wa.me/55${phone}` : 'https://wa.me/'}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadPdf = async (insp: InspectionRecord & { quote?: any }) => {
    setDownloadingId(insp.id);
    try {
      const blob = await generateInspectionDossierPdf(insp, insp.quote, associationData);
      downloadInspectionPdfBlob(blob, insp.dados_veiculo?.placa || insp.quote?.placa);
    } finally {
      setDownloadingId(null);
    }
  };

  const buildFallbackQuoteFromInspection = (insp: InspectionRecord & { quote?: any }) =>
    insp.quote || {
      id: insp.quote_id,
      association_id: insp.association_id,
      consultant_id: insp.consultant_id,
      cliente_nome: insp.dados_associado?.nome || 'Cliente',
      cliente_whatsapp: insp.dados_associado?.whatsapp || '',
      placa: insp.dados_veiculo?.placa || '',
      modelo: insp.dados_veiculo?.modelo || 'Veículo',
    };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 mb-1">
            <span
              className="text-xs font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md border"
              style={{ color: accentHex, borderColor: `${accentHex}35`, backgroundColor: `${accentHex}12` }}
            >
              Vistoria &amp; Cadastro
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-tight">
            Central de Vistorias Prévias
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Envie links de autovistoria, preencha vistorias presenciais e baixe o dossiê PDF completo para o cadastro.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2.5 bg-white border border-slate-200 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-50 transition-all"
            title="Atualizar"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => setShowPickerModal(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white flex items-center gap-2 shadow-sm hover:brightness-110 transition-all"
            style={{ backgroundColor: accentHex }}
          >
            <Plus size={15} />
            <span>Nova Vistoria</span>
          </button>
        </div>
      </div>

      {tableMissingError && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold uppercase text-[11px]">Configuração pendente no Supabase</p>
            <p className="mt-0.5">{tableMissingError}</p>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card p-4 bg-white border border-slate-200">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Total Vistorias</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{metrics.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Processos iniciados</p>
        </div>
        <div className="glass-card p-4 bg-white border border-slate-200">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">Em Preenchimento</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{metrics.pendentes}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Aguardando envio</p>
        </div>
        <div className="glass-card p-4 bg-white border border-slate-200">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Aguard. Análise</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{metrics.analise}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Prontas para conferir</p>
        </div>
        <div className="glass-card p-4 bg-white border border-slate-200">
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Aprovadas</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{metrics.aprovadas}</p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">Prontas p/ cadastro</p>
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="glass-card p-3 sm:p-4 bg-white border border-slate-200 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, placa, modelo ou protocolo..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {[
            { value: 'all', label: 'Todas' },
            { value: 'pendentes', label: 'Pendentes' },
            { value: 'aguardando_analise', label: 'Aguard. Análise' },
            { value: 'ajuste_solicitado', label: 'Ajuste' },
            { value: 'aprovada', label: 'Aprovadas' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                statusFilter === tab.value
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="flex items-center justify-center h-56">
          <Loader2 size={32} className="animate-spin text-blue-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-10 text-center bg-white border border-slate-200 space-y-3">
          <ClipboardCheck size={36} className="mx-auto text-slate-300" />
          <div>
            <p className="text-sm font-bold text-slate-900">Nenhuma vistoria encontrada</p>
            <p className="text-xs text-slate-500 mt-1">
              Clique em <strong>+ Nova Vistoria</strong> acima ou acesse o botão <strong>Vistoria</strong> dentro de qualquer cotação no CRM.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPickerModal(true)}
            className="px-4 py-2 rounded-xl text-xs font-black uppercase text-white inline-flex items-center gap-1.5"
            style={{ backgroundColor: accentHex }}
          >
            <Plus size={14} />
            <span>Iniciar Primeira Vistoria</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((insp) => {
            const st = normalizeInspectionStatus(insp.status);
            const cfg = INSPECTION_STATUS_CONFIG[st];
            const docsCount = INSPECTION_REQUIRED_DOCS.filter((d) =>
              (insp.arquivos || []).some((f) => f.key === d.key)
            ).length;
            const photosCount = INSPECTION_REQUIRED_PHOTOS.filter((p) =>
              (insp.arquivos || []).some((f) => f.key === p.key)
            ).length;

            return (
              <div
                key={insp.id}
                className="glass-card p-4 bg-white border border-slate-200 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-slate-900 truncate">
                        {insp.dados_associado?.nome || insp.quote?.cliente_nome || 'Cliente não informado'}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.borderColor}`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cfg.dotColor }} />
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 truncate">
                      {insp.dados_veiculo?.placa || insp.quote?.placa ? (
                        <span className="font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded mr-1.5 text-slate-800">
                          {insp.dados_veiculo?.placa || insp.quote?.placa}
                        </span>
                      ) : null}
                      <span>{insp.dados_veiculo?.modelo || insp.quote?.modelo || 'Veículo'}</span>
                    </p>
                  </div>

                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {new Date(insp.updated_at || insp.created_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>

                {/* Progresso checklist */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${docsCount === 3 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                    <FileText size={12} /> Docs: {docsCount}/3
                  </span>
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${photosCount === 6 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                    <Camera size={12} /> Fotos: {photosCount}/6
                  </span>
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border ${insp.assinatura_data_url ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                    {insp.assinatura_data_url ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                    {insp.assinatura_data_url ? 'Assinada' : 'Sem assinatura'}
                  </span>
                </div>

                {/* Ações */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveQuote(buildFallbackQuoteFromInspection(insp))}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-black uppercase text-white flex items-center gap-1.5 shadow-2xs hover:brightness-110"
                    style={{ backgroundColor: accentHex }}
                  >
                    <ClipboardCheck size={13} />
                    <span>Abrir / Preencher</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleWhatsAppLink(insp)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1"
                    title="Enviar link da vistoria no WhatsApp do cliente"
                  >
                    <MessageSquare size={12} />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyLink(insp)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1"
                    title="Copiar link público da vistoria"
                  >
                    {copiedId === insp.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedId === insp.id ? 'Copiado' : 'Link'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(insp)}
                    disabled={downloadingId === insp.id}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 inline-flex items-center gap-1 ml-auto"
                    title="Baixar PDF completo com dados, documentos e fotos"
                  >
                    {downloadingId === insp.id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                    <span>PDF Completo</span>
                  </button>

                  <a
                    href={getPublicInspectionUrl(insp.token_publico)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-900 border border-slate-200"
                    title="Abrir tela do cliente"
                  >
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Selecionar Cotação para Nova Vistoria */}
      {showPickerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase">Iniciar Vistoria de Cotação</h3>
                <p className="text-xs text-slate-500">Selecione a cotação do cliente para gerar o link ou preencher presencialmente</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPickerModal(false)}
                className="text-slate-500 hover:text-slate-900 text-xs font-bold px-2 py-1"
              >
                Fechar
              </button>
            </div>

            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Buscar por cliente, placa ou modelo..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-500"
                />
              </div>
            </div>

            <div className="p-3 overflow-y-auto styled-scrollbar space-y-2 flex-1">
              {quotesForPicker.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">Nenhuma cotação encontrada.</p>
              ) : (
                quotesForPicker.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    disabled={creatingFromQuoteId === q.id}
                    onClick={() => handleStartFromQuote(q)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {q.cliente_nome || 'Cliente não informado'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {q.placa ? `${q.placa} • ` : ''}{q.modelo}
                      </p>
                    </div>
                    <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                      {creatingFromQuoteId === q.id ? 'Abrindo...' : 'Selecionar →'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Dossiê / Preenchimento */}
      {activeQuote && (
        <Suspense fallback={null}>
          <InspectionDossierModal
            quote={activeQuote}
            isOpen={!!activeQuote}
            onClose={() => setActiveQuote(null)}
            actorRole={mode}
            onInspectionChanged={() => fetchData()}
            onQuoteUpdated={() => fetchData()}
            accentHex={accentHex}
          />
        </Suspense>
      )}
    </div>
  );
};

export default InspectionsManager;
