/** La lingua scritta come nella riga dei dati: la usa la prenotazione. */
import { getFullLanguageName } from '@/constants/languages';

const norm = (value?: string | null) => (value || '').trim().toLowerCase();

function hasSubtitles(subtitles?: string | null): boolean {
  const s = norm(subtitles);
  return s !== '' && s !== 'nessuno';
}

/** Le stesse sigle di LanguageBadge: ITA, ENG, V.O. */
function shortLanguage(lang: string): string {
  const l = norm(lang);
  if (l === 'italiano' || l === 'ita') return 'ITA';
  if (l === 'francese' || l === 'fra') return 'FRA';
  if (l === 'inglese' || l === 'eng' || l === 'english') return 'ENG';
  if (l === 'giapponese' || l === 'jpn' || l === 'gia') return 'GIA';
  if (l === 'lingua originale' || l === 'originale') return 'V.O.';
  return lang.trim().toUpperCase().substring(0, 3);
}

function displayLanguage(lang: string): string {
  const l = norm(lang);
  if (l === 'ita' || l === 'italiano') return 'ITALIANO';
  if (l === 'fra' || l === 'francese') return 'FRANCESE';
  if (l === 'eng' || l === 'inglese' || l === 'english') return 'INGLESE';
  if (l === 'gia' || l === 'jpn' || l === 'giapponese') return 'GIAPPONESE';
  if (l === 'lingua originale' || l === 'originale') return 'V.O.';
  return getFullLanguageName(lang.trim()).toUpperCase();
}

/** "V.O. · SOTT. ITA · 3D": la lingua come si scrive nella riga dei dati. */
export function languageLabel(language?: string, subtitles?: string, version?: string): string {
  const parts: string[] = [];
  if (language && language.trim()) parts.push(displayLanguage(language));
  if (subtitles && hasSubtitles(subtitles)) parts.push(`SOTT. ${shortLanguage(subtitles)}`);
  if (version && version.trim() && version !== 'Versione Originale') parts.push(version.trim().toUpperCase());
  return parts.join(' · ');
}
