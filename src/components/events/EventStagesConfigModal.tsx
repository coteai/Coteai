import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Settings, MessageSquare, Check, Loader2 } from 'lucide-react';
import type { EventoEtapaConfig } from '../../types/events';
import { fetchEtapasConfig, updateEtapaConfig } from '../../services/eventsService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  associationId: string;
  accentHex?: string;
}

export const EventStagesConfigModal: React.FC<Props> = ({
  isOpen,
  onClose,
  associationId,
  accentHex = '#3B82F6',
}) => {
  const [etapas, setEtapas] = useState<EventoEtapaConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && associationId) {
      loadEtapas();
    }
  }, [isOpen, associationId]);

  const loadEtapas = async () => {
    setLoading(true);
    try {
      const data = await fetchEtapasConfig(associationId);
      setEtapas(data);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleWhatsapp = async (etapa: EventoEtapaConfig) => {
    setSavingId(etapa.id);
    const novoValor = !etapa.notificar_whatsapp;
    try {
      await updateEtapaConfig(etapa.id, { notificar_whatsapp: novoValor });
      setEtapas((prev) =>
        prev.map((e) => (e.id === etapa.id ? { ...e, notificar_whatsapp: novoValor } : e))
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleAtiva = async (etapa: EventoEtapaConfig) => {
    setSavingId(etapa.id);
    const novoValor = !etapa.ativa;
    try {
      await updateEtapaConfig(etapa.id, { ativa: novoValor });
      setEtapas((prev) =>
        prev.map((e) => (e.id === etapa.id ? { ...e, ativa: novoValor } : e))
      );
    } finally {
      setSavingId(null);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-white backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden"
          style={{ boxShadow: `0 25px 60px -15px rgba(15,23,42,0.12), 0 0 30px ${accentHex}15` }}
        >
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 bg-slate-50/80">
            <div className="flex items-center space-x-3">
              <div
                className="p-2.5 rounded-2xl border"
                style={{ backgroundColor: `${accentHex}18`, borderColor: `${accentHex}40`, color: accentHex }}
              >
                <Settings size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Configuração de Etapas de Sinistro</h3>
                <p className="text-xs text-slate-600">
                  Gerencie a ordem, visibilidade e gatilhos de aviso pelo WhatsApp.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 min-h-0 p-4 sm:p-6 space-y-3 overflow-y-auto overscroll-contain styled-scrollbar">
            {loading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="animate-spin text-slate-600" size={24} />
              </div>
            ) : (
              etapas.map((et) => (
                <div
                  key={et.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-7 h-7 rounded-xl flex items-center justify-center font-mono font-bold text-xs border"
                      style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}30`, color: accentHex }}
                    >
                      {et.ordem}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{et.nome}</p>
                      <p className="text-[10px] text-slate-600">Etapa padrão do fluxo Cote AI</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    {/* Toggle WhatsApp */}
                    <button
                      type="button"
                      disabled={savingId === et.id}
                      onClick={() => handleToggleWhatsapp(et)}
                      className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                        et.notificar_whatsapp
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                      }`}
                      title="Disparar aviso no WhatsApp ao mudar para esta etapa"
                    >
                      <MessageSquare size={13} />
                      <span className="text-[11px] font-bold">
                        {et.notificar_whatsapp ? 'WhatsApp Ativo' : 'Sem WhatsApp'}
                      </span>
                    </button>

                    {/* Toggle Ativa */}
                    <button
                      type="button"
                      disabled={savingId === et.id}
                      onClick={() => handleToggleAtiva(et)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                        et.ativa
                          ? 'bg-blue-50 border-blue-200 text-blue-600'
                          : 'bg-slate-100 border-slate-200 text-slate-500'
                      }`}
                    >
                      {et.ativa ? 'Ativa' : 'Oculta'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div
            className="shrink-0 px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50/80 flex justify-end"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-xs font-bold text-slate-900 shadow-md"
              style={{ backgroundColor: accentHex }}
            >
              Concluir
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
