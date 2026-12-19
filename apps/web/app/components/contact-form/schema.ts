import { z } from 'zod';

export const contactFormSchema = z.object({
	agree_to_privacy_policy: z.boolean().refine((val) => val === true, 'You must agree to the privacy policy'),
	email: z
		.string()
		.trim()
		.min(1, 'Email is required')
		.max(254, 'Email must be 254 characters or fewer')
		.pipe(z.email('Invalid email')),
	first_name: z.string().min(1, 'First name is required').max(100, 'First name must be 100 characters or fewer'),
	last_name: z.string().min(1, 'Last name is required').max(100, 'Last name must be 100 characters or fewer'),
	message: z.string().min(1, 'Message is required').max(5000, 'Message must be 5,000 characters or fewer'),
	phone_number: z
		.string()
		.min(1, 'Phone number is required')
		.min(8, 'Invalid phone number')
		.max(30, 'Phone number must be 30 characters or fewer'),
	subject: z.string().min(1, 'Subject is required').max(200, 'Subject must be 200 characters or fewer'),
	token: z.string().min(1, 'Please complete the verification check'),
});

export type ContactFormSchema = z.infer<typeof contactFormSchema>;
