import { createClient } from '@sanity/client';
import './sanity.types';

export const sanityClient = createClient({
	apiVersion: '2026-11-30',
	dataset: 'production',
	perspective: 'published',
	projectId: 'zah69run',
	useCdn: true,
});
