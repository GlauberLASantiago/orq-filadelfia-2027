export type PeriodoCulto = 'Noite' | 'Manhã' | 'Tarde' | 'Especial' | string;
export type StatusCulto = 'Preenchido' | 'Em branco' | 'Revisar' | string;

export interface CultoRecord {
  id_culto: string;
  data: string; // YYYY-MM-DD
  dia_semana: string;
  mes: string;
  domingo_mes: number;
  periodo: PeriodoCulto;
  tipo_culto: string;
  status: StatusCulto;
  entrada: string;
  preludio: string;
  congregacao_1: string;
  grupo_canticos: string;
  coral: string;
  ceia_pao_1: string;
  ceia_pao_2: string;
  ceia_vinho_1: string;
  ceia_vinho_2: string;
  congregacao_2: string;
  congregacao_3: string;
  posludio: string;
  saida: string;
  observacoes: string;
}

export type SourceOrigin = 'google-sheets' | 'fallback';

export interface SheetConfig {
  sheetUrl: string;
  sheetName: string;
}

export type GenerationScope =
  | 'proximo-culto'
  | 'proximos-do-mes'
  | 'proximo-mes'
  | 'mes-especifico'
  | 'culto-manual';

export type MessageStyle = 'clean' | 'emoji';

export interface MessageOptions {
  style: MessageStyle;
  includeObservations: boolean;
  includeHeader: boolean;
  compactCeia: boolean;
}
