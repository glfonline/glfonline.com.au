import { createRoutesStub, Link } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DISCOUNT_NOTICE_COOKIE_NAME, getDiscountNoticeCode } from '../lib/discount-notice';
import { DiscountToast } from './discount-toast';

const NOTIFICATIONS_REGION_NAME = /Notifications/;

/** Stands in for the `Set-Cookie` the `/discount/:code` redirect sends. */
async function setNotice(code: string) {
	await cookieStore.set({ name: DISCOUNT_NOTICE_COOKIE_NAME, path: '/', value: encodeURIComponent(code) });
}

afterEach(async () => {
	await cookieStore.delete(DISCOUNT_NOTICE_COOKIE_NAME);
	vi.useRealTimers();
});

function renderToast() {
	const Stub = createRoutesStub([
		{
			path: '/',
			Component: () => (
				<>
					<DiscountToast />
					<Link to="/other">Other page</Link>
				</>
			),
		},
		{ path: '/other', Component: () => <DiscountToast /> },
	]);
	return render(<Stub initialEntries={['/']} />);
}

describe('DiscountToast (browser)', () => {
	it('announces the stored code once and consumes the notice', async () => {
		await setNotice('SUMMER 10%');

		const screen = await renderToast();

		const toast = screen.getByRole('alertdialog');
		await expect.element(toast).toBeVisible();
		await expect.element(toast).toHaveTextContent('Discount code SUMMER 10% saved');
		await expect.element(toast).toHaveTextContent('You’ll see if it applies at checkout.');
		await expect.element(screen.getByRole('region', { name: NOTIFICATIONS_REGION_NAME })).toBeInTheDocument();
		expect(getDiscountNoticeCode(document.cookie)).toBeUndefined();
	});

	it('does not show again after a reload', async () => {
		await setNotice('WELCOME');
		const first = await renderToast();
		await expect.element(first.getByRole('alertdialog')).toBeVisible();
		await first.unmount();

		// A fresh mount stands in for a reload.
		await renderToast();

		expect(document.querySelector('[role="alertdialog"]')).toBeNull();
	});

	it('shows nothing without a notice', async () => {
		await renderToast();

		expect(document.querySelector('[role="alertdialog"]')).toBeNull();
	});

	it('is dismissed by its close button', async () => {
		await setNotice('WELCOME');
		const screen = await renderToast();

		await userEvent.click(screen.getByRole('button', { name: 'Close' }).element());

		await expect.element(screen.getByRole('alertdialog')).not.toBeInTheDocument();
	});

	it('dismisses itself after six seconds', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		await setNotice('WELCOME');
		const screen = await renderToast();
		await expect.element(screen.getByRole('alertdialog')).toBeVisible();

		// Hovering the toast pauses its timer, and an earlier test can leave the
		// pointer where it renders, so move the pointer away first.
		await userEvent.hover(screen.getByRole('link', { name: 'Other page' }).element());

		vi.advanceTimersByTime(5900);
		await expect.element(screen.getByRole('alertdialog')).toBeVisible();

		vi.advanceTimersByTime(200);
		await expect.element(screen.getByRole('alertdialog')).not.toBeInTheDocument();
	});

	it('shows a notice set by a client-side redirect', async () => {
		const screen = await renderToast();
		expect(document.querySelector('[role="alertdialog"]')).toBeNull();

		await setNotice('LATER');
		await userEvent.click(screen.getByRole('link', { name: 'Other page' }).element());

		await expect.element(screen.getByRole('alertdialog')).toHaveTextContent('Discount code LATER saved');
	});
});
