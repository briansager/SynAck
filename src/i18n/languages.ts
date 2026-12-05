export type LanguageCode =
  | 'en'
  | 'es'
  | 'pt'
  | 'fr'
  | 'it'
  | 'de'
  | 'nl'
  | 'pl'
  | 'sq'
  | 'tr'
  | 'id'
  | 'vi'
  | 'el'
  | 'uk'
  | 'ru'
  | 'zh-CN'
  | 'zh-TW'
  | 'ja'
  | 'ko'
  | 'hi'
  | 'ar'
  | 'he';

export interface LanguageOption {
  code: LanguageCode;
  badge: string;
  nativeName: string;
  englishName: string;
  rtl?: boolean;
}

export const LEFT_LANGUAGES: LanguageOption[] = [
  { code: 'en', badge: 'EN', nativeName: 'English', englishName: 'English' },
  { code: 'es', badge: 'ES', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'pt', badge: 'PT', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'fr', badge: 'FR', nativeName: 'Français', englishName: 'French' },
  { code: 'it', badge: 'IT', nativeName: 'Italiano', englishName: 'Italian' },
  { code: 'de', badge: 'DE', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'nl', badge: 'NL', nativeName: 'Nederlands', englishName: 'Dutch' },
  { code: 'pl', badge: 'PL', nativeName: 'Polski', englishName: 'Polish' },
  { code: 'sq', badge: 'SQ', nativeName: 'Shqip', englishName: 'Albanian' },
  { code: 'tr', badge: 'TR', nativeName: 'Türkçe', englishName: 'Turkish' },
  { code: 'id', badge: 'ID', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian' },
];

export const RIGHT_LANGUAGES: LanguageOption[] = [
  { code: 'vi', badge: 'VI', nativeName: 'Tiếng Việt', englishName: 'Vietnamese' },
  { code: 'el', badge: 'EL', nativeName: 'Ελληνικά', englishName: 'Greek' },
  { code: 'uk', badge: 'UK', nativeName: 'Українська', englishName: 'Ukrainian' },
  { code: 'ru', badge: 'RU', nativeName: 'Русский', englishName: 'Russian' },
  { code: 'zh-CN', badge: '简', nativeName: '简体中文', englishName: 'Chinese Simplified' },
  { code: 'zh-TW', badge: '繁', nativeName: '繁體中文', englishName: 'Chinese Traditional' },
  { code: 'ja', badge: 'JA', nativeName: '日本語', englishName: 'Japanese' },
  { code: 'ko', badge: 'KO', nativeName: '한국어', englishName: 'Korean' },
  { code: 'hi', badge: 'HI', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'ar', badge: 'AR', nativeName: 'العربية', englishName: 'Arabic', rtl: true },
  { code: 'he', badge: 'HE', nativeName: 'עברית', englishName: 'Hebrew', rtl: true },
];

export const ALL_LANGUAGES: LanguageOption[] = [
  ...LEFT_LANGUAGES,
  ...RIGHT_LANGUAGES,
];

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return ALL_LANGUAGES.find((l) => l.code === code) ?? ALL_LANGUAGES[0];
}
