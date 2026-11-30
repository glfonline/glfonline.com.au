import { defineCliConfig } from 'sanity/cli';

export default defineCliConfig({
	api: {
		dataset: 'production',
		projectId: 'zah69run',
	},
	deployment: {
		appId: '1e7ab400e91bbedc2f793807',
	},
	typegen: {
		generates: '../../packages/sanity-client/src/sanity.types.ts',
		path: '../../packages/sanity-client/src/queries.ts',
		schema: '.cache/sanity.schema.json',
	},
});
