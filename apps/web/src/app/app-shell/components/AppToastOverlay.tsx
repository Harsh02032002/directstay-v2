import React from 'react';
import { dismissToast } from '@directstay/shared/lib/toast';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { useAppShell } from '../context';

export const AppToastOverlay: React.FC = () => {
  const { activeToasts } = useAppShell();
    if (activeToasts.length === 0) return null;

    return (
      <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-3 max-w-md w-[calc(100vw-2.5rem)] sm:w-full pointer-events-none no-print">
        {activeToasts.map((t) => {
          const isSuccess = t.severity === 'success';
          const isError = t.severity === 'error';
          const isWarning = t.severity === 'warning';

          const badgeLabel =
            t.title ||
            (isSuccess
              ? 'Success'
              : isError
              ? 'Action Blocked'
              : isWarning
              ? 'Attention Required'
              : 'System Notice');

          return (
            <div
              key={t.id}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl transition-all duration-300 animate-fade-in ${
                isSuccess
                  ? 'bg-gradient-to-r from-[#0B261C]/95 via-[#0F3325]/95 to-[#0A2018]/95 text-emerald-50 border-emerald-500/40 shadow-emerald-950/50'
                  : isError
                  ? 'bg-gradient-to-r from-[#2D0C12]/95 via-[#3B1018]/95 to-[#24090E]/95 text-rose-50 border-rose-500/40 shadow-rose-950/50'
                  : isWarning
                  ? 'bg-gradient-to-r from-[#2E1E08]/95 via-[#3B270B]/95 to-[#241705]/95 text-amber-50 border-amber-500/40 shadow-amber-950/50'
                  : 'bg-gradient-to-r from-[#1C140E]/95 via-[#261B13]/95 to-[#160F0A]/95 text-luxury-beige-50 border-luxury-gold-500/40 shadow-black/60'
              }`}
            >
              {/* Subtle top accent glow bar */}
              <div
                className={`h-1 w-full ${
                  isSuccess
                    ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500'
                    : isError
                    ? 'bg-gradient-to-r from-rose-500 via-red-400 to-rose-600'
                    : isWarning
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500'
                    : 'bg-gradient-to-r from-luxury-gold-400 via-amber-200 to-luxury-gold-600'
                }`}
              />

              <div className="p-4 flex items-start gap-3.5">
                {/* Icon Badge */}
                <div
                  className={`p-2.5 rounded-xl shrink-0 border ${
                    isSuccess
                      ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                      : isError
                      ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                      : isWarning
                      ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                      : 'bg-luxury-gold-500/15 border-luxury-gold-400/30 text-luxury-gold-300'
                  }`}
                >
                  {isSuccess ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : isError ? (
                    <XCircle className="w-5 h-5" />
                  ) : isWarning ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <Info className="w-5 h-5" />
                  )}
                </div>

                {/* Text Content */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-mono uppercase tracking-[0.18em] font-bold ${
                        isSuccess
                          ? 'text-emerald-300'
                          : isError
                          ? 'text-rose-300'
                          : isWarning
                          ? 'text-amber-300'
                          : 'text-luxury-gold-400'
                      }`}
                    >
                      {badgeLabel}
                    </span>
                    <span className="text-[9px] font-mono opacity-50">DirectStay</span>
                  </div>
                  <p className="text-xs sm:text-[13px] font-medium leading-relaxed whitespace-pre-line break-words text-white/95">
                    {t.message}
                  </p>
                  {t.onConfirm && (
                    <div className="pt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => t.onConfirm && t.onConfirm()}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-[#1C140E] shadow-sm transition-colors cursor-pointer"
                      >
                        {t.confirmLabel || 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => (t.onCancel ? t.onCancel() : dismissToast(t.id))}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white/90 border border-white/15 transition-colors cursor-pointer"
                      >
                        {t.cancelLabel || 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Dismiss Button */}
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-colors shrink-0 cursor-pointer"
                  aria-label="Close notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
};
