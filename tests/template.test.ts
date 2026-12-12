import { describe, expect, it } from 'vitest';
import { type TemplateContext, resolveTemplate, scanTemplate } from '../src/utils/template';

// Meskerem 8, 2019 at 14:35 local time.
const ctx: TemplateContext = {
	now: new Date(2026, 8, 18, 14, 35),
	language: 'english',
	geezNumerals: false,
	defaultDateFormat: 'MMMM D, YYYY',
	defaultTimeFormat: 'HH:mm',
};

describe('resolveTemplate', () => {
	it('resolves the documented variables', () => {
		expect(resolveTemplate('{{ethiopianDate}}', ctx)).toBe('Meskerem 8, 2019');
		expect(resolveTemplate('{{ethiopianDate:YYYY-MM-DD}}', ctx)).toBe('2019-01-08');
		expect(resolveTemplate('{{ethiopianTime}}', ctx)).toBe('14:35');
		expect(resolveTemplate('{{ethiopianTime:HH:mm}}', ctx)).toBe('14:35');
		expect(resolveTemplate('{{ethiopianTime:h:mm A}}', ctx)).toBe('8:35 afternoon');
	});

	it('uses the configured defaults and language', () => {
		const am = { ...ctx, language: 'amharic' as const, defaultTimeFormat: 'h:mm a' };
		expect(resolveTemplate('{{ethiopianDate}} {{ethiopianTime}}', am)).toBe('መስከረም 8, 2019 8:35 ከሰዓት');
	});

	it('replaces every occurrence and keeps surrounding text', () => {
		const text = '# {{ethiopianDate}}\nCreated {{ethiopianDate:D/M/YYYY}} at {{ethiopianTime}}.';
		expect(resolveTemplate(text, ctx)).toBe('# Meskerem 8, 2019\nCreated 8/1/2019 at 14:35.');
	});

	it('tolerates whitespace inside braces', () => {
		expect(resolveTemplate('{{ ethiopianDate }}', ctx)).toBe('Meskerem 8, 2019');
	});

	it('falls back to the default format for an empty suffix', () => {
		expect(resolveTemplate('{{ethiopianDate:}}', ctx)).toBe('Meskerem 8, 2019');
	});

	it('ignores whitespace around the format', () => {
		expect(resolveTemplate('{{ ethiopianDate:YYYY }}', ctx)).toBe('2019');
		expect(resolveTemplate('{{ethiopianDate: YYYY-MM-DD }}', ctx)).toBe('2019-01-08');
		expect(resolveTemplate('{{ethiopianDate:   }}', ctx)).toBe('Meskerem 8, 2019');
	});

	it('leaves other and unknown variables unchanged', () => {
		const text = '{{date}} {{title}} {{ethiopianDat}} {ethiopianDate}';
		expect(resolveTemplate(text, ctx)).toBe(text);
	});
});

describe('scanTemplate', () => {
	it('reports offsets for each replacement', () => {
		const text = 'a {{ethiopianTime}} b';
		const { replacements } = scanTemplate(text, ctx);
		expect(replacements).toEqual([{ from: 2, to: 19, value: '14:35' }]);
		expect(text.slice(2, 19)).toBe('{{ethiopianTime}}');
	});

	it('reports unsupported ethiopian* variables but ignores foreign ones', () => {
		const { unknown, replacements } = scanTemplate('{{ethiopianYear}} {{date:YYYY}} {{ethiopianDate}}', ctx);
		expect(unknown).toEqual(['{{ethiopianYear}}']);
		expect(replacements).toHaveLength(1);
	});
});

describe('date offsets', () => {
	it('shifts by days, weeks, months and years', () => {
		expect(resolveTemplate('{{ethiopianDate+1d}}', ctx)).toBe('Meskerem 9, 2019');
		expect(resolveTemplate('{{ethiopianDate+1w}}', ctx)).toBe('Meskerem 15, 2019');
		expect(resolveTemplate('{{ethiopianDate+1m:MMMM}}', ctx)).toBe('Tikimt');
		expect(resolveTemplate('{{ethiopianDate+1y:YYYY}}', ctx)).toBe('2020');
	});

	it('counts backwards across Pagume', () => {
		expect(resolveTemplate('{{ethiopianDate-8d:YYYY-MM-DD}}', ctx)).toBe('2018-13-05');
	});

	it('keeps whitespace tolerance', () => {
		expect(resolveTemplate('{{ ethiopianDate+1d:YYYY }}', ctx)).toBe('2019');
	});

	it('reports offsets on ethiopianTime as unknown', () => {
		expect(scanTemplate('{{ethiopianTime+1d}}', ctx).unknown).toEqual(['{{ethiopianTime+1d}}']);
	});

	it('reports from/to of the whole placeholder', () => {
		const text = 'a {{ethiopianDate+1d:YYYY}} b';
		const { replacements } = scanTemplate(text, ctx);
		expect(replacements).toEqual([{ from: 2, to: 27, value: '2019' }]);
		expect(text.slice(2, 27)).toBe('{{ethiopianDate+1d:YYYY}}');
	});
});
