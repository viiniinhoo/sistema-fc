// Nome dos PDFs gerados (decidido em 08/12/2026): "LVC - <tipo> - <cliente> - <dd-mm>.pdf"
// Ex.: "LVC - Proposta - Rafael Silva - 08-12.pdf". Sem cliente: "LVC - Proposta - 08-12.pdf".
// Sem acento (alguns Android e o WhatsApp Web estragam letras acentuadas no nome do arquivo)
// e sem os caracteres que o Windows/celular não aceitam em nome de arquivo.

export type PdfKind = 'Proposta' | 'Orcamento' | 'Lista de Materiais' | 'Quadro QDC';

const clean = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\\/:*?"<>|_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function pdfFileName(kind: PdfKind, clientName?: string | null, date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  let client = clean(clientName || '');
  if (/^cliente avulso/i.test(client)) client = '';
  if (client.length > 40) client = client.slice(0, 40).trim();
  return ['LVC', kind, client, `${dd}-${mm}`].filter(Boolean).join(' - ') + '.pdf';
}
