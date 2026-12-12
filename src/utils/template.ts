import { shiftDays, shiftMonths, shiftYears } from './calendar';
import { type DisplayLanguage, type SimpleDate, formatEthiopianDate, formatTime, toEthiopian } from './date-format';

export interface TemplateContext {
	now: Date;
	language: DisplayLanguage;
	geezNumerals: boolean;
	defaultDateFormat: string;
	defaultTimeFormat: string;
}

export interface TemplateReplacement {
	/** Offset of the first character of the placeholder. */
	from: number;
	/** Offset just past the placeholder. */
	to: number;
	value: string;
}

export interface TemplateScan {
	replacements: TemplateReplacement[];
	/** Placeholders that look like ours (`{{ethiopian…}}`) but are not supported; left unchanged. */
	unknown: string[];
}

/** Matches `{{name}}`, `{{name:format}}` and `{{name+1d:format}}`; the format may itself contain colons. */
const PLACEHOLDER = /\{\{\s*([A-Za-z]\w*)(?:([+-])(\d+)([dwmy]))?(?::([^}]*))?\s*\}\}/g;

interface DateOffset {
	delta: number;
	unit: 'd' | 'w' | 'm' | 'y';
}

export const SUPPORTED_VARIABLES = ['ethiopianDate', 'ethiopianTime'] as const;

function shiftDate(date: SimpleDate, offset: DateOffset): SimpleDate {
	switch (offset.unit) {
		case 'd':
			return shiftDays(date, offset.delta);
		case 'w':
			return shiftDays(date, offset.delta * 7);
		case 'm':
			return shiftMonths(date, offset.delta);
		case 'y':
			return shiftYears(date, offset.delta);
	}
}

function renderVariable(
	name: string,
	format: string | undefined,
	offset: DateOffset | undefined,
	ctx: TemplateContext,
): string | null {
	const fmt = format?.trim();
	switch (name) {
		case 'ethiopianDate': {
			const date = toEthiopian(ctx.now);
			return formatEthiopianDate(offset ? shiftDate(date, offset) : date, fmt || ctx.defaultDateFormat, ctx.language, ctx.geezNumerals);
		}
		case 'ethiopianTime':
			if (offset) return null;
			return formatTime(ctx.now, fmt || ctx.defaultTimeFormat, ctx.language, ctx.geezNumerals);
		default:
			return null;
	}
}

/** Finds every supported placeholder in `text` and computes its value. */
export function scanTemplate(text: string, ctx: TemplateContext): TemplateScan {
	const replacements: TemplateReplacement[] = [];
	const unknown: string[] = [];
	for (const match of text.matchAll(PLACEHOLDER)) {
		const [raw, name = '', sign, amount, unit, format] = match;
		const offset: DateOffset | undefined = sign
			? { delta: (sign === '-' ? -1 : 1) * Number(amount), unit: unit as DateOffset['unit'] }
			: undefined;
		const value = renderVariable(name, format, offset, ctx);
		if (value === null) {
			// Other plugins' variables (e.g. core {{date}}) are none of our business;
			// only report names that look like a typo of ours.
			if (/^ethiopian/i.test(name)) unknown.push(raw);
			continue;
		}
		const from = match.index ?? 0;
		replacements.push({ from, to: from + raw.length, value });
	}
	return { replacements, unknown };
}

/** Replaces supported placeholders in `text`; everything else is left as-is. */
export function resolveTemplate(text: string, ctx: TemplateContext): string {
	const { replacements } = scanTemplate(text, ctx);
	let out = '';
	let last = 0;
	for (const r of replacements) {
		out += text.slice(last, r.from) + r.value;
		last = r.to;
	}
	return out + text.slice(last);
}
