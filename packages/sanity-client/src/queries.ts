import { defineQuery } from 'groq';

const imageFields = `{
	asset->{_id, altText, path},
	crop{top, bottom, left, right},
	hotspot{x, y, height, width}
}`;

const postFields = `{
	_id,
	author->{name},
	"bodyRaw": body,
	categories[]->{title},
	mainImage${imageFields},
	publishedAt,
	slug{current},
	title
}`;

const brandFields = `{
	_id,
	label,
	href,
	image${imageFields},
	theme
}`;

export const BLOG_POST_QUERY = defineQuery(`*[_type == "post" && slug.current == $slug][0]${postFields}`);

export const BLOG_POSTS_COUNT_QUERY = defineQuery(`count(*[_type == "post"])`);

export const BLOG_PAGE_QUERY = defineQuery(
	`*[_type == "post"] | order(publishedAt desc) [$offset...$end]${postFields}`,
);

export const BLOG_SLUGS_QUERY = defineQuery(
	`*[_type == "post" && defined(slug.current)] | order(publishedAt desc) {"slug": slug.current}`,
);

export const FEATURED_BLOG_POST_QUERY = defineQuery(
	`*[_type == "post" && "Featured" in categories[]->title] | order(publishedAt desc) [0]${postFields}`,
);

export const MAIN_NAVIGATION_QUERY = defineQuery(`*[_type == "mainNavigation" && _id == "mainNavigation"][0]{
	navCategories[]{
		label,
		theme,
		featuredItems[]{
			_key,
			label,
			href,
			image${imageFields}
		},
		navSections[]{
			_key,
			label,
			items[]{_key, label, href}
		}
	},
	pages[]{_key, label, href}
}`);

export const HOME_PAGE_QUERY = defineQuery(`*[_type == "homePage" && _id == "home"][0]{
	heroImage${imageFields},
	heading,
	"descriptionRaw": description,
	themeCards[]{
		_key,
		heading,
		href,
		label,
		image${imageFields},
		theme
	},
	brandsWeLove[]->${brandFields}
}`);

export const ABOUT_PAGE_QUERY = defineQuery(`*[_type == "aboutPage" && _id == "about"][0]{
	sections[]{
		_key,
		aboutImage${imageFields},
		"contentRaw": content,
		subheading
	}
}`);

export const TESTIMONIALS_PAGE_QUERY = defineQuery(`*[_type == "testimonialsPage" && _id == "testimonials"][0]{
	heroImage${imageFields},
	testimonials[]{
		_key,
		author,
		"quoteRaw": quote,
		testimonialImage${imageFields}
	}
}`);

export const THEME_PAGE_QUERY = defineQuery(`*[_type == "themePage" && _id == $id][0]{
	_id,
	theme,
	collectionCards[]{
		_key,
		href,
		label,
		image${imageFields},
		span
	},
	brandsWeLove[]->${brandFields}
}`);

export const FAQ_PAGE_QUERY = defineQuery(`*[_type == "faqPage" && _id == "faqs"][0]{
	_id,
	heroImage${imageFields},
	faqs[]{"answerRaw": answer, question}
}`);
