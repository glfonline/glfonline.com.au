import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHOPIFY_ADMIN_API_URL } from '../../lib/constants';
import { NEWSLETTER_TAG, subscribeToNewsletter } from './shopify-subscriber';

const subscriber = {
	email: 'newsletter+test@example.com',
	firstName: 'Sam',
	lastName: 'Lee',
	gender: 'Ladies',
};

const subscribed = { marketingOptInLevel: 'SINGLE_OPT_IN', marketingState: 'SUBSCRIBED' };

const fetchMock = vi.fn<typeof fetch>();

function respondWith(data: unknown) {
	fetchMock.mockResolvedValueOnce(Response.json({ data }));
}

function customerFound(marketingState: string) {
	respondWith({
		customers: { nodes: [{ id: 'gid://shopify/Customer/1', emailMarketingConsent: { marketingState } }] },
	});
}

function requestAt(index: number) {
	const [url, init] = fetchMock.mock.calls[index] ?? [];
	return { url, headers: init?.headers, body: JSON.parse(String(init?.body)) };
}

describe('subscribeToNewsletter', () => {
	beforeEach(() => {
		fetchMock.mockReset();
		vi.stubGlobal('fetch', fetchMock);
		vi.stubEnv('SHOPIFY_ADMIN_ACCESS_TOKEN', 'test-admin-token');
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it('creates a new customer subscribed to email marketing', async () => {
		respondWith({ customers: { nodes: [] } });
		respondWith({ customerCreate: { userErrors: [] } });

		expect(await subscribeToNewsletter(subscriber)).toEqual({ ok: true });
		expect(fetchMock).toHaveBeenCalledTimes(2);

		const search = requestAt(0);
		expect(search.url).toBe(SHOPIFY_ADMIN_API_URL);
		expect(search.headers).toMatchObject({ 'X-Shopify-Access-Token': 'test-admin-token' });
		expect(search.body.variables).toEqual({ query: 'email:"newsletter+test@example.com"' });

		expect(requestAt(1).body.variables).toEqual({
			input: {
				email: subscriber.email,
				emailMarketingConsent: subscribed,
				firstName: 'Sam',
				lastName: 'Lee',
				tags: [NEWSLETTER_TAG, 'Ladies'],
			},
		});
	});

	it('subscribes and tags an existing customer without changing their name', async () => {
		customerFound('NOT_SUBSCRIBED');
		respondWith({ customerEmailMarketingConsentUpdate: { userErrors: [] } });
		respondWith({ tagsAdd: { userErrors: [] } });

		expect(await subscribeToNewsletter(subscriber)).toEqual({ ok: true });
		expect(requestAt(1).body.variables).toEqual({
			input: { customerId: 'gid://shopify/Customer/1', emailMarketingConsent: subscribed },
		});
		expect(requestAt(2).body.variables).toEqual({
			id: 'gid://shopify/Customer/1',
			tags: [NEWSLETTER_TAG, 'Ladies'],
		});
	});

	it('only tags a customer who is already subscribed', async () => {
		customerFound('SUBSCRIBED');
		respondWith({ tagsAdd: { userErrors: [] } });

		expect(await subscribeToNewsletter(subscriber)).toEqual({ ok: true });
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(requestAt(1).body.query).toContain('tagsAdd');
	});

	it('skips the gender tag for values the form does not offer', async () => {
		respondWith({ customers: { nodes: [] } });
		respondWith({ customerCreate: { userErrors: [] } });

		await subscribeToNewsletter({ ...subscriber, gender: 'VIP' });
		expect(requestAt(1).body.variables.input.tags).toEqual([NEWSLETTER_TAG]);
	});

	it('escapes quotes in the email search', async () => {
		respondWith({ customers: { nodes: [] } });
		respondWith({ customerCreate: { userErrors: [] } });

		await subscribeToNewsletter({ ...subscriber, email: 'a"b\\c@example.com' });
		expect(requestAt(0).body.variables).toEqual({ query: 'email:"a\\"b\\\\c@example.com"' });
	});

	it('fails without calling Shopify when the access token is missing', async () => {
		vi.stubEnv('SHOPIFY_ADMIN_ACCESS_TOKEN', '');

		expect(await subscribeToNewsletter(subscriber)).toEqual({
			ok: false,
			message: 'Shopify Admin access token is not configured',
		});
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('reports the HTTP status when a request fails', async () => {
		fetchMock.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }));

		expect(await subscribeToNewsletter(subscriber)).toEqual({
			ok: false,
			message: 'Shopify find customer request failed',
			details: { status: 401 },
		});
	});

	it('reports a network failure', async () => {
		fetchMock.mockRejectedValueOnce(new Error('offline'));

		expect(await subscribeToNewsletter(subscriber)).toEqual({
			ok: false,
			message: 'Shopify find customer request failed',
			details: { status: undefined },
		});
	});

	it('reports GraphQL error codes without their messages', async () => {
		fetchMock.mockResolvedValueOnce(
			Response.json({
				errors: [{ message: `Access denied for ${subscriber.email}`, extensions: { code: 'ACCESS_DENIED' } }],
			}),
		);

		expect(await subscribeToNewsletter(subscriber)).toEqual({
			ok: false,
			message: 'Shopify find customer returned errors',
			details: { codes: ['ACCESS_DENIED'] },
		});
	});

	it('reports which fields Shopify rejected', async () => {
		respondWith({ customers: { nodes: [] } });
		respondWith({ customerCreate: { userErrors: [{ field: ['input', 'email'] }] } });

		expect(await subscribeToNewsletter(subscriber)).toEqual({
			ok: false,
			message: 'Shopify rejected create customer',
			details: { fields: ['input.email'] },
		});
	});

	it.each([
		['a non-JSON body', new Response('<html>Bad gateway</html>')],
		['missing data', Response.json({})],
		['data in an unexpected shape', Response.json({ data: { customers: null } })],
	])('reports %s as an unexpected response', async (_name, response) => {
		fetchMock.mockResolvedValueOnce(response);

		expect(await subscribeToNewsletter(subscriber)).toEqual({
			ok: false,
			message: 'Shopify find customer returned an unexpected response',
		});
	});
});
