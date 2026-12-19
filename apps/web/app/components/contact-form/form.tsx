import { revalidateLogic } from '@tanstack/react-form';
import { formOptions, useTransform } from '@tanstack/react-form-remix';
import { useEffect, useRef } from 'react';
import { Link, useFetcher } from 'react-router';
import { focusFirstInvalidField } from '../../lib/focus-first-invalid-field';
import { useAppForm } from '../../lib/form-context';
import { getServerFormError, mergeServerErrors } from '../../lib/form-utils';
import { Button } from '../design-system/button';
import { FieldMessage } from '../design-system/field';
import { Heading } from '../design-system/heading';
import { SplitBackground } from '../split-background';
import type { action } from './action';
import type { ContactFormSchema } from './schema';
import { contactFormSchema } from './schema';

const formOpts = formOptions({
	canSubmitWhenInvalid: true,
	defaultValues: {
		first_name: '',
		last_name: '',
		email: '',
		phone_number: '',
		subject: '',
		message: '',
		agree_to_privacy_policy: false,
		token: '',
	},
	validators: {
		onSubmit: contactFormSchema,
		onDynamic: contactFormSchema,
	},
});

type ContactFormProps = {
	/** Seed values, e.g. dev fixtures. */
	defaultValues?: Partial<ContactFormSchema>;
};

export function ContactForm({ defaultValues }: ContactFormProps = {}) {
	const formRef = useRef<HTMLFormElement>(null);
	const fetcher = useFetcher<typeof action>({
		key: 'contact-form',
	});

	const form = useAppForm({
		...formOpts,
		defaultValues: { ...formOpts.defaultValues, ...defaultValues },
		validationLogic: revalidateLogic({
			mode: 'submit',
			modeAfterSubmission: 'blur',
		}),
		transform: useTransform((baseForm) => mergeServerErrors(baseForm, fetcher.data), [fetcher.data]),
		onSubmit: ({ value }) => {
			// biome-ignore lint/nursery/noFloatingPromises: no need to block by awaiting a fetcher
			fetcher.submit(value, {
				action: '/api/contact',
				encType: 'application/json',
				method: 'post',
			});
		},
		onSubmitInvalid: () => {
			focusFirstInvalidField(formRef.current);
		},
	});

	const isIdle = fetcher.state === 'idle';
	const isPending = !isIdle;
	const formError = isIdle ? getServerFormError(fetcher.data) : undefined;
	const showSuccessMessage = isIdle && fetcher.data?.type === 'success';

	// Clear the form once the server accepts it, so it can't be sent twice by accident.
	useEffect(() => {
		if (fetcher.state === 'idle' && fetcher.data?.type === 'success') form.reset();
	}, [fetcher.state, fetcher.data, form]);

	return (
		<article className="relative mx-auto w-full max-w-7xl overflow-hidden bg-white sm:py-12">
			<div aria-hidden="true" className="absolute inset-0 flex h-full w-full overflow-hidden">
				<SplitBackground />
			</div>
			<div className="relative mx-auto flex flex-col gap-12 bg-gray-50 px-4 py-12 sm:max-w-xl sm:px-6 lg:px-8">
				<div className="text-center">
					<Heading size="2">Get in touch with our team</Heading>
				</div>
				<fetcher.Form
					action="/api/contact"
					className="grid grid-cols-1 gap-y-2 sm:grid-cols-2 sm:gap-x-8"
					method="post"
					name="contact_form"
					noValidate
					onSubmit={(event) => {
						event.preventDefault();
						event.stopPropagation();
						void form.handleSubmit();
					}}
					ref={formRef}
				>
					<form.AppField name="first_name">
						{(field) => (
							<field.TextField
								autoCapitalize="words"
								autoComplete="given-name"
								autoCorrect="off"
								label="First name"
								spellCheck={false}
							/>
						)}
					</form.AppField>

					<form.AppField name="last_name">
						{(field) => (
							<field.TextField
								autoCapitalize="words"
								autoComplete="family-name"
								autoCorrect="off"
								label="Last name"
								spellCheck={false}
							/>
						)}
					</form.AppField>

					<form.AppField name="email">
						{(field) => (
							<div className="sm:col-span-2">
								<field.TextField autoComplete="email" autoCorrect="off" label="Email" spellCheck={false} type="email" />
							</div>
						)}
					</form.AppField>

					<form.AppField name="phone_number">
						{(field) => (
							<div className="sm:col-span-2">
								<field.TextField autoComplete="tel" label="Phone number" type="tel" />
							</div>
						)}
					</form.AppField>

					<form.AppField name="subject">
						{(field) => (
							<div className="sm:col-span-2">
								<field.TextField label="Subject" />
							</div>
						)}
					</form.AppField>

					<form.AppField name="message">
						{(field) => (
							<div className="sm:col-span-2">
								<field.TextArea label="Message" />
							</div>
						)}
					</form.AppField>

					<form.AppField name="agree_to_privacy_policy">
						{(field) => (
							<div className="sm:col-span-2">
								<field.Checkbox label={<PrivacyPolicyLabel />} />
							</div>
						)}
					</form.AppField>

					<form.AppField name="token">
						{(field) => <field.Turnstile className="sm:col-span-2" resetSignal={fetcher.data} />}
					</form.AppField>

					<form.Subscribe selector={(state) => state.isSubmitting}>
						{(isSubmitting) => (
							<Button className="sm:col-span-2" isLoading={isSubmitting || isPending} type="submit" variant="neutral">
								Submit
							</Button>
						)}
					</form.Subscribe>

					{/* One reserved line for the response, so the error or thank-you message doesn't push the content below. */}
					<div className="min-h-5 sm:col-span-2">
						{formError ? (
							<FieldMessage
								className="starting:opacity-0 transition-opacity duration-200 ease-ui"
								id="contact-form-error"
								message={formError}
								tone="critical"
							/>
						) : null}
						{/* Always mounted so the live region exists before its content changes; otherwise screen readers may not announce it. */}
						<div aria-live="polite" role="status">
							{showSuccessMessage ? (
								<FieldMessage
									className="starting:opacity-0 transition-opacity duration-200 ease-ui"
									message="Thank you for your message!"
									tone="positive"
								/>
							) : null}
						</div>
					</div>
				</fetcher.Form>
			</div>
		</article>
	);
}

function PrivacyPolicyLabel() {
	return (
		<>
			By selecting this, you agree to the{' '}
			<Link className="underline" prefetch="intent" to="/privacy-policy">
				Privacy Policy
			</Link>
			.
		</>
	);
}
