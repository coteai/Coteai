import * as htmlToImage from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ProposalCoverageItem {
  label: string;
  param?: string;
}

export interface ProposalPlanItem {
  id: string;
  mensalidade: number;
  adesao?: number;
  franquia_percentual: number;
  cobertura_maxima?: number;
  plans: {
    id?: string;
    nome: string;
    descricao?: string;
    coberturas: ProposalCoverageItem[];
  };
}

export const formatCurrencyBRL = (val: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(val || 0);

/**
 * Normalizes `quote.planos_cotados` (JSONB array/string) or builds a fallback plan
 * for legacy/minimal quotes so every saved quote can be previewed, exported as PDF, and re-shared.
 */
export function normalizeQuotePlans(quote: any): ProposalPlanItem[] {
  if (!quote) return [];

  let raw = quote.planos_cotados;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }

  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((p: any, idx: number) => ({
      id: String(p.id || `plan-${idx}`),
      mensalidade: Number(p.mensalidade ?? quote.mensalidade ?? 0),
      adesao: Number(p.adesao ?? p.mensalidade ?? quote.mensalidade ?? 0),
      franquia_percentual: Number(p.franquia_percentual ?? 0),
      cobertura_maxima: Number(p.cobertura_maxima ?? quote.valor_fipe ?? 0),
      plans: {
        id: String(p.plans?.id || p.id || `plan-${idx}`),
        nome: p.plans?.nome || p.nome || quote.plano_selecionado || `Plano ${idx + 1}`,
        descricao: p.plans?.descricao || '',
        coberturas: Array.isArray(p.plans?.coberturas)
          ? p.plans.coberturas
          : Array.isArray(p.coberturas)
          ? p.coberturas
          : [],
      },
    }));
  }

  return [
    {
      id: `fallback-${quote.id || '0'}`,
      mensalidade: Number(quote.mensalidade || 0),
      adesao: Number(quote.mensalidade || 0),
      franquia_percentual: 0,
      cobertura_maxima: Number(quote.valor_fipe || 0),
      plans: {
        id: `fallback-${quote.id || '0'}`,
        nome: quote.plano_selecionado || 'Proteção Veicular',
        descricao: '',
        coberturas: [],
      },
    },
  ];
}

/**
 * Generates the exact WhatsApp formatted proposal text from saved quote details.
 */
export function buildProposalShareText(params: {
  modelo?: string;
  valorFipe?: number;
  plans: ProposalPlanItem[];
  clienteNome?: string;
  associationName?: string;
}): string {
  const modeloRaw = params.modelo || 'Veículo';
  const anoMatch = modeloRaw.match(/\(([^)]+)\)/);
  const ano = anoMatch ? anoMatch[1] : 'N/A';
  const modeloNome = modeloRaw.replace(/\s*\([^)]+\)\s*/, '').trim() || modeloRaw;

  let text = `🚗 *COTAÇÃO PARA SEU VEÍCULO*\n`;
  if (params.clienteNome) {
    text += `Olá, *${params.clienteNome}*! Segue sua proposta personalizada${params.associationName ? ` (${params.associationName})` : ''}:\n`;
  }
  text += `\n📊 *Dados do Veículo:*\n\n`;
  text += `Modelo: ${modeloNome}\n`;
  text += `Ano: ${ano}\n`;
  text += `Valor FIPE: ${formatCurrencyBRL(Number(params.valorFipe || 0))}\n\n`;

  text += `📋 *PLANOS DISPONÍVEIS:*\n\n`;

  const plans = params.plans || [];
  plans.forEach((p) => {
    const planName = p.plans?.nome || 'Plano';
    const isVip = planName.toLowerCase().includes('vip');
    const icon = isVip ? '🔴✨' : '🔴';

    text += `${icon} *Plano ${planName.toUpperCase()}*\n\n`;
    text += `💰 Mensalidade: ${formatCurrencyBRL(p.mensalidade)}\n`;
    text += `✅ Adesão: ${formatCurrencyBRL(p.adesao ?? p.mensalidade)}\n`;
    if (p.franquia_percentual > 0) {
      text += `🎯 Cota Participação: ${p.franquia_percentual}%\n`;
    }
    text += `\n`;

    const coberturas = p.plans?.coberturas || [];
    if (coberturas.length > 0) {
      text += `📋 *Benefícios:*\n\n`;
      coberturas.forEach((c) => {
        text += `• ${c.label}${c.param ? `: ${c.param}` : ''}\n`;
      });
      text += `\n`;
    }
  });

  if (plans.length > 1) {
    text += `*DIFERENCIAIS ENTRE OS PLANOS:*\n\n`;
    plans.forEach((p1) => {
      const planName = p1.plans?.nome || 'Plano';
      const isVip = planName.toLowerCase().includes('vip');
      const icon = isVip ? '🔴✨' : '🔴';
      const diffs: string[] = [];
      const myCovs = p1.plans?.coberturas || [];

      myCovs.forEach((myC) => {
        let isDifferent = false;
        plans.forEach((p2) => {
          if (p1.id === p2.id) return;
          const theirCovs = p2.plans?.coberturas || [];
          const match = theirCovs.find((tC) => tC.label === myC.label);
          if (!match || match.param !== myC.param) {
            isDifferent = true;
          }
        });
        if (isDifferent) {
          diffs.push(`• ${myC.label}${myC.param ? `: ${myC.param}` : ''}`);
        }
      });

      if (diffs.length > 0) {
        text += `${icon} *PLANO ${planName.toUpperCase()}*\n\n`;
        diffs.forEach((d) => {
          text += `${d}\n`;
        });
        text += `\n`;
      }
    });
  }

  text += `Qualquer dúvida, é só me chamar!`;
  return text;
}

/**
 * Formats a Brazilian phone string for wa.me links and opens WhatsApp with the proposal text.
 */
export function openWhatsAppProposal(phone: string | null | undefined, text: string): void {
  const digits = String(phone || '').replace(/\D/g, '');
  let targetPhone = '';
  if (digits.length >= 10 && digits.length <= 11) {
    targetPhone = `55${digits}`;
  } else if (digits.length >= 12) {
    targetPhone = digits;
  }

  const encoded = encodeURIComponent(text);
  const url = targetPhone
    ? `https://wa.me/${targetPhone}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;

  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Renders an offscreen DOM container with A4 proposal page children into a multi-page PDF Blob.
 */
export async function generateProposalPdfBlob(containerEl: HTMLElement | null): Promise<Blob | null> {
  if (!containerEl) return null;

  await new Promise((r) => setTimeout(r, 120));
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const childrenNodes = Array.from(containerEl.children) as HTMLElement[];

  for (let i = 0; i < childrenNodes.length; i++) {
    const pageElement = childrenNodes[i];
    if (i > 0) pdf.addPage();

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    pdf.setFillColor(8, 15, 30);
    pdf.rect(0, 0, pageWidth, pageHeight, 'F');

    const isDark =
      pageElement?.getAttribute?.('data-theme') === 'dark' ||
      pageElement?.classList?.contains?.('dark-pdf-page') ||
      pageElement?.classList?.contains?.('bg-[#080F1E]');
    const canvasBg = isDark ? '#080F1E' : '#ffffff';
    const imgData = await htmlToImage.toPng(pageElement, {
      backgroundColor: canvasBg,
      pixelRatio: 2,
    });

    const imgProps = pdf.getImageProperties(imgData);
    const rawPdfHeight = (imgProps.height * pageWidth) / imgProps.width;

    if (rawPdfHeight <= pageHeight) {
      pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, rawPdfHeight);
    } else {
      const scaleFactor = pageHeight / rawPdfHeight;
      const finalWidth = pageWidth * scaleFactor;
      const offsetX = (pageWidth - finalWidth) / 2;
      pdf.addImage(imgData, 'PNG', offsetX, 0, finalWidth, pageHeight);
    }
  }

  return pdf.output('blob');
}

/**
 * Triggers browser download of a PDF Blob.
 */
export function downloadPdfBlob(blob: Blob, placa?: string): void {
  const safePlaca = (placa || 'Veiculo').replace(/[^A-Za-z0-9_-]/g, '');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Cotacao_${safePlaca || 'Veiculo'}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Uses Web Share API to share the PDF file natively, falling back to downloading it.
 */
export async function sharePdfBlob(
  blob: Blob,
  modelo?: string,
  placa?: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const safePlaca = (placa || 'Veiculo').replace(/[^A-Za-z0-9_-]/g, '');
  const fileName = `Cotacao_${safePlaca || 'Veiculo'}.pdf`;
  const file = new File([blob], fileName, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `Cotação ${modelo || 'Veículo'}`,
        text: `Segue a proposta em PDF para o ${modelo || 'seu veículo'}.`,
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  downloadPdfBlob(blob, placa);
  return 'downloaded';
}

/**
 * Fetches full quote data (including `planos_cotados`) when opening a quote from lightweight table rows.
 */
export async function fetchFullQuoteById(
  supabase: SupabaseClient,
  quoteId: string
): Promise<any | null> {
  const { data, error } = await supabase
    .from('quotes')
    .select('*, consultants(id, nome, whatsapp)')
    .eq('id', quoteId)
    .single();

  if (error || !data) return null;
  return data;
}
