import type { DisplayLanguage } from './utils/date-format';

export const CUSTOM_PRESET = 'custom';

export const DATE_PRESETS: readonly string[] = ['MMMM D, YYYY', 'dddd, MMMM D, YYYY', 'D MMMM YYYY', 'YYYY-MM-DD', 'DD/MM/YYYY'];

/** Time is always Ethiopian 12-hour time: 08:35 ከሰዓት, or ፰:፴፭ ከሰዓት with Ge'ez numerals. */
export const TIME_FORMAT = 'hh:mm A';
/** Unpadded, because padded tokens always stay Arabic. */
export const GEEZ_TIME_FORMAT = 'h:m A';

export interface EthiopianCalendarSettings {
	language: DisplayLanguage;
	useGeezNumerals: boolean;
	/** One of DATE_PRESETS, or CUSTOM_PRESET. */
	datePreset: string;
	customDateFormat: string;
	/** 0 = Sunday … 6 = Saturday. */
	weekStart: number;
	showGregorian: boolean;
	openDailyNotes: boolean;
}

export const DEFAULT_SETTINGS: EthiopianCalendarSettings = {
	language: 'english',
	useGeezNumerals: false,
	datePreset: 'MMMM D, YYYY',
	customDateFormat: 'YYYY-MM-DD',
	weekStart: 1,
	showGregorian: true,
	openDailyNotes: true,
};

const LANGUAGES: DisplayLanguage[] = ['english', 'amharic'];

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
	return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Merges stored data over defaults, discarding invalid values. */
export function normalizeSettings(raw: unknown): EthiopianCalendarSettings {
	const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof EthiopianCalendarSettings, unknown>>;
	const d = DEFAULT_SETTINGS;
	const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() !== '' ? v : fallback);
	const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
	const weekStart = Number(data.weekStart);
	// Older versions stored Ge'ez numerals as a third language: Amharic names + Ge'ez numerals.
	const legacyGeez = data.language === 'geez';
	return {
		language: legacyGeez ? 'amharic' : pick(data.language, LANGUAGES, d.language),
		useGeezNumerals: bool(data.useGeezNumerals, legacyGeez || d.useGeezNumerals),
		datePreset: pick(data.datePreset, [...DATE_PRESETS, CUSTOM_PRESET], d.datePreset),
		customDateFormat: str(data.customDateFormat, d.customDateFormat),
		weekStart: Number.isInteger(weekStart) && weekStart >= 0 && weekStart <= 6 ? weekStart : d.weekStart,
		showGregorian: bool(data.showGregorian, d.showGregorian),
		openDailyNotes: bool(data.openDailyNotes, d.openDailyNotes),
	};
}

export function effectiveDateFormat(s: EthiopianCalendarSettings): string {
	return s.datePreset === CUSTOM_PRESET ? s.customDateFormat : s.datePreset;
}

export function effectiveTimeFormat(s: EthiopianCalendarSettings): string {
	return s.useGeezNumerals ? GEEZ_TIME_FORMAT : TIME_FORMAT;
}
