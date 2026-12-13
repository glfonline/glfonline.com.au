import { describe, expect, it } from 'vitest';
import {
	CLEAR_DISCOUNT_NOTICE_COOKIE,
	DISCOUNT_NOTICE_COOKIE_NAME,
	discountNoticeCookieFor,
	getDiscountNoticeCode,
} from './discount-notice';
import { hasSessionCookie } from './session-cookie';

/** The `name=value` pair a browser would send back for a `Set-Cookie` string. */
function cookiePair(setCookie: string) {
	return setCookie.split(';')[0] ?? '';
}

describe('discountNoticeCookieFor', () => {
	it('is a short-lived, script-readable cookie for the whole site', () => {
		expect(discountNoticeCookieFor('WELCOME')).toBe('discount_notice=WELCOME; Path=/; SameSite=Lax; Max-Age=60');
	});

	it('encodes characters that would break the cookie', () => {
		expect(cookiePair(discountNoticeCookieFor('SUMMER 10%; x=1'))).toBe('discount_notice=SUMMER%2010%25%3B%20x%3D1');
	});

	it('is not mistaken for the session cookie', () => {
		expect(hasSessionCookie(cookiePair(discountNoticeCookieFor('WELCOME')))).toBe(false);
	});
});

describe('CLEAR_DISCOUNT_NOTICE_COOKIE', () => {
	it('expires the notice cookie', () => {
		expect(CLEAR_DISCOUNT_NOTICE_COOKIE).toBe('discount_notice=; Path=/; SameSite=Lax; Max-Age=0');
	});
});

describe('getDiscountNoticeCode', () => {
	it('round-trips codes with special characters', () => {
		expect(getDiscountNoticeCode(cookiePair(discountNoticeCookieFor('SUMMER 10%; x=1')))).toBe('SUMMER 10%; x=1');
	});

	it('finds the cookie among others', () => {
		expect(getDiscountNoticeCode('_ga=1; discount_notice=WELCOME; session=abc')).toBe('WELCOME');
	});

	it.each([
		['no cookies', ''],
		['an emptied cookie', `${DISCOUNT_NOTICE_COOKIE_NAME}=`],
		['a similarly named cookie', 'old_discount_notice=WELCOME'],
		['a malformed encoding', `${DISCOUNT_NOTICE_COOKIE_NAME}=%E0%A4%A`],
	])('returns undefined for %s', (_, cookie) => {
		expect(getDiscountNoticeCode(cookie)).toBeUndefined();
	});
});
