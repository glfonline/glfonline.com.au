// The browser reads and clears this one-time notice so cached or prerendered HTML never carries a visitor's code.
export const DISCOUNT_NOTICE_COOKIE_NAME = 'discount_notice';

// Long enough to survive the redirect and hydration; short so a notice that is
// never read (e.g. JavaScript failed) does not surface on a later visit.
const DISCOUNT_NOTICE_MAX_AGE_SECONDS = 60;

const DISCOUNT_NOTICE_COOKIE_ATTRIBUTES = 'Path=/; SameSite=Lax';

export function discountNoticeCookieFor(code: string): string {
	return `${DISCOUNT_NOTICE_COOKIE_NAME}=${encodeURIComponent(code)}; ${DISCOUNT_NOTICE_COOKIE_ATTRIBUTES}; Max-Age=${DISCOUNT_NOTICE_MAX_AGE_SECONDS}`;
}

export const CLEAR_DISCOUNT_NOTICE_COOKIE = `${DISCOUNT_NOTICE_COOKIE_NAME}=; ${DISCOUNT_NOTICE_COOKIE_ATTRIBUTES}; Max-Age=0`;

export function getDiscountNoticeCode(cookieString: string): string | undefined {
	const value = DISCOUNT_NOTICE_COOKIE_PATTERN.exec(cookieString)?.[1];
	if (!value) return undefined;

	try {
		return decodeURIComponent(value) || undefined;
	} catch {
		return undefined;
	}
}

const DISCOUNT_NOTICE_COOKIE_PATTERN = new RegExp(`(?:^|;)\\s*${DISCOUNT_NOTICE_COOKIE_NAME}=([^;]*)`);
