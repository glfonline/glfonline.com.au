import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export const getButtonStyles = cva(
	[
		'inline-flex touch-manipulation select-none items-center justify-center gap-2 whitespace-nowrap border font-bold uppercase focus:outline-hidden focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
		// Colour changes use a gentle `ease`; the press uses the strong ease-out curve so it registers instantly.
		'[transition:color_150ms_ease,background-color_150ms_ease,border-color_150ms_ease,opacity_150ms_ease,scale_160ms_var(--ease-ui)]',
		'enabled:active:scale-[0.97] motion-reduce:enabled:active:scale-100',
	],
	{
		variants: {
			variant: {
				outline: [
					'bg-white border-black text-black',
					'hover:bg-gray-900 hover:text-white',
					'focus-visible:ring-brand focus-visible:ring-offset-2',
				],
				brand: [
					'border-transparent bg-brand-primary text-white',
					'hover:bg-white hover:text-black',
					'focus-visible:ring-brand/75',
				],
				neutral: [
					'bg-gray-900 text-white border-transparent',
					'hover:bg-gray-800',
					'focus-visible:ring-brand focus-visible:ring-offset-2',
				],
			},
			size: {
				small: 'px-3 h-8 text-sm',
				regular: 'px-6 h-12 text-base',
			},
			isLoading: {
				true: 'cursor-wait! disabled:opacity-100!',
				false: '',
			},
		},
		defaultVariants: {
			isLoading: false,
			size: 'regular',
			variant: 'outline',
		},
	},
);

export type ButtonVariantProps = VariantProps<typeof getButtonStyles>;
