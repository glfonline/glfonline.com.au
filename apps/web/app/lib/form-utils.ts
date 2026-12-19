import { mergeForm } from '@tanstack/react-form';

type ServerFormStateLike = {
	errorMap?: {
		onServer?: unknown;
	};
	meta?: {
		errors?: Array<{
			message: string;
		}>;
	};
};

type FetcherDataLike = { type: 'success' } | { type: 'error'; formState: ServerFormStateLike } | undefined;

/**
 * Merges a server response's field errors into the form.
 *
 * Only `errorMap` is merged. Server error responses carry `values: undefined` (from `initialFormState`), and merging that
 * would wipe everything the user typed. Form-level errors (`meta`) are not part of the form store, so they are read
 * from the response with `getServerFormError` instead.
 */
export function mergeServerErrors<TForm extends Parameters<typeof mergeForm>[0]>(
	baseForm: TForm,
	data: FetcherDataLike,
): TForm {
	const errorMap = data?.type === 'error' ? data.formState.errorMap : undefined;
	if (!errorMap) return baseForm;
	return mergeForm(baseForm, { errorMap } as Parameters<typeof mergeForm>[1]) as TForm;
}

/** The first form-level (not field-level) error message in a server response, if any. */
export function getServerFormError(data: FetcherDataLike): string | undefined {
	if (data?.type !== 'error') return undefined;
	return data.formState.meta?.errors?.[0]?.message;
}
