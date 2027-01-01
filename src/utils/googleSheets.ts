import type { CultoRecord } from '../types/repertorio';

const MESES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril',
  'Maio', 'Junho', 'Julho', 'Agosto',
  'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/**
 * Extrai a URL CSV pública a partir de qualquer link do Google Sheets
 * (link normal de edição/visualização, link publicado como CSV ou apenas o ID).
 */
export function buildGoogleSheetsCsvUrl(input: string, sheetName = 'Repertorio_2027'): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Informe o link ou ID da planilha do Google Sheets.');
  }

  // Link já publicado como CSV (Arquivo -> Compartilhar -> Publicar na web)
  if (/docs\.google\.com\/spreadsheets\/d\/e\//i.test(trimmed)) {
    const url = new URL(trimmed);
    url.searchParams.set('output', 'csv');
    return url.toString();
  }

  // Link padrão do Google Sheets: .../spreadsheets/d/{ID}/...
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  let spreadsheetId = match?.[1] ?? '';

  // Caso o usuário tenha colado apenas o ID puro
  if (!spreadsheetId && /^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    spreadsheetId = trimmed;
  }

  if (!spreadsheetId) {
    throw new Error(
      'Link inválido. Cole a URL completa do Google Sheets (ex.: https://docs.google.com/spreadsheets/d/.../edit).'
    );
  }

  const encodedSheet = encodeURIComponent(sheetName.trim() || 'Repertorio_2027');
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodedSheet}`;
}

/**
 * Parser CSV RFC-4180 compatível com aspas duplas escapadas, vírgulas e quebras de linha internas.
 */
export function parseCsv(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/**
 * Normaliza datas vindas do Google Sheets para ISO YYYY-MM-DD.
 * Aceita: dd/mm/yyyy, yyyy-mm-dd, d/m/yyyy, Date(2027,0,3).
 */
export function normalizeSheetDate(raw: string, fallbackId?: string): string {
  const val = (raw || '').trim();

  // ISO YYYY-MM-DD
  const iso = val.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }

  // Formato brasileiro DD/MM/YYYY
  const br = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) {
    const p1 = Number(br[1]);
    const p2 = Number(br[2]);
    const year = br[3];
    // Se vier no formato US (mm/dd/yyyy) por configuração da conta Google, usamos id_culto como desempate
    if (fallbackId) {
      const idMatch = fallbackId.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (idMatch) {
        return `${idMatch[1]}-${idMatch[2]}-${idMatch[3]}`;
      }
    }
    if (p2 > 12 && p1 <= 12) {
      return `${year}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
    }
    return `${year}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
  }

  // Formato Google Visualization Date(2027,0,3)
  const gviz = val.match(/^Date\((\d{4}),(\d{1,2}),(\d{1,2})\)$/i);
  if (gviz) {
    const month = Number(gviz[2]) + 1;
    return `${gviz[1]}-${String(month).padStart(2, '0')}-${gviz[3].padStart(2, '0')}`;
  }

  // Fallback a partir do id_culto (ex: 2027-02-07-N)
  if (fallbackId) {
    const idMatch = fallbackId.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (idMatch) {
      return `${idMatch[1]}-${idMatch[2]}-${idMatch[3]}`;
    }
  }

  return '';
}

function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
}

export function parseRepertorioCsv(csvText: string): CultoRecord[] {
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    throw new Error('A planilha parece vazia ou não contém linhas de dados.');
  }

  const headers = rows[0].map(normalizeHeader);
  const idx = (name: string) => headers.indexOf(name);

  if (idx('data') === -1 && idx('id_culto') === -1) {
    throw new Error(
      'Colunas esperadas não encontradas. Verifique se o nome da aba é "Repertorio_2027" e se a planilha está compartilhada como pública para leitura.'
    );
  }

  const get = (r: string[], col: string) => {
    const i = idx(col);
    return i >= 0 && i < r.length ? (r[i] ?? '').trim() : '';
  };

  const records: CultoRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rawId = get(r, 'id_culto');
    const rawDate = get(r, 'data');
    const isoDate = normalizeSheetDate(rawDate, rawId);
    if (!isoDate) continue;

    const [, mStr, dStr] = isoDate.split('-');
    const monthNum = Number(mStr);
    const dayNum = Number(dStr);
    const periodo = get(r, 'periodo') || 'Noite';
    const domingoMesRaw = Number(get(r, 'domingo_mes'));

    const record: CultoRecord = {
      id_culto: rawId || `${isoDate}-${periodo.toLowerCase().startsWith('m') ? 'M' : 'N'}`,
      data: isoDate,
      dia_semana: get(r, 'dia_semana') || 'Domingo',
      mes: get(r, 'mes') || MESES_PT[monthNum - 1] || '',
      domingo_mes: Number.isFinite(domingoMesRaw) && domingoMesRaw > 0 ? domingoMesRaw : Math.floor((dayNum - 1) / 7) + 1,
      periodo,
      tipo_culto: get(r, 'tipo_culto') || 'Comum',
      status: get(r, 'status') || 'Preenchido',
      entrada: get(r, 'entrada'),
      preludio: get(r, 'preludio'),
      congregacao_1: get(r, 'congregacao_1'),
      grupo_canticos: get(r, 'grupo_canticos'),
      coral: get(r, 'coral'),
      ceia_pao_1: get(r, 'ceia_pao_1'),
      ceia_pao_2: get(r, 'ceia_pao_2'),
      ceia_vinho_1: get(r, 'ceia_vinho_1'),
      ceia_vinho_2: get(r, 'ceia_vinho_2'),
      congregacao_2: get(r, 'congregacao_2'),
      congregacao_3: get(r, 'congregacao_3'),
      posludio: get(r, 'posludio'),
      saida: get(r, 'saida'),
      observacoes: get(r, 'observacoes'),
    };

    records.push(record);
  }

  records.sort((a, b) => {
    if (a.data !== b.data) return a.data.localeCompare(b.data);
    // Manhã antes de Noite
    const rank = (p: string) => (p.toLowerCase().includes('manh') ? 0 : p.toLowerCase().includes('tard') ? 1 : 2);
    return rank(a.periodo) - rank(b.periodo);
  });

  if (records.length === 0) {
    throw new Error('Nenhum culto com data válida foi encontrado nessa aba.');
  }

  return records;
}

export async function fetchRepertorioFromGoogleSheets(
  sheetUrl: string,
  sheetName = 'Repertorio_2027'
): Promise<CultoRecord[]> {
  const csvUrl = buildGoogleSheetsCsvUrl(sheetUrl, sheetName);

  let response: Response;
  try {
    response = await fetch(csvUrl, { cache: 'no-store' });
  } catch {
    throw new Error(
      'Não foi possível acessar o Google Sheets. Verifique sua conexão e confirme que a planilha está compartilhada como "Qualquer pessoa com o link pode ver".'
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        'Acesso negado pelo Google Sheets. Abra Compartilhar na planilha e altere para "Qualquer pessoa com o link (Leitor)".'
      );
    }
    if (response.status === 404) {
      throw new Error('Planilha ou aba não encontrada. Confira o link e o nome da aba (Repertorio_2027).');
    }
    throw new Error(`Erro ao carregar planilha (HTTP ${response.status}).`);
  }

  const text = await response.text();
  if (text.trim().startsWith('<!DOCTYPE html') || text.trim().startsWith('<html')) {
    throw new Error(
      'O Google retornou uma tela de login em vez dos dados. Compartilhe a planilha como "Qualquer pessoa com o link pode ver".'
    );
  }

  return parseRepertorioCsv(text);
}
