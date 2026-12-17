/// <reference types="node" />

import { defineConfig, devices } from '@playwright/test';

try {
	process.loadEnvFile();
} catch (err) {
	if (!(err instanceof Error && 'code' in err && err.code === 'ENOENT')) {
		throw err;
	}
}

/** Use process.env.PORT by default and fallback to port 3000. */
const PORT = process.env.PORT || 3000;

/** Set webServer.url and use.baseURL with the location of the web server respecting the correct port. */
const baseURL = process.env.BASE_URL ?? `http://localhost:${PORT}`;

/** @see https://playwright.dev/docs/test-configuration */
export default defineConfig({
	/** Fail the build on CI if you accidentally left test.only in the source code. */
	forbidOnly: Boolean(process.env.CI),

	/** Run tests in files in parallel. */
	fullyParallel: true,

	/** Configure projects for major browsers. */
	projects: [
		/** Desktop browsers. */
		{
			name: 'Desktop Chrome',
			use: {
				...devices['Desktop Chrome'],
			},
		},
		{
			name: 'Desktop Firefox',
			use: {
				...devices['Desktop Firefox'],
			},
		},
		{
			name: 'Desktop Safari',
			use: {
				...devices['Desktop Safari'],
			},
		},

		/** Mobile browsers. */
		{
			name: 'Mobile Chrome',
			use: {
				...devices['Pixel 5'],
			},
		},
		{
			name: 'Mobile Safari',
			use: {
				...devices['iPhone 12'],
			},
		},
	],

	/**
	 * Reporter to use.
	 *
	 * @see https://playwright.dev/docs/test-reporters
	 * Use list for console output (non-blocking) and html for report file generation
	 */
	reporter: [['list'], ['html', { open: 'never' }]],

	/** Retry on CI only. */
	retries: process.env.CI ? 2 : 0,
	testDir: './e2e',

	/**
	 * Shared settings for all the projects below.
	 *
	 * @see https://playwright.dev/docs/api/class-testoptions.
	 */
	use: {
		/** Base URL to use in actions like `await page.goto('/')`. */
		baseURL,

		/**
		 * Collect trace when retrying the failed test.
		 *
		 * @see https://playwright.dev/docs/trace-viewer
		 */
		trace: 'on-first-retry',
	},

	/**
	 * Run your local dev server before starting the tests
	 *
	 * Logic:
	 *
	 * - If BASE_URL is set: Use external server (e.g., staging/production)
	 * - If SKIP_WEB_SERVER is set: Don't start server (manual control)
	 * - On CI: Build the web app and serve the production build
	 * - Otherwise: Start dev server automatically
	 */
	webServer: (() => {
		// Use external server if BASE_URL is provided
		if (process.env.BASE_URL) {
			return;
		}

		// Skip server startup if SKIP_WEB_SERVER is set
		if (process.env.SKIP_WEB_SERVER) {
			return;
		}

		// CI tests the built Worker, which is what ships. The build is a Turbo
		// cache hit when the workflow has already built the app.
		if (process.env.CI) {
			return {
				command: `pnpm -w build:web && pnpm --filter @glfonline/web start --port ${PORT}`,
				reuseExistingServer: false,
				url: baseURL,
				/** Leaves room for an uncached build. */
				timeout: 180_000,
			};
		}

		// Start dev server automatically
		return {
			command: 'pnpm -w dev:web',
			reuseExistingServer: !process.env.CI,
			url: baseURL,
			/** Default (60s) isn't enough to boot the dev server on a cold CI runner; give it more headroom. */
			timeout: 180_000,
		};
	})(),

	/**
	 * Opt out of parallel tests on CI.
	 *
	 * Explicitly set the number of workers Playwright should use. 3 for macos-latest on public GitHub repos.
	 */
	workers: process.env.CI ? 3 : undefined,
});
