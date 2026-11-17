'use client';

import { ModelSelect } from '@/modules/products/presentation/ui/components/ModelSelect';
import { useRequestSelector, useRequestTopics } from '../hooks/useRequest';
import { ConsentField } from '@/modules/legal-documents/presentation/components/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { PhoneInput } from '@/shared/presentation/components/forms/PhoneInput';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { useConsentVersion } from '@/modules/legal-documents/presentation/hooks/useConsentVersion';
import { useRequestForm } from '../hooks/useRequestForm';
import { RequestSuccess } from '../components/RequestSuccess';
import { useEffect } from 'react';
import { usePublicRequestOptions } from '../model/request-options-context';

export function RequestForm({ inDialog = false }: { inDialog?: boolean }) {
  const resetVersion = useRequestSelector((state) => state.resetVersion);
  const status = useRequestSelector((state) => state.status);
  if (status === 'success') return <RequestSuccess inDialog={inDialog} />;
  return <RequestFields key={resetVersion} />;
}

function RequestFields() {
  const topics = useRequestTopics();
  const { options, failed: optionsFailed, load } = usePublicRequestOptions();
  useEffect(() => {
    void load();
  }, [load]);
  const submissionError = useRequestSelector((state) => state.submissionError);
  const { consentVersionId, setConsentVersionId, failed, retry } =
    useConsentVersion();
  const {
    id,
    errors,
    register,
    validationMessage,
    isSubmitting,
    getFormFieldProps,
    getInputProps,
    submit,
  } = useRequestForm(consentVersionId, setConsentVersionId);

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
      {optionsFailed ? (
        <div>
          <p className="field-error" role="alert">
            Не удалось загрузить темы обращения и модели.
          </p>
          <button
            className="text-button"
            type="button"
            onClick={() => void load()}
          >
            Повторить загрузку
          </button>
        </div>
      ) : (
        !options && <p role="status">Загружаем параметры заявки…</p>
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
            <PhoneInput {...getInputProps('phone')} required />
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
        <FormField {...getFormFieldProps('address')} label="Адрес объекта">
          <input
            {...getInputProps('address')}
            maxLength={255}
            autoComplete="street-address"
          />
        </FormField>
        <FormField {...getFormFieldProps('topicId')} label="Тема обращения *">
          <select
            key={options ? 'ready' : 'loading'}
            {...getInputProps('topicId')}
            disabled={!options}
            required
          >
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField {...getFormFieldProps('productId')} label="Модель">
          <ModelSelect
            key={options ? 'ready' : 'loading'}
            valueKey="id"
            {...getInputProps('productId')}
            disabled={!options}
          />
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
          disabled={consentVersionId === null}
          error={errors.consent?.message}
        />
        {failed && (
          <div>
            <p className="field-error" role="alert">
              Не удалось загрузить согласие.
            </p>
            <button className="text-button" type="button" onClick={retry}>
              Повторить загрузку
            </button>
          </div>
        )}
        <SubmitButton
          submitting={isSubmitting}
          disabled={consentVersionId === null || !options}
        >
          Отправить заявку
        </SubmitButton>
      </fieldset>
    </form>
  );
}
