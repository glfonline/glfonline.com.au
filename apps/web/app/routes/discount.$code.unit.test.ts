import { RouterContextProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { edgeCacheControlFor } from '../lib/anonymous-cache';
import { CACHE_NONE } from '../lib/cache';
import type { CartItem } from '../lib/cart';
import { getSession } from '../lib/cart';
import { getDiscountNoticeCode } from '../lib/discount-notice';
import { loader } from './discount.$code';

const VARIANT_1 = 'gid://shopify/ProductVariant/1';

const NOTICE_COOKIE_PATTERN = /^discount_notice=.*; Max-Age=60$/;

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
	const code = init?.code ?? decodeURIComponent(url.pathname.split('/')[2] ?? '');

	const response = await loader({
		context: new RouterContextProvider(),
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
	it('saves the code in an existing cart session and keeps its items', async () => {
		const items = [{ quantity: 2, variantId: VARIANT_1 }];

		const response = await visit('/discount/WELCOME', { cookie: await sessionCookieWith(items, ['OLD']) });

		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('/');
		expect(await sessionFrom(response)).toEqual({ discountCodes: ['WELCOME'], items });
		expect(response.headers.getSetCookie()).toContain('cart_count=2; Path=/; SameSite=Lax');
	});

	it('starts a cart session holding the code when the visitor has no cart', async () => {
		const response = await visit('/discount/WELCOME');

		expect(response.headers.get('Location')).toBe('/');
		expect(await sessionFrom(response)).toEqual({ discountCodes: ['WELCOME'], items: [] });
	});

	it('decodes codes with special characters', async () => {
		const response = await visit('/discount/SUMMER%2010%25');

		expect(await sessionFrom(response)).toEqual({ discountCodes: ['SUMMER 10%'], items: [] });
	});

	it('sets a one-time notice for the stored code', async () => {
		const response = await visit('/discount/SUMMER%2010%25');

		expect(noticeFrom(response)).toBe('SUMMER 10%');
		expect(response.headers.getSetCookie()).toContainEqual(expect.stringMatching(NOTICE_COOKIE_PATTERN));
	});

	it.each([
		['blank', '   '],
		['too long', 'A'.repeat(256)],
	])('redirects a %s code without setting cookies', async (_, code) => {
		const response = await visit('/discount/x', { code });

		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('/');
		expect(response.headers.get('Set-Cookie')).toBeNull();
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
