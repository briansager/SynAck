import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CornerDownLeft, Layers, Search, X } from 'lucide-react';
import { PROTOCOLS, PROTOCOL_ACCENTS } from '../data/protocols';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProtocol: (protocolId: string) => void;
  onJumpToProtocolStep: (protocolId: string, stepIndex: number) => void;
}

interface PaletteItem {
  id: string;
  kind: 'protocol' | 'step';
  protocolId: string;
  protocolName: string;
  stepIndex?: number;
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  searchText: string;
}

function fuzzyMatch(query: string, text: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const target = text.toLowerCase();
  if (target.includes(q)) return true;

  // Subsequence fuzzy fallback
  let qi = 0;
  for (let i = 0; i < target.length && qi < q.length; i++) {
    if (target[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

export function CommandPalette({
  isOpen,
  onClose,
  onSelectProtocol,
  onJumpToProtocolStep,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];
    for (const proto of PROTOCOLS) {
      const accent = PROTOCOL_ACCENTS[proto.accent];
      items.push({
        id: `proto-${proto.id}`,
        kind: 'protocol',
        protocolId: proto.id,
        protocolName: proto.name,
        title: proto.name,
        subtitle: proto.summary,
        badge: `L${proto.osiLayer} ${proto.category}`,
        accentColor: accent.color,
        searchText: `${proto.name} ${proto.shortName} ${proto.category} L${proto.osiLayer} ${proto.summary}`,
      });

      proto.steps.forEach((step, idx) => {
        items.push({
          id: `step-${proto.id}-${step.id}`,
          kind: 'step',
          protocolId: proto.id,
          protocolName: proto.name,
          stepIndex: idx,
          title: step.title,
          subtitle: `${proto.name} • Step ${idx + 1} of ${proto.steps.length}`,
          badge: `STEP ${idx + 1}`,
          accentColor: accent.color,
          searchText: `${proto.name} ${step.title} ${step.description}`,
        });
      });
    }
    return items;
  }, []);

  const filteredItems = useMemo(
    () => allItems.filter((item) => fuzzyMatch(query, item.searchText)),
    [allItems, query]
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeItem = (item: PaletteItem) => {
    if (item.kind === 'protocol') {
      onSelectProtocol(item.protocolId);
    } else if (item.stepIndex !== undefined) {
      onJumpToProtocolStep(item.protocolId, item.stepIndex);
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0
            ? (prev - 1 + filteredItems.length) % filteredItems.length
            : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = filteredItems[activeIndex];
        if (item) executeItem(item);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, filteredItems, activeIndex]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            key="palette-modal"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] rounded-xl bg-[var(--bg-panel)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
          >
            {/* Search Input */}
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center gap-3 bg-[var(--bg-canvas)]/60">
              <Search className="w-4 h-4 text-sky-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to protocol or step (e.g. QUIC, TLS 1.3, 101, FIN)..."
                className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 outline-none font-sans"
              />
              <button
                type="button"
                onClick={onClose}
                className="text-slate-500 hover:text-slate-200 cursor-pointer"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
              {filteredItems.length === 0 ? (
                <div className="py-10 text-center text-xs font-mono text-slate-500">
                  No protocols or steps match "{query}"
                </div>
              ) : (
                filteredItems.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeItem(item)}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--bg-elevated)] border border-[var(--border-strong)]'
                          : 'border border-transparent hover:bg-[var(--bg-elevated)]/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: item.accentColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-100 truncate flex items-center gap-2">
                            {item.kind === 'protocol' && (
                              <Layers className="w-3 h-3 text-slate-400 shrink-0" />
                            )}
                            <span>{item.title}</span>
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-slate-400">
                          {item.badge}
                        </span>
                        {isActive && (
                          <CornerDownLeft className="w-3.5 h-3.5 text-sky-400" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 flex items-center justify-between text-[10px] font-mono text-slate-500">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span>↵ Jump</span>
                <span>ESC Close</span>
              </div>
              <span>{filteredItems.length} results</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
