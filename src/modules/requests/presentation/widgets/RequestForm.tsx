'use client';

import { ModelSelect } from '@/modules/products/presentation/ui/components/ModelSelect';
import { useRequest } from '../hooks/useRequest';
import { ConsentField } from '@/shared/presentation/components/forms/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { topics } from '../data/topics';
import { useRequestForm } from '../hooks/useRequestForm';
import { RequestSuccess } from '../components/RequestSuccess';

export function RequestForm({ inDialog = false }: { inDialog?: boolean }) {
  const { resetVersion, status } = useRequest();
  if (status === 'success') return <RequestSuccess inDialog={inDialog} />;
  return <RequestFields key={resetVersion} />;
}

function RequestFields() {
  const {
    id,
    errors,
    register,
    validationMessage,
    isSubmitting,
    getFieldProps,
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
      <fieldset className="request-fields" disabled={isSubmitting}>
        <div className="form-grid">
          <FormField
            id={`${id}-name`}
            label="Ваше имя *"
            error={errors.name?.message}
          >
            <input
              {...getFieldProps('name')}
              autoComplete="given-name"
              placeholder="Например, Александр…"
              required
            />
          </FormField>
          <FormField
            id={`${id}-phone`}
            label="Телефон *"
            error={errors.phone?.message}
          >
            <input
              {...getFieldProps('phone')}
              type="tel"
              autoComplete="tel"
              placeholder="+7 999 123 45 67…"
              required
            />
          </FormField>
        </div>
        <FormField
          id={`${id}-town`}
          label="Населённый пункт *"
          error={errors.town?.message}
        >
          <input
            {...getFieldProps('town', `${id}-town-help`)}
            autoComplete="address-level2"
            placeholder="Например, Истра…"
            required
          />
          <span id={`${id}-town-help`} className="caption">
            Где планируется установка или обслуживание
          </span>
        </FormField>
        <FormField
          id={`${id}-topic`}
          label="Тема обращения *"
          error={errors.topic?.message}
        >
          <select {...getFieldProps('topic')} required>
            {topics.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-model`} label="Модель">
          <ModelSelect {...getFieldProps('model')} />
        </FormField>
        <FormField id={`${id}-comment`} label="Комментарий">
          <textarea
            {...getFieldProps('comment')}
            placeholder="Например, дом для 4 человек, проживание по выходным…"
            autoComplete="off"
            rows={4}
          />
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
