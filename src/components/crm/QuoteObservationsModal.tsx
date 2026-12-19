import React, { Suspense, useEffect, useState } from 'react';
import { X, Save, FileText, CheckCircle2, Clock, Send, XCircle, Sparkles, Phone, User, Calendar, Share2, ClipboardCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { CommercialStatus } from '../../utils/crmStatus';
import {
  COMMERCIAL_STATUSES,
  normalizeCommercialStatus,
  updateQuoteCommercialStatus,
} from '../../utils/crmStatus';
import { ProposalShareModal } from '../quotes/ProposalShareModal';

const InspectionDossierModal = React.lazy(() =>
  import('../inspections/InspectionDossierModal').then((m) => ({ default: m.InspectionDossierModal }))
);

interface QuoteObservationsModalProps {
  quote: any;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (updatedQuote: any) => void;
  accentHex?: string;
}

export const QuoteObservationsModal: React.FC<QuoteObservationsModalProps> = ({
  quote,
  isOpen,
  onClose,
  onUpdated,
  accentHex = '#10b981',
}) => {
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [showInspectionModal, setShowInspectionModal] = useState(false);
  const currentStatus = normalizeCommercialStatus(quote?.status);
  const [status, setStatus] = useState<CommercialStatus>(currentStatus);
  const [observacoes, setObservacoes] = useState<string>(quote?.observacoes || '');
  const [clienteNome, setClienteNome] = useState<string>(quote?.cliente_nome || '');
  const [clienteWhatsapp, setClienteWhatsapp] = useState<string>(quote?.cliente_whatsapp || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (quote) {
      setStatus(normalizeCommercialStatus(quote.status));
      setObservacoes(quote.observacoes || '');
      setClienteNome(quote.cliente_nome || '');
      setClienteWhatsapp(quote.cliente_whatsapp || '');
      setErrorMsg('');
    }
  }, [quote?.id, quote?.status]);

  if (!isOpen || !quote) return null;

  if (showProposalModal) {
    return (
      <ProposalShareModal
        quote={quote}
        isOpen={true}
        onClose={() => setShowProposalModal(false)}
        onQuoteUpdated={onUpdated}
        onOpenCrmEdit={() => setShowProposalModal(false)}
        accentHex={accentHex}
      />
    );
  }

  if (showInspectionModal) {
    return (
      <Suspense fallback={null}>
        <InspectionDossierModal
          quote={quote}
          isOpen={true}
          onClose={() => setShowInspectionModal(false)}
          actorRole="consultor"
          onQuoteUpdated={onUpdated}
          accentHex={accentHex}
        />
      </Suspense>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');

    const res = await updateQuoteCommercialStatus(supabase, quote.id, status, {
      observacoes: observacoes.trim(),
      cliente_nome: clienteNome.trim() || undefined,
      cliente_whatsapp: clienteWhatsapp.trim() || undefined,
    });

    if (res.success) {
      onUpdated({
        ...quote,
        status,
        observacoes: observacoes.trim(),
        cliente_nome: clienteNome.trim() || quote.cliente_nome,
        cliente_whatsapp: clienteWhatsapp.trim() || quote.cliente_whatsapp,
        updated_at: new Date().toISOString(),
        ...(status === 'convertida' ? { converted_at: quote.converted_at || new Date().toISOString() } : {}),
      });
      onClose();
    } else {
      setErrorMsg('Não foi possível salvar as alterações. Tente novamente.');
    }
    setSaving(false);
  };

  const statusList: { key: CommercialStatus; label: string; icon: React.ReactNode }[] = [
    { key: 'nova', label: 'Nova', icon: <Sparkles size={14} /> },
    { key: 'negociacao', label: 'Negociação', icon: <Clock size={14} /> },
    { key: 'proposta_enviada', label: 'Proposta Enviada', icon: <Send size={14} /> },
    { key: 'convertida', label: 'Convertida', icon: <CheckCircle2 size={14} /> },
    { key: 'nao_convertida', label: 'Não Convertida', icon: <XCircle size={14} /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/80">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-900">
              <FileText size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Detalhes & Histórico Comercial
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                Cotação #{quote.id.substring(0, 8).toUpperCase()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto styled-scrollbar flex-1">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-medium">
              {errorMsg}
            </div>
          )}

          {/* Dados do Veículo + Botão Recompartilhar Proposta */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs flex justify-between items-center">
              <div>
                <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Veículo</p>
                <p className="text-slate-900 font-semibold">{quote.modelo || 'Modelo não informado'}</p>
                <p className="text-slate-600 font-mono mt-0.5">{quote.placa || 'Sem placa'}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Mensalidade</p>
                <p className="text-emerald-600 font-bold text-sm">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(quote.mensalidade || 0)}
                </p>
                <p className="text-slate-500 text-[10px]">{quote.plano_selecionado || 'Plano Cotado'}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowProposalModal(true)}
                className="w-full py-2.5 px-3 rounded-xl border text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all hover:brightness-110 active:scale-[0.99]"
                style={{
                  backgroundColor: `${accentHex}15`,
                  borderColor: `${accentHex}40`,
                  color: accentHex,
                }}
              >
                <Share2 size={14} />
                <span>Proposta (WhatsApp / PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInspectionModal(true)}
                className="w-full py-2.5 px-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-[0.99]"
              >
                <ClipboardCheck size={14} />
                <span>Vistoria &amp; Cadastro</span>
              </button>
            </div>
          </div>

          {/* Alteração do Status Comercial */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Status Comercial
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {statusList.map((item) => {
                const isSelected = status === item.key;
                const cfg = COMMERCIAL_STATUSES[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatus(item.key)}
                    className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                      isSelected
                        ? `${cfg.badgeBg} ${cfg.badgeText} ${cfg.borderColor} shadow-[0_0_15px_rgba(15,23,42,0.12)] scale-[1.02]`
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-200 hover:text-slate-900'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dados do Cliente */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1">
                <User size={12} /> Nome do Cliente
              </label>
              <input
                type="text"
                value={clienteNome}
                onChange={(e) => setClienteNome(e.target.value)}
                placeholder="Ex: Carlos Silva"
                className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1">
                <Phone size={12} /> WhatsApp do Cliente
              </label>
              <input
                type="text"
                value={clienteWhatsapp}
                onChange={(e) => setClienteWhatsapp(e.target.value)}
                placeholder="Ex: (11) 99999-9999"
                className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {/* Observações Comerciais */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Observações & Anotações de Contato
            </label>
            <textarea
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Cliente achou a proposta muito boa, pediu retorno na quinta-feira após o almoço..."
              className="w-full bg-slate-100/90 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-colors resize-none styled-scrollbar"
            />
          </div>

          {/* Timestamps */}
          <div className="pt-2 border-t border-slate-200 flex flex-wrap justify-between text-[10px] text-slate-500 font-mono">
            <span className="flex items-center gap-1">
              <Calendar size={11} /> Criado em: {new Date(quote.created_at).toLocaleString('pt-BR')}
            </span>
            {quote.updated_at && (
              <span>Atualizado: {new Date(quote.updated_at).toLocaleString('pt-BR')}</span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50/80">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
            style={{ backgroundColor: accentHex }}
          >
            <Save size={14} />
            <span>{saving ? 'Salvando...' : 'Salvar Alterações'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

