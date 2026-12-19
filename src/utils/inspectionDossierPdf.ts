import { jsPDF } from 'jspdf';
import type { InspectionRecord } from '../types/inspection';
import { INSPECTION_STATUS_CONFIG, normalizeInspectionStatus } from '../types/inspection';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

async function loadImageDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  if (url.startsWith('#demo-file-')) return null;

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return null;
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function addSectionHeader(pdf: jsPDF, y: number, title: string): number {
  pdf.setFillColor(241, 245, 249);
  pdf.roundedRect(12, y, 186, 7.5, 1.5, 1.5, 'F');
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(12, y, 186, 7.5, 1.5, 1.5, 'S');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(15, 23, 42);
  pdf.text(title.toUpperCase(), 15, y + 5);
  return y + 10.5;
}

function drawKeyValueGrid(
  pdf: jsPDF,
  startY: number,
  rows: Array<Array<{ label: string; value: string }>>
): number {
  let y = startY;
  const pageWidth = 186;

  rows.forEach((cols) => {
    const colW = pageWidth / cols.length;
    let maxRowHeight = 8;

    cols.forEach((cell, idx) => {
      const x = 12 + idx * colW;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.setTextColor(100, 116, 139);
      pdf.text(cell.label.toUpperCase(), x + 2, y + 3);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(15, 23, 42);
      const wrapped = pdf.splitTextToSize(cell.value || '—', colW - 4);
      pdf.text(wrapped, x + 2, y + 7);
      const cellHeight = 6 + wrapped.length * 3.8;
      if (cellHeight > maxRowHeight) maxRowHeight = cellHeight;
    });

    pdf.setDrawColor(226, 232, 240);
    pdf.line(12, y + maxRowHeight, 198, y + maxRowHeight);
    y += maxRowHeight + 1.5;
  });

  return y;
}

/**
 * Gera um PDF A4 único e completo contendo:
 * - Página 1: Ficha cadastral completa, dados técnicos do veículo, plano contratado, avarias e assinatura.
 * - Páginas seguintes: Todas as fotos e documentos anexados em alta legibilidade.
 */
export async function generateInspectionDossierPdf(
  inspection: InspectionRecord,
  quote?: any,
  association?: any
): Promise<Blob> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const a = inspection.dados_associado || {};
  const v = inspection.dados_veiculo || {};
  const st = normalizeInspectionStatus(inspection.status);
  const stCfg = INSPECTION_STATUS_CONFIG[st];
  const assocName = association?.nome_fantasia || association?.nome || 'COTE AI PROTEÇÃO VEICULAR';
  const placa = (v.placa || quote?.placa || 'VEICULO').toUpperCase();

  // ── PÁGINA 1: FICHA CADASTRAL & LAUDO ──
  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, 210, 26, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(255, 255, 255);
  pdf.text(assocName.toUpperCase(), 12, 11);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(203, 213, 225);
  pdf.text('DOSSIÊ COMPLETO DE CADASTRO E VISTORIA PRÉVIA', 12, 17);
  pdf.text(
    `Emitido em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
    12,
    22
  );

  // Badge status
  pdf.setFillColor(37, 99, 235);
  pdf.roundedRect(148, 8, 50, 9, 2, 2, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(255, 255, 255);
  pdf.text(stCfg.label.toUpperCase(), 173, 13.8, { align: 'center' });

  let y = 32;

  // Seção 1: Plano & Cotação
  if (quote) {
    y = addSectionHeader(pdf, y, '1. Plano & Proposta Vinculada');
    y = drawKeyValueGrid(pdf, y, [
      [
        { label: 'Cotação #', value: quote.id ? quote.id.substring(0, 8).toUpperCase() : '—' },
        { label: 'Plano Selecionado', value: quote.plano_selecionado || '—' },
        { label: 'Mensalidade', value: formatCurrency(Number(quote.mensalidade) || 0) },
        { label: 'Valor FIPE', value: formatCurrency(Number(quote.valor_fipe) || 0) },
      ],
    ]);
    y += 2;
  }

  // Seção 2: Dados do Associado (prioriza contato + extras se preenchidos)
  y = addSectionHeader(pdf, y, '2. Dados do Associado (Demais dados nos documentos anexos)');
  const associadoRows: Array<Array<{ label: string; value: string }>> = [
    [
      { label: 'Nome Completo', value: a.nome || quote?.cliente_nome || '—' },
      { label: 'WhatsApp', value: a.whatsapp || quote?.cliente_whatsapp || '—' },
      { label: 'E-mail', value: a.email || 'Conforme CNH/Contato' },
      { label: 'Vencimento', value: `Dia ${a.dia_vencimento || '10'}` },
    ],
  ];
  if (a.cpf_cnpj || a.rg_cnh || a.data_nascimento) {
    associadoRows.push([
      { label: 'CPF / CNPJ', value: a.cpf_cnpj || 'Vide CNH' },
      { label: 'RG / CNH', value: a.rg_cnh || 'Vide CNH' },
      { label: 'Nascimento', value: a.data_nascimento || 'Vide CNH' },
    ]);
  }
  if (a.logradouro || a.cidade || a.cep) {
    associadoRows.push([
      {
        label: 'Endereço Completo',
        value: `${a.logradouro || '—'}, ${a.numero || 'S/N'}${a.complemento ? ` — ${a.complemento}` : ''} — ${a.bairro || '—'}`,
      },
      { label: 'Cidade / UF / CEP', value: `${a.cidade || '—'}/${a.uf || '—'} • ${a.cep || '—'}` },
    ]);
  }
  y = drawKeyValueGrid(pdf, y, associadoRows);
  y += 2;

  // Seção 3: Dados Técnicos do Veículo
  y = addSectionHeader(pdf, y, '3. Dados do Veículo & Condições de Uso (Placa/Chassi/Renavam no CRLV anexo)');
  const veicRows: Array<Array<{ label: string; value: string }>> = [
    [
      { label: 'Modelo (Cotação)', value: v.modelo || quote?.modelo || '—' },
      { label: 'Placa', value: placa !== 'VEICULO' ? placa : 'Vide CRLV anexo' },
      { label: 'Categoria de Uso', value: v.categoria_uso || 'Particular' },
      { label: 'Hodômetro (KM)', value: v.km_atual ? `${v.km_atual} km` : 'Vide foto do painel' },
    ],
    [
      { label: 'Possui GNV?', value: v.possui_gnv ? 'Sim' : 'Não' },
      { label: 'Possui Rastreador?', value: v.possui_rastreador ? 'Sim' : 'Não' },
      { label: 'Alienado / Financiado?', value: v.financiado ? 'Sim' : 'Não' },
      { label: 'Docs & Fotos Anexos', value: `${(inspection.arquivos || []).length} arquivo(s)` },
    ],
  ];
  if (v.renavam || v.chassi || v.cor || v.ano_fab || v.ano_mod) {
    veicRows.push([
      { label: 'Renavam', value: v.renavam || 'Vide CRLV' },
      { label: 'Chassi', value: v.chassi || 'Vide CRLV/Foto' },
      { label: 'Ano Fab / Mod', value: `${v.ano_fab || '—'} / ${v.ano_mod || '—'}` },
      { label: 'Cor', value: v.cor || 'Vide fotos' },
    ]);
  }
  y = drawKeyValueGrid(pdf, y, veicRows);
  y += 2;

  // Seção 4: Checklist de Avarias Pré-Existentes
  y = addSectionHeader(pdf, y, `4. Avarias Pré-Existentes & Observações (${(inspection.avarias || []).length})`);
  const avarias = inspection.avarias || [];
  if (avarias.length === 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text('• Nenhuma avaria pré-existente apontada na vistoria.', 14, y + 3);
    y += 7;
  } else {
    avarias.forEach((av) => {
      if (y > 245) {
        pdf.addPage();
        y = 18;
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`• ${av.parte} (${av.tipo}):`, 14, y + 3);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(71, 85, 105);
      pdf.text(av.observacao || 'Sem descrição adicional', 75, y + 3);
      y += 5.2;
    });
  }

  if (v.observacoes_gerais) {
    const obsLines = pdf.splitTextToSize(`Obs. gerais: ${v.observacoes_gerais}`, 182);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(obsLines, 14, y + 2);
    y += obsLines.length * 4 + 3;
  }

  if (inspection.observacoes_analise) {
    const analiseLines = pdf.splitTextToSize(`Parecer da análise: ${inspection.observacoes_analise}`, 182);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(180, 83, 9);
    pdf.text(analiseLines, 14, y + 2);
    y += analiseLines.length * 4 + 3;
  }

  // Seção 5: Assinatura Digital
  if (y > 235) {
    pdf.addPage();
    y = 18;
  } else {
    y += 2;
  }
  y = addSectionHeader(pdf, y, '5. Termo de Veracidade & Assinatura Digital');
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);
  const termo =
    'Declaro que as informações cadastrais e as imagens apresentadas nesta vistoria prévia correspondem fielmente ao estado atual do veículo e aos documentos do condutor/associado.';
  pdf.text(pdf.splitTextToSize(termo, 182), 14, y + 2.5);
  y += 10;

  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(14, y, 86, 28, 2, 2, 'S');
  if (inspection.assinatura_data_url) {
    try {
      pdf.addImage(inspection.assinatura_data_url, 'PNG', 17, y + 2, 80, 22);
    } catch {
      pdf.text('Assinatura registrada eletronicamente', 18, y + 14);
    }
  } else {
    pdf.setFontSize(8);
    pdf.setTextColor(148, 163, 184);
    pdf.text('Assinatura não coletada', 35, y + 15);
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Responsável: ${a.nome || quote?.cliente_nome || 'Associado'}`, 106, y + 6);
  pdf.text(`Preenchido via: ${inspection.preenchido_por === 'consultor' ? 'Consultor' : inspection.preenchido_por === 'admin' ? 'Admin' : 'Link do Associado'}`, 106, y + 12);
  pdf.text(
    `Finalizada em: ${inspection.concluida_em ? new Date(inspection.concluida_em).toLocaleString('pt-BR') : 'Em preenchimento'}`,
    106,
    y + 18
  );
  pdf.text(`Token: ${inspection.token_publico}`, 106, y + 24);

  // ── PÁGINAS DE DOCUMENTOS & FOTOS (2 POR PÁGINA A4) ──
  const arquivos = inspection.arquivos || [];
  for (let i = 0; i < arquivos.length; i += 2) {
    pdf.addPage();
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, 210, 14, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`${assocName.toUpperCase()} — DOCUMENTOS & FOTOS DA VISTORIA (${placa})`, 12, 9);

    const pair = arquivos.slice(i, i + 2);
    for (let j = 0; j < pair.length; j++) {
      const item = pair[j];
      const boxY = j === 0 ? 20 : 154;
      const boxH = 126;

      pdf.setDrawColor(203, 213, 225);
      pdf.setFillColor(248, 250, 252);
      pdf.roundedRect(12, boxY, 186, boxH, 2, 2, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`${item.category === 'documento' ? '[DOCUMENTO]' : '[FOTO VISTORIA]'} ${item.label}`, 16, boxY + 7);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        `Enviado em: ${item.uploaded_at ? new Date(item.uploaded_at).toLocaleString('pt-BR') : '—'}`,
        194,
        boxY + 7,
        { align: 'right' }
      );

      const isPdf = item.mime_type === 'application/pdf' || item.url.toLowerCase().includes('.pdf') || item.url.startsWith('data:application/pdf');
      if (isPdf) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(37, 99, 235);
        pdf.text('Documento enviado em formato PDF anexo.', 105, boxY + 58, { align: 'center' });
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(71, 85, 105);
        pdf.text('Faça o download direto do arquivo PDF original pelo portal da Cote AI.', 105, boxY + 66, { align: 'center' });
      } else {
        const imgData = await loadImageDataUrl(item.url);
        if (imgData) {
          try {
            const props = pdf.getImageProperties(imgData);
            const maxW = 176;
            const maxH = 108;
            const ratio = Math.min(maxW / props.width, maxH / props.height);
            const drawW = props.width * ratio;
            const drawH = props.height * ratio;
            const drawX = 12 + (186 - drawW) / 2;
            const drawY = boxY + 12 + (maxH - drawH) / 2;
            const fmt = imgData.startsWith('data:image/png') ? 'PNG' : 'JPEG';
            pdf.addImage(imgData, fmt, drawX, drawY, drawW, drawH);
          } catch {
            pdf.setFontSize(8.5);
            pdf.setTextColor(100, 116, 139);
            pdf.text('Imagem anexada (visualize diretamente pelo portal).', 105, boxY + 62, { align: 'center' });
          }
        } else {
          pdf.setFontSize(8.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text('Arquivo anexado no modo demonstração ou protegido.', 105, boxY + 62, { align: 'center' });
        }
      }
    }
  }

  return pdf.output('blob');
}

export function downloadInspectionPdfBlob(blob: Blob, placa?: string) {
  const clean = (placa || 'Veiculo').replace(/[^a-zA-Z0-9_-]/g, '');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Dossie_Cadastro_Vistoria_${clean}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
