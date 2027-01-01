import { useState, useEffect, useRef } from 'react';
import {
  Copy,
  Check,
  PaperPlaneTilt,
  TextAlignLeft,
  Sparkle,
  PencilSimple,
  ArrowCounterClockwise,
} from '@phosphor-icons/react';
import type { MessageOptions } from '../types/repertorio';

interface MessagePreviewPanelProps {
  messageText: string;
  cultosCount: number;
  subtitle: string;
  options: MessageOptions;
  onChangeOptions: (next: MessageOptions) => void;
}

export function MessagePreviewPanel({
  messageText,
  cultosCount,
  subtitle,
  options,
  onChangeOptions,
}: MessagePreviewPanelProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(messageText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sempre que o culto, período ou opções mudam, atualiza o texto base automaticamente
  useEffect(() => {
    setDraftText(messageText);
    setIsEditing(false);
  }, [messageText]);

  // Dá foco ao textarea quando entra no modo de edição
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [isEditing]);

  const activeText = draftText;
  const isEdited = draftText !== messageText;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = activeText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(activeText)}`;

  return (
    <aside className="lg:sticky lg:top-6">
      <div className="overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-sm shadow-brand-950/5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-100 bg-gold-50/50 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold tracking-tight text-ink">
                Mensagem para o Grupo
              </h2>
              {isEdited && (
                <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-medium text-gold-700">
                  Editada
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              {subtitle} · {cultosCount} {cultosCount === 1 ? 'culto' : 'cultos'}
            </p>
          </div>

          {/* Seletor de estilo da mensagem: Limpo vs Com emojis */}
          <div
            role="group"
            aria-label="Estilo visual da mensagem"
            className="inline-flex rounded-xl border border-ivory-200 bg-ivory-100/90 p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeOptions({ ...options, style: 'clean' })}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                options.style === 'clean'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <TextAlignLeft size={13} weight="regular" />
              Limpo
            </button>
            <button
              type="button"
              onClick={() => onChangeOptions({ ...options, style: 'emoji' })}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                options.style === 'emoji'
                  ? 'bg-brand-900 text-gold-200 shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sparkle size={13} weight={options.style === 'emoji' ? 'fill' : 'regular'} />
              Com emojis
            </button>
          </div>
        </div>

        {/* Opções de formatação */}
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-ivory-100 bg-ivory-50/70 px-5 py-3 text-xs text-ink-muted">
          <label className="inline-flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={options.includeHeader}
              onChange={(e) => onChangeOptions({ ...options, includeHeader: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-ivory-300 accent-brand-900"
            />
            <span>Cabeçalho</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={options.compactCeia}
              onChange={(e) => onChangeOptions({ ...options, compactCeia: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-ivory-300 accent-brand-900"
            />
            <span>Ceia agrupada (Pão / Vinho)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={options.includeObservations}
              onChange={(e) => onChangeOptions({ ...options, includeObservations: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-ivory-300 accent-brand-900"
            />
            <span>Observações</span>
          </label>
        </div>

        {/* Área da mensagem (visualização ou edição) */}
        {isEditing ? (
          <div className="bg-white p-4">
            <label htmlFor="custom-message-editor" className="mb-1.5 block text-xs font-medium text-ink-muted">
              Edite ou adicione avisos livremente antes de enviar:
            </label>
            <textarea
              id="custom-message-editor"
              ref={textareaRef}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={15}
              className="w-full resize-y rounded-xl border border-gold-500 bg-ivory-50/40 p-3.5 font-mono text-[13px] leading-relaxed text-ink outline-none ring-2 ring-gold-500/20"
            />
          </div>
        ) : (
          <div className="max-h-[460px] overflow-y-auto bg-ivory-50/45 px-5 py-4">
            <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-ink">
              {activeText}
            </pre>
          </div>
        )}

        {/* Botão Editar mensagem logo abaixo da mensagem */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-100 bg-ivory-50/50 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            disabled={cultosCount === 0}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
              isEditing
                ? 'bg-brand-900 text-white hover:bg-brand-950'
                : 'border border-ivory-300 bg-white text-ink hover:border-gold-500 hover:bg-gold-50/60'
            }`}
          >
            {isEditing ? (
              <>
                <Check size={14} weight="bold" className="text-gold-400" />
                Concluir edição
              </>
            ) : (
              <>
                <PencilSimple size={14} weight="regular" className="text-brand-800" />
                Editar mensagem
              </>
            )}
          </button>

          {isEdited && (
            <button
              type="button"
              onClick={() => {
                setDraftText(messageText);
                setIsEditing(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-ivory-100 hover:text-ink"
            >
              <ArrowCounterClockwise size={13} weight="regular" />
              Restaurar original
            </button>
          )}
        </div>

        {/* Ações de envio */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-ivory-100 bg-white p-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={cultosCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-950 active:scale-[0.98] disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check size={17} weight="bold" className="text-gold-400" />
                Mensagem Copiada
              </>
            ) : (
              <>
                <Copy size={17} weight="regular" className="text-gold-400" />
                Copiar Mensagem
              </>
            )}
          </button>

          <a
            href={cultosCount > 0 ? whatsappUrl : undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={cultosCount === 0}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border border-gold-500/60 bg-gold-50 px-4 py-2.5 text-sm font-semibold text-brand-900 transition hover:bg-gold-100 active:scale-[0.98] ${
              cultosCount === 0 ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <PaperPlaneTilt size={17} weight="regular" />
            Abrir no WhatsApp
          </a>
        </div>
      </div>
    </aside>
  );
}
