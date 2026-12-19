import { clsx } from 'clsx';
import { TextField as AriaTextField, FieldError, Input, Label, Text } from 'react-aria-components/TextField';
import { ExclamationCircleIcon } from '../vectors/exclamation-circle-icon';

export type TextFieldProps = {
	/** Concisely label the field. */
	label: string;
	/** Provide additional information that will aid user input. */
	description?: string;
	/** Validation message to surface for the field. */
	errorMessage?: string;
	/** Additional classes for the field wrapper (e.g. grid placement). */
	className?: string;
	type?: React.HTMLInputTypeAttribute;
	/** HTML autocomplete token so the browser can autofill the field. */
	autoComplete?: React.HTMLInputAutoCompleteAttribute;
	placeholder?: string;
	/** Mobile keyboard hints. Turn autocorrect off for names and emails, where it "fixes" correct input. */
	autoCapitalize?: 'none' | 'off' | 'sentences' | 'words' | 'characters';
	autoCorrect?: 'on' | 'off';
	spellCheck?: boolean;
	enterKeyHint?: React.InputHTMLAttributes<HTMLInputElement>['enterKeyHint'];
	autoFocus?: boolean;
	isDisabled?: boolean;
	isRequired?: boolean;
	name?: string;
	onBlur?: React.FocusEventHandler<Element>;
	onChange?: (value: string) => void;
	value?: string;
};

// The control is a real <input>, so native `focus:` matches the previous
// design system (a ring on any focus — mouse or keyboard).
export const fieldControlClasses =
	'block w-full border border-gray-300 bg-white transition focus:border-brand-300 focus:ring focus:ring-brand-400 focus:ring-offset-2 group-data-invalid:border-red-300 group-data-invalid:focus:border-red-300 group-data-invalid:focus:ring-red-400';

export function TextField({
	label,
	description,
	errorMessage,
	className,
	isRequired,
	type,
	autoComplete,
	placeholder,
	autoCapitalize,
	autoCorrect,
	spellCheck,
	enterKeyHint,
	...fieldProps
}: TextFieldProps) {
	return (
		<AriaTextField
			{...fieldProps}
			className={clsx('group flex flex-col gap-1', className)}
			isInvalid={Boolean(errorMessage)}
			isRequired={isRequired}
			validationBehavior="aria"
		>
			<Label className="text-gray-700 text-sm group-data-disabled:text-gray-400">{label}</Label>
			{description ? (
				<Text className="text-gray-600" slot="description">
					{description}
				</Text>
			) : null}
			<Input
				autoCapitalize={autoCapitalize}
				autoComplete={autoComplete}
				autoCorrect={autoCorrect}
				className={clsx(fieldControlClasses, 'h-12')}
				enterKeyHint={enterKeyHint}
				placeholder={placeholder}
				spellCheck={spellCheck}
				type={type ?? 'text'}
			/>
			{/* Reserve one line so an error appearing or clearing doesn't move the fields below. */}
			<div className="min-h-5">
				<FieldError className="flex items-start gap-1 text-red-600 text-sm">
					<ExclamationCircleIcon className="h-5 w-5 shrink-0" />
					<span className="wrap-anywhere min-w-0">{errorMessage}</span>
				</FieldError>
			</div>
		</AriaTextField>
	);
}
