import { revalidateLogic } from '@tanstack/react-form';
import { formOptions, useTransform } from '@tanstack/react-form-remix';
import { useEffect, useRef } from 'react';
import { useFetcher } from 'react-router';
import { focusFirstInvalidField } from '../../lib/focus-first-invalid-field';
import { useAppForm } from '../../lib/form-context';
import { getServerFormError, mergeServerErrors } from '../../lib/form-utils';
import { Button } from '../design-system/button';
import { FieldMessage } from '../design-system/field';
import { Heading } from '../design-system/heading';
import type { action } from './action';
import type { NewsletterSchema } from './schema';
import { newsletterSchema } from './schema';

const formOpts = formOptions({
	canSubmitWhenInvalid: true,
	defaultValues: {
		first_name: '',
		last_name: '',
		email: '',
		gender: '',
		token: '',
	},
	validators: {
		onSubmit: newsletterSchema,
		onDynamic: newsletterSchema,
	},
});

type NewsletterSignupProps = {
	/** Seed values, e.g. dev fixtures. */
	defaultValues?: Partial<NewsletterSchema>;
};

export function NewsletterSignup({ defaultValues }: NewsletterSignupProps = {}) {
	const formRef = useRef<HTMLFormElement>(null);
	const fetcher = useFetcher<typeof action>({
		key: 'newsletter-form',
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
				action: '/api/newsletter',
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
		<article className="mx-auto w-full max-w-7xl bg-gray-100" id="signup">
			<div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
				<Heading className="text-center" size="2">
					Don't miss out, join the club
				</Heading>
				<span className="sr-only">Sign up for our newsletter</span>
				<fetcher.Form
					action="/api/newsletter"
					className="w-full py-8 sm:flex"
					method="post"
					name="newsletter_signup_form"
					noValidate
					onSubmit={(event) => {
						event.preventDefault();
						event.stopPropagation();
						void form.handleSubmit();
					}}
					ref={formRef}
				>
					<div className="grid w-full gap-x-6 gap-y-2 sm:grid-cols-4">
						<form.AppField name="first_name">
							{(field) => (
								<div className="sm:col-span-2">
									<field.TextField
										autoCapitalize="words"
										autoComplete="given-name"
										autoCorrect="off"
										label="First name"
										spellCheck={false}
									/>
								</div>
							)}
						</form.AppField>

						<form.AppField name="last_name">
							{(field) => (
								<div className="sm:col-span-2">
									<field.TextField
										autoCapitalize="words"
										autoComplete="family-name"
										autoCorrect="off"
										label="Last name"
										spellCheck={false}
									/>
								</div>
							)}
						</form.AppField>

						<form.AppField name="email">
							{(field) => (
								<div className="sm:col-span-4">
									<field.TextField
										autoComplete="email"
										autoCorrect="off"
										label="Email address"
										spellCheck={false}
										type="email"
									/>
								</div>
							)}
						</form.AppField>

						<form.AppField name="gender">
							{(field) => (
								<field.RadioGroup
									className="sm:col-span-4"
									legend="Which list would you like to sign up to?"
									options={['Ladies', 'Mens']}
								/>
							)}
						</form.AppField>

						<form.AppField name="token">
							{(field) => <field.Turnstile className="sm:col-span-4" resetSignal={fetcher.data} />}
						</form.AppField>

						<form.Subscribe selector={(state) => state.isSubmitting}>
							{(isSubmitting) => (
								<Button className="sm:col-span-4" isLoading={isSubmitting || isPending} type="submit" variant="neutral">
									Join
								</Button>
							)}
						</form.Subscribe>

						{/* One reserved line for the response, so the error or thank-you message doesn't push the content below. */}
						<div className="min-h-5 sm:col-span-4">
							{formError ? (
								<FieldMessage
									className="starting:opacity-0 transition-opacity duration-200 ease-ui"
									id="newsletter-form-error"
									message={formError}
									tone="critical"
								/>
							) : null}
							{/* Always mounted so the live region exists before its content changes; otherwise screen readers may not announce it. */}
							<div aria-live="polite" role="status">
								{showSuccessMessage ? (
									<FieldMessage
										className="starting:opacity-0 transition-opacity duration-200 ease-ui"
										message="Thank you for subscribing!"
										tone="positive"
									/>
								) : null}
							</div>
						</div>
					</div>
				</fetcher.Form>
				<div className="prose text-center text-gray-600">
					<p>* by clicking join, you agree to receive our newsletter as well as top tips to improve your game</p>
				</div>
			</div>
		</article>
	);
}
