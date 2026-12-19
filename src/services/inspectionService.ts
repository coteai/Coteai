import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demoMode';
import { compressInspectionFile } from '../utils/imageCompress';
import type {
  InspectionAssociadoData,
  InspectionDamageItem,
  InspectionFileItem,
  InspectionRecord,
  InspectionRequirementItem,
  InspectionStatus,
  InspectionVeiculoData,
} from '../types/inspection';

export interface ViaCepResult {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export async function lookupCep(cep: string): Promise<ViaCepResult | null> {
  const clean = cep.replace(/\D/g, '');
  if (clean.length !== 8) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.erro) return null;
    return {
      logradouro: data.logradouro || '',
      bairro: data.bairro || '',
      cidade: data.localidade || '',
      uf: data.uf || '',
    };
  } catch {
    return null;
  }
}

export function generateInspectionToken(): string {
  const rnd = Math.random().toString(36).substring(2, 8);
  const ts = Date.now().toString(36);
  return `vst_${ts}${rnd}`;
}

export function getPublicInspectionUrl(token: string): string {
  if (typeof window === 'undefined') return `/vistoria/${token}`;
  return `${window.location.origin}/vistoria/${token}`;
}

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('vistorias') && (msg.includes('does not exist') || msg.includes('could not find'))
  );
}

export async function getOrCreateInspectionForQuote(
  quote: any,
  associationId: string,
  initiatedBy: 'associado' | 'consultor' | 'admin' = 'consultor'
): Promise<{ data: InspectionRecord | null; error: string | null }> {
  if (!quote?.id || !associationId) {
    return { data: null, error: 'Cotação ou associação inválida.' };
  }

  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('vistorias')
      .select('*')
      .eq('quote_id', quote.id)
      .maybeSingle();

    if (fetchErr) {
      if (isMissingTableError(fetchErr)) {
        return {
          data: null,
          error: 'Tabela "vistorias" não encontrada no Supabase. Execute o arquivo migration_vistorias.sql no SQL Editor do Supabase.',
        };
      }
      return { data: null, error: fetchErr.message || 'Erro ao buscar vistoria.' };
    }

    if (existing) {
      return { data: existing as InspectionRecord, error: null };
    }

    const token = generateInspectionToken();
    const anoModel = quote.ano ? String(quote.ano) : '';
    const payload = {
      association_id: associationId,
      quote_id: quote.id,
      consultant_id: quote.consultant_id || null,
      token_publico: token,
      status: 'pendente' as InspectionStatus,
      preenchido_por: initiatedBy,
      dados_associado: {
        nome: quote.cliente_nome || '',
        whatsapp: quote.cliente_whatsapp || '',
        cpf_cnpj: '',
        rg_cnh: '',
        data_nascimento: '',
        email: '',
        telefone_secundario: '',
        cep: '',
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: '',
        uf: '',
        dia_vencimento: '10',
      },
      dados_veiculo: {
        placa: quote.placa || '',
        modelo: quote.modelo || '',
        ano_fab: anoModel,
        ano_mod: anoModel,
        cor: '',
        renavam: '',
        chassi: '',
        combustivel: 'Flex',
        km_atual: '',
        categoria_uso: 'Particular',
        possui_gnv: false,
        possui_rastreador: false,
        financiado: false,
        observacoes_gerais: '',
      },
      arquivos: [],
      avarias: [],
      termo_aceito: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: created, error: insertErr } = await supabase
      .from('vistorias')
      .insert(payload)
      .select()
      .single();

    if (insertErr) {
      if (isMissingTableError(insertErr)) {
        return {
          data: null,
          error: 'Tabela "vistorias" não encontrada no Supabase. Execute migration_vistorias.sql.',
        };
      }
      return { data: null, error: insertErr.message || 'Erro ao criar registro de vistoria.' };
    }

    return { data: created as InspectionRecord, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Erro inesperado ao iniciar vistoria.' };
  }
}

export async function fetchInspectionByQuoteId(quoteId: string): Promise<InspectionRecord | null> {
  if (!quoteId) return null;
  try {
    const { data, error } = await supabase
      .from('vistorias')
      .select('*')
      .eq('quote_id', quoteId)
      .maybeSingle();
    if (error || !data) return null;
    return data as InspectionRecord;
  } catch {
    return null;
  }
}

export async function fetchInspectionsMapByAssociation(
  associationId: string
): Promise<Record<string, InspectionRecord>> {
  if (!associationId) return {};
  try {
    const { data, error } = await supabase
      .from('vistorias')
      .select('id, quote_id, status, token_publico, concluida_em, updated_at, arquivos, preenchido_por')
      .eq('association_id', associationId);

    if (error || !Array.isArray(data)) return {};
    const map: Record<string, InspectionRecord> = {};
    data.forEach((row: any) => {
      if (row?.quote_id) {
        map[row.quote_id] = row as InspectionRecord;
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function fetchPublicInspectionByToken(token: string): Promise<{
  inspection: InspectionRecord | null;
  quote: any | null;
  association: any | null;
  error: string | null;
}> {
  if (!token) return { inspection: null, quote: null, association: null, error: 'Token inválido.' };

  try {
    const { data: vistoria, error: vErr } = await supabase
      .from('vistorias')
      .select('*')
      .eq('token_publico', token)
      .maybeSingle();

    if (vErr) {
      if (isMissingTableError(vErr)) {
        return {
          inspection: null,
          quote: null,
          association: null,
          error: 'Módulo de vistorias não configurado no banco de dados.',
        };
      }
      return { inspection: null, quote: null, association: null, error: vErr.message };
    }

    if (!vistoria) {
      return { inspection: null, quote: null, association: null, error: 'Vistoria não encontrada ou link inválido.' };
    }

    const [{ data: quote }, { data: association }] = await Promise.all([
      supabase.from('quotes').select('*').eq('id', vistoria.quote_id).maybeSingle(),
      supabase
        .from('associations')
        .select('id, nome, nome_fantasia, nome_proposta, whatsapp_suporte, tema_cor, logo_url')
        .eq('id', vistoria.association_id)
        .maybeSingle(),
    ]);

    return {
      inspection: vistoria as InspectionRecord,
      quote: quote || null,
      association: association || null,
      error: null,
    };
  } catch (err: any) {
    return {
      inspection: null,
      quote: null,
      association: null,
      error: err?.message || 'Erro ao carregar vistoria.',
    };
  }
}

export async function uploadInspectionAsset(
  associationId: string,
  inspectionId: string,
  item: InspectionRequirementItem,
  file: File
): Promise<{ fileItem: InspectionFileItem | null; error: string | null }> {
  try {
    const compressed = await compressInspectionFile(file);
    const ext = compressed.isPdf ? 'pdf' : 'jpg';
    const path = `${associationId}/${inspectionId}/${item.key}_${Date.now()}.${ext}`;
    let finalUrl = compressed.dataUrl;
    let storagePath: string | undefined;

    if (!isDemoMode()) {
      try {
        const { error: uploadErr } = await supabase.storage
          .from('vistorias')
          .upload(path, compressed.blob, {
            contentType: compressed.mimeType,
            upsert: true,
          });

        if (!uploadErr) {
          const { data: pubData } = supabase.storage.from('vistorias').getPublicUrl(path);
          if (pubData?.publicUrl) {
            finalUrl = pubData.publicUrl;
            storagePath = path;
          }
        } else if (compressed.isPdf && compressed.dataUrl.length > 1_500_000) {
          return {
            fileItem: null,
            error: 'Não foi possível enviar o PDF ao Storage (bucket "vistorias" não configurado ou arquivo muito grande). Tente enviar como foto.',
          };
        }
      } catch {
        // Fallback gracioso para DataURL comprimida caso o bucket Storage ainda não exista
        if (compressed.isPdf && compressed.dataUrl.length > 1_500_000) {
          return {
            fileItem: null,
            error: 'PDF excedeu o limite sem bucket Storage ativo. Tire foto do documento.',
          };
        }
      }
    }

    return {
      fileItem: {
        key: item.key,
        label: item.label,
        category: item.category,
        url: finalUrl,
        storage_path: storagePath,
        mime_type: compressed.mimeType,
        uploaded_at: new Date().toISOString(),
        status: 'ok',
      },
      error: null,
    };
  } catch (err: any) {
    return {
      fileItem: null,
      error: err?.message || 'Erro ao processar arquivo.',
    };
  }
}

export async function saveInspectionDraft(
  inspectionId: string,
  patch: {
    dados_associado?: Partial<InspectionAssociadoData>;
    dados_veiculo?: Partial<InspectionVeiculoData>;
    arquivos?: InspectionFileItem[];
    avarias?: InspectionDamageItem[];
    termo_aceito?: boolean;
    assinatura_data_url?: string | null;
    preenchido_por?: 'associado' | 'consultor' | 'admin';
    status?: InspectionStatus;
  }
): Promise<{ data: InspectionRecord | null; error: string | null }> {
  try {
    const payload = {
      ...patch,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('vistorias')
      .update(payload)
      .eq('id', inspectionId)
      .select()
      .single();

    if (error) return { data: null, error: error.message || 'Erro ao salvar rascunho.' };
    return { data: data as InspectionRecord, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Erro ao salvar vistoria.' };
  }
}

export async function submitInspectionComplete(
  inspectionId: string,
  payload: {
    dados_associado: Partial<InspectionAssociadoData>;
    dados_veiculo: Partial<InspectionVeiculoData>;
    arquivos: InspectionFileItem[];
    avarias: InspectionDamageItem[];
    termo_aceito: boolean;
    assinatura_data_url: string;
    preenchido_por: 'associado' | 'consultor' | 'admin';
  }
): Promise<{ data: InspectionRecord | null; error: string | null }> {
  try {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('vistorias')
      .update({
        ...payload,
        status: 'aguardando_analise' as InspectionStatus,
        concluida_em: nowIso,
        updated_at: nowIso,
      })
      .eq('id', inspectionId)
      .select()
      .single();

    if (error) return { data: null, error: error.message || 'Erro ao finalizar vistoria.' };
    return { data: data as InspectionRecord, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Erro inesperado ao enviar vistoria.' };
  }
}

export async function reviewInspection(
  inspectionId: string,
  status: 'aprovada' | 'ajuste_solicitado' | 'reprovada',
  observacoesAnalise: string,
  arquivosAtualizados?: InspectionFileItem[]
): Promise<{ data: InspectionRecord | null; error: string | null }> {
  try {
    const nowIso = new Date().toISOString();
    const patch: any = {
      status,
      observacoes_analise: observacoesAnalise.trim() || null,
      analisada_em: nowIso,
      updated_at: nowIso,
    };
    if (arquivosAtualizados) {
      patch.arquivos = arquivosAtualizados;
    }

    const { data, error } = await supabase
      .from('vistorias')
      .update(patch)
      .eq('id', inspectionId)
      .select()
      .single();

    if (error) return { data: null, error: error.message || 'Erro ao salvar análise.' };
    return { data: data as InspectionRecord, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Erro ao revisar vistoria.' };
  }
}

export function buildCadastroCopyText(inspection: InspectionRecord, quote?: any): string {
  const a = inspection.dados_associado || {};
  const v = inspection.dados_veiculo || {};
  const avarias = inspection.avarias || [];

  const money = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  let txt = `📋 *FICHA DE VISTORIA & PRÉ-CADASTRO*\n\n`;
  txt += `👤 *CONTATO DO ASSOCIADO*\n`;
  txt += `Nome: ${a.nome || quote?.cliente_nome || '—'}\n`;
  txt += `WhatsApp: ${a.whatsapp || quote?.cliente_whatsapp || '—'}\n`;
  if (a.cpf_cnpj) txt += `CPF/CNPJ: ${a.cpf_cnpj}\n`;
  if (a.rg_cnh) txt += `RG/CNH: ${a.rg_cnh}\n`;
  if (a.data_nascimento) txt += `Nascimento: ${a.data_nascimento}\n`;
  if (a.telefone_secundario) txt += `Tel. Secundário: ${a.telefone_secundario}\n`;
  if (a.email) txt += `E-mail: ${a.email}\n`;
  txt += `Vencimento desejado: Dia ${a.dia_vencimento || '10'}\n`;
  if (a.logradouro || a.cidade || a.cep) {
    txt += `Endereço: ${a.logradouro || '—'}, ${a.numero || 'S/N'}${a.complemento ? ` (${a.complemento})` : ''} — ${a.bairro || '—'} — ${a.cidade || '—'}/${a.uf || '—'} (${a.cep || '—'})\n`;
  }

  txt += `\n🚗 *VEÍCULO & USO*\n`;
  txt += `Modelo: ${v.modelo || quote?.modelo || '—'}\n`;
  txt += `Placa: ${v.placa || quote?.placa || '—'}\n`;
  if (v.ano_fab || v.ano_mod) txt += `Ano Fab/Mod: ${v.ano_fab || '—'}/${v.ano_mod || '—'}\n`;
  if (v.cor) txt += `Cor: ${v.cor}\n`;
  if (v.renavam) txt += `Renavam: ${v.renavam}\n`;
  if (v.chassi) txt += `Chassi: ${v.chassi}\n`;
  if (v.km_atual) txt += `Hodômetro: ${v.km_atual} km\n`;
  txt += `Uso: ${v.categoria_uso || 'Particular'} | GNV: ${v.possui_gnv ? 'Sim' : 'Não'} | Rastreador: ${v.possui_rastreador ? 'Sim' : 'Não'} | Financiado: ${v.financiado ? 'Sim' : 'Não'}\n`;

  if (quote) {
    txt += `\n💼 *PLANO SELECIONADO*\n`;
    txt += `Plano: ${quote.plano_selecionado || '—'} | Mensalidade: ${money(Number(quote.mensalidade) || 0)} | FIPE: ${money(Number(quote.valor_fipe) || 0)}\n`;
  }

  txt += `\n🔍 *AVARIAS PRÉ-EXISTENTES (${avarias.length})*\n`;
  if (avarias.length === 0) {
    txt += `• Nenhuma avaria registrada.\n`;
  } else {
    avarias.forEach((av) => {
      txt += `• ${av.parte}: ${av.tipo}${av.observacao ? ` (${av.observacao})` : ''}\n`;
    });
  }
  if (v.observacoes_gerais) {
    txt += `Obs. gerais: ${v.observacoes_gerais}\n`;
  }

  txt += `\n📎 *DOCUMENTOS & FOTOS ANEXADOS*: ${(inspection.arquivos || []).length} arquivo(s)\n`;
  (inspection.arquivos || []).forEach((arq) => {
    txt += `• ${arq.label}\n`;
  });
  txt += `Assinatura digital: ${inspection.assinatura_data_url ? 'Coletada' : 'Pendente'}\n`;
  return txt;
}

/**
 * Faz o download confiável de qualquer foto ou PDF (inclusive de URLs remotas do Storage)
 */
export async function downloadInspectionAssetFile(url: string, baseName: string, isPdf = false): Promise<void> {
  const safeName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const ext = isPdf ? 'pdf' : 'jpg';
  const fileName = `${safeName}.${ext}`;

  if (url.startsWith('data:')) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('Falha ao baixar');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objUrl);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
