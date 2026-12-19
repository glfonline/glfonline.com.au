import { captureException } from '@sentry/react-router';
import { RouterContextProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { action } from './action';
import { subscribeToNewsletter } from './shopify-subscriber';

vi.mock('@sentry/react-router', () => ({ captureException: vi.fn() }));
vi.mock('./shopify-subscriber', () => ({ subscribeToNewsletter: vi.fn() }));

const signup = {
	email: 'newsletter+test@example.com',
	first_name: 'Sam',
	last_name: 'Lee',
	gender: 'Ladies',
	token: 'test-token',
};

const fetchMock = vi.fn<typeof fetch>();

function submitSignup() {
	const url = new URL('https://example.com/api/newsletter');
	return action({
		context: new RouterContextProvider(),
		params: {},
		pattern: '/api/newsletter',
		request: new Request(url, {
			body: JSON.stringify(signup),
			method: 'POST',
		}),
		url,
	});
}

describe('newsletter action', () => {
	beforeEach(() => {
		fetchMock.mockReset();
		fetchMock.mockResolvedValueOnce(Response.json({ success: true }));
		vi.mocked(captureException).mockClear();
		vi.mocked(subscribeToNewsletter).mockReset();
		vi.stubGlobal('fetch', fetchMock);
		vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret');
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it('verifies Turnstile and subscribes the signup in Shopify', async () => {
		vi.mocked(subscribeToNewsletter).mockResolvedValueOnce({ ok: true });

		expect((await submitSignup()).data).toEqual({ type: 'success' });
		expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
			'https://challenges.cloudflare.com/turnstile/v0/siteverify',
			expect.objectContaining({
				body: JSON.stringify({ response: signup.token, secret: 'test-secret' }),
				method: 'POST',
			}),
		);
		expect(subscribeToNewsletter).toHaveBeenCalledExactlyOnceWith({
			email: signup.email,
			firstName: signup.first_name,
			lastName: signup.last_name,
			gender: signup.gender,
		});
	});

	it('does not subscribe when Turnstile rejects the token', async () => {
		fetchMock.mockReset();
		fetchMock.mockResolvedValueOnce(Response.json({ success: false }));

		expect((await submitSignup()).data).toMatchObject({ type: 'error' });
		expect(subscribeToNewsletter).not.toHaveBeenCalled();
	});

	it('returns a generic form error and reports the failure', async () => {
		vi.mocked(subscribeToNewsletter).mockResolvedValueOnce({
			ok: false,
			message: 'Shopify rejected create customer',
			details: { fields: ['email'] },
		});

		expect((await submitSignup()).data).toMatchObject({
			type: 'error',
			formState: { meta: { errors: [{ message: "Sorry, we couldn't sign you up just now. Please try again." }] } },
		});
		expect(captureException).toHaveBeenCalledExactlyOnceWith(new Error('Shopify rejected create customer'), {
			extra: { fields: ['email'] },
		});
	});
});
