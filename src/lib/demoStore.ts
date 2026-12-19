import {
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASS,
  DEMO_ASSOCIATION_ID,
  DEMO_ASSOCIATION_SLUG,
  DEMO_CONSULTOR_EMAIL,
  DEMO_CONSULTOR_PASS,
} from './demoMode';
import {
  DEFAULT_STAGES,
  MOCK_ASSOCIADOS,
  MOCK_EVENTOS,
  MOCK_HISTORICO,
  MOCK_INDICADORES_ATUAL,
  MOCK_ORCAMENTOS,
  MOCK_PECAS,
  MOCK_ARQUIVOS,
  MOCK_SNAPSHOTS_HISTORICO,
  MOCK_VEICULOS,
} from '../utils/eventsMockData';

const DEMO_DB_KEY = 'coteai_demo_db_v1';

export interface DemoDatabase {
  associations: any[];
  consultants: any[];
  vehicle_groups: any[];
  plans: any[];
  vehicle_categories: any[];
  pricing_table: any[];
  quotes: any[];
  evento_etapas_config: any[];
  sga_associados: any[];
  sga_veiculos: any[];
  eventos: any[];
  evento_historico: any[];
  evento_pecas: any[];
  evento_orcamentos: any[];
  evento_arquivos: any[];
  snapshots_mensais: any[];
  indicadores_parametros: any[];
  sga_mensalidades: any[];
  financeiro_lancamentos: any[];
  financeiro_repasses: any[];
  vistorias: any[];
}

function daysAgoIso(days: number, hourOffset = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hourOffset, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
}

export function createInitialDemoDb(): DemoDatabase {
  const assocId = DEMO_ASSOCIATION_ID;
  const nowIso = new Date().toISOString();

  // 1. Associação Espelho (padrão operacional completo sem marca de terceiros)
  const associations = [
    {
      id: assocId,
      nome: 'Cote AI Proteção Veicular',
      nome_fantasia: 'Cote AI Proteção',
      nome_proposta: 'Cote AI Proteção Veicular',
      slug: DEMO_ASSOCIATION_SLUG,
      slogan: 'MAIS QUE PROTEÇÃO, É TRANQUILIDADE PARA VOCÊ SEGUIR.',
      tema_cor: 'blue',
      whatsapp_suporte: '(31) 99999-0000',
      telefone: '(31) 3333-0000',
      email: DEMO_ADMIN_EMAIL,
      admin_email: DEMO_ADMIN_EMAIL,
      admin_senha: DEMO_ADMIN_PASS,
      status: 'active',
      created_at: daysAgoIso(180),
    },
  ];

  // 2. Consultores Fictícios
  const consultants = [
    {
      id: 'demo-cons-1',
      association_id: assocId,
      nome: 'Ana Paula Ferreira',
      email: DEMO_CONSULTOR_EMAIL,
      whatsapp: '(31) 99811-2201',
      senha: DEMO_CONSULTOR_PASS,
      ativo: true,
      tema_cor: 'emerald',
      created_at: daysAgoIso(150),
    },
    {
      id: 'demo-cons-2',
      association_id: assocId,
      nome: 'Carlos Eduardo Mendes',
      email: 'carlos@coteai.demo',
      whatsapp: '(31) 99722-3302',
      senha: DEMO_CONSULTOR_PASS,
      ativo: true,
      tema_cor: 'blue',
      created_at: daysAgoIso(140),
    },
    {
      id: 'demo-cons-3',
      association_id: assocId,
      nome: 'Rafael Costa Silva',
      email: 'rafael@coteai.demo',
      whatsapp: '(31) 99633-4403',
      senha: DEMO_CONSULTOR_PASS,
      ativo: true,
      tema_cor: 'blue',
      created_at: daysAgoIso(120),
    },
    {
      id: 'demo-cons-4',
      association_id: assocId,
      nome: 'Mariana Albuquerque',
      email: 'mariana@coteai.demo',
      whatsapp: '(31) 99544-5504',
      senha: DEMO_CONSULTOR_PASS,
      ativo: true,
      tema_cor: 'violet',
      created_at: daysAgoIso(95),
    },
    {
      id: 'demo-cons-5',
      association_id: assocId,
      nome: 'Bruno Oliveira Santos',
      email: 'bruno@coteai.demo',
      whatsapp: '(31) 99455-6605',
      senha: DEMO_CONSULTOR_PASS,
      ativo: true,
      tema_cor: 'amber',
      created_at: daysAgoIso(60),
    },
  ];

  // 3. Grupos Tarifários (Padrão Carro, Moto, Caminhão)
  const vehicle_groups = [
    { id: 'demo-grp-carro', association_id: assocId, base_type: 'carro', nome: 'Automóveis (Passeio / SUV)', pricing_mode: 'plans', ordem: 1 },
    { id: 'demo-grp-moto', association_id: assocId, base_type: 'moto', nome: 'Motocicletas', pricing_mode: 'plans', ordem: 2 },
    { id: 'demo-grp-cam', association_id: assocId, base_type: 'caminhao', nome: 'Caminhões e Pesados', pricing_mode: 'plans', ordem: 3 },
  ];

  // 4. Planos e Coberturas (seguindo o padrão estrutural completo Básico & VIP)
  const covsCarroBasico = [
    { key: 'roubo', label: 'Roubo' },
    { key: 'furto', label: 'Furto' },
    { key: 'colisao', label: 'Colisão' },
    { key: 'incendio', label: 'Incêndio' },
    { key: 'perca_total', label: 'Perca Total' },
    { key: 'fenomeno_natural', label: 'Fenômeno da Natureza' },
    { key: 'reboque_panes', label: 'Reboque / Panes', param: '300KM (150KM ida e 150KM volta)' },
    { key: 'reboque_acidente', label: 'Reboque / Acidentes', param: '500KM (250KM ida e 250KM volta)' },
    { key: 'carro_reserva', label: 'Carro Reserva', param: 'Não tem' },
    { key: 'terceiros', label: 'Terceiros', param: 'R$ 20.000,00' },
    { key: 'retorno_domicilio', label: 'Retorno a Domicílio', param: 'Até 30KM' },
    { key: 'chaveiro_hospedagem', label: 'Chaveiro e Hospedagem', param: 'R$ 90,00' },
    { key: 'vidros_farois', label: 'Vidros e Faróis', param: '50% (1x ao ano)' },
    { key: 'pequenos_reparos', label: 'Pequenos Reparos', param: 'Não tem' },
  ];

  const covsCarroVip = [
    { key: 'roubo', label: 'Roubo' },
    { key: 'furto', label: 'Furto' },
    { key: 'colisao', label: 'Colisão' },
    { key: 'incendio', label: 'Incêndio' },
    { key: 'perca_total', label: 'Perca Total' },
    { key: 'fenomeno_natural', label: 'Fenômeno da Natureza' },
    { key: 'reboque_panes', label: 'Reboque / Panes', param: '600KM (300KM IDA E 300KM VOLTA)' },
    { key: 'reboque_acidente', label: 'Reboque / Acidentes', param: 'ILIMITADO' },
    { key: 'carro_reserva', label: 'Carro Reserva', param: '12 dias' },
    { key: 'terceiros', label: 'Terceiros', param: 'R$ 60.000,00' },
    { key: 'retorno_domicilio', label: 'Retorno a Domicílio', param: 'Até 60KM' },
    { key: 'chaveiro_hospedagem', label: 'Chaveiro e Hospedagem', param: 'R$ 120,00' },
    { key: 'vidros_farois', label: 'Vidros e Faróis', param: '70% (2x ao ano)' },
    { key: 'pequenos_reparos', label: 'Pequenos Reparos', param: 'R$ 700,00 (50% ASSOCIAÇÃO E 50% ASSOCIADO) 1X NO ANO' },
  ];

  const covsMotoBasico = [
    { key: 'roubo', label: 'Roubo' },
    { key: 'furto', label: 'Furto' },
    { key: 'colisao', label: 'Colisão' },
    { key: 'incendio', label: 'Incêndio' },
    { key: 'perca_total', label: 'Perca Total' },
    { key: 'reboque_panes', label: 'Reboque / Panes', param: '300KM (150KM ida e 150KM volta)' },
    { key: 'terceiros', label: 'Terceiros', param: 'R$ 15.000,00' },
  ];

  const covsMotoVip = [
    { key: 'roubo', label: 'Roubo' },
    { key: 'furto', label: 'Furto' },
    { key: 'colisao', label: 'Colisão' },
    { key: 'incendio', label: 'Incêndio' },
    { key: 'perca_total', label: 'Perca Total' },
    { key: 'fenomeno_natural', label: 'Fenômeno da Natureza' },
    { key: 'reboque_panes', label: 'Reboque / Panes', param: '600KM' },
    { key: 'reboque_acidente', label: 'Reboque / Acidentes', param: 'ILIMITADO' },
    { key: 'terceiros', label: 'Terceiros', param: 'R$ 40.000,00' },
    { key: 'chaveiro_hospedagem', label: 'Chaveiro e Hospedagem', param: 'R$ 120,00' },
  ];

  const covsCamBasico = [
    { key: 'roubo', label: 'Roubo' },
    { key: 'furto', label: 'Furto' },
    { key: 'colisao', label: 'Colisão' },
    { key: 'incendio', label: 'Incêndio' },
    { key: 'perca_total', label: 'Perca Total' },
    { key: 'reboque_panes', label: 'Guincho Pesado', param: '500KM' },
    { key: 'terceiros', label: 'Terceiros', param: 'R$ 60.000,00' },
  ];

  const covsCamVip = [
    { key: 'roubo', label: 'Roubo' },
    { key: 'furto', label: 'Furto' },
    { key: 'colisao', label: 'Colisão' },
    { key: 'incendio', label: 'Incêndio' },
    { key: 'perca_total', label: 'Perca Total' },
    { key: 'fenomeno_natural', label: 'Fenômeno da Natureza' },
    { key: 'reboque_acidente', label: 'Guincho Pesado', param: 'ILIMITADO' },
    { key: 'terceiros', label: 'Terceiros', param: 'R$ 150.000,00' },
    { key: 'vidros_farois', label: 'Vidros e Faróis', param: '70% (2x ao ano)' },
    { key: 'chaveiro_hospedagem', label: 'Chaveiro e Hospedagem', param: 'R$ 250,00' },
  ];

  const plans = [
    { id: 'demo-plan-c-basico', association_id: assocId, group_id: 'demo-grp-carro', tipo_veiculo: 'carro', nome: 'Básico', descricao: 'Proteção essencial completa', ativo: true, franquia_percentual: 5, coberturas: covsCarroBasico },
    { id: 'demo-plan-c-vip', association_id: assocId, group_id: 'demo-grp-carro', tipo_veiculo: 'carro', nome: 'VIP', descricao: 'Máxima cobertura e assistência ilimitada', ativo: true, franquia_percentual: 5, coberturas: covsCarroVip },
    { id: 'demo-plan-m-basico', association_id: assocId, group_id: 'demo-grp-moto', tipo_veiculo: 'moto', nome: 'Moto Básico', descricao: 'Proteção essencial para motos', ativo: true, franquia_percentual: 5, coberturas: covsMotoBasico },
    { id: 'demo-plan-m-vip', association_id: assocId, group_id: 'demo-grp-moto', tipo_veiculo: 'moto', nome: 'Moto VIP', descricao: 'Cobertura ampliada e guincho ilimitado', ativo: true, franquia_percentual: 5, coberturas: covsMotoVip },
    { id: 'demo-plan-t-basico', association_id: assocId, group_id: 'demo-grp-cam', tipo_veiculo: 'caminhao', nome: 'Pesado Básico', descricao: 'Proteção para linha pesada e utilitários', ativo: true, franquia_percentual: 6, coberturas: covsCamBasico },
    { id: 'demo-plan-t-vip', association_id: assocId, group_id: 'demo-grp-cam', tipo_veiculo: 'caminhao', nome: 'Pesado VIP', descricao: 'Proteção total e terceiros R$ 150 mil', ativo: true, franquia_percentual: 5, coberturas: covsCamVip },
  ];

  // 5. Faixas FIPE SEM LIMITE (até R$ 100.000.000 — cobre facilmente veículos de R$ 1.000.000+)
  const vehicle_categories: any[] = [];
  const pricing_table: any[] = [];

  const carroTiers = [
    { min: 0, max: 30000, basico: 135, vip: 165 },
    { min: 30001, max: 50000, basico: 165, vip: 195 },
    { min: 50001, max: 75000, basico: 210, vip: 237 },
    { min: 75001, max: 100000, basico: 255, vip: 295 },
    { min: 100001, max: 150000, basico: 330, vip: 389 },
    { min: 150001, max: 250000, basico: 480, vip: 569 },
    { min: 250001, max: 500000, basico: 790, vip: 940 },
    { min: 500001, max: 1000000, basico: 1390, vip: 1650 },
    { min: 1000001, max: 2500000, basico: 2290, vip: 2790 },
    { min: 2500001, max: 100000000, basico: 3890, vip: 4690 },
  ];

  carroTiers.forEach((t, idx) => {
    const catId = `demo-cat-c-${idx + 1}`;
    const label = t.max >= 100000000 ? `Acima de R$ ${(t.min - 1).toLocaleString('pt-BR')} (Sem Limite)` : `R$ ${t.min.toLocaleString('pt-BR')} a R$ ${t.max.toLocaleString('pt-BR')}`;
    vehicle_categories.push({
      id: catId,
      association_id: assocId,
      group_id: 'demo-grp-carro',
      tipo_veiculo: 'carro',
      nome: label,
      fipe_min: t.min,
      fipe_max: t.max,
    });
    pricing_table.push(
      { id: `demo-pt-cb-${idx + 1}`, association_id: assocId, category_id: catId, plan_id: 'demo-plan-c-basico', mensalidade: t.basico, franquia_percentual: 5, cobertura_maxima: t.max, ativo: true },
      { id: `demo-pt-cv-${idx + 1}`, association_id: assocId, category_id: catId, plan_id: 'demo-plan-c-vip', mensalidade: t.vip, franquia_percentual: 5, cobertura_maxima: t.max, ativo: true }
    );
  });

  const motoTiers = [
    { min: 0, max: 15000, basico: 79, vip: 109 },
    { min: 15001, max: 30000, basico: 115, vip: 149 },
    { min: 30001, max: 60000, basico: 175, vip: 225 },
    { min: 60001, max: 120000, basico: 285, vip: 359 },
    { min: 120001, max: 100000000, basico: 450, vip: 580 },
  ];

  motoTiers.forEach((t, idx) => {
    const catId = `demo-cat-m-${idx + 1}`;
    const label = t.max >= 100000000 ? `Acima de R$ ${(t.min - 1).toLocaleString('pt-BR')} (Sem Limite)` : `R$ ${t.min.toLocaleString('pt-BR')} a R$ ${t.max.toLocaleString('pt-BR')}`;
    vehicle_categories.push({
      id: catId,
      association_id: assocId,
      group_id: 'demo-grp-moto',
      tipo_veiculo: 'moto',
      nome: label,
      fipe_min: t.min,
      fipe_max: t.max,
    });
    pricing_table.push(
      { id: `demo-pt-mb-${idx + 1}`, association_id: assocId, category_id: catId, plan_id: 'demo-plan-m-basico', mensalidade: t.basico, franquia_percentual: 5, cobertura_maxima: t.max, ativo: true },
      { id: `demo-pt-mv-${idx + 1}`, association_id: assocId, category_id: catId, plan_id: 'demo-plan-m-vip', mensalidade: t.vip, franquia_percentual: 5, cobertura_maxima: t.max, ativo: true }
    );
  });

  const camTiers = [
    { min: 0, max: 150000, basico: 420, vip: 560 },
    { min: 150001, max: 350000, basico: 780, vip: 1020 },
    { min: 350001, max: 700000, basico: 1290, vip: 1690 },
    { min: 700001, max: 1200000, basico: 1980, vip: 2490 },
    { min: 1200001, max: 100000000, basico: 2950, vip: 3750 },
  ];

  camTiers.forEach((t, idx) => {
    const catId = `demo-cat-t-${idx + 1}`;
    const label = t.max >= 100000000 ? `Acima de R$ ${(t.min - 1).toLocaleString('pt-BR')} (Sem Limite)` : `R$ ${t.min.toLocaleString('pt-BR')} a R$ ${t.max.toLocaleString('pt-BR')}`;
    vehicle_categories.push({
      id: catId,
      association_id: assocId,
      group_id: 'demo-grp-cam',
      tipo_veiculo: 'caminhao',
      nome: label,
      fipe_min: t.min,
      fipe_max: t.max,
    });
    pricing_table.push(
      { id: `demo-pt-tb-${idx + 1}`, association_id: assocId, category_id: catId, plan_id: 'demo-plan-t-basico', mensalidade: t.basico, franquia_percentual: 6, cobertura_maxima: t.max, ativo: true },
      { id: `demo-pt-tv-${idx + 1}`, association_id: assocId, category_id: catId, plan_id: 'demo-plan-t-vip', mensalidade: t.vip, franquia_percentual: 5, cobertura_maxima: t.max, ativo: true }
    );
  });

  // 6. Cotações Fictícias Ricas (distribuídas nos últimos 45 dias)
  const sampleVehicles = [
    { modelo: 'GM - CHEVROLET ONIX SEDAN PLUS LT 1.0 (2024)', fipe: 69796, cat: 'demo-cat-c-3', mensalidade: 210, plano: 'VIP', tipo: 'carro', placa: 'SNX5G35' },
    { modelo: 'TOYOTA COROLLA XRE 2.0 FLEX (2024)', fipe: 148500, cat: 'demo-cat-c-5', mensalidade: 389, plano: 'VIP', tipo: 'carro', placa: 'RKO4E12' },
    { modelo: 'HYUNDAI HB20 SENSE 1.0 FLEX (2023)', fipe: 62400, cat: 'demo-cat-c-3', mensalidade: 210, plano: 'Básico', tipo: 'carro', placa: 'QYU4F89' },
    { modelo: 'JEEP COMPASS LONGITUDE T270 (2024)', fipe: 164900, cat: 'demo-cat-c-6', mensalidade: 569, plano: 'VIP', tipo: 'carro', placa: 'SHP9B88' },
    { modelo: 'VW T-CROSS HIGHLINE 250 TSI (2023)', fipe: 129800, cat: 'demo-cat-c-5', mensalidade: 330, plano: 'VIP', tipo: 'carro', placa: 'PXZ3H21' },
    { modelo: 'PORSCHE CAYENNE E-HYBRID 3.0 V6 (2024)', fipe: 1020000, cat: 'demo-cat-c-9', mensalidade: 2790, plano: 'VIP', tipo: 'carro', placa: 'DEM9X99' },
    { modelo: 'HONDA CG 160 TITAN FLEX (2024)', fipe: 18400, cat: 'demo-cat-m-2', mensalidade: 149, plano: 'Moto VIP', tipo: 'moto', placa: 'SNP9J96' },
    { modelo: 'HONDA XRE 300 ABS FLEX (2023)', fipe: 29600, cat: 'demo-cat-m-2', mensalidade: 149, plano: 'Moto VIP', tipo: 'moto', placa: 'RGX8A27' },
    { modelo: 'VOLVO FH 540 6X4T (2024)', fipe: 980000, cat: 'demo-cat-t-4', mensalidade: 2490, plano: 'Pesado VIP', tipo: 'caminhao', placa: 'TRK1A54' },
    { modelo: 'FIAT STRADA FREEDOM 1.3 CAB. DUPLA (2024)', fipe: 108500, cat: 'demo-cat-c-5', mensalidade: 330, plano: 'Básico', tipo: 'carro', placa: 'FLT2B44' },
  ];

  const clientNames = [
    'Rodrigo Santoro Lima', 'Fernanda Vasconcelos', 'Marcelo Nogueira', 'Camila Queiroz Dias',
    'Gustavo Henrique Paz', 'Patrícia Abravanel', 'Eduardo Cunha Filho', 'Larissa Manoela Rocha',
    'Thiago Martins Costa', 'Beatriz Almeida', 'Henrique Fogaça Neto', 'Juliana Paes Ribeiro',
    'Matheus Ribeiro Alves', 'Amanda Souza Prado', 'Leonardo Vieira', 'Tatiana Mendes',
  ];

  const statusPlan: Array<{ status: string; consId: string; daysAgo: number }> = [
    // Hoje e ontem
    { status: 'convertida', consId: 'demo-cons-1', daysAgo: 0 },
    { status: 'proposta_enviada', consId: 'demo-cons-1', daysAgo: 0 },
    { status: 'nova', consId: 'demo-cons-2', daysAgo: 0 },
    { status: 'negociacao', consId: 'demo-cons-3', daysAgo: 0 },
    { status: 'convertida', consId: 'demo-cons-2', daysAgo: 1 },
    { status: 'nova', consId: 'demo-cons-4', daysAgo: 1 },
    { status: 'proposta_enviada', consId: 'demo-cons-1', daysAgo: 1 },
    { status: 'nova', consId: 'demo-cons-2', daysAgo: 2 },
    { status: 'convertida', consId: 'demo-cons-1', daysAgo: 2 },
    { status: 'negociacao', consId: 'demo-cons-5', daysAgo: 2 },
  ];

  // Preencher até ~68 cotações realistas nos últimos 45 dias
  const statusesPool = [
    'nova', 'nova', 'nova', 'nova',
    'negociacao', 'negociacao',
    'proposta_enviada', 'proposta_enviada',
    'convertida', 'convertida',
    'nao_convertida',
  ];

  for (let i = 0; i < 58; i++) {
    const consIdx = i % 5;
    // Ana (cons-1) tem maior taxa de conversão; Carlos (cons-2) tem maior volume
    let st = statusesPool[i % statusesPool.length];
    const consId = i % 3 === 0 ? 'demo-cons-2' : consultants[consIdx].id;
    if (consId === 'demo-cons-1' && i % 2 === 0) st = 'convertida';
    if (consId === 'demo-cons-3' && i % 4 === 0) st = 'convertida';
    statusPlan.push({
      status: st,
      consId,
      daysAgo: 2 + Math.floor((i * 42) / 58),
    });
  }

  const quotes = statusPlan.map((item, idx) => {
    const v = sampleVehicles[idx % sampleVehicles.length];
    const createdAt = daysAgoIso(item.daysAgo, 9 + (idx % 9));
    return {
      id: `demo-quote-${String(idx + 1).padStart(3, '0')}`,
      association_id: assocId,
      consultant_id: item.consId,
      categoria_id: v.cat,
      cliente_nome: clientNames[idx % clientNames.length],
      cliente_whatsapp: `(31) 99${String(100 + idx).slice(-3)}-${String(4100 + idx * 17).slice(-4)}`,
      placa: v.placa,
      modelo: v.modelo,
      valor_fipe: v.fipe,
      plano_selecionado: v.plano,
      mensalidade: v.mensalidade,
      planos_cotados: [],
      status: item.status,
      observacoes: item.status === 'negociacao' ? 'Cliente solicitou simulação com carro reserva de 12 dias.' : item.status === 'proposta_enviada' ? 'PDF enviado via WhatsApp, retorno agendado.' : null,
      created_at: createdAt,
      updated_at: createdAt,
    };
  });

  // 7. Eventos, Etapas, SGA e Indicadores
  const etapaIdMap: Record<string, string> = {};
  const evento_etapas_config = DEFAULT_STAGES.map((st) => {
    etapaIdMap[st.id] = st.id;
    return { ...st, associacao_id: assocId };
  });

  const consMap: Record<string, string> = {
    c1: 'demo-cons-1',
    c2: 'demo-cons-2',
    c3: 'demo-cons-3',
  };

  const sga_associados = MOCK_ASSOCIADOS.map((a) => ({
    ...a,
    associacao_id: assocId,
    consultor_id: consMap[a.consultor_id || 'c1'] || 'demo-cons-1',
  }));

  const sga_veiculos = MOCK_VEICULOS.map((v) => ({
    ...v,
    associacao_id: assocId,
  }));

  const eventos = MOCK_EVENTOS.map((ev) => ({
    id: ev.id,
    associacao_id: assocId,
    protocolo: ev.protocolo,
    associado_id: ev.associado_id,
    veiculo_id: ev.veiculo_id,
    consultor_id: consMap[ev.consultor_id || 'c1'] || 'demo-cons-1',
    tipo: ev.tipo,
    descricao: ev.descricao,
    data_ocorrencia: ev.data_ocorrencia,
    data_abertura: ev.data_abertura,
    etapa_atual_id: ev.etapa_atual_id,
    status: ev.status,
    valor_total_aprovado: ev.valor_total_aprovado,
    token_acompanhamento: ev.token_acompanhamento,
    criado_por: ev.criado_por,
    criado_em: ev.criado_em,
    atualizado_em: ev.atualizado_em,
  }));

  const evento_historico: any[] = [];
  Object.values(MOCK_HISTORICO).forEach((arr) => {
    arr.forEach((h) => evento_historico.push({ ...h }));
  });

  const evento_pecas: any[] = [];
  Object.values(MOCK_PECAS).forEach((arr) => {
    arr.forEach((p) => evento_pecas.push({ ...p }));
  });

  const evento_orcamentos: any[] = [];
  Object.values(MOCK_ORCAMENTOS).forEach((arr) => {
    arr.forEach((o) => evento_orcamentos.push({ ...o }));
  });

  const evento_arquivos: any[] = [];
  Object.values(MOCK_ARQUIVOS).forEach((arr) => {
    arr.forEach((a) => evento_arquivos.push({ ...a }));
  });

  const snapshots_mensais = MOCK_SNAPSHOTS_HISTORICO.map((s) => ({
    ...s,
    associacao_id: assocId,
  }));

  const indicadores_parametros = [
    {
      id: 'demo-ind-param-1',
      associacao_id: assocId,
      peso_adimplencia: 40,
      peso_tempo_casa: 30,
      peso_sinistralidade: 30,
      meta_sinistralidade: 55,
      atualizado_em: nowIso,
    },
  ];


  const sga_mensalidades = createInitialMensalidades(assocId, sga_associados, sga_veiculos);
  const financeiro_lancamentos = createInitialFinanceiroLancamentos(assocId);
  const financeiro_repasses = createInitialRepasses(assocId, consultants);

  return {
    associations,
    consultants,
    vehicle_groups,
    plans,
    vehicle_categories,
    pricing_table,
    quotes,
    evento_etapas_config,
    sga_associados,
    sga_veiculos,
    eventos,
    evento_historico,
    evento_pecas,
    evento_orcamentos,
    evento_arquivos,
    snapshots_mensais,
    indicadores_parametros,
    sga_mensalidades,
    financeiro_lancamentos,
    financeiro_repasses,
    vistorias: [],
  };
}

export function getDemoDb(): DemoDatabase {
  if (typeof window === 'undefined') return createInitialDemoDb();
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.associations) && parsed.associations.length > 0) {
        let changed = false;
        if (!Array.isArray(parsed.sga_mensalidades)) {
          parsed.sga_mensalidades = createInitialMensalidades(parsed.associations[0].id, parsed.sga_associados || [], parsed.sga_veiculos || []);
          changed = true;
        }
        if (!Array.isArray(parsed.financeiro_lancamentos)) {
          parsed.financeiro_lancamentos = createInitialFinanceiroLancamentos(parsed.associations[0].id);
          changed = true;
        }
        if (!Array.isArray(parsed.financeiro_repasses)) {
          parsed.financeiro_repasses = createInitialRepasses(parsed.associations[0].id, parsed.consultants || []);
          changed = true;
        }
        if (!Array.isArray(parsed.vistorias)) {
          parsed.vistorias = [];
          changed = true;
        }
        if (changed) saveDemoDb(parsed);
        return parsed;
      }
    }
  } catch {}
  const fresh = createInitialDemoDb();
  saveDemoDb(fresh);
  return fresh;
}

export function saveDemoDb(db: DemoDatabase): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch {}
}

export function resetDemoDb(): DemoDatabase {
  const fresh = createInitialDemoDb();
  saveDemoDb(fresh);
  return fresh;
}

export function computeDemoIndicadores(db: DemoDatabase) {
  const totalEventosCusto = (db.eventos || []).reduce(
    (sum: number, ev: any) => sum + (Number(ev.valor_total_aprovado) || 0),
    0
  );
  const receita = MOCK_INDICADORES_ATUAL.receita_mes;
  const baselineMockEventosCusto = 13550;
  const deltaCusto = totalEventosCusto - baselineMockEventosCusto;
  const custoEfetivo = Math.max(0, (receita - MOCK_INDICADORES_ATUAL.rentabilidade_base) + deltaCusto);
  const taxaSinistralidade = receita > 0 ? Number(((custoEfetivo / receita) * 100).toFixed(1)) : MOCK_INDICADORES_ATUAL.taxa_sinistralidade;

  return {
    ...MOCK_INDICADORES_ATUAL,
    taxa_sinistralidade: taxaSinistralidade,
    rentabilidade_base: Number((receita - custoEfetivo).toFixed(2)),
  };
}

export function generateDemoVehicleIntelligence(params: {
  marca: string;
  modelo: string;
  ano: string | number;
  fipe?: number;
}) {
  const fipe = Number(params.fipe) || 85000;
  const scale = Math.max(0.5, fipe / 80000);
  const round50 = (v: number) => Math.round((v * scale) / 50) * 50;

  return {
    roubo_furto: {
      nivel: fipe >= 180000 ? 'ALTO' : fipe >= 75000 ? 'MÉDIO' : 'BAIXO',
      recuperacao_pct: fipe >= 180000 ? 46 : 58,
      nunca_recuperados_pct: fipe >= 180000 ? 54 : 42,
      ranking_nacional: fipe >= 180000 ? 5 : 12,
      justificativa: `Análise estimada para ${params.marca} ${params.modelo} (${params.ano}) com foco em exposição urbana e liquidez de peças no mercado paralelo.`,
    },
    colisao_pecas: [
      { peca: 'Farol Full LED', valor_estimado: round50(3200) },
      { peca: 'Para-choque Dianteiro', valor_estimado: round50(1600) },
      { peca: 'Capô', valor_estimado: round50(2100) },
      { peca: 'Porta Dianteira', valor_estimado: round50(1900) },
      { peca: 'Retrovisor Elétrico', valor_estimado: round50(750) },
    ],
    problemas_mecanicos: [
      { problema: 'Desgaste de componentes de suspensão e buchas', km_inicio: 40000, km_fim: 70000, valor_estimado: round50(1800) },
      { problema: 'Manutenção de sistema de arrefecimento e freios', km_inicio: 30000, km_fim: 60000, valor_estimado: round50(1200) },
      { problema: 'Revisão de sistema de injeção eletrônica', km_inicio: 50000, km_fim: 90000, valor_estimado: round50(1600) },
    ],
    revenda: {
      score: fipe >= 200000 ? 8.4 : 8.9,
      demanda: fipe >= 200000 ? 'Seletiva / Alta' : 'Alta',
      dias_para_vender: fipe >= 200000 ? 38 : 26,
      depreciacao_anual_pct: fipe >= 200000 ? 8.5 : 7.2,
      justificativa: `Modelo com boa aceitação na Tabela FIPE, preservando valor de revenda quando mantido com proteção ativa e histórico de manutenção.`,
    },
  };
}


function createInitialMensalidades(assocId: string, associados: any[], veiculos: any[]) {
  const now = new Date();
  const comp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const mkDue = (day: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), day);
    return d.toISOString().slice(0, 10);
  };
  const baseRows = [
    { idx: 0, valor: 237.0, venc: mkDue(5), sit: 'paga', pag: mkDue(4), forma: 'PIX' },
    { idx: 1, valor: 389.0, venc: mkDue(10), sit: 'paga', pag: mkDue(9), forma: 'Boleto' },
    { idx: 2, valor: 210.0, venc: mkDue(10), sit: 'atrasada', pag: null, forma: 'Boleto' },
    { idx: 3, valor: 389.0, venc: mkDue(15), sit: 'aberta', pag: null, forma: 'PIX' },
    { idx: 4, valor: 295.0, venc: mkDue(5), sit: 'atrasada', pag: null, forma: 'Cartão' },
  ];
  const extraRows = [
    { nome: 'Roberto Carlos Menezes', placa: 'HJK-4D19', modelo: 'VW Polo Highline 2023', valor: 237.0, venc: mkDue(8), sit: 'paga', pag: mkDue(8), forma: 'PIX' },
    { nome: 'Juliana Freitas Lima', placa: 'MNO-2A88', modelo: 'Hyundai Creta Platinum 2024', valor: 330.0, venc: mkDue(12), sit: 'paga', pag: mkDue(11), forma: 'Boleto' },
    { nome: 'Eduardo Martins Costa', placa: 'FGH-9E31', modelo: 'Fiat Toro Ranch 2023', valor: 480.0, venc: mkDue(6), sit: 'atrasada', pag: null, forma: 'Boleto' },
    { nome: 'Camila Vasconcelos', placa: 'JKL-7B12', modelo: 'Toyota Yaris XLS 2023', valor: 255.0, venc: mkDue(18), sit: 'aberta', pag: null, forma: 'PIX' },
    { nome: 'Marcelo Nogueira', placa: 'QWE-5C44', modelo: 'Honda Civic Touring 2024', valor: 389.0, venc: mkDue(20), sit: 'aberta', pag: null, forma: 'Boleto' },
  ];

  const mappedBase = baseRows.map((r, i) => {
    const a = associados[r.idx] || {};
    const v = veiculos[r.idx] || {};
    return {
      id: `demo-mens-${i + 1}`,
      associacao_id: assocId,
      id_externo: `COB-${10400 + i}`,
      associado_id: a.id || `assoc-${i + 1}`,
      associado_nome: a.nome || 'Associado Modelo',
      associado_telefone: a.telefone || '(31) 99999-0000',
      veiculo_id: v.id || `veic-${i + 1}`,
      veiculo_placa: v.placa || 'DEMO-000',
      veiculo_modelo: v.modelo || 'Veículo Protegido',
      competencia: comp,
      valor: r.valor,
      data_vencimento: r.venc,
      data_pagamento: r.pag,
      forma_pagamento: r.forma,
      situacao: r.sit,
    };
  });

  const mappedExtra = extraRows.map((r, i) => ({
    id: `demo-mens-${baseRows.length + i + 1}`,
    associacao_id: assocId,
    id_externo: `COB-${10450 + i}`,
    associado_id: `assoc-extra-${i + 1}`,
    associado_nome: r.nome,
    associado_telefone: `(31) 998${10 + i}-44${20 + i}`,
    veiculo_id: `veic-extra-${i + 1}`,
    veiculo_placa: r.placa,
    veiculo_modelo: r.modelo,
    competencia: comp,
    valor: r.valor,
    data_vencimento: r.venc,
    data_pagamento: r.pag,
    forma_pagamento: r.forma,
    situacao: r.sit,
  }));

  return [...mappedBase, ...mappedExtra];
}

function createInitialFinanceiroLancamentos(assocId: string) {
  return [
    {
      id: 'demo-fin-1',
      associacao_id: assocId,
      tipo: 'entrada',
      categoria: 'Mensalidades (Lote SGA)',
      descricao: 'Liquidação bancária — Lote de boletos e PIX (1ª quinzena)',
      centro_custo: 'Receita Recorrente',
      valor: 112450.0,
      vencimento: daysAgoIso(12).slice(0, 10),
      status: 'pago',
      referencia: 'COMP-ATUAL',
    },
    {
      id: 'demo-fin-2',
      associacao_id: assocId,
      tipo: 'entrada',
      categoria: 'Mensalidades (Lote SGA)',
      descricao: 'Liquidação bancária — Lote de boletos e PIX (2ª quinzena)',
      centro_custo: 'Receita Recorrente',
      valor: 64800.0,
      vencimento: daysAgoIso(3).slice(0, 10),
      status: 'pago',
      referencia: 'COMP-ATUAL',
    },
    {
      id: 'demo-fin-3',
      associacao_id: assocId,
      tipo: 'entrada',
      categoria: 'Adesões Comerciais',
      descricao: 'Taxas de adesão e vistorias de novas ativações no mês',
      centro_custo: 'Comercial',
      valor: 14950.0,
      vencimento: daysAgoIso(2).slice(0, 10),
      status: 'pago',
      referencia: 'ADESOES',
    },
    {
      id: 'demo-fin-4',
      associacao_id: assocId,
      tipo: 'saida',
      categoria: 'Sinistros & Oficinas',
      descricao: 'Oficina AutoPrime — Orçamento aprovado EVT-2026-0041 (Corolla Cross)',
      centro_custo: 'Eventos',
      valor: 6450.0,
      vencimento: daysAgoIso(1).slice(0, 10),
      status: 'pendente',
      referencia: 'EVT-2026-0041',
    },
    {
      id: 'demo-fin-5',
      associacao_id: assocId,
      tipo: 'saida',
      categoria: 'Sinistros & Peças',
      descricao: 'Fornecedor Vidros Brasil — Troca para-brisa EVT-2026-0042 (Compass)',
      centro_custo: 'Eventos',
      valor: 1280.0,
      vencimento: daysAgoIso(4).slice(0, 10),
      status: 'pago',
      referencia: 'EVT-2026-0042',
    },
    {
      id: 'demo-fin-6',
      associacao_id: assocId,
      tipo: 'saida',
      categoria: 'Assistência 24h & Rastreadores',
      descricao: 'Fatura mensal central de guincho 24h, chaveiro e telemetria',
      centro_custo: 'Operacional',
      valor: 28400.0,
      vencimento: daysAgoIso(5).slice(0, 10),
      status: 'pago',
      referencia: 'OP-ASSIST',
    },
    {
      id: 'demo-fin-7',
      associacao_id: assocId,
      tipo: 'saida',
      categoria: 'Despesas Administrativas',
      descricao: 'Estrutura administrativa, sistemas, cobrança e jurídico',
      centro_custo: 'Administrativo',
      valor: 22900.0,
      vencimento: daysAgoIso(-3).slice(0, 10),
      status: 'pendente',
      referencia: 'ADM-FIXO',
    },
  ];
}

function createInitialRepasses(assocId: string, consultants: any[]) {
  return (consultants || []).slice(0, 3).map((cons, i) => ({
    id: `demo-rep-${i + 1}`,
    associacao_id: assocId,
    consultant_id: cons.id,
    status: i === 2 ? 'pago' : 'pendente',
    pago_em: i === 2 ? daysAgoIso(2) : null,
  }));
}
