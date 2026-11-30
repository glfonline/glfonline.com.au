import { BLOG_PAGE_QUERY, BLOG_POSTS_COUNT_QUERY, sanityClient } from '@glfonline/sanity-client';
import { z } from 'zod';
import { postSchema } from './post-schema';

const postsSchema = z.array(postSchema);

export async function getBlogPosts({ limit, offset }: { limit: number; offset: number }) {
	const posts = await sanityClient.fetch(BLOG_PAGE_QUERY, {
		end: offset + limit,
		offset,
	});
	return postsSchema.parse(posts);
}

export async function getBlogPostCount() {
	return sanityClient.fetch(BLOG_POSTS_COUNT_QUERY);
}
