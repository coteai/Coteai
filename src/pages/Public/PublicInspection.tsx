import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle, CheckCircle2, Clock, Loader2, MessageSquare, ShieldCheck, Car, Download
} from 'lucide-react';
import {
  fetchPublicInspectionByToken,
} from '../../services/inspectionService';
import {
  generateInspectionDossierPdf,
  downloadInspectionPdfBlob,
} from '../../utils/inspectionDossierPdf';
import { GuidedInspectionForm } from '../../components/inspections/GuidedInspectionForm';
import type { InspectionRecord } from '../../types/inspection';
import { INSPECTION_STATUS_CONFIG, normalizeInspectionStatus } from '../../types/inspection';
import { getThemeConfig } from '../../utils/themePresets';

const PublicInspection: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspection, setInspection] = useState<InspectionRecord | null>(null);
  const [quote, setQuote] = useState<any | null>(null);
  const [association, setAssociation] = useState<any | null>(null);
  const [submittedNow, setSubmittedNow] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    setLoading(true);
    fetchPublicInspectionByToken(token).then((res) => {
      if (!mounted) return;
      if (res.error || !res.inspection) {
        setError(res.error || 'Vistoria não encontrada.');
      } else {
        setInspection(res.inspection);
        setQuote(res.quote);
        setAssociation(res.association);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [token]);

  const theme = getThemeConfig(association?.tema_cor);
  const accentHex = theme.colors.glowHex;
  const assocName = association?.nome_fantasia || association?.nome || 'Cote AI Proteção Veicular';
  const whatsappLink = association?.whatsapp_suporte
    ? `https://wa.me/55${String(association.whatsapp_suporte).replace(/\D/g, '')}?text=${encodeURIComponent(
        `Olá! Estou falando sobre a minha vistoria prévia (${inspection?.dados_veiculo?.placa || quote?.placa || ''}).`
      )}`
    : null;

  const handleDownloadOwnCopy = async () => {
    if (!inspection) return;
    setGeneratingPdf(true);
    try {
      const blob = await generateInspectionDossierPdf(inspection, quote, association);
      downloadInspectionPdfBlob(blob, inspection.dados_veiculo?.placa || quote?.placa);
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-900">
        <Loader2 className="animate-spin text-blue-600 mb-3" size={36} />
        <p className="text-sm font-medium text-slate-600">Carregando ambiente de vistoria...</p>
      </div>
    );
  }

  if (error || !inspection) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-4">
          <AlertCircle size={32} />
        </div>
        <h2 className="text-xl font-black text-slate-900 mb-2">Link de Vistoria Indisponível</h2>
        <p className="text-sm text-slate-600 max-w-md">{error || 'Verifique com seu consultor.'}</p>
      </div>
    );
  }

  const st = normalizeInspectionStatus(inspection.status);
  const stCfg = INSPECTION_STATUS_CONFIG[st];
  const isCompletedView =
    submittedNow || st === 'aguardando_analise' || st === 'aprovada';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header
        className="border-b border-slate-200 bg-white/95 backdrop-blur-xl sticky top-0 z-20 shadow-2xs"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {association?.logo_url ? (
              <img src={association.logo_url} alt={assocName} className="h-8 max-w-[120px] object-contain" />
            ) : (
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm border shrink-0"
                style={{ backgroundColor: `${accentHex}15`, borderColor: `${accentHex}35`, color: accentHex }}
              >
                {assocName.charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 truncate">
                {assocName}
              </h1>
              <span className="text-[11px] text-slate-500 block">Autovistoria &amp; Cadastro Digital</span>
            </div>
          </div>

          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100 shrink-0"
            >
              <MessageSquare size={14} />
              <span className="hidden sm:inline">Suporte</span>
            </a>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-4 pb-12">
        {/* Resumo do veículo */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{ backgroundColor: `${accentHex}12`, borderColor: `${accentHex}35`, color: accentHex }}
            >
              <Car size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Veículo em Vistoria</p>
              <p className="text-sm font-black text-slate-900">
                {inspection.dados_veiculo?.modelo || quote?.modelo || 'Veículo'}
              </p>
              <p className="text-xs text-slate-600 font-mono">
                Placa: <strong>{inspection.dados_veiculo?.placa || quote?.placa || '—'}</strong>
                {quote?.plano_selecionado ? ` • ${quote.plano_selecionado}` : ''}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border self-start sm:self-center ${stCfg.badgeBg} ${stCfg.badgeText} ${stCfg.borderColor}`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: stCfg.dotColor }} />
            {stCfg.label}
          </span>
        </div>

        {isCompletedView ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-sm">
            <div
              className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center border ${
                st === 'aprovada'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-blue-50 border-blue-200 text-blue-600'
              }`}
            >
              {st === 'aprovada' ? <ShieldCheck size={32} /> : <Clock size={32} />}
            </div>

            <h2 className="text-xl font-black text-slate-900">
              {st === 'aprovada'
                ? 'Vistoria Aprovada para Cadastro!'
                : 'Vistoria Recebida com Sucesso!'}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {st === 'aprovada'
                ? 'Sua vistoria e seus dados cadastrais foram conferidos e aprovados pela associação.'
                : 'Todos os seus dados, documentos, fotos e assinatura foram recebidos. Nossa equipe fará a conferência para concluir seu cadastro.'}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleDownloadOwnCopy}
                disabled={generatingPdf}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-2"
              >
                {generatingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                <span>Baixar Comprovante em PDF</span>
              </button>
              {whatsappLink && (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2"
                >
                  <CheckCircle2 size={14} />
                  <span>Avisar no WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        ) : (
          <GuidedInspectionForm
            inspection={inspection}
            quote={quote}
            mode="associado"
            accentHex={accentHex}
            onUpdated={(upd) => setInspection(upd)}
            onSubmitted={(sub) => {
              setInspection(sub);
              setSubmittedNow(true);
            }}
          />
        )}
      </main>
    </div>
  );
};

export default PublicInspection;
