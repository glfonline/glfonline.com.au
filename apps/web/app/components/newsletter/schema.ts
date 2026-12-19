import { z } from 'zod';

export const newsletterSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, 'Email is required')
		.max(254, 'Email must be 254 characters or fewer')
		.pipe(z.email('Invalid email')),
	first_name: z.string().min(1, 'First name is required').max(100, 'First name must be 100 characters or fewer'),
	gender: z.string().min(1, 'Choose a list to join'),
	last_name: z.string().min(1, 'Last name is required').max(100, 'Last name must be 100 characters or fewer'),
	token: z.string().min(1, 'Please complete the verification check'),
});

export type NewsletterSchema = z.infer<typeof newsletterSchema>;
