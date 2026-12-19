import React, { useState } from 'react';
import {
  User, FileText, Camera, PenTool, CheckCircle2, AlertCircle,
  Loader2, Plus, Trash2, Upload, ShieldCheck, ArrowRight, ArrowLeft,
  Save, FileCheck2, ChevronDown, ChevronUp
} from 'lucide-react';
import {
  ALL_INSPECTION_ITEMS,
  INSPECTION_REQUIRED_DOCS,
  INSPECTION_REQUIRED_PHOTOS,
  type InspectionAssociadoData,
  type InspectionDamageItem,
  type InspectionFileItem,
  type InspectionRecord,
  type InspectionRequirementItem,
  type InspectionVeiculoData,
} from '../../types/inspection';
import {
  lookupCep,
  saveInspectionDraft,
  submitInspectionComplete,
  uploadInspectionAsset,
} from '../../services/inspectionService';
import { SignaturePadCanvas } from './SignaturePadCanvas';

interface GuidedInspectionFormProps {
  inspection: InspectionRecord;
  quote?: any;
  mode: 'associado' | 'consultor' | 'admin';
  accentHex?: string;
  onUpdated?: (updated: InspectionRecord) => void;
  onSubmitted?: (submitted: InspectionRecord) => void;
}

const DAMAGE_PARTS = [
  'Para-choque Dianteiro',
  'Para-choque Traseiro',
  'Capô',
  'Teto',
  'Porta Dianteira Esq.',
  'Porta Dianteira Dir.',
  'Porta Traseira Esq.',
  'Porta Traseira Dir.',
  'Para-lama',
  'Para-brisa / Vidros',
  'Retrovisor',
  'Roda / Pneu',
  'Outro',
];

const DAMAGE_TYPES = ['Risco / Arranhão', 'Amassado', 'Trinca / Quebra', 'Pintura Queimada', 'Falta Peça'];

export const GuidedInspectionForm: React.FC<GuidedInspectionFormProps> = ({
  inspection,
  quote,
  mode,
  accentHex = '#2563eb',
  onUpdated,
  onSubmitted,
}) => {
  const [step, setStep] = useState<number>(1);
  const [showOptionalExtraFields, setShowOptionalExtraFields] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [associado, setAssociado] = useState<InspectionAssociadoData>({
    nome: inspection.dados_associado?.nome || quote?.cliente_nome || '',
    cpf_cnpj: inspection.dados_associado?.cpf_cnpj || '',
    rg_cnh: inspection.dados_associado?.rg_cnh || '',
    data_nascimento: inspection.dados_associado?.data_nascimento || '',
    email: inspection.dados_associado?.email || '',
    whatsapp: inspection.dados_associado?.whatsapp || quote?.cliente_whatsapp || '',
    telefone_secundario: inspection.dados_associado?.telefone_secundario || '',
    cep: inspection.dados_associado?.cep || '',
    logradouro: inspection.dados_associado?.logradouro || '',
    numero: inspection.dados_associado?.numero || '',
    complemento: inspection.dados_associado?.complemento || '',
    bairro: inspection.dados_associado?.bairro || '',
    cidade: inspection.dados_associado?.cidade || '',
    uf: inspection.dados_associado?.uf || '',
    dia_vencimento: inspection.dados_associado?.dia_vencimento || '10',
  });

  const [veiculo, setVeiculo] = useState<InspectionVeiculoData>({
    placa: inspection.dados_veiculo?.placa || quote?.placa || '',
    modelo: inspection.dados_veiculo?.modelo || quote?.modelo || '',
    ano_fab: inspection.dados_veiculo?.ano_fab || '',
    ano_mod: inspection.dados_veiculo?.ano_mod || (quote?.ano ? String(quote.ano) : ''),
    cor: inspection.dados_veiculo?.cor || '',
    renavam: inspection.dados_veiculo?.renavam || '',
    chassi: inspection.dados_veiculo?.chassi || '',
    combustivel: inspection.dados_veiculo?.combustivel || 'Flex',
    km_atual: inspection.dados_veiculo?.km_atual || '',
    categoria_uso: (inspection.dados_veiculo?.categoria_uso as any) || 'Particular',
    possui_gnv: Boolean(inspection.dados_veiculo?.possui_gnv),
    possui_rastreador: Boolean(inspection.dados_veiculo?.possui_rastreador),
    financiado: Boolean(inspection.dados_veiculo?.financiado),
    observacoes_gerais: inspection.dados_veiculo?.observacoes_gerais || '',
  });

  const [arquivos, setArquivos] = useState<InspectionFileItem[]>(inspection.arquivos || []);
  const [avarias, setAvarias] = useState<InspectionDamageItem[]>(inspection.avarias || []);
  const [newDamage, setNewDamage] = useState({ parte: 'Para-choque Dianteiro', tipo: 'Risco / Arranhão', observacao: '' });
  const [termoAceito, setTermoAceito] = useState<boolean>(Boolean(inspection.termo_aceito));
  const [assinatura, setAssinatura] = useState<string>(inspection.assinatura_data_url || '');

  const handleCepChange = async (val: string) => {
    setAssociado((prev) => ({ ...prev, cep: val }));
    const digits = val.replace(/\D/g, '');
    if (digits.length === 8) {
      setCepLoading(true);
      const found = await lookupCep(digits);
      setCepLoading(false);
      if (found) {
        setAssociado((prev) => ({
          ...prev,
          logradouro: found.logradouro || prev.logradouro,
          bairro: found.bairro || prev.bairro,
          cidade: found.cidade || prev.cidade,
          uf: found.uf || prev.uf,
        }));
      }
    }
  };

  const persistDraft = async (overrideArquivos?: InspectionFileItem[], silent = true) => {
    if (!silent) setSavingDraft(true);
    const nextStatus =
      inspection.status === 'pendente' || inspection.status === 'em_preenchimento'
        ? 'em_preenchimento'
        : inspection.status;
    const res = await saveInspectionDraft(inspection.id, {
      dados_associado: associado,
      dados_veiculo: veiculo,
      arquivos: overrideArquivos || arquivos,
      avarias,
      termo_aceito: termoAceito,
      assinatura_data_url: assinatura || null,
      preenchido_por: mode,
      status: nextStatus,
    });
    if (!silent) setSavingDraft(false);
    if (res.data && onUpdated) {
      onUpdated(res.data);
    }
    if (!silent && !res.error) {
      setFeedback({ type: 'ok', msg: 'Rascunho salvo com sucesso!' });
    } else if (res.error && !silent) {
      setFeedback({ type: 'err', msg: res.error });
    }
  };

  const handleFilePick = async (item: InspectionRequirementItem, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    setUploadingKey(item.key);
    const res = await uploadInspectionAsset(inspection.association_id, inspection.id, item, file);
    setUploadingKey(null);

    if (res.error || !res.fileItem) {
      setFeedback({ type: 'err', msg: res.error || 'Não foi possível enviar o arquivo.' });
      return;
    }

    const nextArquivos = [
      ...arquivos.filter((a) => a.key !== item.key),
      res.fileItem,
    ];
    setArquivos(nextArquivos);
    await persistDraft(nextArquivos, true);
  };

  const handleRemoveFile = async (key: string) => {
    const next = arquivos.filter((a) => a.key !== key);
    setArquivos(next);
    await persistDraft(next, true);
  };

  const handleAddDamage = () => {
    setAvarias((prev) => [
      ...prev,
      {
        id: `av_${Date.now()}`,
        parte: newDamage.parte,
        tipo: newDamage.tipo,
        observacao: newDamage.observacao.trim(),
      },
    ]);
    setNewDamage((prev) => ({ ...prev, observacao: '' }));
  };

  const handleRemoveDamage = (id: string) => {
    setAvarias((prev) => prev.filter((d) => d.id !== id));
  };

  const uploadedDocsCount = INSPECTION_REQUIRED_DOCS.filter((d) =>
    arquivos.some((a) => a.key === d.key)
  ).length;
  const uploadedPhotosCount = INSPECTION_REQUIRED_PHOTOS.filter((p) =>
    arquivos.some((a) => a.key === p.key)
  ).length;

  // Sem obrigar digitar placa/chassi/renavam/CPF/CEP — tudo isso vem direto nas fotos/PDFs dos documentos!
  const missingItems = (() => {
    const miss: string[] = [];
    if (!associado.nome?.trim()) miss.push('Nome do associado');
    if (!associado.whatsapp?.trim()) miss.push('WhatsApp');

    ALL_INSPECTION_ITEMS.forEach((req) => {
      const found = arquivos.find((a) => a.key === req.key);
      if (!found) {
        miss.push(req.label);
      } else if (found.status === 'recusado') {
        miss.push(`${req.label} (precisa reenviar)`);
      }
    });

    if (!termoAceito) miss.push('Aceite do termo de veracidade');
    if (!assinatura) miss.push('Assinatura digital');
    return miss;
  })();

  const handleSubmitAll = async () => {
    setFeedback(null);
    if (missingItems.length > 0) {
      setFeedback({
        type: 'err',
        msg: `Complete os itens obrigatórios antes de enviar: ${missingItems.slice(0, 4).join(', ')}${missingItems.length > 4 ? ` (+${missingItems.length - 4})` : ''}.`,
      });
      return;
    }

    setSubmitting(true);
    const res = await submitInspectionComplete(inspection.id, {
      dados_associado: associado,
      dados_veiculo: veiculo,
      arquivos,
      avarias,
      termo_aceito: termoAceito,
      assinatura_data_url: assinatura,
      preenchido_por: mode,
    });
    setSubmitting(false);

    if (res.error || !res.data) {
      setFeedback({ type: 'err', msg: res.error || 'Erro ao enviar vistoria.' });
      return;
    }

    setFeedback({ type: 'ok', msg: 'Vistoria e documentos enviados com sucesso!' });
    if (onUpdated) onUpdated(res.data);
    if (onSubmitted) onSubmitted(res.data);
  };

  const goStep = async (next: number) => {
    setFeedback(null);
    await persistDraft(undefined, true);
    setStep(next);
  };

  const steps = [
    { id: 1, label: 'Contato & Uso', icon: User },
    { id: 2, label: `Documentos (${uploadedDocsCount}/3)`, icon: FileText },
    { id: 3, label: `Fotos (${uploadedPhotosCount}/6)`, icon: Camera },
    { id: 4, label: 'Assinatura', icon: PenTool },
  ];

  const renderUploadCard = (item: InspectionRequirementItem) => {
    const existing = arquivos.find((a) => a.key === item.key);
    const isUploading = uploadingKey === item.key;
    const isPdf = existing?.mime_type === 'application/pdf' || existing?.url?.startsWith('data:application/pdf');
    const needsRetake = existing?.status === 'recusado';

    return (
      <div
        key={item.key}
        className={`rounded-2xl border p-3.5 transition-all flex flex-col justify-between gap-3 ${
          needsRetake
            ? 'border-orange-300 bg-orange-50/70'
            : existing
            ? 'border-emerald-200 bg-emerald-50/40'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-slate-900">{item.label}</p>
            <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{item.hint}</p>
          </div>
          {existing && !needsRetake && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0">
              <CheckCircle2 size={11} /> OK
            </span>
          )}
          {needsRetake && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold shrink-0">
              <AlertCircle size={11} /> Reenviar
            </span>
          )}
        </div>

        {needsRetake && existing?.motivo_recusa && (
          <p className="text-[11px] text-orange-700 font-semibold bg-orange-100/70 px-2.5 py-1.5 rounded-lg">
            Motivo: {existing.motivo_recusa}
          </p>
        )}

        {existing && (
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-28 flex items-center justify-center">
            {isPdf ? (
              <div className="flex flex-col items-center gap-1 text-blue-700">
                <FileCheck2 size={28} />
                <span className="text-[11px] font-bold">Documento PDF Anexado</span>
              </div>
            ) : (
              <img src={existing.url} alt={item.label} className="w-full h-full object-cover" />
            )}
            <button
              type="button"
              onClick={() => handleRemoveFile(item.key)}
              className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-white/90 text-rose-600 hover:bg-rose-50 border border-slate-200 shadow-xs"
              title="Remover arquivo"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}

        <label
          className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all border ${
            isUploading
              ? 'opacity-60 pointer-events-none bg-slate-100 text-slate-500 border-slate-200'
              : existing
              ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
              : 'text-white border-transparent shadow-xs hover:brightness-110'
          }`}
          style={!existing && !isUploading ? { backgroundColor: accentHex } : {}}
        >
          <input
            type="file"
            className="hidden"
            accept={item.acceptPdf ? 'image/*,application/pdf' : 'image/*'}
            capture={item.category === 'foto' ? 'environment' : undefined}
            onChange={(e) => handleFilePick(item, e)}
          />
          {isUploading ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Enviando...</span>
            </>
          ) : existing ? (
            <>
              <Upload size={14} />
              <span>Substituir</span>
            </>
          ) : (
            <>
              {item.category === 'foto' ? <Camera size={14} /> : <Upload size={14} />}
              <span>{item.category === 'foto' ? 'Tirar / Enviar Foto' : 'Foto Legível ou PDF'}</span>
            </>
          )}
        </label>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {inspection.observacoes_analise && inspection.status === 'ajuste_solicitado' && (
        <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200 text-orange-800 text-xs flex items-start gap-2.5">
          <AlertCircle size={16} className="shrink-0 mt-0.5 text-orange-600" />
          <div>
            <p className="font-bold uppercase tracking-wider text-[10px]">Ajuste solicitado pelo Cadastro:</p>
            <p className="mt-0.5">{inspection.observacoes_analise}</p>
          </div>
        </div>
      )}

      {/* Navegação em 4 passos rápidos */}
      <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
        {steps.map((st) => {
          const Icon = st.icon;
          const active = step === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => goStep(st.id)}
              className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all text-center ${
                active
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon size={15} style={active ? { color: accentHex } : {}} />
              <span className="text-[10px] font-bold leading-tight truncate max-w-full">{st.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* ETAPA 1: CONTATO, USO & AVARIAS (SEM PRECISAR DIGITAR PLACA/CHASSI/RENAVAM/CPF) */}
      {step === 1 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900 uppercase">1. Contato, Uso &amp; Condições</h3>
            <p className="text-xs text-slate-500">
              Não precisa digitar CPF, endereço, placa ou chassi — basta enviar os documentos legíveis no próximo passo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Nome do Associado *</label>
              <input
                type="text"
                value={associado.nome}
                onChange={(e) => setAssociado({ ...associado, nome: e.target.value })}
                placeholder="Ex: João Paulo da Silva"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">WhatsApp *</label>
              <input
                type="text"
                value={associado.whatsapp}
                onChange={(e) => setAssociado({ ...associado, whatsapp: e.target.value })}
                placeholder="(00) 90000-0000"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">E-mail (para boleto/contrato)</label>
              <input
                type="email"
                value={associado.email}
                onChange={(e) => setAssociado({ ...associado, email: e.target.value })}
                placeholder="cliente@email.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Vencimento</label>
                <select
                  value={associado.dia_vencimento}
                  onChange={(e) => setAssociado({ ...associado, dia_vencimento: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900"
                >
                  <option value="05">Dia 05</option>
                  <option value="10">Dia 10</option>
                  <option value="15">Dia 15</option>
                  <option value="20">Dia 20</option>
                  <option value="25">Dia 25</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Uso do Veículo</label>
                <select
                  value={veiculo.categoria_uso}
                  onChange={(e) => setVeiculo({ ...veiculo, categoria_uso: e.target.value as any })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900"
                >
                  <option value="Particular">Particular</option>
                  <option value="Aplicativo">Aplicativo</option>
                  <option value="Comercial">Comercial</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={veiculo.possui_gnv}
                onChange={(e) => setVeiculo({ ...veiculo, possui_gnv: e.target.checked })}
                className="accent-blue-600"
              />
              <span>Possui Kit GNV</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={veiculo.possui_rastreador}
                onChange={(e) => setVeiculo({ ...veiculo, possui_rastreador: e.target.checked })}
                className="accent-blue-600"
              />
              <span>Possui rastreador</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={veiculo.financiado}
                onChange={(e) => setVeiculo({ ...veiculo, financiado: e.target.checked })}
                className="accent-blue-600"
              />
              <span>Financiado / alienado</span>
            </label>
          </div>

          {/* Avarias pré-existentes */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-700">
              Avarias Pré-Existentes (opcional, se houver)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={newDamage.parte}
                onChange={(e) => setNewDamage({ ...newDamage, parte: e.target.value })}
                className="sm:col-span-4 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900"
              >
                {DAMAGE_PARTS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select
                value={newDamage.tipo}
                onChange={(e) => setNewDamage({ ...newDamage, tipo: e.target.value })}
                className="sm:col-span-3 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900"
              >
                {DAMAGE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="text"
                value={newDamage.observacao}
                onChange={(e) => setNewDamage({ ...newDamage, observacao: e.target.value })}
                placeholder="Detalhe (opcional)"
                className="sm:col-span-3 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleAddDamage}
                className="sm:col-span-2 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1"
              >
                <Plus size={14} />
                <span>Incluir</span>
              </button>
            </div>

            {avarias.length > 0 && (
              <div className="space-y-1.5">
                {avarias.map((av) => (
                  <div
                    key={av.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs"
                  >
                    <div>
                      <strong className="text-slate-900">{av.parte}</strong>
                      <span className="text-amber-800 font-semibold"> • {av.tipo}</span>
                      {av.observacao && <span className="text-slate-600"> — {av.observacao}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDamage(av.id)}
                      className="text-rose-600 hover:text-rose-700 p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bloco recolhível opcional caso queira complementar algum dado digitado */}
          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowOptionalExtraFields((v) => !v)}
              className="text-xs font-bold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1.5"
            >
              {showOptionalExtraFields ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>Complementar dados manualmente (opcional — já vêm nos documentos)</span>
            </button>

            {showOptionalExtraFields && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <input
                  type="text"
                  value={associado.cpf_cnpj}
                  onChange={(e) => setAssociado({ ...associado, cpf_cnpj: e.target.value })}
                  placeholder="CPF/CNPJ (opcional)"
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={associado.cep}
                  onChange={(e) => handleCepChange(e.target.value)}
                  placeholder={cepLoading ? 'Buscando CEP...' : 'CEP (opcional)'}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={associado.cidade}
                  onChange={(e) => setAssociado({ ...associado, cidade: e.target.value })}
                  placeholder="Cidade (opcional)"
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={veiculo.placa}
                  onChange={(e) => setVeiculo({ ...veiculo, placa: e.target.value.toUpperCase() })}
                  placeholder="Placa (opcional)"
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase text-slate-900"
                />
                <input
                  type="text"
                  value={veiculo.km_atual}
                  onChange={(e) => setVeiculo({ ...veiculo, km_atual: e.target.value })}
                  placeholder="KM atual (opcional)"
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={veiculo.cor}
                  onChange={(e) => setVeiculo({ ...veiculo, cor: e.target.value })}
                  placeholder="Cor (opcional)"
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ETAPA 2: DOCUMENTOS LEGÍVEIS (PDF OU FOTO) */}
      {step === 2 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900 uppercase">2. Documentos (Foto Legível ou PDF)</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Envie os documentos bem nítidos ou em PDF. <strong>Não precisa digitar placa, chassi, Renavam, CPF ou endereço</strong> — a equipe de cadastro baixa tudo direto daqui.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {INSPECTION_REQUIRED_DOCS.map((item) => renderUploadCard(item))}
          </div>
        </div>
      )}

      {/* ETAPA 3: FOTOS DO VEÍCULO */}
      {step === 3 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900 uppercase">3. Fotos Obrigatórias da Vistoria (6)</h3>
            <p className="text-xs text-slate-500">Faça as fotos em local iluminado, sem cortes e com placa/chassi legíveis</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {INSPECTION_REQUIRED_PHOTOS.map((item) => renderUploadCard(item))}
          </div>
        </div>
      )}

      {/* ETAPA 4: CONFERÊNCIA & ASSINATURA */}
      {step === 4 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900 uppercase">4. Conferência &amp; Assinatura Final</h3>
            <p className="text-xs text-slate-500">Revise se todos os documentos e fotos estão anexados antes de enviar</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Associado</span>
              <strong className="text-slate-900 truncate block mt-0.5">{associado.nome || 'Pendente'}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">WhatsApp</span>
              <strong className="text-slate-900 truncate block mt-0.5">{associado.whatsapp || 'Pendente'}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Documentos</span>
              <strong className={uploadedDocsCount === 3 ? 'text-emerald-600' : 'text-amber-600'}>
                {uploadedDocsCount} de 3 enviados
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Fotos Vistoria</span>
              <strong className={uploadedPhotosCount === 6 ? 'text-emerald-600' : 'text-amber-600'}>
                {uploadedPhotosCount} de 6 enviadas
              </strong>
            </div>
          </div>

          {missingItems.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              <p className="font-bold uppercase text-[10px] mb-1">Itens faltantes para concluir:</p>
              <p className="leading-relaxed">{missingItems.join(' • ')}</p>
            </div>
          )}

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs text-slate-700">
            <input
              type="checkbox"
              checked={termoAceito}
              onChange={(e) => setTermoAceito(e.target.checked)}
              className="mt-0.5 accent-blue-600"
            />
            <span>
              Declaro que os documentos e fotos enviados nesta vistoria são legíveis, verdadeiros e correspondem ao veículo contratado.
            </span>
          </label>

          <SignaturePadCanvas value={assinatura} onChange={setAssinatura} accentHex={accentHex} />
        </div>
      )}

      {/* Rodapé de Navegação */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => goStep(step - 1)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
            >
              <ArrowLeft size={14} />
              <span>Voltar</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => persistDraft(undefined, false)}
            disabled={savingDraft}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            {savingDraft ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span className="hidden sm:inline">Salvar Rascunho</span>
          </button>
        </div>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => goStep(step + 1)}
            className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5 shadow-sm hover:brightness-110"
            style={{ backgroundColor: accentHex }}
          >
            <span>Próximo Passo</span>
            <ArrowRight size={14} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmitAll}
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-2 shadow-sm disabled:opacity-60"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={15} />}
            <span>{submitting ? 'Enviando...' : 'Finalizar & Enviar Vistoria'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
