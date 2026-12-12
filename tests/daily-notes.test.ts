import type { App, WorkspaceLeaf } from 'obsidian';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Notice } from './mocks/obsidian';

const lib = vi.hoisted(() => {
	class DailyNotesFolderMissingError extends Error {}
	return {
		DailyNotesFolderMissingError,
		appHasDailyNotesPluginLoaded: vi.fn(),
		createDailyNote: vi.fn(),
		getAllDailyNotes: vi.fn(),
		getDailyNote: vi.fn(),
	};
});
vi.mock('obsidian-daily-notes-interface', () => lib);

import { dailyNoteLookup, openDailyNote } from '../src/daily-notes';
import { DEFAULT_SETTINGS } from '../src/settings';

// Meskerem 8, 2019 = 2026-09-18.
const DAY = { year: 2019, month: 1, day: 8 };

interface FakeFile {
	path: string;
	content: string;
}

function makeApp() {
	const leaves = { first: { openFile: vi.fn() }, tab: { openFile: vi.fn() } };
	const process = vi.fn(async (file: FakeFile, fn: (text: string) => string) => {
		file.content = fn(file.content);
	});
	const getLeaf = vi.fn((type: unknown) => (type === 'tab' ? leaves.tab : leaves.first));
	// Minimal fake of the parts of App that daily-notes.ts touches.
	const app = { vault: { process }, workspace: { getLeaf } } as unknown as App;
	return { app, leaves, process, getLeaf };
}

beforeEach(() => {
	vi.resetAllMocks();
	Notice.messages = [];
});

describe('dailyNoteLookup', () => {
	it('returns false for every day when the daily notes plugin is not loaded', () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(false);
		expect(dailyNoteLookup()(DAY)).toBe(false);
		expect(lib.getAllDailyNotes).not.toHaveBeenCalled();
	});

	it('returns false when the daily notes folder is missing', () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockImplementation(() => {
			throw new lib.DailyNotesFolderMissingError();
		});
		expect(dailyNoteLookup()(DAY)).toBe(false);
	});

	it('returns true for the day getDailyNote resolves', () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		lib.getDailyNote.mockReturnValue({ path: 'x.md' });
		expect(dailyNoteLookup()(DAY)).toBe(true);
		const date = lib.getDailyNote.mock.calls[0]?.[0] as { format(f: string): string };
		expect(date.format('YYYY-MM-DD')).toBe('2026-09-18');
	});
});

describe('openDailyNote', () => {
	it('shows a notice and creates nothing when the plugin is not loaded', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(false);
		const { app, getLeaf } = makeApp();
		await openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		expect(Notice.messages).toEqual(['Enable the daily notes core plugin to open daily notes from the calendar.']);
		expect(lib.createDailyNote).not.toHaveBeenCalled();
		expect(getLeaf).not.toHaveBeenCalled();
	});

	it('opens an existing note without creating or processing it', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		const file = { path: 'daily.md', content: 'hi' };
		lib.getDailyNote.mockReturnValue(file);
		const { app, leaves, process } = makeApp();
		await openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		expect(lib.createDailyNote).not.toHaveBeenCalled();
		expect(process).not.toHaveBeenCalled();
		expect(leaves.first.openFile).toHaveBeenCalledWith(file, { active: true });
	});

	it('creates a missing note and resolves its Ethiopian placeholders', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		lib.getDailyNote.mockReturnValue(null);
		const file = { path: 'daily.md', content: '# {{ethiopianDate}}' };
		lib.createDailyNote.mockResolvedValue(file);
		const { app, leaves } = makeApp();
		await openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		expect(lib.createDailyNote).toHaveBeenCalledTimes(1);
		expect(file.content).toBe('# Meskerem 8, 2019');
		expect(leaves.first.openFile).toHaveBeenCalledWith(file, { active: true });
	});

	it('creates the note once when opened twice concurrently', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		lib.getDailyNote.mockReturnValue(null);
		const file = { path: 'daily.md', content: '# {{ethiopianDate}}' };
		let resolveCreate!: (f: FakeFile) => void;
		lib.createDailyNote.mockReturnValue(
			new Promise<FakeFile>((resolve) => {
				resolveCreate = resolve;
			}),
		);
		const { app, leaves, process } = makeApp();
		const first = openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		const second = openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		resolveCreate(file);
		await Promise.all([first, second]);
		expect(lib.createDailyNote).toHaveBeenCalledTimes(1);
		expect(process).toHaveBeenCalledTimes(1);
		expect(leaves.first.openFile).toHaveBeenCalledTimes(2);
		expect(leaves.first.openFile).toHaveBeenNthCalledWith(1, file, { active: true });
		expect(leaves.first.openFile).toHaveBeenNthCalledWith(2, file, { active: true });
	});

	it('does not reuse a settled creation for a later open of the same day', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		lib.getDailyNote.mockReturnValue(null);
		const file = { path: 'daily.md', content: '' };
		lib.createDailyNote.mockResolvedValue(file);
		const { app, leaves } = makeApp();
		await openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		lib.getDailyNote.mockReturnValue(file);
		await openDailyNote(app, DAY, DEFAULT_SETTINGS, false);
		expect(lib.createDailyNote).toHaveBeenCalledTimes(1);
		expect(leaves.first.openFile).toHaveBeenCalledTimes(2);
	});

	it('opens nothing and does not throw when creation yields no file', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		lib.getDailyNote.mockReturnValue(null);
		lib.createDailyNote.mockResolvedValue(undefined);
		const { app, leaves, getLeaf } = makeApp();
		await expect(openDailyNote(app, DAY, DEFAULT_SETTINGS, false)).resolves.toBeUndefined();
		expect(getLeaf).not.toHaveBeenCalled();
		expect(leaves.first.openFile).not.toHaveBeenCalled();
		expect(leaves.tab.openFile).not.toHaveBeenCalled();
	});

	it('opens in a new tab instead of navigating the calendar leaf away', async () => {
		lib.appHasDailyNotesPluginLoaded.mockReturnValue(true);
		lib.getAllDailyNotes.mockReturnValue({});
		const file = { path: 'daily.md', content: '' };
		lib.getDailyNote.mockReturnValue(file);
		const { app, leaves } = makeApp();
		await openDailyNote(app, DAY, DEFAULT_SETTINGS, false, leaves.first as unknown as WorkspaceLeaf);
		expect(leaves.first.openFile).not.toHaveBeenCalled();
		expect(leaves.tab.openFile).toHaveBeenCalledWith(file, { active: true });
	});
});
