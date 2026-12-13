import { XMarkIcon } from '@heroicons/react/20/solid';
import { useEffect, useState } from 'react';
import { Button } from 'react-aria-components/Button';
import { Text } from 'react-aria-components/Text';
import {
	UNSTABLE_Toast as Toast,
	UNSTABLE_ToastContent as ToastContent,
	UNSTABLE_ToastQueue as ToastQueue,
	UNSTABLE_ToastRegion as ToastRegion,
} from 'react-aria-components/Toast';
import { useLocation } from 'react-router';
import { CLEAR_DISCOUNT_NOTICE_COOKIE, getDiscountNoticeCode } from '../lib/discount-notice';

type DiscountNotice = { code: string };

const DISCOUNT_TOAST_TIMEOUT_MS = 6000;

/** Confirms a `/discount/:code` link once, after its redirect. */
export function DiscountToast() {
	const [queue] = useState(() => new ToastQueue<DiscountNotice>({ maxVisibleToasts: 1 }));
	const { key: locationKey } = useLocation();

	// Checked on every navigation because `/discount/:code` can also be reached
	// by a client-side redirect, which sets the cookie without a page load.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `locationKey` triggers the re-check.
	useEffect(() => {
		const code = getDiscountNoticeCode(document.cookie);
		if (!code) return;

		// Clear before showing so a refresh or a second effect run cannot repeat it.
		// biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing from older Safari and Firefox.
		document.cookie = CLEAR_DISCOUNT_NOTICE_COOKIE;
		queue.add({ code }, { timeout: DISCOUNT_TOAST_TIMEOUT_MS });
	}, [locationKey, queue]);

	return (
		<ToastRegion
			aria-label="Notifications"
			className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 outline-hidden sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
			queue={queue}
		>
			{({ toast }) => (
				<Toast
					className="flex w-full max-w-sm starting:translate-y-2 items-start gap-3 rounded-md bg-white p-4 starting:opacity-0 shadow-lg outline-hidden ring-1 ring-black/5 transition duration-300 ease-out data-focus-visible:ring-2 data-focus-visible:ring-brand-primary motion-reduce:transition-none"
					toast={toast}
				>
					<ToastContent className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
						<Text className="break-words font-bold text-gray-900" slot="title">
							Discount code {toast.content.code} saved
						</Text>
						<Text className="text-gray-600" slot="description">
							You’ll see it at checkout if it applies to your order.
						</Text>
					</ToastContent>
					<Button
						className="-m-1 inline-flex shrink-0 items-center justify-center rounded-md p-1 text-gray-400 outline-hidden data-hovered:text-gray-500 data-focus-visible:ring-2 data-focus-visible:ring-brand-primary"
						slot="close"
					>
						{/* The `close` slot supplies a localised "Close" label. */}
						<XMarkIcon aria-hidden="true" className="h-5 w-5" />
					</Button>
				</Toast>
			)}
		</ToastRegion>
	);
}
