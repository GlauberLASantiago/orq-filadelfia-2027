import type { CultoRecord, MessageOptions } from '../types/repertorio';

export const MESES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril',
  'Maio', 'Junho', 'Julho', 'Agosto',
  'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const;

export function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateBr(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function formatDateShort(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

export function getMonthIndex(isoDate: string): number {
  const m = Number(isoDate.split('-')[1]);
  return Number.isFinite(m) ? m : 1;
}

export function getYearFromIso(isoDate: string): number {
  return Number(isoDate.split('-')[0]) || 2027;
}

export function hasCeia(c: CultoRecord): boolean {
  return Boolean(c.ceia_pao_1 || c.ceia_pao_2 || c.ceia_vinho_1 || c.ceia_vinho_2);
}

export function hasAnyMusic(c: CultoRecord): boolean {
  return Boolean(
    c.entrada ||
      c.preludio ||
      c.congregacao_1 ||
      c.grupo_canticos ||
      c.coral ||
      hasCeia(c) ||
      c.congregacao_2 ||
      c.congregacao_3 ||
      c.posludio ||
      c.saida
  );
}

/**
 * Encontra todos os cultos da próxima data disponível >= referenceIso.
 * Ex: se hoje é segunda-feira, retorna o próximo domingo (e se houver Manhã + Noite, como Páscoa, retorna ambos).
 */
export function findNextServiceDay(
  records: CultoRecord[],
  referenceIso: string
): { cultos: CultoRecord[]; fallbackUsed: boolean } {
  if (records.length === 0) return { cultos: [], fallbackUsed: false };

  const upcoming = records.filter((r) => r.data >= referenceIso);
  if (upcoming.length > 0) {
    const nextDate = upcoming[0].data;
    return {
      cultos: upcoming.filter((r) => r.data === nextDate),
      fallbackUsed: false,
    };
  }

  // Se a data de referência já passou de todos os cultos do ano, retorna a última data cadastrada
  const lastDate = records[records.length - 1].data;
  return {
    cultos: records.filter((r) => r.data === lastDate),
    fallbackUsed: true,
  };
}

/**
 * Próximos domingos do mês atual (>= referenceIso no mesmo mês/ano;
 * se não houver mais domingos neste mês, avança automaticamente para o mês seguinte).
 */
export function findRemainingServicesOfCurrentMonth(
  records: CultoRecord[],
  referenceIso: string
): { cultos: CultoRecord[]; monthLabel: string; shiftedToNextMonth: boolean } {
  const refMonth = getMonthIndex(referenceIso);
  const refYear = getYearFromIso(referenceIso);

  const inCurrentMonth = records.filter(
    (r) => r.data >= referenceIso && getMonthIndex(r.data) === refMonth && getYearFromIso(r.data) === refYear
  );

  if (inCurrentMonth.length > 0) {
    return {
      cultos: inCurrentMonth,
      monthLabel: `${MESES_PT[refMonth - 1]} de ${refYear}`,
      shiftedToNextMonth: false,
    };
  }

  // Avança para o próximo mês com cultos disponíveis
  const upcoming = records.filter((r) => r.data >= referenceIso);
  if (upcoming.length > 0) {
    const nextM = getMonthIndex(upcoming[0].data);
    const nextY = getYearFromIso(upcoming[0].data);
    return {
      cultos: upcoming.filter((r) => getMonthIndex(r.data) === nextM && getYearFromIso(r.data) === nextY),
      monthLabel: `${MESES_PT[nextM - 1]} de ${nextY}`,
      shiftedToNextMonth: true,
    };
  }

  return { cultos: [], monthLabel: `${MESES_PT[refMonth - 1]} de ${refYear}`, shiftedToNextMonth: false };
}

/**
 * Todos os domingos do próximo mês em relação à data de referência.
 */
export function findNextMonthServices(
  records: CultoRecord[],
  referenceIso: string
): { cultos: CultoRecord[]; monthNumber: number; year: number; monthLabel: string } {
  const refMonth = getMonthIndex(referenceIso);
  const refYear = getYearFromIso(referenceIso);

  const targetMonth = refMonth === 12 ? 1 : refMonth + 1;
  const targetYear = refMonth === 12 ? refYear + 1 : refYear;

  const matched = records.filter(
    (r) => getMonthIndex(r.data) === targetMonth && getYearFromIso(r.data) === targetYear
  );

  return {
    cultos: matched,
    monthNumber: targetMonth,
    year: targetYear,
    monthLabel: `${MESES_PT[targetMonth - 1]} de ${targetYear}`,
  };
}

/**
 * Todos os domingos de um mês específico (1..12).
 */
export function findServicesByMonth(records: CultoRecord[], monthNumber: number): CultoRecord[] {
  return records.filter((r) => getMonthIndex(r.data) === monthNumber);
}

export interface LiturgyRow {
  key: string;
  label: string;
  value: string;
  group: 'abertura' | 'congregacao' | 'participacao' | 'ceia' | 'encerramento';
}

export function getLiturgyItems(c: CultoRecord): LiturgyRow[] {
  const items: LiturgyRow[] = [];
  if (c.entrada) items.push({ key: 'entrada', label: 'Entrada', value: c.entrada, group: 'abertura' });
  if (c.preludio) items.push({ key: 'preludio', label: 'Prelúdio', value: c.preludio, group: 'abertura' });
  if (c.congregacao_1) {
    items.push({ key: 'congregacao_1', label: '1º Hino', value: c.congregacao_1, group: 'congregacao' });
  }
  if (c.grupo_canticos) {
    items.push({ key: 'grupo_canticos', label: 'Grupo de Cânticos', value: c.grupo_canticos, group: 'participacao' });
  }
  if (c.coral) {
    items.push({ key: 'coral', label: 'Coral', value: c.coral, group: 'participacao' });
  }
  if (c.ceia_pao_1) items.push({ key: 'ceia_pao_1', label: 'Ceia — Pão (1)', value: c.ceia_pao_1, group: 'ceia' });
  if (c.ceia_pao_2) items.push({ key: 'ceia_pao_2', label: 'Ceia — Pão (2)', value: c.ceia_pao_2, group: 'ceia' });
  if (c.ceia_vinho_1) items.push({ key: 'ceia_vinho_1', label: 'Ceia — Vinho (1)', value: c.ceia_vinho_1, group: 'ceia' });
  if (c.ceia_vinho_2) items.push({ key: 'ceia_vinho_2', label: 'Ceia — Vinho (2)', value: c.ceia_vinho_2, group: 'ceia' });
  if (c.congregacao_2) {
    items.push({ key: 'congregacao_2', label: '2º Hino', value: c.congregacao_2, group: 'congregacao' });
  }
  if (c.congregacao_3) {
    items.push({ key: 'congregacao_3', label: '3º Hino', value: c.congregacao_3, group: 'congregacao' });
  }
  if (c.posludio) items.push({ key: 'posludio', label: 'Poslúdio', value: c.posludio, group: 'encerramento' });
  if (c.saida) items.push({ key: 'saida', label: 'Saída', value: c.saida, group: 'encerramento' });
  return items;
}

const WA_GLYPHS = {
  score: '\u{1F3BC}',    // Cabeçalho
  moon: '\u{1F319}',     // Data do Culto
  walk: '\u{1F6B6}',     // Entrada e Saída
  note: '\u{1F3B5}',     // Prelúdio e Poslúdio
  church: '\u26EA',      // 1º / 2º / 3º Hino
  mic: '\u{1F3A4}',      // Grupo de Cânticos
  choir: '\u{1F465}',    // Coral
  cross: '\u271D\uFE0F', // Santa Ceia (Título)
  bread: '\u{1F35E}',    // Ceia — Pão
  grapes: '\u{1F347}',   // Ceia — Vinho
  pin: '\u{1F4CC}',      // Observações
} as const;

function formatSingleCultoBlock(c: CultoRecord, options: MessageOptions): string {
  const isEmoji = options.style === 'emoji';
  const lines: string[] = [];
  const tipoTag = c.tipo_culto && c.tipo_culto !== 'Comum' ? ` — ${c.tipo_culto}` : '';
  const datePrefix = isEmoji ? `${WA_GLYPHS.moon} ` : '';
  lines.push(`${datePrefix}*${c.dia_semana}, ${formatDateBr(c.data)} (${c.periodo})${tipoTag}*`);

  if (!hasAnyMusic(c)) {
    lines.push('  (Repertório ainda em branco na planilha)');
    if (options.includeObservations && c.observacoes) {
      lines.push(isEmoji ? `${WA_GLYPHS.pin} Obs.: ${c.observacoes}` : `  Obs.: ${c.observacoes}`);
    }
    return lines.join('\n');
  }

  const p = (emoji: string) => (isEmoji ? `${emoji} ` : '• ');

  if (c.entrada) lines.push(`${p(WA_GLYPHS.walk)}Entrada: ${c.entrada}`);
  if (c.preludio) lines.push(`${p(WA_GLYPHS.note)}Prelúdio: ${c.preludio}`);
  if (c.congregacao_1) lines.push(`${p(WA_GLYPHS.church)}1º Hino: ${c.congregacao_1}`);
  if (c.grupo_canticos) lines.push(`${p(WA_GLYPHS.mic)}Grupo de Cânticos: ${c.grupo_canticos}`);
  if (c.coral) lines.push(`${p(WA_GLYPHS.choir)}Coral: ${c.coral}`);

  if (hasCeia(c)) {
    const ceiaTitle = isEmoji ? `${WA_GLYPHS.cross} *Santa Ceia*` : '*Santa Ceia*';
    const paoLead = isEmoji ? `  ${WA_GLYPHS.bread} ` : '  - ';
    const vinhoLead = isEmoji ? `  ${WA_GLYPHS.grapes} ` : '  - ';
    lines.push(ceiaTitle);

    if (options.compactCeia) {
      const pao = [c.ceia_pao_1, c.ceia_pao_2].filter(Boolean).join(' / ');
      const vinho = [c.ceia_vinho_1, c.ceia_vinho_2].filter(Boolean).join(' / ');
      if (pao) lines.push(`${paoLead}Pão: ${pao}`);
      if (vinho) lines.push(`${vinhoLead}Vinho: ${vinho}`);
    } else {
      if (c.ceia_pao_1) lines.push(`${paoLead}Pão 1: ${c.ceia_pao_1}`);
      if (c.ceia_pao_2) lines.push(`${paoLead}Pão 2: ${c.ceia_pao_2}`);
      if (c.ceia_vinho_1) lines.push(`${vinhoLead}Vinho 1: ${c.ceia_vinho_1}`);
      if (c.ceia_vinho_2) lines.push(`${vinhoLead}Vinho 2: ${c.ceia_vinho_2}`);
    }
  }

  if (c.congregacao_2) lines.push(`${p(WA_GLYPHS.church)}2º Hino: ${c.congregacao_2}`);
  if (c.congregacao_3) lines.push(`${p(WA_GLYPHS.church)}3º Hino: ${c.congregacao_3}`);
  if (c.posludio) lines.push(`${p(WA_GLYPHS.note)}Poslúdio: ${c.posludio}`);
  if (c.saida) lines.push(`${p(WA_GLYPHS.walk)}Saída: ${c.saida}`);

  if (options.includeObservations && c.observacoes) {
    lines.push(isEmoji ? `${WA_GLYPHS.pin} Obs.: ${c.observacoes}` : `Obs.: ${c.observacoes}`);
  }

  return lines.join('\n');
}

export function formatWhatsAppMessage(
  cultos: CultoRecord[],
  titleSubtitle: string,
  options: MessageOptions
): string {
  if (cultos.length === 0) {
    return 'Nenhuma programação encontrada para o período selecionado.';
  }

  const sections: string[] = [];

  if (options.includeHeader) {
    const lead = options.style === 'emoji' ? `${WA_GLYPHS.score} ` : '';
    const header =
      cultos.length === 1
        ? `${lead}*ORQUESTRA FILADÉLFIA — PROGRAMAÇÃO DO CULTO*`
        : `${lead}*ORQUESTRA FILADÉLFIA — PROGRAMAÇÃO (${titleSubtitle.toUpperCase()})*`;
    sections.push(header);
  }

  const body = cultos.map((c) => formatSingleCultoBlock(c, options)).join('\n\n────────────────────\n\n');
  sections.push(body);

  return sections.join('\n\n');
}
