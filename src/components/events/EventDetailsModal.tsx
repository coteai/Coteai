import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, ShieldAlert, FileText, Clock, Wrench, DollarSign, Image as ImageIcon } from 'lucide-react';
import { isDemoMode } from '../../lib/demoMode';
import type {
  Evento,
  EventoEtapaConfig,
  EventoOrcamento,
  EventoPeca,
  EventoHistorico,
  EventoArquivo,
  EventoStatus,
  PecaStatus,
} from '../../types/events';
import {
  fetchEtapasConfig,
  advanceEventoEtapa,
  updateEventoStatus,
  fetchOrcamentos,
  saveOrcamento,
  approveOrcamento,
  fetchPecas,
  savePeca,
  updatePecaStatus,
  fetchEventoHistorico,
  fetchArquivos,
  uploadArquivo,
} from '../../services/eventsService';
import { EventOverviewTab } from './EventOverviewTab';
import { EventTimelineTab } from './EventTimelineTab';
import { EventPartsTab } from './EventPartsTab';
import { EventQuotesTab } from './EventQuotesTab';
import { EventFilesTab } from './EventFilesTab';

interface EventDetailsModalProps {
  evento: Evento | null;
  isOpen: boolean;
  onClose: () => void;
  accentHex?: string;
  onEventoUpdated: (evento: Evento) => void;
  readOnly?: boolean;
}

export const EventDetailsModal: React.FC<EventDetailsModalProps> = ({
  evento,
  isOpen,
  onClose,
  accentHex = '#3B82F6',
  onEventoUpdated,
  readOnly = false,
}) => {
  const [activeTab, setActiveTab] = useState<'resumo' | 'etapas' | 'pecas' | 'orcamentos' | 'arquivos'>('resumo');
  const [etapas, setEtapas] = useState<EventoEtapaConfig[]>([]);
  const [orcamentos, setOrcamentos] = useState<EventoOrcamento[]>([]);
  const [pecas, setPecas] = useState<EventoPeca[]>([]);
  const [historico, setHistorico] = useState<EventoHistorico[]>([]);
  const [arquivos, setArquivos] = useState<EventoArquivo[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (evento && isOpen) {
      loadDetails(evento.id, evento.associacao_id);
    }
  }, [evento, isOpen]);

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [activeTab, evento?.id, isOpen]);

  const loadDetails = async (eventoId: string, assocId: string) => {
    const [etps, orcs, pcs, hst, arqs] = await Promise.all([
      fetchEtapasConfig(assocId),
      fetchOrcamentos(eventoId),
      fetchPecas(eventoId),
      fetchEventoHistorico(eventoId),
      fetchArquivos(eventoId),
    ]);
    setEtapas(etps);
    setOrcamentos(orcs);
    setPecas(pcs);
    setHistorico(hst);
    setArquivos(arqs);
  };

  if (!isOpen || !evento) return null;

  const publicUrl = `${window.location.origin}/acompanhar/${evento.token_acompanhamento}${isDemoMode() ? '?demo=1' : ''}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleStatusChange = async (novoStatus: EventoStatus) => {
    await updateEventoStatus(evento.id, novoStatus);
    const updated = { ...evento, status: novoStatus };
    onEventoUpdated(updated);
  };

  const handleAdvanceEtapa = async (etapaId: string, obs: string) => {
    await advanceEventoEtapa(evento.id, etapaId, obs, 'Gestor Cote AI');
    const etapaObj = etapas.find((e) => e.id === etapaId);
    const updated = { ...evento, etapa_atual_id: etapaId, etapa_atual: etapaObj || evento.etapa_atual };
    onEventoUpdated(updated);
    loadDetails(evento.id, evento.associacao_id);
  };

  const handleSaveOrcamento = async (orc: Omit<EventoOrcamento, 'id' | 'evento_id' | 'criado_em'>) => {
    const created = await saveOrcamento({ evento_id: evento.id, ...orc });
    setOrcamentos((prev) => [...prev, created]);
  };

  const handleApproveOrcamento = async (orcId: string) => {
    await approveOrcamento(evento.id, orcId, 'Gestor Cote AI');
    const updatedOrcs = orcamentos.map((o) => ({
      ...o,
      aprovado: o.id === orcId,
      aprovado_por: o.id === orcId ? 'Gestor Cote AI' : null,
      aprovado_em: o.id === orcId ? new Date().toISOString() : null,
    }));
    setOrcamentos(updatedOrcs);
    const target = updatedOrcs.find((o) => o.id === orcId);
    if (target) {
      onEventoUpdated({ ...evento, valor_total_aprovado: target.valor_total });
    }
  };

  const handleSavePeca = async (p: Omit<EventoPeca, 'id' | 'criado_em'>) => {
    const created = await savePeca({ evento_id: evento.id, ...p });
    setPecas((prev) => [...prev, created]);
  };

  const handleUpdatePecaStatus = async (pecaId: string, status: PecaStatus) => {
    await updatePecaStatus(pecaId, status);
    setPecas((prev) => prev.map((p) => (p.id === pecaId ? { ...p, status } : p)));
  };

  const handleUploadArquivo = async (arq: { nome: string; tipo: EventoArquivo['tipo'] }) => {
    const created = await uploadArquivo(evento.id, { ...arq, enviado_por: 'Gestor Operações' });
    setArquivos((prev) => [created, ...prev]);
  };

  const tabs = [
    { id: 'resumo', label: 'Resumo', icon: <FileText size={15} /> },
    { id: 'etapas', label: 'Etapas', icon: <Clock size={15} /> },
    { id: 'pecas', label: 'Peças', count: pecas.length, icon: <Wrench size={15} /> },
    { id: 'orcamentos', label: 'Orçamentos', count: orcamentos.length, icon: <DollarSign size={15} /> },
    { id: 'arquivos', label: 'Arquivos', count: arquivos.length, icon: <ImageIcon size={15} /> },
  ] as const;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-white backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 15 }}
          transition={{ duration: 0.25 }}
          className="relative w-full max-w-5xl h-[92dvh] sm:h-auto sm:max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden"
          style={{ boxShadow: `0 25px 60px -15px rgba(15,23,42,0.12), 0 0 30px ${accentHex}15` }}
        >
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 bg-slate-50/80">
            <div className="flex items-center space-x-3 min-w-0">
              <div
                className="p-2.5 rounded-2xl border shrink-0"
                style={{ backgroundColor: `${accentHex}18`, borderColor: `${accentHex}40`, color: accentHex }}
              >
                <ShieldAlert size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                  <span className="font-mono text-sm sm:text-base font-bold text-slate-900 tracking-wider">
                    {evento.protocolo}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                      evento.status === 'concluido'
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        : evento.status === 'cancelado'
                        ? 'bg-rose-50 text-rose-600 border-rose-200'
                        : 'bg-blue-50 text-blue-600 border-blue-200'
                    }`}
                  >
                    {evento.status === 'em_andamento'
                      ? 'Em Andamento'
                      : evento.status === 'concluido'
                      ? 'Concluído'
                      : evento.status === 'cancelado'
                      ? 'Cancelado'
                      : 'Aberto'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {evento.tipo.toUpperCase()} • Ocorrência em{' '}
                  {new Date(evento.data_ocorrencia).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-all"
                title="Copiar link público de acompanhamento"
              >
                {copiedLink ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                <span className="hidden sm:inline">{copiedLink ? 'Copiado!' : 'Link Público'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                aria-label="Fechar detalhes do evento"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Abas */}
          <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-50/80 border border-slate-200 overflow-x-auto no-scrollbar touch-pan-x snap-x snap-mandatory">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={(e) => {
                      setActiveTab(tab.id);
                      e.currentTarget.scrollIntoView({
                        behavior: 'smooth',
                        inline: 'center',
                        block: 'nearest',
                      });
                    }}
                    className={`shrink-0 sm:flex-1 snap-center flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border whitespace-nowrap ${
                      isActive
                        ? 'text-slate-900 shadow-sm'
                        : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                    }`}
                    style={
                      isActive
                        ? {
                            borderColor: `${accentHex}55`,
                            backgroundColor: `${accentHex}1F`,
                            color: '#FFFFFF',
                          }
                        : undefined
                    }
                  >
                    <span style={isActive ? { color: accentHex } : undefined} className="shrink-0">
                      {tab.icon}
                    </span>
                    <span>{tab.label}</span>
                    {'count' in tab && typeof tab.count === 'number' && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none ${
                          isActive ? 'bg-slate-100 text-slate-900' : 'bg-slate-50 text-slate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conteúdo das Abas */}
          <div
            ref={bodyScrollRef}
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 sm:p-6 space-y-5 sm:space-y-6 styled-scrollbar"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1.5rem)' }}
          >
            {activeTab === 'resumo' && (
              <EventOverviewTab
                evento={evento}
                accentHex={accentHex}
                readOnly={readOnly}
                onStatusChange={handleStatusChange}
              />
            )}
            {activeTab === 'etapas' && (
              <EventTimelineTab
                evento={evento}
                etapas={etapas}
                historico={historico}
                accentHex={accentHex}
                readOnly={readOnly}
                onAdvance={handleAdvanceEtapa}
              />
            )}
            {activeTab === 'pecas' && (
              <EventPartsTab
                pecas={pecas}
                accentHex={accentHex}
                readOnly={readOnly}
                onSavePeca={handleSavePeca}
                onUpdateStatus={handleUpdatePecaStatus}
              />
            )}
            {activeTab === 'orcamentos' && (
              <EventQuotesTab
                orcamentos={orcamentos}
                accentHex={accentHex}
                readOnly={readOnly}
                onSaveOrcamento={handleSaveOrcamento}
                onApproveOrcamento={handleApproveOrcamento}
              />
            )}
            {activeTab === 'arquivos' && (
              <EventFilesTab
                arquivos={arquivos}
                accentHex={accentHex}
                readOnly={readOnly}
                onUpload={handleUploadArquivo}
              />
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
