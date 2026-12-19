import React, { useState } from 'react';
import { Car, User, DollarSign, Sparkles, Copy, Check, ExternalLink } from 'lucide-react';
import { isDemoMode } from '../../lib/demoMode';
import type { Evento, EventoStatus } from '../../types/events';

interface Props {
  evento: Evento;
  accentHex: string;
  readOnly?: boolean;
  onStatusChange: (status: EventoStatus) => void;
}

export const EventOverviewTab: React.FC<Props> = ({
  evento,
  accentHex,
  readOnly,
  onStatusChange,
}) => {
  const [copied, setCopied] = useState(false);
  const publicUrl = `${window.location.origin}/acompanhar/${evento.token_acompanhamento}${isDemoMode() ? '?demo=1' : ''}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Veículo */}
        <div className="glass-card p-5 rounded-2xl border border-slate-200 bg-slate-50/80">
          <div className="flex items-center space-x-2 text-slate-600 text-xs font-bold uppercase mb-3">
            <Car size={16} style={{ color: accentHex }} />
            <span>Veículo Segurado</span>
          </div>
          <h4 className="text-base font-extrabold text-slate-900">
            {evento.veiculo?.modelo || 'Modelo não especificado'}
          </h4>
          <p className="text-sm font-mono text-slate-700 mt-1">
            Placa: <strong className="text-slate-900">{evento.veiculo?.placa || 'Sem placa'}</strong>
          </p>
          <div className="flex items-center justify-between text-xs text-slate-600 mt-3 pt-3 border-t border-slate-200">
            <span>Ano: {evento.veiculo?.ano || '-'}</span>
            <span>FIPE: R$ {Number(evento.veiculo?.valor_fipe || 0).toLocaleString('pt-BR')}</span>
          </div>
        </div>

        {/* Associado */}
        <div className="glass-card p-5 rounded-2xl border border-slate-200 bg-slate-50/80">
          <div className="flex items-center space-x-2 text-slate-600 text-xs font-bold uppercase mb-3">
            <User size={16} style={{ color: accentHex }} />
            <span>Associado / Proprietário</span>
          </div>
          <h4 className="text-base font-extrabold text-slate-900">
            {evento.associado?.nome || 'Associado não vinculado'}
          </h4>
          <p className="text-xs text-slate-700 mt-1">CPF: {evento.associado?.cpf_cnpj || '-'}</p>
          <div className="flex items-center justify-between text-xs text-slate-600 mt-3 pt-3 border-t border-slate-200">
            <span>{evento.associado?.telefone || 'Sem telefone'}</span>
            <span className="text-emerald-600 uppercase font-semibold text-[10px]">
              {evento.associado?.situacao || 'Ativo'}
            </span>
          </div>
        </div>

        {/* Custo Aprovado */}
        <div className="glass-card p-5 rounded-2xl border border-slate-200 bg-slate-50/80">
          <div className="flex items-center space-x-2 text-slate-600 text-xs font-bold uppercase mb-3">
            <DollarSign size={16} style={{ color: accentHex }} />
            <span>Custo Total Aprovado</span>
          </div>
          <h4 className="text-2xl font-black text-slate-900 font-mono">
            R$ {Number(evento.valor_total_aprovado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </h4>
          <p className="text-xs text-slate-600 mt-1">
            Etapa Atual: <strong className="text-slate-900">{evento.etapa_atual?.nome || 'Aberto'}</strong>
          </p>
          {!readOnly && (
            <div className="mt-3 pt-3 border-t border-slate-200 flex items-center space-x-2">
              <span className="text-[11px] text-slate-600">Alterar Status:</span>
              <select
                value={evento.status}
                onChange={(e) => onStatusChange(e.target.value as EventoStatus)}
                className="bg-slate-100/90 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900 focus:outline-none"
              >
                <option value="aberto">Aberto</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Relato do Sinistro */}
      <div className="glass-card p-5 rounded-2xl border border-slate-200 bg-slate-50/80">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
          Relato do Sinistro & Danos Apontados
        </h4>
        <p className="text-sm text-slate-800 leading-relaxed">
          {evento.descricao || 'Nenhuma descrição detalhada informada.'}
        </p>
      </div>

      {/* Rastreio Público */}
      <div className="glass-card p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
            <Sparkles size={16} className="shrink-0" style={{ color: accentHex }} />
            <span>Link de Acompanhamento do Associado</span>
          </h4>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            Envie este link direto para o associado acompanhar o reparo sem login.
          </p>
          <code className="text-[11px] sm:text-xs font-mono text-slate-800 block w-full mt-2.5 bg-slate-100/90 px-3 py-2.5 rounded-xl border border-slate-200 break-all whitespace-normal select-all leading-relaxed">
            {publicUrl}
          </code>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0 w-full lg:w-auto">
          <button
            type="button"
            onClick={handleCopy}
            className="px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200/70 text-slate-900 transition-all flex items-center justify-center space-x-2"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            <span>{copied ? 'Copiado!' : 'Copiar Link'}</span>
          </button>
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold text-slate-900 transition-all flex items-center justify-center space-x-2 border"
            style={{
              backgroundColor: `${accentHex}25`,
              borderColor: `${accentHex}60`,
            }}
          >
            <ExternalLink size={14} />
            <span>Abrir</span>
          </a>
        </div>
      </div>
    </div>
  );
};
