import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';
import { globalIgnores, defineConfig } from 'eslint/config';

export default defineConfig(
	globalIgnores([
		'node_modules',
		'dist',
		'esbuild.config.mjs',
		'version-bump.mjs',
		'versions.json',
		'main.js',
		'package.json',
		'package-lock.json',
		'tsconfig.json',
	]),
	{
		languageOptions: {
			globals: {
				...globals.browser,
			},
			parserOptions: {
				projectService: {
					allowDefaultProject: ['eslint.config.mts', 'vitest.config.mts', 'manifest.json'],
				},
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.json'],
			},
		},
	},
	...obsidianmd.configs.recommended,
	{
		rules: {
			'obsidianmd/ui/sentence-case': [
				'warn',
				{
					// Proper nouns that must stay capitalized in UI text.
					brands: ['Ethiopian', 'Gregorian', 'Amharic', 'Ge’ez', 'Kenat'],
					// Date/time format strings and token lists are not prose.
					ignoreRegex: ['^Tokens: ', '^[YMDdHhmsAa:/ -]+$'],
				},
			],
		},
	},
	{
		// The test stand-in for `obsidian` must re-export the real moment, which Obsidian bundles at runtime.
		files: ['tests/mocks/obsidian.ts'],
		rules: { '@typescript-eslint/no-restricted-imports': 'off' },
	},
);
