import type { ContactFormSchema } from './contact-form/schema';
import type { NewsletterSchema } from './newsletter/schema';

/**
 * Dev-only fixtures for stress-testing the contact and newsletter forms with
 * realistic worst-case input. Rendered by `routes/dev.forms.tsx`.
 */
export type FormFixture = {
	contact: Partial<ContactFormSchema>;
	newsletter: Partial<NewsletterSchema>;
};

export const formFixtures = {
	demo: {
		contact: {
			first_name: 'Jane',
			last_name: 'Doe',
			email: 'jane@example.com',
			phone_number: '0412 345 678',
			subject: 'Sizing question',
			message: 'Hi, does the Ladies polo run true to size?',
		},
		newsletter: {
			first_name: 'Jane',
			last_name: 'Doe',
			email: 'jane@example.com',
			gender: 'Ladies',
		},
	},
	worst: {
		contact: {
			first_name: 'Aleksandra',
			last_name: 'Wiśniewska-Kowalczyk',
			email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
			phone_number: '+61 (0)412 345 678 ext. 1234',
			subject:
				"Re: Order #GLF-100234 — Ladies' driver arrived with the wrong shaft flex (Regular instead of Senior), can I swap it?",
			message: [
				'Hi team,',
				'',
				'I ordered from https://www.glfonline.com.au/ladies/products/some-very-long-product-handle-that-goes-on-and-on-forever and it arrived with the wrong flex.',
				'',
				'<b>Please</b> call me back & let me know — thanks!! 🏌️‍♀️',
			].join('\n'),
		},
		newsletter: {
			first_name: 'Nguyễn Thị Ngọc',
			last_name: 'Montgomery-Fitzwilliam III',
			email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
			gender: '',
		},
	},
	one: {
		contact: {
			first_name: 'J',
			last_name: 'O',
			email: 'a@b.co',
			phone_number: '12345678',
			subject: '?',
			message: 'x',
		},
		newsletter: {
			first_name: 'J',
			last_name: '王',
			email: 'a@b.co',
			gender: 'Mens',
		},
	},
	empty: {
		contact: {},
		newsletter: {},
	},
} satisfies Record<string, FormFixture>;

export type FormFixtureName = keyof typeof formFixtures;
