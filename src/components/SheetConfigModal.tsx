import { useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  LinkSimple,
  Table,
  ArrowsClockwise,
  UploadSimple,
  CheckCircle,
  WarningCircle,
  Database,
} from '@phosphor-icons/react';
import type { SheetConfig, SourceOrigin } from '../types/repertorio';

interface SheetConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: SheetConfig;
  sourceOrigin: SourceOrigin;
  isLoading: boolean;
  error: string | null;
  onConnect: (sheetUrl: string, sheetName: string) => Promise<boolean>;
  onResetToFallback: () => void;
  onImportLocalCsv: (csvText: string, fileName: string) => void;
}

export function SheetConfigModal({
  isOpen,
  onClose,
  config,
  sourceOrigin,
  isLoading,
  error,
  onConnect,
  onResetToFallback,
  onImportLocalCsv,
}: SheetConfigModalProps) {
  const [url, setUrl] = useState(config.sheetUrl);
  const [sheetName, setSheetName] = useState(config.sheetName || 'Repertorio_2027');
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!url.trim()) {
      setLocalError('Cole o link da sua planilha do Google Sheets para conectar.');
      return;
    }
    const ok = await onConnect(url.trim(), sheetName.trim() || 'Repertorio_2027');
    if (ok) {
      onClose();
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportLocalCsv(String(reader.result || ''), file.name);
        onClose();
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Erro ao ler o arquivo CSV.');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const displayError = localError || error;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-brand-950/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-2xl shadow-brand-950/25"
          >
            <div className="flex items-start justify-between border-b border-ivory-200 bg-brand-900 px-6 py-5 text-white">
              <div>
                <h2 id="sheet-modal-title" className="font-display text-xl font-semibold tracking-tight text-white">
                  Planilha do Google Sheets
                </h2>
                <p className="mt-1 text-sm text-brand-100/80">
                  O aplicativo lê diretamente a aba <span className="font-mono text-xs text-gold-400">Repertorio_2027</span> em tempo real.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-brand-100/70 transition hover:bg-white/10 hover:text-white active:scale-[0.96]"
                aria-label="Fechar"
              >
                <X size={20} weight="regular" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
              <div className="rounded-xl border border-ivory-200 bg-ivory-50 px-4 py-3.5 text-xs leading-relaxed text-ink-muted">
                <p className="font-semibold text-ink">Como manter a planilha sincronizada:</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                  <li>
                    Mantenha a planilha compartilhada em <span className="font-medium text-ink">Qualquer pessoa com o link (Leitor)</span>.
                  </li>
                  <li>
                    Edite os hinos normalmente na aba <span className="font-mono text-ink">Repertorio_2027</span>.
                  </li>
                  <li>
                    Qualquer alteração aparece no aplicativo ao clicar em <span className="font-medium text-ink">Atualizar</span>.
                  </li>
                </ol>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="sheet-url" className="text-sm font-medium text-ink">
                  Link da planilha no Google Sheets
                </label>
                <div className="relative">
                  <LinkSimple
                    size={18}
                    weight="regular"
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    id="sheet-url"
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/1ABC.../edit"
                    className="w-full rounded-xl border border-ivory-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-ink transition outline-none placeholder:text-ink-muted/60 focus:border-brand-800 focus:ring-2 focus:ring-brand-800/15"
                  />
                </div>
                <p className="text-xs text-ink-muted">
                  Aceita o link normal do Google Sheets, link publicado em CSV ou apenas o ID da planilha.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="sheet-name" className="text-sm font-medium text-ink">
                  Nome da aba
                </label>
                <div className="relative">
                  <Table
                    size={18}
                    weight="regular"
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    id="sheet-name"
                    type="text"
                    value={sheetName}
                    onChange={(e) => setSheetName(e.target.value)}
                    placeholder="Repertorio_2027"
                    className="w-full rounded-xl border border-ivory-300 bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm text-ink transition outline-none placeholder:text-ink-muted/60 focus:border-brand-800 focus:ring-2 focus:ring-brand-800/15"
                  />
                </div>
              </div>

              {displayError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-violin-200 bg-violin-50 px-3.5 py-3 text-xs text-violin-800">
                  <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-violin-700" />
                  <span>{displayError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ivory-100 pt-4">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ivory-200 bg-white px-3 py-2 text-xs font-medium text-ink transition hover:bg-ivory-50 active:scale-[0.98]"
                  >
                    <UploadSimple size={15} weight="regular" />
                    Importar CSV
                  </button>
                  {sourceOrigin === 'google-sheets' && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetToFallback();
                        setUrl('');
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-muted transition hover:bg-ivory-100 hover:text-ink"
                    >
                      <Database size={15} weight="regular" />
                      Usar base local
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:bg-ivory-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-950 active:scale-[0.98] disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <ArrowsClockwise size={16} className="animate-spin text-gold-400" />
                        Conectando...
                      </>
                    ) : (
                      <>
                        <CheckCircle size={16} weight="bold" className="text-gold-400" />
                        Conectar e Sincronizar
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
