import { useController } from 'react-hook-form';

import { PartnerRevealButton } from './partner-reveal-button';
import { PartnerTextField } from './partner-text-field';

import type { ChangeEvent, ComponentProps } from 'react';

import type { TPartnerFormApi } from '../use-partner-form';
import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

type TPartnerNumberFieldProps = Omit<
  ComponentProps<typeof PartnerTextField>,
  'form' | 'name' | 'onBlur' | 'onChange' | 'ref' | 'suffix' | 'value'
> & {
  form: TPartnerFormApi;
  name: 'taxCode' | 'identityNo';
  /** "Hiện" of the partner the form was filled from; a new one has nothing saved to show. */
  reveal?: IPartnerNumberReveal;
};

/**
 * "Mã số thuế" or "Số giấy tờ" of the partner form. The one saved for a person comes masked, with
 * "Hiện" beside it to see it in full, until another is typed, which reads in full as long as the
 * form is open (QT-34 c). Seeing it changes nothing: the form holds the mask as it came, which the
 * save leaves out, until the number itself is changed.
 */
export const PartnerNumberField = ({
  form,
  name,
  reveal,
  label,
  ...fieldProps
}: TPartnerNumberFieldProps) => {
  const {
    field: { ref, value, onBlur, onChange },
    formState: { defaultValues },
  } = useController({ control: form.control, name });
  const saved = defaultValues?.[name] ?? '';
  const isSaved = saved !== '' && value === saved;
  const inFull = reveal?.shown?.[name] ?? null;

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    // The number in full, typed back as it was, is the saved one again.
    onChange(event.target.value === inFull ? saved : event);
  };

  return (
    <PartnerTextField
      {...fieldProps}
      ref={ref}
      label={label}
      name={name}
      onBlur={onBlur}
      onChange={handleChange}
      value={isSaved ? (inFull ?? value) : value}
      suffix={
        reveal?.canReveal && isSaved ? (
          <PartnerRevealButton field={label} reveal={reveal} size="md" />
        ) : null
      }
    />
  );
};
