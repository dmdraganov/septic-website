'use client';

import { ModelSelect } from '@/modules/products/presentation/ui/components/ModelSelect';
import { useRequestSelector, useRequestTopics } from '../hooks/useRequest';
import { ConsentField } from '@/modules/legal-documents/presentation/components/ConsentField';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { FormLoadFeedback } from '@/shared/presentation/components/forms/FormLoadFeedback';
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
  const { options, status: optionsStatus, load } = usePublicRequestOptions();
  const optionsLoading =
    optionsStatus === 'loading' || optionsStatus === 'retrying';
  useEffect(() => {
    void load();
  }, [load]);
  const submissionError = useRequestSelector((state) => state.submissionError);
  const { consentVersionId, setConsentVersionId, consentStatus, retry } =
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
  const optionsErrorId = `${id}-options-error`;
  const topicField = getFormFieldProps('topicId');
  const modelField = getFormFieldProps('productId');
  const canSubmit = consentVersionId !== null && options !== null;

  return (
    <form
      className="request-form"
      noValidate
      aria-busy={isSubmitting}
      onSubmit={(event) => {
        if (canSubmit) void submit(event);
        else event.preventDefault();
      }}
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
            <PhoneInput {...getInputProps('phone')} required />
          </FormField>
        </div>
        <FormField
          {...getFormFieldProps('locality')}
          label="Где находится участок? *"
        >
          <input
            {...getInputProps('locality', `${id}-locality-help`)}
            autoComplete="address-level2"
            placeholder="Например, под Истрой, СНТ «Ромашка»"
            required
          />
          <span id={`${id}-locality-help`} className="caption">
            Укажите ближайший населённый пункт или СНТ. До 50 символов.
          </span>
        </FormField>
        <FormField {...topicField} label="Тема обращения *">
          {optionsLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : (
            <select
              key={options ? 'ready' : 'unavailable'}
              {...(options
                ? getInputProps('topicId')
                : { id: topicField.id, 'aria-describedby': optionsErrorId })}
              disabled={!options}
              required
            >
              {options ? (
                topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))
              ) : (
                <option value="">Темы недоступны</option>
              )}
            </select>
          )}
        </FormField>
        <FormField {...modelField} label="Модель">
          {optionsLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : (
            <ModelSelect
              key={options ? 'ready' : 'unavailable'}
              valueKey="id"
              emptyLabel={options ? undefined : 'Модели недоступны'}
              {...(options
                ? getInputProps('productId')
                : { id: modelField.id, 'aria-describedby': optionsErrorId })}
              disabled={!options}
            />
          )}
          <FormLoadFeedback
            status={optionsStatus}
            loadingMessage="Загружаем темы и модели…"
            errorMessage="Не удалось загрузить темы обращения и модели."
            retryLabel="Повторить загрузку тем и моделей"
            onRetry={() => void load()}
            controlId={topicField.id}
            errorId={optionsErrorId}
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
          purpose="для ответа на заявку"
          {...register('consent')}
          loadStatus={consentStatus}
          onRetry={retry}
          error={errors.consent?.message}
        />
        <SubmitButton submitting={isSubmitting} disabled={!canSubmit}>
          Отправить заявку
        </SubmitButton>
      </fieldset>
    </form>
  );
}
