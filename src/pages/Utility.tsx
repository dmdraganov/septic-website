'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ImagePlus } from 'lucide-react';
import {
  validateReview,
  validateReviewPhoto,
} from '../modules/site/data/validation';
import { useEnquiry } from '../modules/site/components/Enquiry';
import { DocumentPage } from '../modules/site/components/DocumentPage';
import { ConsentField } from '../modules/site/components/ConsentField';
import {
  FormFeedback,
  FormField,
  FormResult,
  ModelSelect,
  SubmitButton,
} from '../modules/site/components/Form';

export function NotFound() {
  return (
    <section className="utility-page container">
      <p className="section-label">
        <span>404</span>
        <span aria-hidden="true">/</span>Страница не найдена
      </p>
      <h1>
        Кажется, здесь
        <br />
        пока ничего нет
      </h1>
      <p className="intro">
        Возможно, адрес изменился. Вернитесь к моделям или свяжитесь с нами —
        поможем с выбором.
      </p>
      <div className="button-row">
        <Link className="button" href="/#products">
          Смотреть модели
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link className="button secondary" href="/contacts">
          Контакты
        </Link>
      </div>
    </section>
  );
}
export function Privacy() {
  return (
    <DocumentPage title="Политика обработки персональных данных">
      <h2>1. Общие положения и оператор</h2>
      <p>
        Политика описывает обработку персональных данных посетителей сайта
        «Септима» при обращениях по подбору, покупке, монтажу и обслуживанию
        септиков, а также при передаче отзывов. Обработка осуществляется с
        учётом Федерального закона от 27.07.2006 № 152-ФЗ «О персональных
        данных».
      </p>
      <p>
        Оператор: [Полное наименование оператора]. ИНН: [ИНН]. Адрес:
        [Юридический адрес]. Электронная почта для обращений по персональным
        данным: [Email оператора].
      </p>
      <h2>2. Цели и состав данных</h2>
      <p>
        Для ответа на заявку и подготовки предложения используются имя, телефон,
        населённый пункт, выбранная модель, тема обращения и сведения, которые
        вы включили в комментарий. Указывайте только данные, необходимые для
        решения вашей задачи.
      </p>
      <p>
        Для связи по отзыву и его рассмотрения используются имя, текст отзыва,
        выбранная модель и фотография автора. Публикация имени, фотографии и
        отзыва требует отдельного согласия на распространение персональных
        данных. Согласие на обработку в форме такую публикацию не разрешает.
      </p>
      <h2>3. Основания обработки</h2>
      <p>
        Обработка для указанных целей производится на основании вашего
        отдельного согласия. Если обращение приводит к заключению договора,
        данные, необходимые для его заключения и исполнения, могут
        обрабатываться на этом основании. Посещение сайта само по себе не
        означает согласия на обработку или рекламные рассылки.
      </p>
      <h2>4. Как работают формы</h2>
      <p>
        В текущем макете отправка заявки демонстрируется в интерфейсе без
        передачи данных на сервер. В рабочей версии по нажатию «Отправить
        заявку» данные будут передаваться оператору и сохраняться для обработки
        обращения. Неотправленный черновик сохраняется при закрытии диалога и
        удаляется после перезагрузки страницы.
      </p>
      <p>
        Отзыв отправляется через форму сайта вместе с выбранной фотографией. В
        рабочей версии по нажатию «Отправить отзыв» данные будут передаваться
        оператору для сохранения и проверки. В текущем макете отправка
        моделируется локально; данные и фотография на сервер не передаются.
      </p>
      <h2>5. Действия с данными и сроки</h2>
      <p>
        Для рассмотрения полученного обращения оператор может собирать,
        записывать, систематизировать, хранить, уточнять и использовать данные,
        а затем блокировать, удалять и уничтожать их. Обработка может
        осуществляться с использованием средств автоматизации и без них.
      </p>
      <p>
        Данные обрабатываются до завершения рассмотрения обращения или отзыва
        либо до отзыва согласия. После достижения цели или отзыва согласия
        данные удаляются в сроки, предусмотренные законом, если для дальнейшей
        обработки нет другого законного основания. Данные по договору хранятся в
        течение сроков, предусмотренных законом и договором.
      </p>
      <h2>6. Передача и защита данных</h2>
      <p>
        Доступ к полученным данным предоставляется лицам, которым он нужен для
        рассмотрения обращения. Передача и поручение обработки третьим лицам
        допускаются при наличии законного основания и соблюдении
        конфиденциальности. Оператор обязан применять организационные и
        технические меры защиты от неправомерного доступа, изменения и утраты
        данных.
      </p>
      <h2>7. Ваши права и отзыв согласия</h2>
      <p>
        Вы можете запросить сведения об обработке ваших данных, потребовать их
        уточнения, блокирования или удаления, отозвать согласие и обжаловать
        действия оператора в Роскомнадзоре или суде. Для обращения напишите на
        [Email оператора] или направьте письмо по адресу [Юридический адрес].
        Укажите данные, позволяющие найти ваше обращение, и содержание запроса.
      </p>
      <p>
        Отзыв согласия прекращает обработку на его основании. Обработка может
        продолжаться, если для неё есть иное предусмотренное законом основание.
        Актуальная редакция политики доступна на этой странице.
      </p>
      <Link className="arrow-link" href="/consent">
        Согласие на обработку персональных данных
        <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </DocumentPage>
  );
}

export function ReviewInvite({ token }: { token: string }) {
  const { setExtraDirty } = useEnquiry();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [model, setModel] = useState('');
  const [avatar, setAvatar] = useState('');
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState('');
  const [errors, setErrors] = useState({ name: '', avatar: '', text: '' });
  const [touched, setTouched] = useState<Set<'name' | 'text'>>(new Set());
  const [validationMessage, setValidationMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>(
    'idle'
  );
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (status === 'success') resultHeading.current?.focus();
  }, [status]);
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
    },
    []
  );
  function checkText(key: 'name' | 'text', value: string) {
    const error = validateReview({ name, text, avatar, [key]: value })[key];
    setErrors((current) => ({ ...current, [key]: error }));
    setValidationMessage(error);
  }
  function changeText(key: 'name' | 'text', value: string) {
    if (key === 'name') setName(value);
    else setText(value);
    if (touched.has(key)) checkText(key, value);
  }
  function blurText(key: 'name' | 'text', value: string) {
    if (!value && !touched.has(key)) return;
    setTouched((current) => new Set(current).add(key));
    checkText(key, value);
  }
  useEffect(() => {
    setExtraDirty(Boolean(name || text || model || avatar));
    return () => setExtraDirty(false);
  }, [name, text, model, avatar, setExtraDirty]);
  useEffect(
    () => () => {
      if (avatar) URL.revokeObjectURL(avatar);
    },
    [avatar]
  );
  const stateText =
    token === 'used'
      ? 'По этому приглашению отзыв уже отправлен'
      : token === 'expired'
        ? 'Срок действия ссылки истёк'
        : token === 'error'
          ? 'Не удалось проверить приглашение'
          : 'Ссылка для отзыва недействительна';
  return (
    <section className="review-page container">
      <div className="review-panel">
        {token !== 'demo' ? (
          <>
            <h1>{stateText}</h1>
            <p className="muted">
              Свяжитесь с нами, чтобы уточнить возможность оставить отзыв.
            </p>
            <Link
              className="button"
              href="/contacts"
              referrerPolicy="no-referrer"
            >
              Связаться с нами
            </Link>
          </>
        ) : status === 'success' ? (
          <FormResult
            title="Отзыв отправлен"
            heading="h1"
            headingRef={resultHeading}
            announce
          >
            <p>Спасибо за отзыв. Мы проверим его перед публикацией.</p>
            <Link className="button wide" href="/" referrerPolicy="no-referrer">
              Вернуться на сайт
            </Link>
          </FormResult>
        ) : (
          <>
            <h1>Поделитесь впечатлениями</h1>
            <p className="muted">
              Расскажите о выборе септика, монтаже или обслуживании.
            </p>
            <form
              className="enquiry-form"
              noValidate
              aria-busy={status === 'submitting'}
              onSubmit={(event) => {
                event.preventDefault();
                if (status !== 'idle' || pending.current) return;
                setTouched(new Set(['name', 'text']));
                setValidationMessage('');
                const next = validateReview({ name, text, avatar });
                setConsentError(
                  consent
                    ? ''
                    : 'Дайте согласие на обработку персональных данных'
                );
                if (errors.avatar && !avatar) next.avatar = errors.avatar;
                setErrors(next);
                if (next.name || next.avatar || next.text) {
                  event.currentTarget
                    .querySelector<HTMLElement>(
                      next.name
                        ? '[name="review-name"]'
                        : next.avatar
                          ? '[name="review-avatar"]'
                          : '[name="review-text"]'
                    )
                    ?.focus();
                  return;
                }
                if (!consent) {
                  event.currentTarget
                    .querySelector<HTMLElement>('[name="consent"]')
                    ?.focus();
                  return;
                }
                setStatus('submitting');
                // UI prototype only. Replace the delay with a backend request
                // including the selected photo; clear input after confirmed storage.
                pending.current = setTimeout(() => {
                  pending.current = null;
                  setName('');
                  setText('');
                  setModel('');
                  setAvatar('');
                  setConsent(false);
                  setConsentError('');
                  setErrors({ name: '', avatar: '', text: '' });
                  setTouched(new Set());
                  setValidationMessage('');
                  setExtraDirty(false);
                  setStatus('success');
                }, 800);
              }}
            >
              <FormFeedback message={validationMessage} />
              <fieldset
                className="enquiry-fields"
                disabled={status === 'submitting'}
              >
                <FormField
                  id="review-name"
                  label="Ваше имя *"
                  error={errors.name}
                >
                  <input
                    id="review-name"
                    name="review-name"
                    required
                    value={name}
                    onChange={(event) => changeText('name', event.target.value)}
                    onBlur={(event) => blurText('name', event.target.value)}
                    autoComplete="given-name"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={
                      errors.name ? 'review-name-error' : undefined
                    }
                  />
                </FormField>
                <FormField
                  id="review-avatar"
                  label="Ваше фото *"
                  error={errors.avatar}
                  errorRole="alert"
                >
                  <span className="caption" id="avatar-help">
                    JPG, PNG или WebP, до 2 МБ.
                  </span>
                  <div className="avatar-upload">
                    {avatar ? (
                      <Image
                        sizes="64px"
                        src={avatar}
                        alt="Выбранное фото автора"
                        width={64}
                        height={64}
                      />
                    ) : (
                      <ImagePlus aria-hidden="true" />
                    )}
                    <input
                      id="review-avatar"
                      name="review-avatar"
                      type="file"
                      required
                      accept="image/jpeg,image/png,image/webp"
                      aria-invalid={Boolean(errors.avatar)}
                      aria-describedby={
                        errors.avatar
                          ? 'avatar-help review-avatar-error'
                          : 'avatar-help'
                      }
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const error = validateReviewPhoto(file);
                        setErrors((current) => ({ ...current, avatar: error }));
                        if (error) {
                          setAvatar('');
                          event.target.value = '';
                          return;
                        }
                        setAvatar(URL.createObjectURL(file));
                      }}
                    />
                  </div>
                </FormField>
                <FormField id="review-model" label="Модель">
                  <ModelSelect
                    id="review-model"
                    name="review-model"
                    autoComplete="off"
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    emptyLabel="Без привязки к модели"
                  />
                </FormField>
                <FormField
                  id="review-text"
                  label="Ваш отзыв *"
                  error={errors.text}
                >
                  <textarea
                    id="review-text"
                    name="review-text"
                    required
                    value={text}
                    onChange={(event) => changeText('text', event.target.value)}
                    onBlur={(event) => blurText('text', event.target.value)}
                    rows={6}
                    placeholder="Например, что помогло вам выбрать септик…"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.text)}
                    aria-describedby={
                      errors.text ? 'review-text-error' : undefined
                    }
                  />
                </FormField>
                <ConsentField
                  checked={consent}
                  onChange={(checked) => {
                    setConsent(checked);
                    if (checked) setConsentError('');
                  }}
                  error={consentError}
                />
                <SubmitButton submitting={status === 'submitting'}>
                  Отправить отзыв
                </SubmitButton>
              </fieldset>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
