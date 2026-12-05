import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Globe, X } from 'lucide-react';
import {
  LEFT_LANGUAGES,
  RIGHT_LANGUAGES,
  type LanguageOption,
} from '../i18n/languages';
import { useI18n } from '../i18n/I18nContext';
import { telemetrySynth } from '../audio/telemetrySynth';

interface LanguageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LanguageModal({ isOpen, onClose }: LanguageModalProps) {
  const { lang, setLang, t } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleSelect = (option: LanguageOption) => {
    setLang(option.code);
    telemetrySynth.playUiClick();
    onClose();
  };

  const renderColumn = (items: LanguageOption[]) => (
    <div className="space-y-1">
      {items.map((item) => {
        const isActive = item.code === lang;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => handleSelect(item)}
            className={`w-full px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2.5 transition-colors cursor-pointer text-start ${
              isActive
                ? 'bg-[var(--bg-elevated)] border-sky-400/50 text-slate-100'
                : 'bg-transparent border-transparent hover:bg-[var(--bg-elevated)]/60 hover:border-[var(--border-subtle)] text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                dir="ltr"
                className={`w-7 h-7 rounded-md font-mono text-[10px] font-bold flex items-center justify-center shrink-0 border ${
                  isActive
                    ? 'bg-sky-400/15 border-sky-400/50 text-sky-400'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-slate-400'
                }`}
              >
                {item.badge}
              </span>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-medium text-slate-100 truncate">
                  {item.nativeName}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {item.englishName}
                  {item.rtl ? ' • RTL' : ''}
                </div>
              </div>
            </div>

            {isActive && (
              <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" strokeWidth={2.5} />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="lang-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            key="lang-modal"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] max-h-[85vh] rounded-xl bg-[var(--bg-panel)] border border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-300">
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>{t('language')} (22)</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close language modal"
                className="w-7 h-7 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 2-Column Language Grid */}
            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {renderColumn(LEFT_LANGUAGES)}
              {renderColumn(RIGHT_LANGUAGES)}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
