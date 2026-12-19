import React, { useEffect, useState } from 'react';
import {
  X, Camera, Copy, Check, ExternalLink, MessageSquare, Download,
  Loader2, AlertTriangle, Edit3, Eye, FileText, FileCheck2,
  XCircle, CheckCircle2, ClipboardCheck
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAssociation } from '../../contexts/AssociationContext';
import {
  buildCadastroCopyText,
  getOrCreateInspectionForQuote,
  getPublicInspectionUrl,
  reviewInspection,
} from '../../services/inspectionService';
import {
  downloadInspectionPdfBlob,
  generateInspectionDossierPdf,
} from '../../utils/inspectionDossierPdf';
import { updateQuoteCommercialStatus } from '../../utils/crmStatus';
import {
  ALL_INSPECTION_ITEMS,
  INSPECTION_STATUS_CONFIG,
  normalizeInspectionStatus,
  type InspectionFileItem,
  type InspectionRecord,
} from '../../types/inspection';
import { GuidedInspectionForm } from './GuidedInspectionForm';

interface InspectionDossierModalProps {
  quote: any;
  isOpen: boolean;
  onClose: () => void;
  actorRole?: 'consultor' | 'admin';
  onInspectionChanged?: (inspection: InspectionRecord) => void;
  onQuoteUpdated?: (updatedQuote: any) => void;
  accentHex?: string;
}

export const InspectionDossierModal: React.FC<InspectionDossierModalProps> = ({
  quote,
  isOpen,
  onClose,
  actorRole = 'consultor',
  onInspectionChanged,
  onQuoteUpdated,
  accentHex = '#2563eb',
}) => {
  const { associationData } = useAssociation();
  const associationId = associationData?.id || quote?.association_id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspection, setInspection] = useState<InspectionRecord | null>(null);
  const [viewMode, setViewMode] = useState<'dossier' | 'form'>('dossier');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCadastro, setCopiedCadastro] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localArquivos, setLocalArquivos] = useState<InspectionFileItem[]>([]);

  useEffect(() => {
    if (!isOpen || !quote?.id || !associationId) return;
    let mounted = true;
    setLoading(true);
    setError('');

    getOrCreateInspectionForQuote(quote, associationId, actorRole).then((res) => {
      if (!mounted) return;
      if (res.error || !res.data) {
        setError(res.error || 'Erro ao inicializar vistoria.');
      } else {
        setInspection(res.data);
        setLocalArquivos(res.data.arquivos || []);
        setReviewNote(res.data.observacoes_analise || '');
        // Se estiver vazia e recém-criada, abre no modo dossiê com botões claros de enviar link ou preencher presencial
        setViewMode('dossier');
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [isOpen, quote?.id, associationId, actorRole]);

  if (!isOpen || !quote) return null;

  const publicUrl = inspection ? getPublicInspectionUrl(inspection.token_publico) : '';

  const handleCopyLink = async () => {
    if (!publicUrl) return;
    await navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSendLinkWhatsApp = () => {
    if (!publicUrl) return;
    const assocName = associationData?.nome_fantasia || associationData?.nome || 'Associação';
    const nome = inspection?.dados_associado?.nome || quote.cliente_nome || 'Cliente';
    const veiculo = inspection?.dados_veiculo?.modelo || quote.modelo || 'seu veículo';
    const msg =
      `Olá ${nome}! 👋\n\n` +
      `Para concluir a proteção do veículo *${veiculo}* na *${assocName}*, acesse o link abaixo pelo celular para preencher os dados do cadastro, enviar os documentos e fazer as fotos da vistoria:\n\n` +
      `🔗 ${publicUrl}\n\n` +
      `É rápido e guiado passo a passo. Qualquer dúvida estou por aqui!`;

    const cleanPhone = String(inspection?.dados_associado?.whatsapp || quote.cliente_whatsapp || '').replace(/\D/g, '');
    const waBase = cleanPhone ? `https://wa.me/55${cleanPhone}` : 'https://wa.me/';
    window.open(`${waBase}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadFullPdf = async () => {
    if (!inspection) return;
    setGeneratingPdf(true);
    try {
      const blob = await generateInspectionDossierPdf(inspection, quote, associationData);
      downloadInspectionPdfBlob(blob, inspection.dados_veiculo?.placa || quote.placa);
    } catch (err: any) {
      alert(`Erro ao gerar PDF completo: ${err?.message || err}`);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleCopyCadastro = async () => {
    if (!inspection) return;
    const text = buildCadastroCopyText(inspection, quote);
    await navigator.clipboard.writeText(text);
    setCopiedCadastro(true);
    setTimeout(() => setCopiedCadastro(false), 2500);
  };

  const toggleItemReject = (key: string) => {
    setLocalArquivos((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        const nextStatus = f.status === 'recusado' ? 'ok' : 'recusado';
        return {
          ...f,
          status: nextStatus,
          motivo_recusa: nextStatus === 'recusado' ? (f.motivo_recusa || 'Foto/documento ilegível, reenviar') : undefined,
        };
      })
    );
  };

  const handleReview = async (nextStatus: 'aprovada' | 'ajuste_solicitado' | 'reprovada', convertQuote = false) => {
    if (!inspection) return;
    setReviewing(true);
    const res = await reviewInspection(inspection.id, nextStatus, reviewNote, localArquivos);
    if (res.data) {
      setInspection(res.data);
      setLocalArquivos(res.data.arquivos || []);
      onInspectionChanged?.(res.data);

      if (convertQuote && nextStatus === 'aprovada') {
        const conv = await updateQuoteCommercialStatus(supabase, quote.id, 'convertida');
        if (conv.success) {
          onQuoteUpdated?.({
            ...quote,
            status: 'convertida',
            converted_at: quote.converted_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
      }
    }
    setReviewing(false);
  };

  const st = normalizeInspectionStatus(inspection?.status);
  const stCfg = INSPECTION_STATUS_CONFIG[st];
  const assoc = inspection?.dados_associado || {};
  const veic = inspection?.dados_veiculo || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
              style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}35`, color: accentHex }}
            >
              <ClipboardCheck size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Vistoria Prévia &amp; Ficha de Cadastro
                </h3>
                {inspection && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${stCfg.badgeBg} ${stCfg.badgeText} ${stCfg.borderColor}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: stCfg.dotColor }} />
                    {stCfg.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">
                {quote.cliente_nome || 'Cliente'} • {quote.modelo} {quote.placa ? `(${quote.placa})` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto styled-scrollbar flex-1 space-y-5 bg-slate-50/40">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 size={32} className="animate-spin text-blue-600" />
              <p className="text-xs text-slate-500">Carregando vistoria...</p>
            </div>
          ) : error ? (
            <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle size={18} className="text-rose-600" />
                <span>Atenção ao configurar o banco</span>
              </div>
              <p>{error}</p>
            </div>
          ) : inspection && (
            <>
              {/* Barra de Modos & Link Público */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                      Coleta Híbrida (Cliente pelo WhatsApp ou Presencial pelo Consultor)
                    </p>
                    <p className="text-xs text-slate-500">
                      Envie o link ao cliente ou preencha agora mesmo nesta tela.
                    </p>
                  </div>

                  <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setViewMode('dossier')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                        viewMode === 'dossier' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye size={13} />
                      <span>Dossiê &amp; Arquivo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('form')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                        viewMode === 'form' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Edit3 size={13} />
                      <span>Preencher Presencial</span>
                    </button>
                  </div>
                </div>

                {/* Link Público de Autovistoria */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
                  <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 truncate">
                    {publicUrl}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5"
                    >
                      {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      <span>{copiedLink ? 'Copiado!' : 'Copiar Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSendLinkWhatsApp}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <MessageSquare size={13} />
                      <span>Enviar no WhatsApp</span>
                    </button>
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900"
                      title="Abrir link de vistoria"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              </div>

              {viewMode === 'form' ? (
                <GuidedInspectionForm
                  inspection={inspection}
                  quote={quote}
                  mode={actorRole}
                  accentHex={accentHex}
                  onUpdated={(upd) => {
                    setInspection(upd);
                    setLocalArquivos(upd.arquivos || []);
                    onInspectionChanged?.(upd);
                  }}
                  onSubmitted={(sub) => {
                    setInspection(sub);
                    setLocalArquivos(sub.arquivos || []);
                    onInspectionChanged?.(sub);
                    setViewMode('dossier');
                  }}
                />
              ) : (
                <div className="space-y-4">
                  {/* Ações de Exportação para o Cadastro (Arquivo Único com Tudo!) */}
                  <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-blue-900">
                        Arquivo Completo para o Setor de Cadastro
                      </h4>
                      <p className="text-xs text-blue-700 mt-0.5">
                        Gera um único PDF organizado com todos os dados cadastrais, veículo, avarias, assinatura, documentos e fotos da vistoria.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={handleCopyCadastro}
                        className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-blue-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5"
                      >
                        {copiedCadastro ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                        <span>{copiedCadastro ? 'Ficha Copiada!' : 'Copiar Ficha (Texto)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadFullPdf}
                        disabled={generatingPdf}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
                      >
                        {generatingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                        <span>{generatingPdf ? 'Montando PDF...' : 'Baixar Arquivo Completo (PDF)'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Resumo dos Dados Preenchidos */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                      <h4 className="font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
                        Dados do Associado
                      </h4>
                      <p><span className="text-slate-500">Nome:</span> <strong>{assoc.nome || '—'}</strong></p>
                      <p><span className="text-slate-500">CPF/CNPJ:</span> <strong>{assoc.cpf_cnpj || '—'}</strong> • <span className="text-slate-500">RG/CNH:</span> <strong>{assoc.rg_cnh || '—'}</strong></p>
                      <p><span className="text-slate-500">Nasc.:</span> <strong>{assoc.data_nascimento || '—'}</strong> • <span className="text-slate-500">Venc.:</span> <strong>Dia {assoc.dia_vencimento || '10'}</strong></p>
                      <p><span className="text-slate-500">WhatsApp:</span> <strong>{assoc.whatsapp || '—'}</strong> • <span className="text-slate-500">E-mail:</span> <strong>{assoc.email || '—'}</strong></p>
                      <p>
                        <span className="text-slate-500">Endereço:</span>{' '}
                        <strong>
                          {assoc.logradouro ? `${assoc.logradouro}, ${assoc.numero || 'S/N'}` : '—'}
                          {assoc.bairro ? ` — ${assoc.bairro}` : ''}
                          {assoc.cidade ? ` (${assoc.cidade}/${assoc.uf || ''})` : ''}
                          {assoc.cep ? ` • CEP ${assoc.cep}` : ''}
                        </strong>
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                      <h4 className="font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
                        Dados do Veículo &amp; Avarias
                      </h4>
                      <p><span className="text-slate-500">Modelo:</span> <strong>{veic.modelo || '—'}</strong></p>
                      <p><span className="text-slate-500">Placa:</span> <strong className="font-mono">{veic.placa || '—'}</strong> • <span className="text-slate-500">Ano:</span> <strong>{veic.ano_fab || '—'}/{veic.ano_mod || '—'}</strong> • <span className="text-slate-500">Cor:</span> <strong>{veic.cor || '—'}</strong></p>
                      <p><span className="text-slate-500">Renavam:</span> <strong className="font-mono">{veic.renavam || '—'}</strong></p>
                      <p><span className="text-slate-500">Chassi:</span> <strong className="font-mono">{veic.chassi || '—'}</strong></p>
                      <p>
                        <span className="text-slate-500">Uso:</span> <strong>{veic.categoria_uso || 'Particular'}</strong> •{' '}
                        <span className="text-slate-500">KM:</span> <strong>{veic.km_atual || '—'}</strong> •{' '}
                        <span className="text-slate-500">GNV:</span> <strong>{veic.possui_gnv ? 'Sim' : 'Não'}</strong> •{' '}
                        <span className="text-slate-500">Rastreador:</span> <strong>{veic.possui_rastreador ? 'Sim' : 'Não'}</strong>
                      </p>
                      <p>
                        <span className="text-slate-500">Avarias apontadas:</span>{' '}
                        <strong>
                          {(inspection.avarias || []).length === 0
                            ? 'Nenhuma'
                            : inspection.avarias.map((av) => `${av.parte} (${av.tipo})`).join('; ')}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Galeria de Documentos & Fotos (9 itens do checklist) */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <Camera size={14} style={{ color: accentHex }} />
                        <span>Documentos &amp; Fotos da Vistoria ({localArquivos.length} de {ALL_INSPECTION_ITEMS.length})</span>
                      </h4>
                      <span className="text-[11px] text-slate-500">
                        Clique na imagem para ampliar ou marcar para reenvio
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {ALL_INSPECTION_ITEMS.map((req) => {
                        const file = localArquivos.find((a) => a.key === req.key);
                        const isPdf = file?.mime_type === 'application/pdf' || file?.url?.startsWith('data:application/pdf');
                        const rejected = file?.status === 'recusado';

                        return (
                          <div
                            key={req.key}
                            className={`rounded-xl border p-2.5 flex flex-col gap-2 ${
                              rejected
                                ? 'border-orange-300 bg-orange-50/70'
                                : file
                                ? 'border-slate-200 bg-slate-50/60'
                                : 'border-dashed border-slate-200 bg-slate-50/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-slate-800 truncate">{req.label}</span>
                              {file ? (
                                <span
                                  className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                                    rejected ? 'bg-orange-100 text-orange-700' : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {rejected ? 'Reenviar' : 'OK'}
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Falta</span>
                              )}
                            </div>

                            {file ? (
                              <>
                                {isPdf ? (
                                  <a
                                    href={file.url}
                                    download={`${req.key}.pdf`}
                                    className="h-24 rounded-lg bg-blue-50 border border-blue-200 flex flex-col items-center justify-center text-blue-700 hover:bg-blue-100 transition-colors"
                                  >
                                    <FileCheck2 size={24} />
                                    <span className="text-[10px] font-bold mt-1">Baixar PDF</span>
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewUrl(file.url)}
                                    className="h-24 rounded-lg overflow-hidden border border-slate-200 bg-white block w-full"
                                  >
                                    <img src={file.url} alt={req.label} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                                  </button>
                                )}

                                <div className="flex items-center justify-between gap-1 pt-0.5">
                                  <a
                                    href={file.url}
                                    download={`${req.key}_${quote.placa || 'vistoria'}.${isPdf ? 'pdf' : 'jpg'}`}
                                    className="text-[10px] font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                                  >
                                    <Download size={10} /> Baixar
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => toggleItemReject(req.key)}
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded border transition-colors ${
                                      rejected
                                        ? 'bg-orange-600 text-white border-orange-600'
                                        : 'bg-white text-slate-600 hover:text-orange-600 border-slate-200'
                                    }`}
                                  >
                                    {rejected ? 'Marcado p/ reenvio' : 'Solicitar reenvio'}
                                  </button>
                                </div>
                              </>
                            ) : (
                              <div className="h-24 rounded-lg bg-slate-100/70 flex items-center justify-center text-[11px] text-slate-400 text-center px-2">
                                Aguardando envio
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Análise / Aprovação pelo Cadastro */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <FileText size={14} style={{ color: accentHex }} />
                      <span>Conferência &amp; Parecer do Cadastro</span>
                    </h4>
                    <textarea
                      rows={2}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Observações da análise ou instrução para o cliente caso solicite reenvio de foto..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-500 resize-none"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => handleReview('reprovada', false)}
                        className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <XCircle size={14} />
                        <span>Reprovar</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => handleReview('ajuste_solicitado', false)}
                        className="px-3.5 py-2 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <AlertTriangle size={14} />
                        <span>Solicitar Ajuste</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => handleReview('aprovada', true)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm"
                      >
                        {reviewing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                        <span>Aprovar Vistoria &amp; Converter</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Lightbox para ampliar foto */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] bg-white p-2 rounded-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-lg"
            >
              <X size={16} />
            </button>
            <img src={previewUrl} alt="Visualização ampliada" className="max-h-[82vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
};
