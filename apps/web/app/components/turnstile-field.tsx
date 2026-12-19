import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import type { BoundTurnstileObject } from 'react-turnstile';
import { Turnstile } from 'react-turnstile';
import { ClientOnly } from '../lib/use-client-only-mount';
import { FieldMessage } from './design-system/field';

const TURNSTILE_SITE_KEY = '0x4AAAAAAAC-VGG5RS47Tgsn';

export type TurnstileFieldProps = {
	name: string;
	value: string;
	errorMessage?: string;
	/** A new token from the widget. */
	onChange: (token: string) => void;
	/** The token was spent or expired; clear it without re-validating. */
	onClear: () => void;
	/**
	 * Turnstile tokens are single-use: the server spends one verifying a submission. Pass a value that changes whenever
	 * the server responds (e.g. the fetcher's `data`) and the widget fetches a fresh token, so a retry after an error
	 * doesn't fail verification.
	 */
	resetSignal?: unknown;
	className?: string;
};

export function TurnstileField({
	className,
	errorMessage,
	name,
	onChange,
	onClear,
	resetSignal,
	value,
}: TurnstileFieldProps) {
	const turnstileRef = useRef<BoundTurnstileObject | null>(null);
	const onClearRef = useRef(onClear);
	onClearRef.current = onClear;

	useEffect(() => {
		if (resetSignal === undefined) return;
		onClearRef.current();
		turnstileRef.current?.reset();
	}, [resetSignal]);

	const errorId = `${name}-error`;

	return (
		<div className={clsx('flex flex-col gap-1', className)}>
			<div className="flex min-h-16.25 items-center">
				<ClientOnly>
					{() => (
						<Turnstile
							className="*:w-full!"
							onExpire={onClear}
							onLoad={(_widgetId, bound) => {
								turnstileRef.current = bound;
							}}
							onVerify={onChange}
							sitekey={TURNSTILE_SITE_KEY}
							size="normal"
							style={{ width: '100%' }}
							theme="light"
						/>
					)}
				</ClientOnly>
				<input
					aria-describedby={errorMessage ? errorId : undefined}
					aria-invalid={errorMessage ? true : undefined}
					name={name}
					type="hidden"
					value={value}
				/>
			</div>
			{/* Reserve one line: the error clears when the widget verifies, which must not move the submit button. */}
			<div className="min-h-5">
				{errorMessage ? <FieldMessage id={errorId} message={errorMessage} tone="critical" /> : null}
			</div>
		</div>
	);
}
