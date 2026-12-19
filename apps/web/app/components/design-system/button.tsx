import { clsx } from 'clsx';
import { useCallback, useRef } from 'react';
import { mergeRefs } from '../../lib/merge-refs';
import type { ButtonVariantProps } from './get-button-styles';
import { getButtonStyles } from './get-button-styles';
import { Spinner } from './spinner';

export function Button({
	children,
	className,
	disabled = false,
	isLoading = false,
	onClick,
	ref,
	size,
	type = 'button',
	variant,
	...consumerProps
}: ButtonProps) {
	const internalRef = useRef<HTMLButtonElement>(null);
	const handleOnClick = useCallback(
		(event: React.MouseEvent<HTMLButtonElement>) => {
			internalRef.current?.focus();
			if (isLoading) return;
			if (onClick) onClick(event);
		},
		[isLoading, onClick],
	);

	const isDisabled = Boolean(disabled) || isLoading;

	return (
		<button
			{...consumerProps}
			className={getButtonStyles({
				// `relative` anchors the loading spinner overlay.
				className: clsx('relative', className),
				isLoading,
				size,
				variant,
			})}
			disabled={isDisabled || undefined}
			onClick={handleOnClick}
			ref={mergeRefs(internalRef, ref)}
			type={type}
		>
			{/* The label stays in place (transparent while loading) so the button never changes size or reflows. */}
			<span
				className={clsx(
					'inline-flex items-center gap-2 transition-opacity duration-150 ease-ui',
					isLoading && 'opacity-0',
				)}
			>
				{children}
			</span>
			<span
				aria-live="assertive"
				className={clsx(isLoading ? 'absolute inset-0 flex items-center justify-center' : 'sr-only')}
			>
				{isLoading && (
					<>
						<Spinner className="text-current starting:opacity-0 transition-opacity duration-150 ease-ui" />
						<span className="sr-only">Loading</span>
					</>
				)}
			</span>
		</button>
	);
}

export type ButtonProps = React.ComponentPropsWithRef<'button'> & ButtonVariantProps;
