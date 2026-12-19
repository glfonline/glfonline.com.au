import { captureException } from '@sentry/react-router';
import type { ServerFormState } from '@tanstack/react-form-remix';
import type { ActionFunctionArgs } from 'react-router';
import { data as json } from 'react-router';
import { getClientIPAddress } from 'remix-utils/get-client-ip-address';
import type { ErrorFormState as BaseErrorFormState } from '../../lib/handle-zod-error';
import { createErrorResponse } from '../../lib/handle-zod-error';
import { createZodErrorResponse, validateJson } from '../../lib/validate-json';
import type { NewsletterSchema } from './schema';
import { newsletterSchema } from './schema';
import { subscribeToNewsletter } from './shopify-subscriber';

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
			return createErrorResponse<NewsletterSchema>('Verification failed, please try again.');
		}

		const signup = await subscribeToNewsletter({
			email,
			firstName: first_name,
			lastName: last_name,
			gender,
		});
		if (!signup.ok) {
			captureException(new Error(signup.message), { extra: signup.details });
			return createErrorResponse<NewsletterSchema>(SUBSCRIBE_FAILED_MESSAGE);
		}

		return json({
			type: 'success',
		});
	} catch (err) {
		console.error(err);
		// Report it, and show the shopper something they can act on rather than the raw error.
		captureException(err);
		return createErrorResponse<NewsletterSchema>(SUBSCRIBE_FAILED_MESSAGE);
	}
}

// Kept to one line on a phone: the form reserves a single line for this message.
const SUBSCRIBE_FAILED_MESSAGE = 'Sign-up failed, please try again.';
