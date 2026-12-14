import type { CodegenConfig } from '@graphql-codegen/cli';
import { SHOPIFY_API_VERSION } from './src/version';

const config: CodegenConfig = {
	schema: {
		[`https://golfladiesfirst.myshopify.com/api/${SHOPIFY_API_VERSION}/graphql.json`]: {
			headers: {
				'X-Shopify-Storefront-Access-Token': '2288cabae0640a8f47933d6ed4116607',
			},
		},
	},
	generates: {
		'./schema.graphql': {
			plugins: ['schema-ast'],
		},
	},
};

export default config;
