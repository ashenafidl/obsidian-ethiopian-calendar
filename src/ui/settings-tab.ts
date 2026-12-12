import { type App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import type EthiopianCalendarPlugin from '../main';
import {
	CUSTOM_PRESET,
	DATE_PRESETS,
	DEFAULT_SETTINGS,
	type EthiopianCalendarSettings,
	normalizeSettings,
} from '../settings';
import { currentEthiopianDateText } from '../commands/insert';
import { formatEthiopianDate } from '../utils/date-format';

/** Fixed example day (Monday, Meskerem 8, 2019) for the date preset labels. */
const EXAMPLE_DATE = { year: 2019, month: 1, day: 8 };

function presetLabel(format: string, s: EthiopianCalendarSettings): string {
	return formatEthiopianDate(EXAMPLE_DATE, format, s.language, s.useGeezNumerals);
}

/** Marks the custom date format row so its input can be found in `input` events. */
const CUSTOM_DATE_FIELD = 'custom-date-format';

const WEEKDAY_OPTIONS: Record<string, string> = {
	'0': 'Sunday',
	'1': 'Monday',
	'2': 'Tuesday',
	'3': 'Wednesday',
	'4': 'Thursday',
	'5': 'Friday',
	'6': 'Saturday',
};

const requireFormat = (value: string): string | void => {
	if (value.trim() === '') return 'Enter a format.';
};

/**
 * Declarative settings tab (Obsidian 1.13+), so every setting is indexed by
 * Obsidian's settings search.
 */
export class EthiopianCalendarSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: EthiopianCalendarPlugin,
	) {
		super(app, plugin);
		// Text controls only save when committed; preview the custom format as it is typed.
		plugin.registerDomEvent(this.containerEl, 'input', (evt) => {
			const input = evt.target;
			if (!(input instanceof HTMLInputElement)) return;
			const row = input.closest('.setting-item');
			if (!row?.querySelector(`[data-ethcal-field="${CUSTOM_DATE_FIELD}"]`)) return;
			if (input.value.trim() !== '') this.refreshPreviews({ ...this.plugin.settings, customDateFormat: input.value });
		});
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const settings = () => this.plugin.settings;

		const presetOptions: Record<string, string> = {};
		for (const format of DATE_PRESETS) presetOptions[format] = presetLabel(format, settings());
		presetOptions[CUSTOM_PRESET] = 'Custom';

		const items: SettingDefinitionItem[] = [
			{
				name: 'Language',
				desc: 'Language for Ethiopian month and weekday names.',
				aliases: ['Amharic', 'English', 'month names', 'አማርኛ'],
				control: {
					type: 'dropdown',
					key: 'language',
					defaultValue: DEFAULT_SETTINGS.language,
					options: { english: 'English', amharic: 'Amharic (አማርኛ)' },
				},
			},
			{
				name: 'Use Ge’ez numerals',
				desc: 'Show years, months, days and times in Ge’ez numerals (፳፻፲፱) instead of Arabic numerals. Padded tokens such as DD and HH stay Arabic.',
				aliases: ['Geez', 'Ethiopic numbers', 'ግዕዝ'],
				control: { type: 'toggle', key: 'useGeezNumerals', defaultValue: DEFAULT_SETTINGS.useGeezNumerals },
			},
			{
				type: 'group',
				heading: 'Inserting',
				items: [
					{
						name: 'Date format',
						desc: createFragment((f) => {
							f.appendText('Format used by the insert date command and {{ethiopianDate}}. ');
							f.createSpan({ cls: 'ethcal-setting-preview', attr: { 'data-ethcal-preview': 'date' } });
						}),
						aliases: ['Ethiopian date', 'insert date', 'template'],
						control: {
							type: 'dropdown',
							key: 'datePreset',
							defaultValue: DEFAULT_SETTINGS.datePreset,
							options: presetOptions,
						},
					},
					{
						name: 'Custom date format',
						desc: createFragment((f) => {
							f.createSpan({
								text: 'Tokens: YYYY, YY, MMMM, MM, M, DD, D, dddd, ddd. Wrap literal text in [brackets].',
								attr: { 'data-ethcal-field': CUSTOM_DATE_FIELD },
							});
						}),
						visible: () => settings().datePreset === CUSTOM_PRESET,
						control: {
							type: 'text',
							key: 'customDateFormat',
							defaultValue: DEFAULT_SETTINGS.customDateFormat,
							placeholder: 'YYYY-MM-DD',
							validate: requireFormat,
						},
					},
				],
			},
			{
				type: 'group',
				heading: 'Calendar view',
				items: [
					{
						name: 'First day of the week',
						aliases: ['week start'],
						control: {
							type: 'dropdown',
							key: 'weekStart',
							defaultValue: String(DEFAULT_SETTINGS.weekStart),
							options: WEEKDAY_OPTIONS,
						},
					},
					{
						name: 'Show Gregorian dates',
						desc: 'Show the Gregorian day under each Ethiopian day in the calendar.',
						aliases: ['Gregorian', 'western calendar'],
						control: { type: 'toggle', key: 'showGregorian', defaultValue: DEFAULT_SETTINGS.showGregorian },
					},
					{
						name: 'Open daily notes',
						desc: 'Selecting a day opens its daily note, creating it from your daily notes folder, format and template if needed. Ethiopian template variables are filled in for that day.',
						aliases: ['daily note', 'journal', 'periodic notes'],
						control: { type: 'toggle', key: 'openDailyNotes', defaultValue: DEFAULT_SETTINGS.openDailyNotes },
					},
				],
			},
		];
		// Fill in the preview spans while they are still in the fragments.
		for (const item of items) this.refreshPreviews(this.plugin.settings, collectFragments(item));
		return items;
	}

	getControlValue(key: string): unknown {
		const value: unknown = (this.plugin.settings as unknown as Record<string, unknown>)[key];
		// Dropdown options are strings; weekStart is stored as a number.
		return key === 'weekStart' ? String(value) : value;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: key === 'weekStart' ? Number(value) : value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
		this.refreshPreviews();
		// Re-evaluate `visible` predicates (custom format fields).
		this.refreshDomState();
	}

	/**
	 * Updates the previews and date preset labels. Looks the elements up each time
	 * rather than keeping references, since Obsidian may render the rows more than once.
	 */
	private refreshPreviews(
		settings: EthiopianCalendarSettings = this.plugin.settings,
		roots: ParentNode[] = [this.containerEl],
	): void {
		for (const root of roots) {
			root.querySelectorAll<HTMLElement>('[data-ethcal-preview="date"]').forEach((el) => {
				try {
					el.setText(`Preview: ${currentEthiopianDateText(settings)}`);
				} catch {
					el.setText('Preview unavailable: invalid format.');
				}
			});
		}

		for (const option of Array.from(this.containerEl.querySelectorAll<HTMLOptionElement>('select option'))) {
			if (DATE_PRESETS.includes(option.value)) option.setText(presetLabel(option.value, settings));
		}
	}
}

/** The description fragments of a definition item and its children. */
function collectFragments(item: SettingDefinitionItem): DocumentFragment[] {
	const out: DocumentFragment[] = [];
	if ('desc' in item && item.desc instanceof DocumentFragment) out.push(item.desc);
	if ('items' in item && Array.isArray(item.items)) for (const child of item.items) out.push(...collectFragments(child));
	return out;
}
