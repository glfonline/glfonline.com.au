import { FEATURED_BLOG_POST_QUERY, sanityClient } from '@glfonline/sanity-client';
import { postSchema } from './post-schema';

export async function getFeaturedBlogPost() {
	const post = await sanityClient.fetch(FEATURED_BLOG_POST_QUERY);
	return post ? postSchema.parse(post) : undefined;
}
