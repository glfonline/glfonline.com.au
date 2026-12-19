import { Link, useSearchParams } from 'react-router';
import { ContactForm } from '../components/contact-form/form';
import type { FormFixtureName } from '../components/form-fixtures';
import { formFixtures } from '../components/form-fixtures';
import { NewsletterSignup } from '../components/newsletter/form';

/** Dev-only playground: renders the forms with worst-case fixtures. 404s in production. */
export function loader() {
	if (!import.meta.env.DEV) {
		throw new Response('Not Found', { status: 404 });
	}
	return null;
}

const states: Array<{ label: string; value: FormFixtureName }> = [
	{ label: 'Empty', value: 'empty' },
	{ label: 'Demo data', value: 'demo' },
	{ label: 'Worst case', value: 'worst' },
	{ label: 'One char', value: 'one' },
];

function isFixtureName(value: string | null): value is FormFixtureName {
	return value != null && value in formFixtures;
}

export default function DevFormsPage() {
	const [searchParams] = useSearchParams();
	const param = searchParams.get('data');
	const current: FormFixtureName = isFixtureName(param) ? param : 'demo';
	const fixture = formFixtures[current];

	return (
		<>
			{/* `key` remounts the forms so new default values apply */}
			<ContactForm defaultValues={fixture.contact} key={`contact-${current}`} />
			<NewsletterSignup defaultValues={fixture.newsletter} key={`newsletter-${current}`} />
			<nav
				aria-label="Fixture data"
				className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-gray-200 p-1 font-sans text-xs shadow"
			>
				{states.map((state) => (
					<Link
						aria-current={state.value === current ? 'page' : undefined}
						className="rounded-full px-3 py-1 text-gray-700 aria-[current=page]:bg-white aria-[current=page]:text-black"
						key={state.value}
						replace
						to={`?data=${state.value}`}
					>
						{state.label}
					</Link>
				))}
			</nav>
		</>
	);
}
