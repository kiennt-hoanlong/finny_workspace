import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getSampleEntryErrorField } from './sample-entry-error-text';
import { EMPTY_SAMPLE_ENTRY_FORM, toSampleEntryFormValues } from './sample-entry-view';
import { sampleEntryFormSchema } from './schemas';
import { useSampleEntryErrorText } from './use-sample-entry-error-text';

import type { ISampleEntry } from '@finny/shared';

import type { TSampleEntryErrorField } from './sample-entry-error-text';
import type { TSampleEntryFormValues } from './schemas';

/** The form of Bảng 4.11a and 4.11b; "Thêm" starts with the next code filled in (bước 2). */
export const useSampleEntryForm = (entry: ISampleEntry | null, nextCode: string) =>
  useForm<TSampleEntryFormValues>({
    resolver: zodResolver(sampleEntryFormSchema),
    defaultValues: entry
      ? toSampleEntryFormValues(entry)
      : { ...EMPTY_SAMPLE_ENTRY_FORM, code: nextCode },
  });

export type TSampleEntryForm = ReturnType<typeof useSampleEntryForm>;

/**
 * The sentence under a field: its own check, or the refusal of "Lưu" that belongs to it (4a under
 * the code, 4d under the name, 4b, 4c, 4e under the lines). Others show above the buttons.
 */
export const useSampleEntryFieldErrors = (form: TSampleEntryForm, saveError: unknown) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const { errors } = form.formState;
  const serverField = getSampleEntryErrorField(saveError);
  const errorOf = (field: TSampleEntryErrorField): string | undefined => {
    const message = field === 'lines' ? undefined : errors[field]?.message;
    if (message) return t(message);
    return serverField === field ? errorText(saveError) : undefined;
  };
  const refusal = saveError && serverField === null ? errorText(saveError) : null;
  return { errorOf, refusal };
};

export type TSampleEntryFieldError = ReturnType<typeof useSampleEntryFieldErrors>['errorOf'];
