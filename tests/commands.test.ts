import { describe, expect, it } from 'vitest';
import {
	type InsertTarget,
	currentEthiopianDateText,
	currentTimeText,
	ethiopianDateText,
	insertAtCursor,
	templateContext,
} from '../src/commands/insert';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';

/** Minimal editor double: a document with a cursor/selection range. */
class FakeEditor implements InsertTarget {
	constructor(
		public doc: string,
		public from: number,
		public to = from,
	) { }

	replaceSelection(text: string): void {
		this.doc = this.doc.slice(0, this.from) + text + this.doc.slice(this.to);
		this.from = this.to = this.from + text.length;
	}
}

const now = new Date(2026, 8, 18, 14, 35); // Meskerem 8, 2019

describe('insert commands', () => {
	it('inserts the default Ethiopian date and time', () => {
		expect(currentEthiopianDateText(DEFAULT_SETTINGS, now)).toBe('Meskerem 8, 2019');
		expect(currentTimeText(DEFAULT_SETTINGS, now)).toBe('08:35 afternoon');
	});

	it('respects date and language settings', () => {
		const s = { ...DEFAULT_SETTINGS, language: 'amharic' as const, datePreset: 'YYYY-MM-DD' };
		expect(currentEthiopianDateText(s, now)).toBe('2019-01-08');
		expect(currentTimeText(s, now)).toBe('08:35 ከሰዓት');
		expect(currentTimeText({ ...s, useGeezNumerals: true }, now)).toBe('፰:፴፭ ከሰዓት');
		expect(currentTimeText({ ...DEFAULT_SETTINGS, useGeezNumerals: true }, new Date(2026, 0, 1, 6, 0))).toBe('፲፪:_ morning');
		expect(templateContext({ ...DEFAULT_SETTINGS, useGeezNumerals: true }, now).defaultTimeFormat).toBe('h:m A');
		expect(templateContext(DEFAULT_SETTINGS, now).defaultTimeFormat).toBe('hh:mm A');
		const custom = { ...DEFAULT_SETTINGS, datePreset: 'custom', customDateFormat: 'dddd D MMMM' };
		expect(currentEthiopianDateText(custom, now)).toBe('Friday 8 Meskerem');
	});

	it('formats an arbitrary Ethiopian date', () => {
		const pagume = { year: 2019, month: 13, day: 6 };
		expect(ethiopianDateText(DEFAULT_SETTINGS, pagume)).toBe('Pagume 6, 2019');
		expect(ethiopianDateText({ ...DEFAULT_SETTINGS, language: 'amharic', useGeezNumerals: true }, pagume)).toBe('ጳጉሜ ፮, ፳፻፲፱');
	});

	it('inserts at the cursor without touching surrounding text', () => {
		const editor = new FakeEditor('Today is . Done.', 9);
		insertAtCursor(editor, currentEthiopianDateText(DEFAULT_SETTINGS, now));
		expect(editor.doc).toBe('Today is Meskerem 8, 2019. Done.');
		expect(editor.from).toBe(25);
	});

	it('replaces only the selected text', () => {
		const editor = new FakeEditor('Time: XX:XX!', 6, 11);
		insertAtCursor(editor, currentTimeText(DEFAULT_SETTINGS, now));
		expect(editor.doc).toBe('Time: 08:35 afternoon!');
	});
});

describe('normalizeSettings', () => {
	it('returns defaults for missing or corrupt data', () => {
		expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		// Keys from older versions (e.g. removed holiday settings) are dropped.
		expect(normalizeSettings({ showHolidays: true, holidayFilter: 'all' })).toEqual(DEFAULT_SETTINGS);
		expect(normalizeSettings({ language: 'klingon', weekStart: 9, showGregorian: 'yes', customDateFormat: '' })).toEqual(
			DEFAULT_SETTINGS,
		);
	});

	it('keeps valid stored values', () => {
		const s = normalizeSettings({ language: 'amharic', useGeezNumerals: true, weekStart: 0, showGregorian: false });
		expect(s).toMatchObject({ language: 'amharic', useGeezNumerals: true, weekStart: 0, showGregorian: false });
	});

	it('migrates the old Ge’ez language to Amharic with Ge’ez numerals', () => {
		expect(normalizeSettings({ language: 'geez' })).toMatchObject({ language: 'amharic', useGeezNumerals: true });
	});
});
