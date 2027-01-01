import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarCheck,
  CalendarBlank,
  ArrowsClockwise,
  GoogleLogo,
  Database,
  Sliders,
  CaretRight,
  WarningCircle,
  ClockCounterClockwise,
  Sparkle,
} from '@phosphor-icons/react';
import type {
  CultoRecord,
  GenerationScope,
  MessageOptions,
  SheetConfig,
  SourceOrigin,
} from './types/repertorio';
import { FALLBACK_REPERTORIO_2027 } from './data/fallbackRepertorio';
import { fetchRepertorioFromGoogleSheets, parseRepertorioCsv } from './utils/googleSheets';
import {
  MESES_PT,
  toIsoDateLocal,
  formatDateBr,
  formatDateShort,
  getMonthIndex,
  findNextServiceDay,
  findRemainingServicesOfCurrentMonth,
  findNextMonthServices,
  findServicesByMonth,
  formatWhatsAppMessage,
  hasCeia,
} from './utils/scheduleEngine';
import { CultoScheduleView } from './components/CultoScheduleView';
import { MessagePreviewPanel } from './components/MessagePreviewPanel';
import { SheetConfigModal } from './components/SheetConfigModal';

const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1eByqExW3tO_eOM3rLOVq3xaQ-ByD2uyH97Zi2k0W9Wo/edit?gid=1089349216#gid=1089349216';
const DEFAULT_SHEET_NAME = 'Repertorio_2027';

const STORAGE_CONFIG_KEY = 'orq_filadelfia_sheet_config_v2';
const STORAGE_CACHE_KEY = 'orq_filadelfia_sheet_cache_v2';

interface CachedSheet {
  records: CultoRecord[];
  updatedAt: string;
}

function loadSavedConfig(): SheetConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SheetConfig>;
      return {
        sheetUrl: parsed.sheetUrl ?? DEFAULT_SHEET_URL,
        sheetName: parsed.sheetName || DEFAULT_SHEET_NAME,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { sheetUrl: DEFAULT_SHEET_URL, sheetName: DEFAULT_SHEET_NAME };
}

function loadCachedRecords(): CachedSheet | null {
  try {
    const raw = localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSheet;
    if (Array.isArray(parsed.records) && parsed.records.length > 0) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export default function App() {
  const [sheetConfig, setSheetConfig] = useState<SheetConfig>(() => loadSavedConfig());
  const [records, setRecords] = useState<CultoRecord[]>(() => {
    const cached = loadCachedRecords();
    const cfg = loadSavedConfig();
    if (cfg.sheetUrl && cached) return cached.records;
    return FALLBACK_REPERTORIO_2027;
  });
  const [sourceOrigin, setSourceOrigin] = useState<SourceOrigin>(() => {
    const cached = loadCachedRecords();
    return loadSavedConfig().sheetUrl && cached ? 'google-sheets' : 'fallback';
  });
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => loadCachedRecords()?.updatedAt ?? null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  // Data de referência (por padrão hoje; permite simular qualquer data para testar)
  const todayIso = useMemo(() => toIsoDateLocal(new Date()), []);
  const [referenceDate, setReferenceDate] = useState<string>(todayIso);
  const [showDateSim, setShowDateSim] = useState(false);

  // Modo de geração ativo
  const [scope, setScope] = useState<GenerationScope>('proximo-culto');
  const [selectedMonth, setSelectedMonth] = useState<number>(() => getMonthIndex(todayIso));
  const [manualCultoDate, setManualCultoDate] = useState<string | null>(null);

  // Opções da mensagem do WhatsApp (com persistência da preferência visual)
  const [msgOptions, setMsgOptions] = useState<MessageOptions>(() => {
    try {
      const saved = localStorage.getItem('orq_filadelfia_msg_options_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<MessageOptions>;
        return {
          style: parsed.style === 'clean' ? 'clean' : 'emoji',
          includeHeader: parsed.includeHeader ?? true,
          compactCeia: parsed.compactCeia ?? true,
          includeObservations: parsed.includeObservations ?? false,
        };
      }
    } catch {
      // ignore
    }
    return {
      style: 'emoji',
      includeHeader: true,
      compactCeia: true,
      includeObservations: false,
    };
  });

  const handleChangeMsgOptions = (next: MessageOptions) => {
    setMsgOptions(next);
    try {
      localStorage.setItem('orq_filadelfia_msg_options_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const syncGoogleSheet = useCallback(async (url: string, sheetName: string): Promise<boolean> => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const fresh = await fetchRepertorioFromGoogleSheets(url, sheetName);
      const nowLabel = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const nextCfg: SheetConfig = { sheetUrl: url, sheetName };
      setSheetConfig(nextCfg);
      setRecords(fresh);
      setSourceOrigin('google-sheets');
      setLastSyncedAt(nowLabel);
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(nextCfg));
      localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify({ records: fresh, updatedAt: nowLabel }));
      return true;
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Erro ao sincronizar com o Google Sheets.');
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Ao abrir o app, sincroniza automaticamente com a planilha do Google Sheets
  useEffect(() => {
    if (sheetConfig.sheetUrl) {
      void syncGoogleSheet(sheetConfig.sheetUrl, sheetConfig.sheetName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResetToFallback = () => {
    setSheetConfig({ sheetUrl: '', sheetName: 'Repertorio_2027' });
    setRecords(FALLBACK_REPERTORIO_2027);
    setSourceOrigin('fallback');
    setLastSyncedAt(null);
    setSyncError(null);
    localStorage.removeItem(STORAGE_CONFIG_KEY);
    localStorage.removeItem(STORAGE_CACHE_KEY);
  };

  const handleImportLocalCsv = (csvText: string) => {
    const parsed = parseRepertorioCsv(csvText);
    const nowLabel = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setRecords(parsed);
    setSourceOrigin('fallback');
    setLastSyncedAt(`CSV (${nowLabel})`);
    setSyncError(null);
  };

  const nextServicePreview = useMemo(
    () => findNextServiceDay(records, referenceDate),
    [records, referenceDate]
  );

  const remainingMonthPreview = useMemo(
    () => findRemainingServicesOfCurrentMonth(records, referenceDate),
    [records, referenceDate]
  );

  const nextMonthPreview = useMemo(
    () => findNextMonthServices(records, referenceDate),
    [records, referenceDate]
  );

  const generated = useMemo(() => {
    if (scope === 'proximo-culto') {
      const { cultos, fallbackUsed } = nextServicePreview;
      const dtLabel = cultos[0] ? formatDateBr(cultos[0].data) : 'Sem data';
      return {
        cultos,
        title:
          cultos.length > 1
            ? `Próximo domingo (${dtLabel} · ${cultos.length} cultos)`
            : `Próxima programação (${dtLabel})`,
        subtitle: dtLabel,
        note: fallbackUsed
          ? 'A data de referência está após o último culto da planilha; exibindo o último domingo cadastrado.'
          : null,
      };
    }

    if (scope === 'proximos-do-mes') {
      const { cultos, monthLabel, shiftedToNextMonth } = remainingMonthPreview;
      return {
        cultos,
        title: `Próximos domingos — ${monthLabel}`,
        subtitle: monthLabel,
        note: shiftedToNextMonth
          ? 'Não há mais domingos restantes no mês da data de referência; exibindo o mês seguinte.'
          : null,
      };
    }

    if (scope === 'proximo-mes') {
      const { cultos, monthLabel } = nextMonthPreview;
      return {
        cultos,
        title: `Próximo mês inteiro — ${monthLabel}`,
        subtitle: monthLabel,
        note: null,
      };
    }

    if (scope === 'mes-especifico') {
      const cultos = findServicesByMonth(records, selectedMonth);
      const monthLabel = `${MESES_PT[selectedMonth - 1]} de 2027`;
      return {
        cultos,
        title: `Programação de ${monthLabel}`,
        subtitle: monthLabel,
        note: null,
      };
    }

    const cultos = manualCultoDate ? records.filter((r) => r.data === manualCultoDate) : [];
    const dtLabel = cultos[0] ? formatDateBr(cultos[0].data) : '';
    return {
      cultos,
      title: `Culto selecionado (${dtLabel})`,
      subtitle: dtLabel,
      note: null,
    };
  }, [scope, nextServicePreview, remainingMonthPreview, nextMonthPreview, records, selectedMonth, manualCultoDate]);

  const messageText = useMemo(
    () => formatWhatsAppMessage(generated.cultos, generated.subtitle, msgOptions),
    [generated.cultos, generated.subtitle, msgOptions]
  );

  const agendaMonthNumber = useMemo(() => {
    if (scope === 'mes-especifico') return selectedMonth;
    if (scope === 'proximo-mes') return nextMonthPreview.monthNumber;
    if (generated.cultos[0]) return getMonthIndex(generated.cultos[0].data);
    return getMonthIndex(referenceDate);
  }, [scope, selectedMonth, nextMonthPreview.monthNumber, generated.cultos, referenceDate]);

  const agendaCultos = useMemo(
    () => findServicesByMonth(records, agendaMonthNumber),
    [records, agendaMonthNumber]
  );

  const isMonthlyMode =
    scope === 'proximos-do-mes' || scope === 'proximo-mes' || scope === 'mes-especifico';

  return (
    <div className="min-h-[100dvh] bg-ivory-50 text-ink">
      {/* Cabeçalho com a Identidade Oficial da Orquestra Filadélfia — Verde Presbiteriano & Dourado */}
      <header className="relative border-b-2 border-gold-500/80 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-800 text-white shadow-md shadow-brand-950/20">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <img
              src="./logo-orquestra.png"
              alt="Emblema da Orquestra Igreja Presbiteriana Filadélfia - São Carlos"
              className="h-14 w-14 shrink-0 rounded-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] sm:h-16 sm:w-16"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="h-[1.5px] w-4 bg-gold-400/80" />
                <span className="font-display text-[11px] font-semibold tracking-[0.22em] text-gold-400 uppercase">
                  Orquestra
                </span>
                <span className="h-[1.5px] w-4 bg-gold-400/80" />
              </div>
              <h1 className="mt-0.5 font-display text-lg font-bold tracking-tight text-white sm:text-2xl">
                Igreja Presbiteriana Filadélfia
              </h1>
              <p className="text-xs text-brand-100/80">
                São Carlos · Programação e Repertório 2027
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsConfigOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-gold-400/30 bg-white/10 px-3 py-2 text-xs font-medium text-white backdrop-blur-xs transition hover:border-gold-400/60 hover:bg-white/15 active:scale-[0.98]"
            >
              {sourceOrigin === 'google-sheets' ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <GoogleLogo size={14} weight="bold" className="text-gold-400" />
                  <span>Google Sheets</span>
                  {lastSyncedAt && <span className="font-mono text-[11px] text-brand-100/70">({lastSyncedAt})</span>}
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-gold-400" />
                  <Database size={14} weight="regular" className="text-gold-400" />
                  <span>Base Local 2027</span>
                </>
              )}
              <Sliders size={14} weight="regular" className="ml-0.5 text-gold-400/80" />
            </button>

            {sheetConfig.sheetUrl && (
              <button
                type="button"
                onClick={() => void syncGoogleSheet(sheetConfig.sheetUrl, sheetConfig.sheetName)}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/15 px-3 py-2 text-xs font-semibold text-gold-200 transition hover:bg-gold-500/25 active:scale-[0.98] disabled:opacity-60"
                title="Atualizar dados direto do Google Sheets"
              >
                <ArrowsClockwise size={14} className={isSyncing ? 'animate-spin' : ''} />
                <span>Atualizar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Aviso se houver erro de sincronização */}
        {syncError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violin-200 bg-violin-50 px-4 py-3 text-xs text-violin-800">
            <div className="flex items-start gap-2.5">
              <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-violin-700" />
              <span>{syncError}</span>
            </div>
            <div className="flex items-center gap-2">
              {sheetConfig.sheetUrl && (
                <a
                  href={sheetConfig.sheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-violin-200 bg-white px-3 py-1.5 font-semibold text-violin-800 transition hover:bg-ivory-50"
                >
                  Abrir Planilha
                </a>
              )}
              <button
                type="button"
                onClick={() => void syncGoogleSheet(sheetConfig.sheetUrl, sheetConfig.sheetName)}
                className="rounded-lg bg-brand-900 px-3 py-1.5 font-semibold text-white transition hover:bg-brand-950"
              >
                Tentar novamente
              </button>
            </div>
          </div>
        )}

        {/* Área de Ação Principal (Os 2 botões de geração) */}
        <section className="mb-8 border-b border-ivory-200 pb-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold tracking-wider text-gold-700 uppercase">
                Referência: {formatDateBr(referenceDate)}
                {referenceDate !== todayIso && ' (data simulada)'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Qual programação deseja gerar?
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {showDateSim ? (
                <div className="flex items-center gap-2 rounded-xl border border-ivory-200 bg-white px-3 py-1.5 shadow-xs">
                  <label htmlFor="ref-date" className="text-xs font-medium text-ink-muted">
                    Data base:
                  </label>
                  <input
                    id="ref-date"
                    type="date"
                    value={referenceDate}
                    onChange={(e) => {
                      if (e.target.value) setReferenceDate(e.target.value);
                    }}
                    className="font-mono text-xs text-ink outline-none"
                  />
                  {referenceDate !== todayIso && (
                    <button
                      type="button"
                      onClick={() => setReferenceDate(todayIso)}
                      className="text-xs font-semibold text-brand-800 hover:underline"
                    >
                      Hoje
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDateSim(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-ivory-100 hover:text-ink"
                >
                  <ClockCounterClockwise size={14} weight="regular" />
                  Simular outra data
                </button>
              )}
            </div>
          </div>

          {/* 2 Botões Principais */}
          <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {/* Botão 1: Próxima Programação */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => setScope('proximo-culto')}
              className={`group flex items-start justify-between gap-4 rounded-2xl border p-5 text-left transition ${
                scope === 'proximo-culto'
                  ? 'border-gold-500/70 bg-gradient-to-br from-brand-900 to-brand-800 text-white shadow-md shadow-brand-950/15'
                  : 'border-ivory-200 bg-white text-ink hover:border-gold-500/60 hover:bg-gold-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CalendarCheck
                    size={20}
                    weight={scope === 'proximo-culto' ? 'fill' : 'regular'}
                    className={scope === 'proximo-culto' ? 'text-gold-400' : 'text-brand-800'}
                  />
                  <span className="font-display text-lg font-semibold tracking-tight">
                    Gerar Próxima Programação
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    scope === 'proximo-culto' ? 'text-brand-100/90' : 'text-ink-muted'
                  }`}
                >
                  {nextServicePreview.cultos[0]
                    ? `Próximo da lista: ${nextServicePreview.cultos[0].dia_semana}, ${formatDateBr(
                        nextServicePreview.cultos[0].data
                      )}${
                        nextServicePreview.cultos.length > 1
                          ? ` (${nextServicePreview.cultos.length} cultos)`
                          : hasCeia(nextServicePreview.cultos[0])
                          ? ' · Santa Ceia'
                          : ''
                      }`
                    : 'Seleciona automaticamente o próximo domingo da planilha'}
                </p>
              </div>
              <CaretRight
                size={18}
                weight="bold"
                className={`mt-1 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                  scope === 'proximo-culto' ? 'text-gold-400' : 'text-ivory-300'
                }`}
              />
            </motion.button>

            {/* Botão 2: Programação do Mês */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => setScope('proximos-do-mes')}
              className={`group flex items-start justify-between gap-4 rounded-2xl border p-5 text-left transition ${
                isMonthlyMode
                  ? 'border-gold-500/70 bg-gradient-to-br from-brand-900 to-brand-800 text-white shadow-md shadow-brand-950/15'
                  : 'border-ivory-200 bg-white text-ink hover:border-gold-500/60 hover:bg-gold-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CalendarBlank
                    size={20}
                    weight={isMonthlyMode ? 'fill' : 'regular'}
                    className={isMonthlyMode ? 'text-gold-400' : 'text-brand-800'}
                  />
                  <span className="font-display text-lg font-semibold tracking-tight">
                    Gerar Programação do Mês
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    isMonthlyMode ? 'text-brand-100/90' : 'text-ink-muted'
                  }`}
                >
                  Próximos domingos do mês ({remainingMonthPreview.monthLabel}), próximo mês inteiro (
                  {nextMonthPreview.monthLabel}) ou mês específico
                </p>
              </div>
              <CaretRight
                size={18}
                weight="bold"
                className={`mt-1 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                  isMonthlyMode ? 'text-gold-400' : 'text-ivory-300'
                }`}
              />
            </motion.button>
          </div>

          {/* Sub-opções do modo mensal */}
          {isMonthlyMode && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setScope('proximos-do-mes')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                  scope === 'proximos-do-mes'
                    ? 'bg-brand-900 text-white'
                    : 'border border-ivory-200 bg-white text-ink hover:border-gold-500/60 hover:bg-gold-50/50'
                }`}
              >
                Próximos domingos do mês ({remainingMonthPreview.cultos.length})
              </button>

              <button
                type="button"
                onClick={() => setScope('proximo-mes')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                  scope === 'proximo-mes'
                    ? 'bg-brand-900 text-white'
                    : 'border border-ivory-200 bg-white text-ink hover:border-gold-500/60 hover:bg-gold-50/50'
                }`}
              >
                Próximo mês inteiro — {nextMonthPreview.monthLabel} ({nextMonthPreview.cultos.length})
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="select-month" className="sr-only">
                  Escolher mês específico
                </label>
                <select
                  id="select-month"
                  value={scope === 'mes-especifico' ? selectedMonth : ''}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    if (m >= 1 && m <= 12) {
                      setSelectedMonth(m);
                      setScope('mes-especifico');
                    }
                  }}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium outline-none transition ${
                    scope === 'mes-especifico'
                      ? 'border-brand-900 bg-brand-900 text-white'
                      : 'border-ivory-200 bg-white text-ink hover:border-gold-500/60'
                  }`}
                >
                  <option value="" disabled>
                    Escolher mês...
                  </option>
                  {MESES_PT.map((mName, idx) => (
                    <option key={mName} value={idx + 1} className="bg-white text-ink">
                      {mName} de 2027
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {/* Split-Screen Principal */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Coluna Esquerda */}
          <div className="space-y-8 lg:col-span-7">
            <div>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                  {generated.title}
                </h3>
                <span className="font-mono text-xs text-ink-muted">
                  {generated.cultos.length} {generated.cultos.length === 1 ? 'culto' : 'cultos'}
                </span>
              </div>

              {generated.note && (
                <p className="mb-4 rounded-xl border border-ivory-200 bg-white px-4 py-2.5 text-xs text-ink-muted">
                  {generated.note}
                </p>
              )}

              <CultoScheduleView cultos={generated.cultos} isLoading={isSyncing} />
            </div>

            {/* Agenda rápida dos domingos do mês */}
            <section className="border-t border-ivory-200 pt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold tracking-tight text-ink">
                  Domingos de {MESES_PT[agendaMonthNumber - 1]} de 2027
                </h3>
                <select
                  aria-label="Navegar por mês na agenda"
                  value={agendaMonthNumber}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    setSelectedMonth(m);
                    setScope('mes-especifico');
                  }}
                  className="rounded-lg border border-ivory-200 bg-white px-2.5 py-1 text-xs font-medium text-ink outline-none focus:border-brand-800"
                >
                  {MESES_PT.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y divide-ivory-200 border-y border-ivory-200">
                {agendaCultos.map((c) => {
                  const isActive = generated.cultos.some((g) => g.id_culto === c.id_culto);
                  return (
                    <button
                      key={c.id_culto}
                      type="button"
                      onClick={() => {
                        setManualCultoDate(c.data);
                        setScope('culto-manual');
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition hover:bg-white ${
                        isActive ? 'border-l-2 border-l-brand-900 bg-white' : 'bg-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            isActive ? 'text-brand-900' : 'text-ink'
                          }`}
                        >
                          {formatDateShort(c.data)}
                        </span>
                        <span className="text-xs text-ink-muted">{c.periodo}</span>
                        {hasCeia(c) && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violin-50 px-2 py-0.5 text-[11px] font-medium text-violin-800">
                            <Sparkle size={10} weight="fill" />
                            Ceia
                          </span>
                        )}
                        {c.tipo_culto !== 'Comum' && c.tipo_culto !== 'Santa Ceia' && (
                          <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-medium text-gold-700">
                            {c.tipo_culto}
                          </span>
                        )}
                        {c.status === 'Em branco' && (
                          <span className="rounded-full bg-ivory-100 px-2 py-0.5 text-[11px] text-ink-muted">
                            Em branco
                          </span>
                        )}
                      </div>
                      <span className="truncate font-mono text-xs text-ink-muted">
                        {c.entrada ? `Ent.: ${c.entrada}` : 'Sem repertório'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Coluna Direita: Preview e Ações WhatsApp */}
          <div className="lg:col-span-5">
            <MessagePreviewPanel
              messageText={messageText}
              cultosCount={generated.cultos.length}
              subtitle={generated.subtitle}
              options={msgOptions}
              onChangeOptions={handleChangeMsgOptions}
            />
          </div>
        </div>
      </main>

      <SheetConfigModal
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        config={sheetConfig}
        sourceOrigin={sourceOrigin}
        isLoading={isSyncing}
        error={syncError}
        onConnect={syncGoogleSheet}
        onResetToFallback={handleResetToFallback}
        onImportLocalCsv={handleImportLocalCsv}
      />
    </div>
  );
}
