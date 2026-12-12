import { type App, Notice, type PaneType, type TFile, type WorkspaceLeaf, moment } from 'obsidian';
import {
	DailyNotesFolderMissingError,
	appHasDailyNotesPluginLoaded,
	createDailyNote,
	getAllDailyNotes,
	getDailyNote,
} from 'obsidian-daily-notes-interface';
import { templateContext } from './commands/insert';
import type { EthiopianCalendarSettings } from './settings';
import { type SimpleDate, dateForEthiopianDay, toGregorian } from './utils/date-format';
import { resolveTemplate, scanTemplate } from './utils/template';

type Moment = moment.Moment;

const createMoment = moment as unknown as (
	config: moment.MomentInput,
) => moment.Moment;

function momentFor(eth: SimpleDate): Moment {
	const g = toGregorian(eth);

	return createMoment({
		year: g.year,
		month: g.month - 1,
		day: g.day,
	});
}

function findDailyNote(date: Moment): TFile | null {
	try {
		return getDailyNote(date, getAllDailyNotes());
	} catch (e) {
		// No daily notes folder yet: nothing exists, createDailyNote will make the folder.
		if (e instanceof DailyNotesFolderMissingError) return null;
		throw e;
	}
}

/**
 * Returns a lookup for whether an Ethiopian day has a daily note. Scans the daily
 * notes folder once, so build one per render rather than per day.
 */
export function dailyNoteLookup(): (eth: SimpleDate) => boolean {
	if (!appHasDailyNotesPluginLoaded()) return () => false;
	let notes: Record<string, TFile>;
	try {
		notes = getAllDailyNotes();
	} catch (e) {
		if (e instanceof DailyNotesFolderMissingError) return () => false;
		throw e;
	}
	return (eth) => getDailyNote(momentFor(eth), notes) !== null;
}

/** Resolves our `{{ethiopian…}}` placeholders in a freshly created note, dated to the note's day. */
async function resolveEthiopianVariables(app: App, file: TFile, eth: SimpleDate, settings: EthiopianCalendarSettings) {
	const ctx = templateContext(settings, dateForEthiopianDay(eth));
	await app.vault.process(file, (text) => {
		const { replacements, unknown } = scanTemplate(text, ctx);
		if (unknown.length > 0) {
			console.warn('[ethiopian-calendar] Unsupported template variables left unchanged:', unknown);
			new Notice(`Unsupported variable left unchanged: ${[...new Set(unknown)].join(', ')}`);
		}
		return replacements.length > 0 ? resolveTemplate(text, ctx) : text;
	});
}

/** Creations in progress, so repeated clicks on a day share one note instead of racing to create it. */
const pendingCreations = new Map<string, Promise<TFile | null>>();

function createOnce(
	app: App,
	eth: SimpleDate,
	settings: EthiopianCalendarSettings,
	date: Moment,
): Promise<TFile | null> {
	const key = date.format('YYYY-MM-DD');
	let pending = pendingCreations.get(key);
	if (!pending) {
		pending = (async () => {
			const file = (await createDailyNote(date)) ?? null;
			if (file) await resolveEthiopianVariables(app, file, eth, settings);
			return file;
		})().finally(() => pendingCreations.delete(key));
		pendingCreations.set(key, pending);
	}
	return pending;
}

/**
 * Opens the daily note for an Ethiopian day, creating it first from the user's
 * Daily notes (or Periodic Notes) folder, format and template if it doesn't exist.
 */
export async function openDailyNote(
	app: App,
	eth: SimpleDate,
	settings: EthiopianCalendarSettings,
	paneType: PaneType | boolean,
	calendarLeaf?: WorkspaceLeaf,
): Promise<void> {
	if (!appHasDailyNotesPluginLoaded()) {
		new Notice('Enable the daily notes core plugin to open daily notes from the calendar.');
		return;
	}
	const date = momentFor(eth);
	let file = findDailyNote(date);
	if (!file) {
		file = await createOnce(app, eth, settings, date);
		if (!file) return; // The library already showed a notice.
	}

	let leaf = app.workspace.getLeaf(paneType);
	// Never navigate the calendar itself away; open beside it instead.
	if (leaf === calendarLeaf) leaf = app.workspace.getLeaf('tab');
	await leaf.openFile(file, { active: true });
}
