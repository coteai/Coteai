import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X, FileText, Share2, Download, Copy, Check, Smartphone, Loader2,
  Zap, ShieldCheck, Send, MessageSquare, User, Phone, Calendar, Car
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAssociation } from '../../contexts/AssociationContext';
import { useConsultorAuth } from '../../contexts/ConsultorAuthContext';
import { getThemeConfig } from '../../utils/themePresets';
import {
  COMMERCIAL_STATUSES,
  normalizeCommercialStatus,
  updateQuoteCommercialStatus,
} from '../../utils/crmStatus';
import {
  buildProposalShareText,
  downloadPdfBlob,
  fetchFullQuoteById,
  formatCurrencyBRL,
  generateProposalPdfBlob,
  normalizeQuotePlans,
  openWhatsAppProposal,
  sharePdfBlob,
} from '../../utils/proposalShare';
import { ProposalPdfPages } from './ProposalPdfPages';

interface ProposalShareModalProps {
  quote: any;
  isOpen: boolean;
  onClose: () => void;
  onQuoteUpdated?: (updatedQuote: any) => void;
  onOpenCrmEdit?: (quote: any) => void;
  accentHex?: string;
}

export const ProposalShareModal: React.FC<ProposalShareModalProps> = ({
  quote,
  isOpen,
  onClose,
  onQuoteUpdated,
  onOpenCrmEdit,
  accentHex = '#10b981',
}) => {
  const { associationData, proposalTheme } = useAssociation();
  const { consultor } = useConsultorAuth();

  const [fullQuote, setFullQuote] = useState<any>(quote);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [markingSent, setMarkingSent] = useState(false);

  const pdfRef = useRef<HTMLDivElement>(null);
  const theme = consultor ? getThemeConfig(consultor.tema_cor || 'emerald') : proposalTheme;

  useEffect(() => {
    setFullQuote(quote);
    setFeedback(null);
    setCopied(false);

    if (!isOpen || !quote?.id) return;

    // Fetch full quote including `planos_cotados` if missing from list projection
    if (!quote.planos_cotados) {
      let active = true;
      setLoadingDetails(true);
      fetchFullQuoteById(supabase, quote.id)
        .then((data) => {
          if (active && data) {
            setFullQuote((prev: any) => ({ ...prev, ...data }));
          }
        })
        .finally(() => {
          if (active) setLoadingDetails(false);
        });
      return () => {
        active = false;
      };
    }
  }, [isOpen, quote]);

  const plans = useMemo(() => normalizeQuotePlans(fullQuote), [fullQuote]);

  if (!isOpen || !fullQuote) return null;

  const statusKey = normalizeCommercialStatus(fullQuote.status);
  const statusCfg = COMMERCIAL_STATUSES[statusKey];

  const shareText = buildProposalShareText({
    modelo: fullQuote.modelo,
    valorFipe: Number(fullQuote.valor_fipe || 0),
    plans,
    clienteNome: fullQuote.cliente_nome,
    associationName: associationData?.nome,
  });

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setFeedback('Texto da proposta copiado para a área de transferência!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback('Não foi possível copiar automaticamente.');
    }
  };

  const handleWhatsAppText = () => {
    openWhatsAppProposal(fullQuote.cliente_whatsapp, shareText);
  };

  const handleSharePdf = async () => {
    if (isGeneratingPDF) return;
    setIsGeneratingPDF(true);
    setFeedback(null);
    try {
      const blob = await generateProposalPdfBlob(pdfRef.current);
      if (!blob) {
        setFeedback('Erro ao gerar o PDF da proposta.');
        return;
      }
      const result = await sharePdfBlob(blob, fullQuote.modelo, fullQuote.placa);
      if (result === 'downloaded') {
        setFeedback('PDF baixado! Envie o arquivo diretamente para o cliente.');
      } else if (result === 'shared') {
        setFeedback('Proposta compartilhada com sucesso!');
      }
    } catch (err) {
      console.error('Erro ao compartilhar PDF:', err);
      setFeedback('Não foi possível gerar o PDF desta proposta.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (isGeneratingPDF) return;
    setIsGeneratingPDF(true);
    setFeedback(null);
    try {
      const blob = await generateProposalPdfBlob(pdfRef.current);
      if (!blob) {
        setFeedback('Erro ao gerar o PDF da proposta.');
        return;
      }
      downloadPdfBlob(blob, fullQuote.placa);
      setFeedback('Download do PDF iniciado!');
    } catch (err) {
      console.error('Erro ao baixar PDF:', err);
      setFeedback('Não foi possível baixar o PDF.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleMarkProposalSent = async () => {
    setMarkingSent(true);
    const res = await updateQuoteCommercialStatus(supabase, fullQuote.id, 'proposta_enviada');
    if (res.success) {
      const updated = {
        ...fullQuote,
        status: 'proposta_enviada',
        updated_at: new Date().toISOString(),
      };
      setFullQuote(updated);
      onQuoteUpdated?.(updated);
      setFeedback('Status atualizado para "Proposta Enviada"!');
    }
    setMarkingSent(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-white backdrop-blur-sm animate-in fade-in duration-200">
      {/* Offscreen A4 PDF renderer */}
      <div className="fixed left-[-9999px] top-[-9999px] pointer-events-none" aria-hidden="true">
        <div ref={pdfRef}>
          <ProposalPdfPages
            plans={plans}
            modelo={fullQuote.modelo || 'Veículo'}
            placa={fullQuote.placa}
            valorFipe={Number(fullQuote.valor_fipe || 0)}
            associationData={associationData}
            theme={theme}
            consultor={consultor || fullQuote.consultants}
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${accentHex}18`,
                borderColor: `${accentHex}40`,
                color: accentHex,
              }}
            >
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-tight">
                  Proposta Salva #{String(fullQuote.id).substring(0, 8).toUpperCase()}
                </h3>
                <span
                  className={`inline-flex items-center text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${statusCfg.badgeBg} ${statusCfg.badgeText} ${statusCfg.borderColor}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full mr-1.5" style={{ backgroundColor: statusCfg.dotColor }} />
                  {statusCfg.shortLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 flex items-center gap-2 mt-0.5 font-mono">
                <span className="inline-flex items-center gap-1">
                  <Calendar size={11} />
                  {new Date(fullQuote.created_at).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {fullQuote.consultants?.nome && (
                  <>
                    <span>•</span>
                    <span>Consultor: {fullQuote.consultants.nome}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto styled-scrollbar flex-1">
          {/* Action Strip: Share Proposal Immediately */}
          <div className="bg-gradient-to-br from-white/[0.04] to-white/[0.01] border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Share2 size={14} style={{ color: accentHex }} />
                  Compartilhar Proposta Novamente
                </p>
                <p className="text-[11px] text-slate-600">
                  Reenvie a proposta salva pelo WhatsApp, gere o PDF oficial ou copie o resumo completo.
                </p>
              </div>
              {(statusKey === 'nova' || statusKey === 'negociacao') && (
                <button
                  type="button"
                  onClick={handleMarkProposalSent}
                  disabled={markingSent}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 hover:bg-indigo-500 hover:text-white border border-indigo-200 transition-all flex items-center gap-1.5 self-start sm:self-auto shrink-0"
                >
                  {markingSent ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                  <span>Marcar Proposta Enviada</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={handleWhatsAppText}
                className="flex flex-col items-center justify-center py-3 px-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366] text-[#25D366] hover:text-white border border-[#25D366]/40 transition-all font-bold group"
              >
                <Smartphone size={18} className="mb-1" />
                <span className="text-[10px] font-black uppercase tracking-wider">WhatsApp Texto</span>
              </button>

              <button
                type="button"
                onClick={handleSharePdf}
                disabled={isGeneratingPDF || loadingDetails}
                className="flex flex-col items-center justify-center py-3 px-2 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 transition-all font-bold disabled:opacity-50"
              >
                {isGeneratingPDF ? <Loader2 size={18} className="mb-1 animate-spin" /> : <Share2 size={18} className="mb-1" />}
                <span className="text-[10px] font-black uppercase tracking-wider">Compartilhar PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPDF || loadingDetails}
                className="flex flex-col items-center justify-center py-3 px-2 rounded-xl bg-slate-50 hover:bg-slate-900 hover:text-white text-slate-800 border border-slate-200 transition-all font-bold disabled:opacity-50"
              >
                {isGeneratingPDF ? <Loader2 size={18} className="mb-1 animate-spin" /> : <Download size={18} className="mb-1" />}
                <span className="text-[10px] font-black uppercase tracking-wider">Baixar PDF</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="flex flex-col items-center justify-center py-3 px-2 rounded-xl bg-slate-50 hover:bg-slate-200/70 text-slate-800 border border-slate-200 transition-all font-bold"
              >
                {copied ? <Check size={18} className="mb-1 text-emerald-600" /> : <Copy size={18} className="mb-1" />}
                <span className="text-[10px] font-black uppercase tracking-wider">
                  {copied ? 'Copiado!' : 'Copiar Texto'}
                </span>
              </button>
            </div>

            {feedback && (
              <p className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                {feedback}
              </p>
            )}
          </div>

          {/* Client & Vehicle Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1">
                <User size={11} /> Dados do Cliente
              </p>
              <p className="text-sm font-bold text-slate-900">
                {fullQuote.cliente_nome || 'Cliente não informado'}
              </p>
              <p className="text-xs text-slate-600 font-mono flex items-center gap-1.5">
                <Phone size={12} className="text-slate-500" />
                {fullQuote.cliente_whatsapp || 'WhatsApp não informado'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1">
                <Car size={11} /> Veículo Cotado
              </p>
              <p className="text-sm font-bold text-slate-900 truncate">
                {fullQuote.modelo || 'Veículo não informado'}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono bg-blue-50 text-blue-600 px-2 py-0.5 rounded border border-blue-200 font-bold">
                  {fullQuote.placa && fullQuote.placa !== 'TESTE' ? fullQuote.placa : 'Sem placa'}
                </span>
                {Number(fullQuote.valor_fipe) > 0 && (
                  <span className="text-[11px] font-mono bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded border border-emerald-200 font-bold">
                    FIPE: {formatCurrencyBRL(Number(fullQuote.valor_fipe))}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Saved Plans */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-slate-600 flex items-center gap-1.5">
                <ShieldCheck size={14} style={{ color: accentHex }} />
                Planos Salvos na Proposta ({plans.length})
              </h4>
              {loadingDetails && (
                <span className="text-[11px] text-slate-600 flex items-center gap-1.5">
                  <Loader2 size={12} className="animate-spin" /> Carregando coberturas...
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {plans.map((plan) => {
                const isVip = plan.plans?.nome?.toLowerCase().includes('vip');
                const coberturas = plan.plans?.coberturas || [];
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl p-4 border flex flex-col justify-between ${
                      isVip
                        ? 'bg-blue-50 border-blue-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200">
                        <span className={`font-black uppercase text-sm flex items-center gap-1 ${isVip ? 'text-blue-600' : 'text-slate-900'}`}>
                          {isVip && <Zap size={13} />}
                          {plan.plans?.nome}
                        </span>
                        <span className="text-lg font-black text-emerald-600">
                          {formatCurrencyBRL(plan.mensalidade)}
                          <span className="text-[10px] text-slate-500 font-normal">/mês</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] mb-3 bg-slate-50 rounded-xl p-2 border border-slate-200">
                        <div>
                          <span className="text-slate-500 block text-[9px] uppercase font-bold">Adesão</span>
                          <strong className="text-slate-900">{formatCurrencyBRL(plan.adesao ?? plan.mensalidade)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[9px] uppercase font-bold">Franquia</span>
                          <strong className="text-slate-900">{plan.franquia_percentual || 0}%</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[9px] uppercase font-bold">Cobertura</span>
                          <strong className="text-slate-900">
                            {plan.cobertura_maxima ? formatCurrencyBRL(plan.cobertura_maxima) : 'FIPE'}
                          </strong>
                        </div>
                      </div>

                      {coberturas.length > 0 ? (
                        <div className="space-y-1 max-h-40 overflow-y-auto styled-scrollbar pr-1">
                          {coberturas.map((cov, idx) => (
                            <div key={idx} className="text-[11px] text-slate-700 flex items-start gap-1.5">
                              <span className="text-emerald-600 font-bold">•</span>
                              <span>
                                <strong className="text-slate-900">{cov.label}</strong>
                                {cov.param ? `: ${cov.param}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 italic">
                          Coberturas padrão conforme regulamento do plano.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Commercial Notes preview */}
          {fullQuote.observacoes && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1 mb-1">
                <MessageSquare size={11} /> Observações Comerciais
              </p>
              <p className="text-xs text-slate-700 whitespace-pre-line">{fullQuote.observacoes}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/80 shrink-0">
          {onOpenCrmEdit ? (
            <button
              type="button"
              onClick={() => onOpenCrmEdit(fullQuote)}
              className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-slate-50 hover:bg-slate-200/70 text-slate-900 border border-slate-200 transition-all"
            >
              Editar CRM / Status
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
