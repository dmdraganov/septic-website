import {
  maskitoInitialCalibrationPlugin,
  maskitoTransform,
  type MaskitoOptions,
} from '@maskito/core';
import z from 'zod';

const phoneTemplate = '+7 (___) ___-__-__';
export const phoneInputPlaceholder = '+7 (999) 123-45-67';

export const phoneInputPattern = phoneTemplate
  .replace(/[+()]/g, '\\$&')
  .replaceAll('_', String.raw`\d`);

const completePhone = new RegExp(`^${phoneInputPattern}$`);

export const phoneInputSchema = z
  .string()
  .min(1, 'Укажите телефон для связи')
  .regex(completePhone, 'Введите все 10 цифр номера после +7');

function normalizePhoneReplacement(value: string): string | null {
  if (completePhone.test(value)) return value;

  const compact = value.replace(/[\s().-]/g, '');
  const national = /^(?:\+?7|8)?(\d{10})$/.exec(compact)?.[1];
  if (national) return `+7${national}`;

  // Reject unsupported prefixes and overlong pastes before the mask can truncate them.
  if (/^\+(?!7|$)/.test(compact) || compact.replace(/\D/g, '').length > 10) {
    return null;
  }
  return value;
}

export function formatPhoneInput(value: string | null): string {
  if (!value) return '';
  const normalized = normalizePhoneReplacement(value);
  if (!normalized) return '';
  if (completePhone.test(normalized)) return normalized;
  return /^\+7\d{10}$/.test(normalized)
    ? maskitoTransform(normalized, phoneMaskOptions)
    : '';
}

export const phoneMaskOptions: MaskitoOptions = {
  mask: Array.from(phoneTemplate, (character) =>
    character === '_' ? /\d/ : character
  ),
  preprocessors: [
    ({ elementState, data }, action) => {
      const {
        value,
        selection: [start, end],
      } = elementState;
      if (action === 'insert' && start === 0 && end === value.length) {
        return {
          elementState: { value: '', selection: [0, 0] },
          data: normalizePhoneReplacement(data) ?? '',
        };
      }
      if (action === 'validation') {
        const normalized = normalizePhoneReplacement(value) ?? '';
        if (normalized !== value) {
          return {
            elementState: {
              value: normalized,
              selection: [normalized.length, normalized.length],
            },
            data,
          };
        }
      }
      return { elementState, data };
    },
  ],
  plugins: [maskitoInitialCalibrationPlugin()],
};
