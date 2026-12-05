export type LanguageCode =
  | 'en'
  | 'fil'
  | 'zh-CN'
  | 'es'
  | 'ar'
  | 'hi'
  | 'id'
  | 'pt'
  | 'fr'
  | 'ja'
  | 'ru'
  | 'de'
  | 'bn'
  | 'vi'
  | 'tr'
  | 'ko'
  | 'it'
  | 'ur'
  | 'fa'
  | 'th'
  | 'pl'
  | 'ms'
  | 'zh-TW'
  | 'uk'
  | 'sw'
  | 'nl'
  | 'ta'
  | 'te'
  | 'mr'
  | 'ro'
  | 'cs'
  | 'el'
  | 'sv'
  | 'hu'
  | 'he'
  | 'da'
  | 'fi'
  | 'no'
  | 'sk'
  | 'bg'
  | 'hr'
  | 'sr'
  | 'ca'
  | 'lt'
  | 'sl'
  | 'lv'
  | 'et'
  | 'sq'
  | 'my'
  | 'km';

export interface LanguageOption {
  code: LanguageCode;
  badge: string;
  nativeName: string;
  englishName: string;
  rtl?: boolean;
}

/**
 * 50 global languages ordered with English #1, Filipino #2,
 * and the remaining 48 ranked by global internet user population.
 */
export const ALL_LANGUAGES: LanguageOption[] = [
  { code: 'en', badge: 'EN', nativeName: 'English', englishName: 'English' },
  { code: 'fil', badge: 'FIL', nativeName: 'Filipino', englishName: 'Filipino / Tagalog' },
  { code: 'zh-CN', badge: '简', nativeName: '简体中文', englishName: 'Chinese Simplified' },
  { code: 'es', badge: 'ES', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'ar', badge: 'AR', nativeName: 'العربية', englishName: 'Arabic', rtl: true },
  { code: 'hi', badge: 'HI', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'id', badge: 'ID', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian' },
  { code: 'pt', badge: 'PT', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'fr', badge: 'FR', nativeName: 'Français', englishName: 'French' },
  { code: 'ja', badge: 'JA', nativeName: '日本語', englishName: 'Japanese' },
  { code: 'ru', badge: 'RU', nativeName: 'Русский', englishName: 'Russian' },
  { code: 'de', badge: 'DE', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'bn', badge: 'BN', nativeName: 'বাংলা', englishName: 'Bengali' },
  { code: 'vi', badge: 'VI', nativeName: 'Tiếng Việt', englishName: 'Vietnamese' },
  { code: 'tr', badge: 'TR', nativeName: 'Türkçe', englishName: 'Turkish' },
  { code: 'ko', badge: 'KO', nativeName: '한국어', englishName: 'Korean' },
  { code: 'it', badge: 'IT', nativeName: 'Italiano', englishName: 'Italian' },
  { code: 'ur', badge: 'UR', nativeName: 'اردو', englishName: 'Urdu', rtl: true },
  { code: 'fa', badge: 'FA', nativeName: 'فارسی', englishName: 'Persian / Farsi', rtl: true },
  { code: 'th', badge: 'TH', nativeName: 'ไทย', englishName: 'Thai' },
  { code: 'pl', badge: 'PL', nativeName: 'Polski', englishName: 'Polish' },
  { code: 'ms', badge: 'MS', nativeName: 'Bahasa Melayu', englishName: 'Malay' },
  { code: 'zh-TW', badge: '繁', nativeName: '繁體中文', englishName: 'Chinese Traditional' },
  { code: 'uk', badge: 'UK', nativeName: 'Українська', englishName: 'Ukrainian' },
  { code: 'sw', badge: 'SW', nativeName: 'Kiswahili', englishName: 'Swahili' },
  { code: 'nl', badge: 'NL', nativeName: 'Nederlands', englishName: 'Dutch' },
  { code: 'ta', badge: 'TA', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { code: 'te', badge: 'TE', nativeName: 'తెలుగు', englishName: 'Telugu' },
  { code: 'mr', badge: 'MR', nativeName: 'मराठी', englishName: 'Marathi' },
  { code: 'ro', badge: 'RO', nativeName: 'Română', englishName: 'Romanian' },
  { code: 'cs', badge: 'CS', nativeName: 'Čeština', englishName: 'Czech' },
  { code: 'el', badge: 'EL', nativeName: 'Ελληνικά', englishName: 'Greek' },
  { code: 'sv', badge: 'SV', nativeName: 'Svenska', englishName: 'Swedish' },
  { code: 'hu', badge: 'HU', nativeName: 'Magyar', englishName: 'Hungarian' },
  { code: 'he', badge: 'HE', nativeName: 'עברית', englishName: 'Hebrew', rtl: true },
  { code: 'da', badge: 'DA', nativeName: 'Dansk', englishName: 'Danish' },
  { code: 'fi', badge: 'FI', nativeName: 'Suomi', englishName: 'Finnish' },
  { code: 'no', badge: 'NO', nativeName: 'Norsk', englishName: 'Norwegian' },
  { code: 'sk', badge: 'SK', nativeName: 'Slovenčina', englishName: 'Slovak' },
  { code: 'bg', badge: 'BG', nativeName: 'Български', englishName: 'Bulgarian' },
  { code: 'hr', badge: 'HR', nativeName: 'Hrvatski', englishName: 'Croatian' },
  { code: 'sr', badge: 'SR', nativeName: 'Српски', englishName: 'Serbian' },
  { code: 'ca', badge: 'CA', nativeName: 'Català', englishName: 'Catalan' },
  { code: 'lt', badge: 'LT', nativeName: 'Lietuvių', englishName: 'Lithuanian' },
  { code: 'sl', badge: 'SL', nativeName: 'Slovenščina', englishName: 'Slovenian' },
  { code: 'lv', badge: 'LV', nativeName: 'Latviešu', englishName: 'Latvian' },
  { code: 'et', badge: 'ET', nativeName: 'Eesti', englishName: 'Estonian' },
  { code: 'sq', badge: 'SQ', nativeName: 'Shqip', englishName: 'Albanian' },
  { code: 'my', badge: 'MY', nativeName: 'မြန်မာ', englishName: 'Burmese' },
  { code: 'km', badge: 'KM', nativeName: 'ខ្មែរ', englishName: 'Khmer' },
];

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return ALL_LANGUAGES.find((l) => l.code === code) ?? ALL_LANGUAGES[0];
}
