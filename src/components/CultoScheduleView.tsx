import { motion } from 'framer-motion';
import {
  MusicNotesSimple,
  UsersThree,
  MicrophoneStage,
  Sparkle,
  WarningCircle,
  NoteBlank,
  Info,
} from '@phosphor-icons/react';
import type { CultoRecord } from '../types/repertorio';
import { formatDateBr, getLiturgyItems, hasAnyMusic, hasCeia } from '../utils/scheduleEngine';

interface CultoScheduleViewProps {
  cultos: CultoRecord[];
  isLoading: boolean;
}

export function CultoScheduleView({ cultos, isLoading }: CultoScheduleViewProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="animate-pulse rounded-2xl border border-ivory-200 bg-white p-6"
          >
            <div className="flex items-center justify-between border-b border-ivory-100 pb-4">
              <div className="space-y-2">
                <div className="h-5 w-48 rounded-md bg-ivory-200" />
                <div className="h-3.5 w-32 rounded-md bg-ivory-100" />
              </div>
              <div className="h-6 w-24 rounded-full bg-ivory-100" />
            </div>
            <div className="mt-4 space-y-3">
              {[0, 1, 2, 3, 4].map((j) => (
                <div key={j} className="flex items-center justify-between">
                  <div className="h-4 w-36 rounded bg-ivory-100" />
                  <div className="h-4 w-44 rounded bg-ivory-200/80" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (cultos.length === 0) {
    return (
      <div className="flex flex-col items-start rounded-2xl border border-dashed border-ivory-300 bg-white/75 px-6 py-10">
        <NoteBlank size={28} weight="regular" className="text-ink-muted" />
        <h3 className="mt-3 font-display text-lg font-semibold text-ink">
          Nenhum culto encontrado neste período
        </h3>
        <p className="mt-1 max-w-md text-sm text-ink-muted">
          Tente selecionar outro mês na barra acima ou verifique se as datas da sua planilha no Google Sheets estão no formato correto.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {cultos.map((culto, index) => {
        const items = getLiturgyItems(culto);
        const ceiaPresent = hasCeia(culto);
        const filled = hasAnyMusic(culto);
        const isBlank = culto.status === 'Em branco' || !filled;
        const needsReview = culto.status === 'Revisar';

        return (
          <motion.article
            key={culto.id_culto}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              type: 'spring',
              stiffness: 180,
              damping: 22,
              delay: Math.min(index * 0.06, 0.3),
            }}
            className="overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-xs shadow-brand-950/5"
          >
            {/* Cabeçalho do culto */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-100 bg-gold-50/50 px-5 py-4 sm:px-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                    {culto.dia_semana}, {formatDateBr(culto.data)}
                  </h3>
                  <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-900">
                    {culto.periodo}
                  </span>
                  <span className="font-mono text-xs text-ink-muted">
                    {culto.domingo_mes}º dom
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {ceiaPresent && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-violin-200 bg-violin-50 px-2.5 py-0.5 text-xs font-medium text-violin-800">
                    <Sparkle size={12} weight="fill" />
                    Santa Ceia
                  </span>
                )}
                {culto.tipo_culto && culto.tipo_culto !== 'Comum' && culto.tipo_culto !== 'Santa Ceia' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-gold-200 bg-gold-100 px-2.5 py-0.5 text-xs font-medium text-gold-700">
                    {culto.tipo_culto}
                  </span>
                )}
                {culto.coral && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-900">
                    <UsersThree size={12} weight="regular" />
                    Coral
                  </span>
                )}
                {culto.grupo_canticos && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-900">
                    <MicrophoneStage size={12} weight="regular" />
                    Cânticos
                  </span>
                )}
                {isBlank && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-gold-200 bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-700">
                    <WarningCircle size={12} weight="fill" />
                    Em branco
                  </span>
                )}
                {needsReview && !isBlank && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-ivory-300 bg-ivory-100 px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                    <Info size={12} weight="fill" />
                    Revisar
                  </span>
                )}
              </div>
            </div>

            {/* Corpo litúrgico */}
            {isBlank ? (
              <div className="px-5 py-6 sm:px-6">
                <p className="text-sm font-medium text-ink">
                  Este domingo ainda está sem repertório preenchido na planilha.
                </p>
                {culto.observacoes && (
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    {culto.observacoes}
                  </p>
                )}
              </div>
            ) : (
              <div className="divide-y divide-ivory-100">
                {items.map((item) => {
                  const isCeiaRow = item.group === 'ceia';
                  const isPart = item.group === 'participacao';
                  return (
                    <div
                      key={item.key}
                      className={`grid grid-cols-1 gap-1 px-5 py-2.5 sm:grid-cols-12 sm:items-center sm:gap-4 sm:px-6 ${
                        isCeiaRow
                          ? 'border-l-2 border-l-violin-700 bg-violin-50/55'
                          : isPart
                          ? 'border-l-2 border-l-gold-500 bg-gold-50/60'
                          : ''
                      }`}
                    >
                      <span
                        className={`text-xs font-medium sm:col-span-4 ${
                          isCeiaRow
                            ? 'text-violin-800'
                            : isPart
                            ? 'text-gold-700'
                            : 'text-ink-muted'
                        }`}
                      >
                        {item.label}
                      </span>
                      <div className="flex items-center gap-2 sm:col-span-8">
                        <MusicNotesSimple
                          size={14}
                          weight="regular"
                          className={`shrink-0 ${
                            isCeiaRow
                              ? 'text-violin-700'
                              : isPart
                              ? 'text-gold-600'
                              : 'text-brand-700/70'
                          }`}
                        />
                        <span className="font-mono text-sm font-medium text-ink">
                          {item.value}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Rodapé de observações */}
            {!isBlank && culto.observacoes && (
              <div className="border-t border-ivory-100 bg-ivory-50/70 px-5 py-3 text-xs text-ink-muted sm:px-6">
                <span className="font-semibold text-ink">Obs.: </span>
                {culto.observacoes}
              </div>
            )}
          </motion.article>
        );
      })}
    </div>
  );
}
