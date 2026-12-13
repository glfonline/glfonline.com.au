import { captureException } from '@sentry/react-router';
import type { LoaderFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { CACHE_NONE } from '../lib/cache';
import { commitCartSession, getSession } from '../lib/cart';
import { createCart } from '../lib/cart-model';
import { discountNoticeCookieFor } from '../lib/discount-notice';
import { storefrontContext } from '../root';

/** Shopify rejects discount codes longer than this. */
const MAX_DISCOUNT_CODE_LENGTH = 255;

/**
 * Mirrors Shopify's `/discount/CODE` links so marketing emails can apply a code
 * on the headless storefront, then sends the visitor on to `?redirect=` (or `/`).
 */
export async function loader({ context, params, request }: LoaderFunctionArgs) {
	const location = discountRedirectLocation(new URL(request.url));
	const session = await getSession(request);

	const code = params.code?.trim();
	const isStorable = code !== undefined && code.length > 0 && code.length <= MAX_DISCOUNT_CODE_LENGTH;
	if (isStorable) {
		try {
			await createCart({ session, storefront: context.get(storefrontContext) }).applyDiscountCode(code);
		} catch (err) {
			// A failed cart sync must not strand the visitor on an error page.
			captureException(err, { extra: { discountCode: code } });
		}
	}

	const headers = await commitCartSession(session);
	headers.set('Cache-Control', CACHE_NONE);
	headers.set('X-Robots-Tag', 'noindex');
	// The code stays in the session even if Shopify failed, so it is still worth noticing.
	if (isStorable) headers.append('Set-Cookie', discountNoticeCookieFor(code));

	return redirect(location, { headers });
}

/**
 * Resolves `?redirect=` to a same-origin path, carrying the remaining query
 * params (e.g. UTM tags) onto it. Anything else falls back to `/`.
 */
function discountRedirectLocation(url: URL): string {
	const target = sameOriginUrl(url.searchParams.get('redirect'), url.origin) ?? new URL('/', url.origin);

	const targetKeys = new Set(target.searchParams.keys());
	for (const [key, value] of url.searchParams) {
		if (key !== 'redirect' && !targetKeys.has(key)) {
			target.searchParams.append(key, value);
		}
	}

	return `${target.pathname}${target.search}${target.hash}`;
}

function sameOriginUrl(value: string | null, origin: string): URL | undefined {
	if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return undefined;

	let target: URL;
	try {
		target = new URL(value, origin);
	} catch {
		return undefined;
	}

	// The parser strips tabs and newlines and resolves dot segments, so check the
	// result too: `/\t/evil.com` changes origin and `/.//evil.com` becomes `//evil.com`.
	if (target.origin !== origin || target.pathname.startsWith('//')) return undefined;
	return target;
}
