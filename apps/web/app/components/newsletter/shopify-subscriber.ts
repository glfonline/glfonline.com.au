const DEFAULT_ADMIN_API_URL = 'https://golfladiesfirst.myshopify.com/admin/api/2026-10/graphql.json';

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

type UserErrors = Array<{ field?: string[] | null }>;

type FindCustomerData = {
	customers: {
		nodes: Array<{ id: string; emailMarketingConsent: { marketingState: string } | null }>;
	};
};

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
	const admin = createAdminClient(process.env.SHOPIFY_ADMIN_API_URL ?? DEFAULT_ADMIN_API_URL, accessToken);
	const tags = [NEWSLETTER_TAG, ...(GENDER_TAGS.has(subscriber.gender) ? [subscriber.gender] : [])];

	const found = await admin<FindCustomerData>('find customer', FIND_CUSTOMER, {
		query: `email:${searchValue(subscriber.email)}`,
	});
	if (!found.ok) {
		return found;
	}

	const customer = found.data.customers.nodes[0];
	if (!customer) {
		const created = await admin<{ customerCreate: { userErrors: UserErrors } }>('create customer', CREATE_CUSTOMER, {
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
		const subscribed = await admin<{ customerEmailMarketingConsentUpdate: { userErrors: UserErrors } }>(
			'subscribe customer',
			SUBSCRIBE_CUSTOMER,
			{ input: { customerId: customer.id, emailMarketingConsent: SUBSCRIBED_CONSENT } },
		);
		const result = subscribed.ok
			? checkUserErrors('subscribe customer', subscribed.data.customerEmailMarketingConsentUpdate.userErrors)
			: subscribed;
		if (!result.ok) {
			return result;
		}
	}

	const tagged = await admin<{ tagsAdd: { userErrors: UserErrors } }>('tag customer', ADD_TAGS, {
		id: customer.id,
		tags,
	});
	return tagged.ok ? checkUserErrors('tag customer', tagged.data.tagsAdd.userErrors) : tagged;
}

type AdminResult<TData> = { ok: true; data: TData } | ({ ok: false } & SubscribeFailure);

function createAdminClient(apiUrl: string, accessToken: string) {
	return async <TData>(
		step: string,
		query: string,
		variables: Record<string, unknown>,
	): Promise<AdminResult<TData>> => {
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

		const json = (await response.json().catch(() => null)) as {
			data?: TData;
			errors?: Array<{ extensions?: { code?: string } }>;
		} | null;
		if (json?.errors?.length || !json?.data) {
			// Only error codes are reported. Messages can echo back the subscriber's email.
			const codes = json?.errors?.map((error) => error.extensions?.code ?? 'unknown');
			return { ok: false, message: `Shopify ${step} returned errors`, details: { codes } };
		}
		return { ok: true, data: json.data };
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
