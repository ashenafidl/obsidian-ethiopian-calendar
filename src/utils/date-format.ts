import Kenat, { MonthGrid, Time, monthNames, toGeez } from 'kenat';

/** Display language for Ethiopian month/weekday names. */
export type DisplayLanguage = 'english' | 'amharic';

export interface SimpleDate {
	year: number;
	month: number;
	day: number;
}

/** Kenat's language key for names. */
export function kenatLang(language: DisplayLanguage): 'english' | 'amharic' {
	return language;
}

function assertValidDate(date: Date): void {
	if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
		throw new RangeError('Invalid date');
	}
}

/**
 * Converts a JS Date to an Ethiopian date using the date's *local* calendar day,
 * so the result matches what the user sees on their clock regardless of UTC offset.
 */
export function toEthiopian(date: Date): SimpleDate {
	assertValidDate(date);
	return new Kenat(date).getEthiopian();
}

/** Converts an Ethiopian date to Gregorian via Kenat. Throws on invalid input. */
export function toGregorian(eth: SimpleDate): SimpleDate {
	// Kenat validates the date (e.g. rejects Pagume 6 in non-leap years).
	return new Kenat({ ...eth }).getGregorian();
}

/** Day of week (0 = Sunday) for an Ethiopian date. */
export function ethiopianWeekday(eth: SimpleDate): number {
	return new Kenat({ ...eth }).weekday();
}

const weekdayNameCache = new Map<string, string[]>();

/** Kenat's weekday names (Sunday first), taken from its month grid headers. */
function weekdayNames(lang: 'english' | 'amharic'): string[] {
	let names = weekdayNameCache.get(lang);
	if (!names) {
		names = MonthGrid.create({ year: 2000, month: 1, weekStart: 0, weekdayLang: lang }).headers;
		weekdayNameCache.set(lang, names);
	}
	return names;
}

export function weekdayName(weekday: number, language: DisplayLanguage): string {
	return weekdayNames(kenatLang(language))[weekday] ?? '';
}

export function ethiopianMonthName(month: number, language: DisplayLanguage): string {
	return monthNames[kenatLang(language)][month - 1] ?? '';
}

/** Ge'ez numerals have no zero; Kenat's own time formatter writes it as `_` (zeroAsDash). */
export const GEEZ_ZERO = '_';

/** Renders a number in Arabic or Ge'ez numerals. */
export function displayNumber(n: number, geezNumerals: boolean): string {
	if (!geezNumerals) return String(n);
	return n === 0 ? GEEZ_ZERO : toGeez(n);
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

const DATE_TOKENS = /\[([^\]]*)\]|YYYY|YY|MMMM|MM|M|dddd|ddd|DD|D/g;

/**
 * Formats an Ethiopian date with a Moment-like token subset:
 * YYYY, YY, MMMM, MM, M, DD, D, dddd, ddd and `[literal]` escapes.
 * With `geezNumerals`, the unpadded numeric tokens (YYYY, M, D) use Ge'ez numerals.
 */
export function formatEthiopianDate(
	eth: SimpleDate,
	format: string,
	language: DisplayLanguage,
	geezNumerals = false,
): string {
	const weekday = ethiopianWeekday(eth);
	return format.replace(DATE_TOKENS, (token, literal: string | undefined) => {
		if (literal !== undefined) return literal;
		switch (token) {
			case 'YYYY':
				return displayNumber(eth.year, geezNumerals);
			case 'YY':
				return pad(eth.year % 100);
			case 'MMMM':
				return ethiopianMonthName(eth.month, language);
			case 'MM':
				return pad(eth.month);
			case 'M':
				return displayNumber(eth.month, geezNumerals);
			case 'DD':
				return pad(eth.day);
			case 'D':
				return displayNumber(eth.day, geezNumerals);
			case 'dddd':
				return weekdayName(weekday, language);
			case 'ddd': {
				const name = weekdayName(weekday, language);
				return language === 'english' ? name.slice(0, 3) : name;
			}
			default:
				return token;
		}
	});
}

/** Converts the local clock time of `date` to Ethiopian time (hours counted from 6:00) via Kenat. */
export function toEthiopianTime(date: Date): Time {
	assertValidDate(date);
	return Time.fromGregorian(date.getHours(), date.getMinutes());
}

/**
 * Kenat only has two periods, day (ጠዋት) and night (ማታ). The day is split here:
 * Ethiopian 12:00–5:59 (06:00–11:59) is ጠዋት, 6:00–11:59 (12:00–17:59) is ከሰዓት.
 */
const DAY_PERIODS = {
	english: { morning: 'morning', afternoon: 'afternoon' },
	amharic: { morning: 'ጠዋት', afternoon: 'ከሰዓት' },
} as const;

/** The period label for an Ethiopian time: ጠዋት, ከሰዓት or ማታ (morning, afternoon or night in English). */
export function periodLabel(time: Time, language: DisplayLanguage): string {
	const lang = kenatLang(language);
	if (time.period === 'day') {
		const afternoon = time.hour >= 6 && time.hour < 12;
		return DAY_PERIODS[lang][afternoon ? 'afternoon' : 'morning'];
	}
	// Night: Kenat's own label.
	const opts = { lang, useGeez: false, zeroAsDash: false };
	const full = time.format(opts);
	const bare = time.format({ ...opts, showPeriodLabel: false });
	return full.slice(bare.length).trim();
}

const TIME_TOKENS = /\[([^\]]*)\]|HH|H|hh|h|mm|m|ss|s|A|a/g;

/**
 * Formats the time of `date` with tokens and `[literal]` escapes:
 * - `h`, `hh`: Ethiopian hour (1–12, counted from 6:00 and 18:00), converted by Kenat
 * - `A` (or `a`): Ethiopian period (ጠዋት/ከሰዓት/ማታ, or morning/afternoon/night in English)
 * - `HH`, `H`: 24-hour local clock hour
 * - `mm`, `m`, `ss`, `s`: minutes and seconds
 * With `geezNumerals`, the unpadded numeric tokens (h, H, m, s) use Ge'ez numerals.
 */
export function formatTime(
	date: Date,
	format: string,
	language: DisplayLanguage = 'english',
	geezNumerals = false,
): string {
	const eth = toEthiopianTime(date);
	return format.replace(TIME_TOKENS, (token, literal: string | undefined) => {
		if (literal !== undefined) return literal;
		switch (token) {
			case 'HH':
				return pad(date.getHours());
			case 'H':
				return displayNumber(date.getHours(), geezNumerals);
			case 'hh':
				return pad(eth.hour);
			case 'h':
				return displayNumber(eth.hour, geezNumerals);
			case 'mm':
				return pad(eth.minute);
			case 'm':
				return displayNumber(eth.minute, geezNumerals);
			case 'ss':
				return pad(date.getSeconds());
			case 's':
				return displayNumber(date.getSeconds(), geezNumerals);
			case 'A':
			case 'a':
				return periodLabel(eth, language);
			default:
				return token;
		}
	});
}

/** Formats a Gregorian date for display using the runtime locale. */
export function formatGregorianLong(greg: SimpleDate): string {
	return new Date(greg.year, greg.month - 1, greg.day).toLocaleDateString(undefined, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
	});
}

export function gregorianMonthName(month: number): string {
	return monthNames.gregorian[month - 1] ?? '';
}

/**
 * The local `Date` for an Ethiopian calendar day, at the time of day of `now`.
 * Used so template variables in a note created for that day resolve to it, with the time still "now".
 */
export function dateForEthiopianDay(eth: SimpleDate, now: Date = new Date()): Date {
	const g = toGregorian(eth);
	return new Date(g.year, g.month - 1, g.day, now.getHours(), now.getMinutes(), now.getSeconds());
}
