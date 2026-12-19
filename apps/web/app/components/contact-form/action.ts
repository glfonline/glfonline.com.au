import { captureException } from '@sentry/react-router';
import type { ServerFormState } from '@tanstack/react-form-remix';
import dedent from 'dedent';
import type { ActionFunctionArgs } from 'react-router';
import { data as json } from 'react-router';
import { getClientIPAddress } from 'remix-utils/get-client-ip-address';
import { Resend } from 'resend';
import { EMAIL_ADDRESS } from '../../lib/constants';
import type { ErrorFormState as BaseErrorFormState } from '../../lib/handle-zod-error';
import { createErrorResponse } from '../../lib/handle-zod-error';
import { requiredEnv } from '../../lib/required-env';
import { createZodErrorResponse, validateJson } from '../../lib/validate-json';
import type { ContactFormSchema } from './schema';
import { contactFormSchema } from './schema';

interface BaseFormState extends ServerFormState<ContactFormSchema, undefined> {}

interface ErrorFormState extends BaseFormState, BaseErrorFormState<ContactFormSchema> {}

type ContactFormState = BaseFormState | ErrorFormState;

export type ContactActionResult = ReturnType<
	typeof json<
		| {
				type: 'success';
		  }
		| {
				type: 'error';
				formState: ContactFormState;
		  }
	>
>;

export async function action({ request }: ActionFunctionArgs): Promise<ContactActionResult> {
	try {
		const body = await request.json().catch((parseError) => {
			if (parseError instanceof SyntaxError) {
				throw new Error('Invalid request format');
			}
			throw parseError;
		});
		const validationResult = await validateJson(contactFormSchema, body);
		if (!validationResult.success) {
			return createZodErrorResponse<ContactFormSchema>(validationResult.error);
		}
		const { first_name, email, last_name, message, phone_number, subject, token } = validationResult.data;

		/** Attempt to parse users IP address from request object */
		const clientIpAddress = getClientIPAddress(request);

		/**
		 * Validate Cloudflare Turnstyle token server-side
		 *
		 * @see https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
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
			return createErrorResponse<ContactFormSchema>(VERIFICATION_FAILED_MESSAGE);
		}

		/** Format HTML for contact form notification email */
		const htmlContent = dedent /* html */`
			<div>
				<h1>New GLF Online Contact Form Submission</h1>
				<ul>
					<li>Name: ${escapeHtml(first_name)} ${escapeHtml(last_name)}</li>
					<li>Email: ${escapeHtml(email)}</li>
					<li>Phone: ${escapeHtml(phone_number)}</li>
					<li>Subject: ${escapeHtml(subject)}</li>
					<li>Message: ${escapeHtml(message).replaceAll('\n', '<br />')}</li>
				</ul>
			</div>
		`.trim();

		/** Send email with Resend */
		const resend = new Resend(requiredEnv('RESEND_API_KEY', process.env.RESEND_API_KEY));
		const resendResponse = await resend.emails.send({
			from: 'contact_form@glfonline.com.au',
			to: EMAIL_ADDRESS,
			subject: `New GLF Online Contact Form Submission from ${first_name}`,
			html: htmlContent,
		});

		if (!resendResponse.data) {
			console.error('Failed to send email via Resend:', resendResponse.error);
			throw resendResponse.error;
		}

		return json({
			type: 'success',
		});
	} catch (err) {
		console.error(err);
		// Report it, and show the shopper something they can act on rather than the
		// raw error (Resend rejects with a plain object, which used to escape to the
		// route error boundary and replace the whole page).
		captureException(err);
		return createErrorResponse<ContactFormSchema>(SEND_FAILED_MESSAGE);
	}
}

// Kept to one line on a phone: the form reserves a single line for this message.
const VERIFICATION_FAILED_MESSAGE = 'Verification failed, please try again.';
const SEND_FAILED_MESSAGE = 'Message not sent, please try again.';

function escapeHtml(value: string) {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}
