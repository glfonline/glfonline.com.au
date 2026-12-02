import { captureException } from '@sentry/react-router';
import { RouterContextProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { action } from './action';

vi.mock('@sentry/react-router', () => ({ captureException: vi.fn() }));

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
		vi.stubGlobal('fetch', fetchMock);
		vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret');
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it('verifies Turnstile and submits the signup to Mailchimp', async () => {
		fetchMock.mockResolvedValueOnce(new Response(' cb({"result":"success","msg":"Thank you"}); '));

		expect((await submitSignup()).data).toEqual({ type: 'success' });
		expect(fetchMock).toHaveBeenNthCalledWith(
			1,
			'https://challenges.cloudflare.com/turnstile/v0/siteverify',
			expect.objectContaining({
				body: JSON.stringify({ response: signup.token, secret: 'test-secret' }),
				method: 'POST',
			}),
		);

		const [endpoint, options] = fetchMock.mock.calls[1] ?? [];
		expect(endpoint).toBe('https://glfonline.us12.list-manage.com/subscribe/post-json');
		expect(options).toEqual({ body: expect.any(URLSearchParams), method: 'POST', redirect: 'manual' });
		expect(Object.fromEntries(new URLSearchParams(String(options?.body)))).toEqual({
			u: 'f7790536b053b57996dbc24d0',
			id: 'f711b0e505',
			c: 'cb',
			EMAIL: signup.email,
			FNAME: signup.first_name,
			LNAME: signup.last_name,
			GENDER: signup.gender,
		});
	});

	it('treats an existing subscriber as a successful signup', async () => {
		fetchMock.mockResolvedValueOnce(
			new Response(`cb({"result":"error","msg":"${signup.email} is already subscribed to list GLF Online."})`),
		);

		expect((await submitSignup()).data).toEqual({ type: 'success' });
		expect(captureException).not.toHaveBeenCalled();
	});

	it.each([
		['a redirect', Response.redirect('https://example.com/signup'), 'Mailchimp signup request failed'],
		[
			'an unreadable response',
			new Response(
				new ReadableStream({
					start(controller) {
						controller.error(new Error('Connection interrupted'));
					},
				}),
			),
			'Invalid Mailchimp signup response',
		],
		['an HTML page', new Response(`<input value="${signup.email}">`), 'Invalid Mailchimp signup response'],
		['invalid JSON', new Response('cb({)'), 'Invalid Mailchimp signup response'],
		[
			'a CAPTCHA challenge',
			new Response(`cb({"result":"redirect","msg":"captcha","params":{"EMAIL":"${signup.email}"}})`),
			'Invalid Mailchimp signup response',
		],
	])('returns a generic form error for %s', async (_name, response, message) => {
		fetchMock.mockResolvedValueOnce(response);

		expect((await submitSignup()).data).toMatchObject({
			type: 'error',
			formState: { meta: { errors: [{ message: 'Failed to subscribe to newsletter' }] } },
		});
		expect(captureException).toHaveBeenCalledExactlyOnceWith(new Error(message), {
			extra: { status: response.status },
		});
	});

	it.each([
		['0 - An email address must contain a single @.', { reason: 'invalid_email', fieldIndex: 0 }],
		['3 - Please enter a value', { reason: 'required_field', fieldIndex: 3 }],
		['Too many subscribe attempts for this email address', { reason: 'too_many_attempts' }],
		[
			`3 - <p>Could not subscribe ${signup.first_name} ${signup.last_name} (${signup.email})</p>`,
			{ reason: 'unrecognized', fieldIndex: 3 },
		],
	])('reports a safe diagnostic for rejection %s', async (msg, details) => {
		fetchMock.mockResolvedValueOnce(new Response(`cb(${JSON.stringify({ result: 'error', msg })})`));

		expect((await submitSignup()).data).toMatchObject({
			type: 'error',
			formState: { meta: { errors: [{ message: 'Failed to subscribe to newsletter' }] } },
		});
		expect(captureException).toHaveBeenCalledExactlyOnceWith(new Error('Mailchimp rejected newsletter signup'), {
			extra: { status: 200, ...details },
		});
	});

	it('returns a generic form error when the Mailchimp request fails', async () => {
		fetchMock.mockRejectedValueOnce(new Error(`Request failed for ${signup.email}`));

		expect((await submitSignup()).data).toMatchObject({
			type: 'error',
			formState: { meta: { errors: [{ message: 'Failed to subscribe to newsletter' }] } },
		});
		expect(captureException).toHaveBeenCalledExactlyOnceWith(new Error('Mailchimp signup request failed'), {
			extra: { status: undefined },
		});
	});
});
