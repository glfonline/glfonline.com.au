import type { Storefront } from '@glfonline/shopify-client';
import { captureException } from '@sentry/react-router';
import { RouterContextProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { edgeCacheControlFor } from '../lib/anonymous-cache';
import { CACHE_NONE } from '../lib/cache';
import type { CartItem } from '../lib/cart';
import { getSession } from '../lib/cart';
import { getDiscountNoticeCode } from '../lib/discount-notice';
import { storefrontContext } from '../root';
import { loader } from './discount.$code';

vi.mock('@sentry/react-router', () => ({ captureException: vi.fn() }));

const VARIANT_1 = 'gid://shopify/ProductVariant/1';

const NOTICE_COOKIE_PATTERN = /^discount_notice=.*; Max-Age=60$/;

const requestMock = vi.fn();

function money(amount: number) {
	return { amount, currencyCode: 'AUD' };
}

function cartCreateSuccess(items: Array<CartItem>) {
	return {
		cartCreate: {
			cart: {
				id: 'gid://shopify/Cart/1',
				checkoutUrl: 'https://example.com/checkout',
				lines: {
					edges: items.map(({ variantId, quantity }) => ({
						node: {
							id: `gid://shopify/CartLine/${variantId}`,
							quantity,
							cost: {
								amountPerQuantity: money(40),
								compareAtAmountPerQuantity: null,
								totalAmount: money(40 * quantity),
							},
							discountAllocations: [],
							merchandise: {
								id: variantId,
								availableForSale: true,
								currentlyNotInStock: false,
								image: null,
								price: money(40),
								product: { id: 'gid://shopify/Product/1', handle: 'product', tags: [], title: 'Product' },
								quantityAvailable: 10,
								title: 'Variant',
							},
						},
					})),
				},
				cost: {
					subtotalAmount: money(40),
					totalAmount: money(40),
					totalDutyAmount: null,
					totalTaxAmount: null,
				},
			},
			userErrors: [],
		},
	};
}

/** Builds a `Cookie` header holding an existing session cart. */
async function sessionCookieWith(items: Array<CartItem>, discountCodes: Array<string> = []) {
	const session = await getSession(null);
	session.setCart(items);
	session.setDiscountCodes(discountCodes);
	const setCookie = await session.commitSession();
	return setCookie.split(';')[0] ?? '';
}

async function visit(path: string, init?: { cookie?: string; code?: string }) {
	const url = new URL(path, 'https://www.glfonline.com.au');
	const context = new RouterContextProvider();
	context.set(storefrontContext, { request: requestMock } as Storefront);
	const code = init?.code ?? decodeURIComponent(url.pathname.split('/')[2] ?? '');

	const response = await loader({
		context,
		params: { code },
		pattern: '/discount/:code',
		request: new Request(url, { headers: init?.cookie ? { Cookie: init.cookie } : {} }),
		url,
	});
	if (!(response instanceof Response)) throw new Error('expected a redirect response');
	return response;
}

/** Reads the cart and codes back from the response's session cookie. */
async function sessionFrom(response: Response) {
	const sessionCookie = response.headers
		.getSetCookie()
		.find((cookie) => cookie.startsWith('session='))
		?.split(';')[0];
	const session = await getSession(sessionCookie ?? null);
	return { discountCodes: await session.getDiscountCodes(), items: await session.getCart() };
}

/** The code the browser will show a one-time notice for, if any. */
function noticeFrom(response: Response) {
	const noticeCookie = response.headers
		.getSetCookie()
		.find((cookie) => cookie.startsWith('discount_notice='))
		?.split(';')[0];
	return noticeCookie === undefined ? undefined : getDiscountNoticeCode(noticeCookie);
}

describe('discount.$code loader', () => {
	beforeEach(() => {
		requestMock.mockReset();
		vi.mocked(captureException).mockClear();
	});

	it('applies the code to an existing cart and redirects home', async () => {
		const items = [{ quantity: 2, variantId: VARIANT_1 }];
		requestMock.mockResolvedValueOnce(cartCreateSuccess(items));

		const response = await visit('/discount/WELCOME', { cookie: await sessionCookieWith(items, ['OLD']) });

		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('/');
		expect(requestMock).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
			input: { discountCodes: ['WELCOME'], lines: [{ merchandiseId: VARIANT_1, quantity: 2 }] },
		});
		expect(await sessionFrom(response)).toEqual({ discountCodes: ['WELCOME'], items });
		expect(response.headers.getSetCookie()).toContain('cart_count=2; Path=/; SameSite=Lax');
	});

	it('starts a cart session holding the code when the visitor has no cart', async () => {
		const response = await visit('/discount/WELCOME');

		expect(response.headers.get('Location')).toBe('/');
		// The session cart is sent to Shopify once it has lines.
		expect(requestMock).not.toHaveBeenCalled();
		expect(await sessionFrom(response)).toEqual({ discountCodes: ['WELCOME'], items: [] });
	});

	it('decodes codes with special characters', async () => {
		const response = await visit('/discount/SUMMER%2010%25');

		expect(await sessionFrom(response)).toEqual({ discountCodes: ['SUMMER 10%'], items: [] });
	});

	it('still redirects and reports to Sentry when Shopify fails', async () => {
		const items = [{ quantity: 1, variantId: VARIANT_1 }];
		requestMock.mockRejectedValueOnce(new Error('network down'));

		const response = await visit('/discount/WELCOME?redirect=/cart', { cookie: await sessionCookieWith(items) });

		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('/cart');
		expect(captureException).toHaveBeenCalledExactlyOnceWith(new Error('Failed to create cart: network down'), {
			extra: { discountCode: 'WELCOME' },
		});
		// The code is kept so the next cart read can apply it.
		expect(await sessionFrom(response)).toEqual({ discountCodes: ['WELCOME'], items });
	});

	it('sets a one-time notice for the stored code', async () => {
		const response = await visit('/discount/SUMMER%2010%25');

		expect(noticeFrom(response)).toBe('SUMMER 10%');
		expect(response.headers.getSetCookie()).toContainEqual(expect.stringMatching(NOTICE_COOKIE_PATTERN));
	});

	it('still sets the notice when Shopify fails, because the code is kept', async () => {
		requestMock.mockRejectedValueOnce(new Error('network down'));

		const response = await visit('/discount/WELCOME', {
			cookie: await sessionCookieWith([{ quantity: 1, variantId: VARIANT_1 }]),
		});

		expect(noticeFrom(response)).toBe('WELCOME');
	});

	it.each([
		['blank', '   '],
		['too long', 'A'.repeat(256)],
	])('neither stores nor notices a %s code', async (_, code) => {
		const response = await visit('/discount/x', { code });

		expect(response.headers.get('Location')).toBe('/');
		expect(await sessionFrom(response)).toEqual({ discountCodes: [], items: [] });
		expect(noticeFrom(response)).toBeUndefined();
	});

	it('is never cached', async () => {
		const response = await visit('/discount/WELCOME');

		expect(response.headers.get('Cache-Control')).toBe(CACHE_NONE);
		expect(response.headers.get('X-Robots-Tag')).toBe('noindex');
		expect(edgeCacheControlFor(new URL('https://www.glfonline.com.au/discount/WELCOME'))).toBeUndefined();
	});

	it.each([
		['/discount/WELCOME?redirect=/ladies/collections/shoes', '/ladies/collections/shoes'],
		['/discount/WELCOME?redirect=%2Fcart%3Fcart%3Dopen', '/cart?cart=open'],
	])('redirects %s to the same-origin path %s', async (path, location) => {
		const response = await visit(path);

		expect(response.headers.get('Location')).toBe(location);
	});

	it.each([
		'//evil.com',
		'https://evil.com',
		'javascript:alert(1)',
		'/\\evil.com',
		'/\t/evil.com',
		'/.//evil.com',
		'evil.com',
		'',
	])('falls back to / for the unsafe redirect %j', async (target) => {
		const response = await visit(`/discount/WELCOME?redirect=${encodeURIComponent(target)}`);

		expect(response.headers.get('Location')).toBe('/');
	});

	it('carries UTM params onto the redirect target', async () => {
		const response = await visit(
			'/discount/WELCOME?utm_source=shopify_email&utm_medium=email&utm_campaign=welcome&redirect=%2Fmens%3Fsort%3Dnew',
		);

		expect(response.headers.get('Location')).toBe(
			'/mens?sort=new&utm_source=shopify_email&utm_medium=email&utm_campaign=welcome',
		);
	});

	it('keeps UTM params when falling back to the homepage', async () => {
		const response = await visit('/discount/WELCOME?utm_source=shopify_email&redirect=https://evil.com');

		expect(response.headers.get('Location')).toBe('/?utm_source=shopify_email');
	});
});
