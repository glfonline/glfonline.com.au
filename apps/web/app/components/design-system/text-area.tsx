import { clsx } from 'clsx';
import { TextArea as AriaTextArea } from 'react-aria-components/TextArea';
import { TextField as AriaTextField, FieldError, Label, Text } from 'react-aria-components/TextField';
import { ExclamationCircleIcon } from '../vectors/exclamation-circle-icon';
import { fieldControlClasses } from './text-field';

export type TextAreaProps = {
	/** Concisely label the field. */
	label: string;
	/** Provide additional information that will aid user input. */
	description?: string;
	/** Validation message to surface for the field. */
	errorMessage?: string;
	/** Additional classes for the field wrapper (e.g. grid placement). */
	className?: string;
	rows?: number;
	/** HTML autocomplete token so the browser can autofill the field. */
	autoComplete?: React.HTMLInputAutoCompleteAttribute;
	placeholder?: string;
	autoFocus?: boolean;
	isDisabled?: boolean;
	isRequired?: boolean;
	name?: string;
	onBlur?: React.FocusEventHandler<Element>;
	onChange?: (value: string) => void;
	value?: string;
};

export function TextArea({
	label,
	description,
	errorMessage,
	className,
	isRequired,
	rows,
	autoComplete,
	placeholder,
	...fieldProps
}: TextAreaProps) {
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
			<AriaTextArea
				autoComplete={autoComplete}
				className={clsx(fieldControlClasses, 'min-h-24')}
				placeholder={placeholder}
				rows={rows ?? 4}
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
