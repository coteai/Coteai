export type InspectionStatus =
  | 'pendente'
  | 'em_preenchimento'
  | 'aguardando_analise'
  | 'ajuste_solicitado'
  | 'aprovada'
  | 'reprovada';

export interface InspectionAssociadoData {
  nome: string;
  cpf_cnpj: string;
  rg_cnh: string;
  data_nascimento: string;
  email: string;
  whatsapp: string;
  telefone_secundario?: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  dia_vencimento: string;
}

export interface InspectionVeiculoData {
  placa: string;
  modelo: string;
  ano_fab: string;
  ano_mod: string;
  cor: string;
  renavam: string;
  chassi: string;
  combustivel: string;
  km_atual: string;
  categoria_uso: 'Particular' | 'Aplicativo' | 'Comercial';
  possui_gnv: boolean;
  possui_rastreador: boolean;
  financiado: boolean;
  observacoes_gerais?: string;
}

export interface InspectionDamageItem {
  id: string;
  parte: string;
  tipo: string;
  observacao?: string;
}

export interface InspectionFileItem {
  key: string;
  label: string;
  category: 'documento' | 'foto';
  url: string;
  storage_path?: string;
  mime_type?: string;
  uploaded_at: string;
  status?: 'ok' | 'recusado';
  motivo_recusa?: string;
}

export interface InspectionRecord {
  id: string;
  association_id: string;
  quote_id: string;
  consultant_id?: string | null;
  token_publico: string;
  status: InspectionStatus;
  preenchido_por: 'associado' | 'consultor' | 'admin';
  dados_associado: Partial<InspectionAssociadoData>;
  dados_veiculo: Partial<InspectionVeiculoData>;
  arquivos: InspectionFileItem[];
  avarias: InspectionDamageItem[];
  termo_aceito: boolean;
  assinatura_data_url?: string | null;
  observacoes_analise?: string | null;
  concluida_em?: string | null;
  analisada_em?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface InspectionRequirementItem {
  key: string;
  label: string;
  category: 'documento' | 'foto';
  hint: string;
  acceptPdf?: boolean;
}

export const INSPECTION_REQUIRED_DOCS: InspectionRequirementItem[] = [
  {
    key: 'cnh',
    label: 'CNH do Condutor',
    category: 'documento',
    hint: 'Foto legível aberta (frente e verso) ou PDF da CNH Digital.',
    acceptPdf: true,
  },
  {
    key: 'crlv',
    label: 'CRLV (Documento do Veículo)',
    category: 'documento',
    hint: 'Foto do documento impresso ou PDF do CRLV-e digital.',
    acceptPdf: true,
  },
  {
    key: 'comprovante_residencia',
    label: 'Comprovante de Residência',
    category: 'documento',
    hint: 'Conta de água, luz, internet ou telefone recente (até 90 dias).',
    acceptPdf: true,
  },
];

export const INSPECTION_REQUIRED_PHOTOS: InspectionRequirementItem[] = [
  {
    key: 'frente',
    label: 'Frente do Veículo',
    category: 'foto',
    hint: 'Pegando toda a dianteira e a placa de forma legível, em local iluminado.',
  },
  {
    key: 'traseira',
    label: 'Traseira do Veículo',
    category: 'foto',
    hint: 'Pegando toda a traseira, lanternas e placa visível.',
  },
  {
    key: 'lateral_esquerda',
    label: 'Lateral Esquerda',
    category: 'foto',
    hint: 'Veículo inteiro de perfil mostrando portas, vidros e rodas.',
  },
  {
    key: 'lateral_direita',
    label: 'Lateral Direita',
    category: 'foto',
    hint: 'Veículo inteiro de perfil mostrando portas, retrovisor e rodas.',
  },
  {
    key: 'painel',
    label: 'Painel Ligado (KM)',
    category: 'foto',
    hint: 'Ignição ligada mostrando o odômetro (quilometragem) e luzes do painel.',
  },
  {
    key: 'chassi',
    label: 'Chassi / Vidro / Motor',
    category: 'foto',
    hint: 'Foto nítida da numeração do chassi gravada ou etiqueta da coluna.',
  },
];

export const ALL_INSPECTION_ITEMS: InspectionRequirementItem[] = [
  ...INSPECTION_REQUIRED_DOCS,
  ...INSPECTION_REQUIRED_PHOTOS,
];

export const INSPECTION_STATUS_CONFIG: Record<
  InspectionStatus,
  { label: string; shortLabel: string; badgeBg: string; badgeText: string; borderColor: string; dotColor: string }
> = {
  pendente: {
    label: 'Vistoria Pendente',
    shortLabel: 'Vist. Pendente',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    borderColor: 'border-slate-300',
    dotColor: '#64748b',
  },
  em_preenchimento: {
    label: 'Em Preenchimento',
    shortLabel: 'Em Preench.',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    borderColor: 'border-blue-200',
    dotColor: '#2563eb',
  },
  aguardando_analise: {
    label: 'Aguardando Análise',
    shortLabel: 'Aguard. Análise',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-700',
    borderColor: 'border-amber-200',
    dotColor: '#d97706',
  },
  ajuste_solicitado: {
    label: 'Ajuste Solicitado',
    shortLabel: 'Reenviar Foto',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-700',
    borderColor: 'border-orange-200',
    dotColor: '#ea580c',
  },
  aprovada: {
    label: 'Vistoria Aprovada',
    shortLabel: 'Vist. Aprovada',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    borderColor: 'border-emerald-200',
    dotColor: '#059669',
  },
  reprovada: {
    label: 'Vistoria Reprovada',
    shortLabel: 'Vist. Reprovada',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-700',
    borderColor: 'border-rose-200',
    dotColor: '#e11d48',
  },
};

export function normalizeInspectionStatus(status?: string | null): InspectionStatus {
  const s = (status || '').trim().toLowerCase();
  if (
    s === 'pendente' ||
    s === 'em_preenchimento' ||
    s === 'aguardando_analise' ||
    s === 'ajuste_solicitado' ||
    s === 'aprovada' ||
    s === 'reprovada'
  ) {
    return s;
  }
  return 'pendente';
}
