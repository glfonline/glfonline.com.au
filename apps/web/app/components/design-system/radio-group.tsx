import { clsx } from 'clsx';
import {
	RadioGroup as AriaRadioGroup,
	FieldError,
	Label,
	RadioButton,
	RadioField,
	Text,
} from 'react-aria-components/RadioGroup';
import { ExclamationCircleIcon } from '../vectors/exclamation-circle-icon';

type RadioOption = { label: string; value: string };

function toOption(option: RadioOption | string): RadioOption {
	return typeof option === 'string' ? { label: option, value: option } : option;
}

export type RadioGroupProps = {
	/** Labels the group of options. */
	legend: string;
	/** Provide additional information that will aid user input. */
	description?: string;
	/** Validation message to surface for the group. */
	errorMessage?: string;
	/** Additional classes for the group wrapper (e.g. grid placement). */
	className?: string;
	options: ReadonlyArray<RadioOption | string>;
	isDisabled?: boolean;
	isRequired?: boolean;
	name?: string;
	onBlur?: React.FocusEventHandler<Element>;
	onChange?: (value: string) => void;
	value?: string;
};

export function RadioGroup({
	className,
	description,
	errorMessage,
	isRequired,
	legend,
	options,
	value,
	...fieldProps
}: RadioGroupProps) {
	return (
		<AriaRadioGroup
			{...fieldProps}
			className={clsx('flex flex-col gap-1', className)}
			isInvalid={Boolean(errorMessage)}
			isRequired={isRequired}
			validationBehavior="aria"
			// Forms hold "nothing chosen" as ''. React Aria needs null for that: given '', it treats '' as the
			// selection, matches no radio, and makes every radio tabindex=-1, so Tab skips the whole group.
			value={value === '' ? null : value}
		>
			<Label className="text-gray-700 text-sm">{legend}</Label>
			{description ? (
				<Text className="text-gray-600" slot="description">
					{description}
				</Text>
			) : null}
			<div className="mt-1 sm:flex sm:items-center sm:gap-x-10">
				{options.map((option) => {
					const { label, value } = toOption(option);
					return (
						<RadioField key={value} value={value}>
							<RadioButton className="group flex min-h-10 touch-manipulation select-none items-center gap-3 font-medium text-gray-700 text-sm data-disabled:text-gray-400">
								<span className="flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white group-data-invalid:border-red-500 group-data-selected:border-brand-primary group-data-selected:bg-brand-primary group-data-focused:ring group-data-focused:ring-brand-primary-light group-data-focused:ring-offset-2">
									<span className="h-1.5 w-1.5 rounded-full bg-white opacity-0 group-data-selected:opacity-100" />
								</span>
								{label}
							</RadioButton>
						</RadioField>
					);
				})}
			</div>
			{/* Reserve one line so an error appearing or clearing doesn't move the fields below. */}
			<div className="min-h-5">
				<FieldError className="flex items-start gap-1 text-red-600 text-sm">
					<ExclamationCircleIcon className="h-5 w-5 shrink-0" />
					<span className="wrap-anywhere min-w-0">{errorMessage}</span>
				</FieldError>
			</div>
		</AriaRadioGroup>
	);
}
