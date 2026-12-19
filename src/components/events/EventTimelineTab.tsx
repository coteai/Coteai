import React, { useState, useEffect } from 'react';
import { Check, ChevronRight, Clock } from 'lucide-react';
import type { Evento, EventoEtapaConfig, EventoHistorico } from '../../types/events';

interface Props {
  evento: Evento;
  etapas: EventoEtapaConfig[];
  historico: EventoHistorico[];
  accentHex: string;
  readOnly?: boolean;
  onAdvance: (etapaId: string, observacao: string) => Promise<void>;
}

export const EventTimelineTab: React.FC<Props> = ({
  evento,
  etapas,
  historico,
  accentHex,
  readOnly,
  onAdvance,
}) => {
  const [selectedEtapaId, setSelectedEtapaId] = useState(
    evento.etapa_atual_id || (etapas[0] ? etapas[0].id : '')
  );
  const [observacao, setObservacao] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSelectedEtapaId(evento.etapa_atual_id || (etapas[0] ? etapas[0].id : ''));
  }, [evento.id, evento.etapa_atual_id, etapas]);

  const handleAdvance = async () => {
    if (!selectedEtapaId) return;
    setLoading(true);
    try {
      await onAdvance(selectedEtapaId, observacao);
      setObservacao('');
    } finally {
      setLoading(false);
    }
  };

  const atualOrdem = evento.etapa_atual?.ordem || 1;

  return (
    <div className="space-y-6">
      {/* Stepper Visual */}
      <div className="glass-card p-4 sm:p-6 rounded-2xl border border-slate-200 bg-slate-50/80">
        <div className="flex items-center justify-between gap-2 mb-4 sm:mb-6">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Fluxo de Etapas do Sinistro
          </h4>
          {!readOnly && (
            <span className="text-[10px] text-slate-500">Toque para selecionar</span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {etapas.map((et, idx) => {
            const isCurrent = et.id === evento.etapa_atual_id;
            const isSelected = !readOnly && et.id === selectedEtapaId && !isCurrent;
            const isPassed = atualOrdem >= et.ordem;
            return (
              <button
                key={et.id}
                type="button"
                disabled={readOnly}
                onClick={() => !readOnly && setSelectedEtapaId(et.id)}
                className={`flex flex-col items-center p-3 rounded-xl border text-center transition-all ${
                  isCurrent
                    ? 'border-blue-500 bg-blue-50 shadow-[0_0_15px_rgba(59,130,246,0.3)]'
                    : isSelected
                    ? 'border-amber-400/60 bg-amber-400/10 text-slate-900'
                    : isPassed
                    ? 'border-emerald-200 bg-emerald-50 text-slate-700'
                    : 'border-slate-200 bg-slate-50/80 text-slate-500 hover:border-slate-300'
                } ${readOnly ? 'cursor-default' : 'cursor-pointer active:scale-95'}`}
                style={isCurrent ? { borderColor: accentHex, backgroundColor: `${accentHex}15` } : {}}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-2 ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-sm'
                      : isSelected
                      ? 'bg-amber-400 text-white'
                      : isPassed
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-slate-50 text-slate-500'
                  }`}
                >
                  {isPassed && !isCurrent ? <Check size={14} /> : idx + 1}
                </div>
                <span className="text-[11px] font-bold leading-tight">{et.nome}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Avançar Etapa */}
      {!readOnly && (
        <div className="glass-card p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/80 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-2">
            <ChevronRight size={16} style={{ color: accentHex }} />
            <span>Tramitar / Avançar para Nova Etapa</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-slate-600 block mb-1">Selecionar Etapa:</label>
              <select
                value={selectedEtapaId}
                onChange={(e) => setSelectedEtapaId(e.target.value)}
                className="w-full bg-slate-100/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
              >
                {etapas.map((et) => (
                  <option key={et.id} value={et.id}>
                    {et.ordem}. {et.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] text-slate-600 block mb-1">Observação do Histórico:</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Ex: Peças conferidas na oficina e veículo desmontado..."
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-100/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleAdvance}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-900 transition-all shadow-md shrink-0 disabled:opacity-50"
                  style={{ backgroundColor: accentHex }}
                >
                  {loading ? 'Gravando...' : 'Avançar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Histórico Cronológico */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Histórico Cronológico de Atualizações
        </h4>
        <div className="space-y-2">
          {historico.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">Nenhum histórico registrado.</p>
          ) : (
            historico.map((h) => (
              <div
                key={h.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start space-x-3">
                  <div className="p-1.5 rounded-lg bg-slate-50 text-slate-700 mt-0.5">
                    <Clock size={14} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {h.etapa?.nome || 'Atualização de Etapa'}{' '}
                      <span className="text-[10px] text-slate-600 font-normal">por {h.usuario_id || 'Sistema'}</span>
                    </p>
                    {h.observacao && <p className="text-xs text-slate-700 mt-0.5">{h.observacao}</p>}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                  {new Date(h.criado_em).toLocaleString('pt-BR')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
