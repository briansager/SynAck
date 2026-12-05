import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ALL_LANGUAGES,
  getLanguageOption,
  type LanguageCode,
  type LanguageOption,
} from './languages';
import {
  resolveTranslation,
  type TranslationStrings,
} from './translations';

const STORAGE_KEY = 'synack_lang';

function detectInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
    if (saved && ALL_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  const nav = (window.navigator.language || 'en').toLowerCase();
  if (nav.startsWith('fil') || nav.startsWith('tl')) {
    return 'fil';
  }
  if (nav.startsWith('zh')) {
    return nav.includes('tw') || nav.includes('hk') || nav.includes('mo') || nav.includes('hant')
      ? 'zh-TW'
      : 'zh-CN';
  }
  if (nav.startsWith('nb') || nav.startsWith('nn')) {
    return 'no';
  }
  if (nav.startsWith('iw')) {
    return 'he';
  }
  const base = nav.split('-')[0];
  const match = ALL_LANGUAGES.find((l) => l.code.toLowerCase() === base);
  return match ? match.code : 'en';
}

interface I18nContextValue {
  lang: LanguageCode;
  languageOption: LanguageOption;
  isRtl: boolean;
  setLang: (code: LanguageCode) => void;
  t: (
    key: keyof TranslationStrings,
    vars?: Record<string, string | number>
  ) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() =>
    detectInitialLanguage()
  );

  const languageOption = useMemo(() => getLanguageOption(lang), [lang]);
  const isRtl = Boolean(languageOption.rtl);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, isRtl]);

  const setLang = useCallback((code: LanguageCode) => {
    setLangState(code);
  }, []);

  const t = useCallback(
    (
      key: keyof TranslationStrings,
      vars?: Record<string, string | number>
    ) => {
      let str = resolveTranslation(lang, key);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(`{${k}}`, String(v));
        }
      }
      return str;
    },
    [lang]
  );

  const value = useMemo(
    () => ({ lang, languageOption, isRtl, setLang, t }),
    [lang, languageOption, isRtl, setLang, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
