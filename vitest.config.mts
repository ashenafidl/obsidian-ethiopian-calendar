import { defineConfig } from 'vitest/config';

export default defineConfig({
	// `obsidian` has no runtime entry outside the app; tests get a small stand-in.
	resolve: { alias: { obsidian: new URL('./tests/mocks/obsidian.ts', import.meta.url).pathname } },
});
