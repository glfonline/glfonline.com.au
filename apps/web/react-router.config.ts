import type { Config } from '@react-router/dev/config';
import { sentryOnBuildEnd } from '@sentry/react-router';

// Emit shared content routes as static HTML and data files.
// Do not list query-string-driven/paginated routes here: prerendering bakes in a single
// loader result that the CDN then serves for every query string (e.g. `/blog?after=5`).
const STATIC_PRERENDER_PATHS = ['/contact', '/robots.txt'];

async function getBlogSlugs() {
	const { BLOG_SLUGS_QUERY, sanityClient } = await import('@glfonline/sanity-client');
	const posts = await sanityClient.fetch(BLOG_SLUGS_QUERY);
	return posts.flatMap(({ slug }) => (slug ? [slug] : []));
}

export default {
	ssr: true,
	// Behaviours that were `future.v8_*` flags in v7 are defaults in v8.
	// `v8_splitRouteModules` graduated to this top-level option.
	splitRouteModules: true,
	async prerender() {
		const blogSlugs = await getBlogSlugs();
		return [...STATIC_PRERENDER_PATHS, ...blogSlugs.map((slug) => `/blog/${slug}`)];
	},
	buildEnd: async ({ buildManifest, reactRouterConfig, viteConfig }) => {
		// `sentryConfig` is injected by the plugin `vite.config.ts` only registers
		// when `SENTRY_AUTH_TOKEN` is set. Checking for it rather than re-reading
		// the env var keeps the two in step: Wrangler loads `.env` into
		// `process.env` partway through the build, so the env var can flip to
		// truthy after the Vite config has already been resolved.
		if ('sentryConfig' in viteConfig) {
			await sentryOnBuildEnd({
				viteConfig,
				reactRouterConfig,
				buildManifest,
			});
		}
	},
} satisfies Config;
