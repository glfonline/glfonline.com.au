import * as z from 'zod';
import { SHOPIFY_ADMIN_API_URL } from '../../lib/constants';

/** Customer tag that marks every signup from the website form. */
export const NEWSLETTER_TAG = 'Newsletter signup';

/** Gender options from the signup form, saved as customer tags so Gordon can segment on them. */
const GENDER_TAGS = new Set(['Ladies', 'Mens']);

export type NewsletterSubscriber = {
	email: string;
	firstName: string;
	lastName: string;
	gender: string;
};

export type SubscribeFailure = {
	message: string;
	details?: Record<string, unknown>;
};

export type SubscribeResult = { ok: true } | ({ ok: false } & SubscribeFailure);

const FIND_CUSTOMER = /* GraphQL */ `
	query NewsletterCustomer($query: String!) {
		customers(first: 1, query: $query) {
			nodes {
				id
				emailMarketingConsent {
					marketingState
				}
			}
		}
	}
`;

const CREATE_CUSTOMER = /* GraphQL */ `
	mutation NewsletterCustomerCreate($input: CustomerInput!) {
		customerCreate(input: $input) {
			userErrors {
				field
			}
		}
	}
`;

const SUBSCRIBE_CUSTOMER = /* GraphQL */ `
	mutation NewsletterCustomerSubscribe($input: CustomerEmailMarketingConsentUpdateInput!) {
		customerEmailMarketingConsentUpdate(input: $input) {
			userErrors {
				field
			}
		}
	}
`;

const ADD_TAGS = /* GraphQL */ `
	mutation NewsletterCustomerTag($id: ID!, $tags: [String!]!) {
		tagsAdd(id: $id, tags: $tags) {
			userErrors {
				field
			}
		}
	}
`;

const SUBSCRIBED_CONSENT = {
	marketingOptInLevel: 'SINGLE_OPT_IN',
	marketingState: 'SUBSCRIBED',
} as const;

const userErrorsSchema = z.array(z.object({ field: z.array(z.string()).nullish() }));

type UserErrors = z.infer<typeof userErrorsSchema>;

const findCustomerSchema = z.object({
	customers: z.object({
		nodes: z.array(
			z.object({
				id: z.string(),
				emailMarketingConsent: z.object({ marketingState: z.string() }).nullable(),
			}),
		),
	}),
});

const customerCreateSchema = z.object({ customerCreate: z.object({ userErrors: userErrorsSchema }) });

const consentUpdateSchema = z.object({
	customerEmailMarketingConsentUpdate: z.object({ userErrors: userErrorsSchema }),
});

const tagsAddSchema = z.object({ tagsAdd: z.object({ userErrors: userErrorsSchema }) });

const graphqlResponseSchema = z.object({
	data: z.unknown().optional(),
	errors: z.array(z.object({ extensions: z.object({ code: z.string().optional() }).optional() })).optional(),
});

/**
 * Adds a website signup to Shopify's customer list as an email subscriber, which is what
 * triggers the Shopify Messaging welcome automation. Existing customers keep their names
 * and are only subscribed and tagged.
 */
export async function subscribeToNewsletter(subscriber: NewsletterSubscriber): Promise<SubscribeResult> {
	const accessToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
	if (!accessToken) {
		return { ok: false, message: 'Shopify Admin access token is not configured' };
	}
	const admin = createAdminClient(process.env.SHOPIFY_ADMIN_API_URL ?? SHOPIFY_ADMIN_API_URL, accessToken);
	const tags = [NEWSLETTER_TAG, ...(GENDER_TAGS.has(subscriber.gender) ? [subscriber.gender] : [])];

	const found = await admin('find customer', FIND_CUSTOMER, findCustomerSchema, {
		query: `email:${searchValue(subscriber.email)}`,
	});
	if (!found.ok) {
		return found;
	}

	const customer = found.data.customers.nodes[0];
	if (!customer) {
		const created = await admin('create customer', CREATE_CUSTOMER, customerCreateSchema, {
			input: {
				email: subscriber.email,
				emailMarketingConsent: SUBSCRIBED_CONSENT,
				firstName: subscriber.firstName,
				lastName: subscriber.lastName,
				tags,
			},
		});
		return created.ok ? checkUserErrors('create customer', created.data.customerCreate.userErrors) : created;
	}

	if (customer.emailMarketingConsent?.marketingState !== 'SUBSCRIBED') {
		const subscribed = await admin('subscribe customer', SUBSCRIBE_CUSTOMER, consentUpdateSchema, {
			input: { customerId: customer.id, emailMarketingConsent: SUBSCRIBED_CONSENT },
		});
		const result = subscribed.ok
			? checkUserErrors('subscribe customer', subscribed.data.customerEmailMarketingConsentUpdate.userErrors)
			: subscribed;
		if (!result.ok) {
			return result;
		}
	}

	const tagged = await admin('tag customer', ADD_TAGS, tagsAddSchema, {
		id: customer.id,
		tags,
	});
	return tagged.ok ? checkUserErrors('tag customer', tagged.data.tagsAdd.userErrors) : tagged;
}

type AdminResult<TData> = { ok: true; data: TData } | ({ ok: false } & SubscribeFailure);

function createAdminClient(apiUrl: string, accessToken: string) {
	return async <TSchema extends z.ZodType>(
		step: string,
		query: string,
		dataSchema: TSchema,
		variables: Record<string, unknown>,
	): Promise<AdminResult<z.infer<TSchema>>> => {
		const response = await fetch(apiUrl, {
			body: JSON.stringify({ query, variables }),
			headers: {
				'Content-Type': 'application/json',
				'X-Shopify-Access-Token': accessToken,
			},
			method: 'POST',
		}).catch(() => null);
		if (!response?.ok) {
			return { ok: false, message: `Shopify ${step} request failed`, details: { status: response?.status } };
		}

		const json = graphqlResponseSchema.safeParse(await response.json().catch(() => null));
		if (!json.success) {
			return { ok: false, message: `Shopify ${step} returned an unexpected response` };
		}
		if (json.data.errors?.length) {
			// Only error codes are reported. Messages can echo back the subscriber's email.
			const codes = json.data.errors.map((error) => error.extensions?.code ?? 'unknown');
			return { ok: false, message: `Shopify ${step} returned errors`, details: { codes } };
		}

		const data = dataSchema.safeParse(json.data.data);
		if (!data.success) {
			return { ok: false, message: `Shopify ${step} returned an unexpected response` };
		}
		return { ok: true, data: data.data };
	};
}

function checkUserErrors(step: string, userErrors: UserErrors): SubscribeResult {
	if (userErrors.length === 0) {
		return { ok: true };
	}
	return {
		ok: false,
		message: `Shopify rejected ${step}`,
		details: { fields: userErrors.map((error) => error.field?.join('.') ?? 'unknown') },
	};
}

/** Quotes a value for Shopify's search syntax so it matches as one exact term. */
function searchValue(value: string) {
	return `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}
