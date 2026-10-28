'use client';

import { ModelSelect } from '@/modules/products/presentation/ui/components/ModelSelect';
import { useRequest } from '../hooks/useRequest';
import { ConsentField } from '@/shared/presentation/components/forms/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { useRequestForm } from '../hooks/useRequestForm';
import { RequestSuccess } from '../components/RequestSuccess';

export function RequestForm({ inDialog = false }: { inDialog?: boolean }) {
  const { resetVersion, status } = useRequest();
  if (status === 'success') return <RequestSuccess inDialog={inDialog} />;
  return <RequestFields key={resetVersion} />;
}

function RequestFields() {
  const { topics, submissionError } = useRequest();
  const {
    id,
    errors,
    register,
    validationMessage,
    isSubmitting,
    getFormFieldProps,
    getInputProps,
    submit,
  } = useRequestForm();

  return (
    <form
      className="request-form"
      noValidate
      aria-busy={isSubmitting}
      onSubmit={submit}
    >
      <FormFeedback message={validationMessage} />
      {submissionError && (
        <p className="field-error" role="alert">
          {submissionError}
        </p>
      )}
      <fieldset className="request-fields" disabled={isSubmitting}>
        <div className="form-grid">
          <FormField {...getFormFieldProps('name')} label="Ваше имя *">
            <input
              {...getInputProps('name')}
              autoComplete="given-name"
              placeholder="Например, Александр…"
              required
            />
          </FormField>
          <FormField {...getFormFieldProps('phone')} label="Телефон *">
            <input
              {...getInputProps('phone')}
              type="tel"
              autoComplete="tel"
              placeholder="+7 999 123 45 67…"
              required
            />
          </FormField>
        </div>
        <FormField
          {...getFormFieldProps('locality')}
          label="Населённый пункт *"
        >
          <input
            {...getInputProps('locality', `${id}-locality-help`)}
            autoComplete="address-level2"
            placeholder="Например, Истра…"
            required
          />
          <span id={`${id}-locality-help`} className="caption">
            Где планируется установка или обслуживание
          </span>
        </FormField>
        <FormField {...getFormFieldProps('topicId')} label="Тема обращения *">
          <select {...getInputProps('topicId')} required>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField {...getFormFieldProps('productId')} label="Модель">
          <ModelSelect valueKey="id" {...getInputProps('productId')} />
        </FormField>
        <FormField {...getFormFieldProps('text')} label="Комментарий">
          <textarea
            {...getInputProps('text', `${id}-text-help`)}
            placeholder="Например, дом для 4 человек, проживание по выходным…"
            autoComplete="off"
            rows={4}
          />
          <span id={`${id}-text-help`} className="caption">
            До 255 символов
          </span>
        </FormField>
        <ConsentField
          {...register('consent')}
          error={errors.consent?.message}
        />
        <SubmitButton submitting={isSubmitting}>Отправить заявку</SubmitButton>
      </fieldset>
    </form>
  );
}
