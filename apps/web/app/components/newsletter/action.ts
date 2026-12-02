import { captureException } from '@sentry/react-router';
import type { ServerFormState } from '@tanstack/react-form-remix';
import type { ActionFunctionArgs } from 'react-router';
import { data as json } from 'react-router';
import { getClientIPAddress } from 'remix-utils/get-client-ip-address';
import * as z from 'zod';
import type { ErrorFormState as BaseErrorFormState } from '../../lib/handle-zod-error';
import { createErrorResponse } from '../../lib/handle-zod-error';
import { createZodErrorResponse, validateJson } from '../../lib/validate-json';
import type { NewsletterSchema } from './schema';
import { newsletterSchema } from './schema';

interface BaseFormState extends ServerFormState<NewsletterSchema, undefined> {}

interface ErrorFormState extends BaseFormState, BaseErrorFormState<NewsletterSchema> {}

type NewsletterFormState = BaseFormState | ErrorFormState;

export type NewsletterActionResult = ReturnType<
	typeof json<
		| {
				type: 'success';
		  }
		| {
				type: 'error';
				formState: NewsletterFormState;
		  }
	>
>;

export async function action({ request }: ActionFunctionArgs): Promise<NewsletterActionResult> {
	try {
		const body = await request.json().catch((parseError) => {
			if (parseError instanceof SyntaxError) {
				throw new Error('Invalid request format');
			}
			throw parseError;
		});
		const validationResult = await validateJson(newsletterSchema, body);
		if (!validationResult.success) {
			return createZodErrorResponse<NewsletterSchema>(validationResult.error);
		}
		const { token, email, first_name, last_name, gender } = validationResult.data;

		/** Attempt to parse users IP address from request object */
		const clientIpAddress = getClientIPAddress(request);

		/**
		 * Validate Cloudflare Turnstyle token server-side
		 *
		 * @see https://developers.cloudflare.com/turnstile/get-started/server-side-validation
		 */
		const challengeResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
			body: JSON.stringify({
				response: token,
				secret: process.env.TURNSTILE_SECRET_KEY,
				...(clientIpAddress && {
					remoteip: clientIpAddress,
				}),
			}),
			headers: {
				'Content-Type': 'application/json',
			},
			method: 'POST',
		});
		const challengeJson = await challengeResponse.json();
		if (!challengeJson.success) {
			throw new Error('Failed to verify token');
		}

		// The old endpoint returned a 302 to the hosted signup page. Fetch followed it as a GET,
		// dropping the submission, and the page's HTTP 200 looked like a successful signup.
		const endpoint = 'https://glfonline.us12.list-manage.com/subscribe/post-json';
		// Keep subscriber details out of request URLs captured by telemetry.
		const formData = new URLSearchParams({
			u: 'f7790536b053b57996dbc24d0',
			id: 'f711b0e505',
			c: MAILCHIMP_CALLBACK,
			EMAIL: email,
			FNAME: first_name,
			LNAME: last_name,
			GENDER: gender,
		});

		const mailchimpResponse = await fetch(endpoint, {
			body: formData,
			method: 'POST',
			redirect: 'manual',
		}).catch(() => null);

		if (!mailchimpResponse?.ok) {
			return mailchimpFailure('Mailchimp signup request failed', mailchimpResponse?.status);
		}

		const responseText = await mailchimpResponse.text().catch(() => '');
		const mailchimpResult = parseMailchimpResponse(responseText);
		if (!mailchimpResult) {
			return mailchimpFailure('Invalid Mailchimp signup response', mailchimpResponse.status);
		}

		if (mailchimpResult.result === 'error' && !ALREADY_SUBSCRIBED_PATTERN.test(mailchimpResult.msg)) {
			return mailchimpFailure(
				'Mailchimp rejected newsletter signup',
				mailchimpResponse.status,
				mailchimpRejectionDetails(mailchimpResult.msg),
			);
		}

		return json({
			type: 'success',
		});
	} catch (err) {
		console.error(err);

		// For errors, create a form state with the error message
		if (err instanceof Error) {
			return createErrorResponse<NewsletterSchema>(err.message);
		}

		// Some other error occurred - let it bubble up to React Router's error boundary
		// We need to capture here because thrown Responses become ErrorResponse objects
		// which the error boundary skips (they're expected HTTP responses)
		captureException(err);
		throw new Response('Internal Server Error', {
			status: 500,
		});
	}
}

const MAILCHIMP_CALLBACK = 'cb';
const JSONP_PATTERN = new RegExp(`^${MAILCHIMP_CALLBACK}\\(([\\s\\S]*)\\);?$`);
const ALREADY_SUBSCRIBED_PATTERN = /already subscribed/i;
const FIELD_INDEX_PREFIX = /^(\d{1,2})\s*-\s*/;
const MAILCHIMP_REJECTION_REASONS = new Map([
	['An email address must contain a single @.', 'invalid_email'],
	['Please enter a value', 'required_field'],
	['Too many subscribe attempts for this email address', 'too_many_attempts'],
]);

const mailchimpResultSchema = z.object({
	result: z.enum(['success', 'error']),
	msg: z.string(),
});

type MailchimpResult = z.infer<typeof mailchimpResultSchema>;

/** Parse Mailchimp's JSONP response, e.g. `cb({"result":"success","msg":"..."})` */
function parseMailchimpResponse(text: string): MailchimpResult | null {
	const payload = text.trim().match(JSONP_PATTERN)?.[1];
	if (!payload) {
		return null;
	}
	try {
		return mailchimpResultSchema.safeParse(JSON.parse(payload)).data ?? null;
	} catch {
		return null;
	}
}

function mailchimpRejectionDetails(message: string) {
	const fieldPrefix = message.match(FIELD_INDEX_PREFIX);
	const reason = message.slice(fieldPrefix?.[0].length ?? 0).trim();
	return {
		reason: MAILCHIMP_REJECTION_REASONS.get(reason) ?? 'unrecognized',
		...(fieldPrefix && { fieldIndex: Number(fieldPrefix[1]) }),
	};
}

function mailchimpFailure(
	message: string,
	status?: number,
	details?: ReturnType<typeof mailchimpRejectionDetails>,
): NewsletterActionResult {
	captureException(new Error(message), { extra: { status, ...details } });
	return createErrorResponse<NewsletterSchema>('Failed to subscribe to newsletter');
}
