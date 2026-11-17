'use client';

import { useMaskito } from '@maskito/react';
import type { ComponentProps } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import {
  phoneInputPattern,
  phoneInputPlaceholder,
  phoneMaskOptions,
} from '../../lib/phone-input';

type PhoneInputProps = Omit<ComponentProps<'input'>, 'ref' | 'onChange'> &
  Pick<UseFormRegisterReturn, 'ref' | 'onChange'>;

export function PhoneInput({ ref, onChange, ...props }: PhoneInputProps) {
  const maskRef = useMaskito({ options: phoneMaskOptions });

  return (
    <input
      {...props}
      ref={(element) => {
        ref(element);
        maskRef(element);
      }}
      onInput={onChange}
      type="tel"
      autoComplete="tel"
      placeholder={phoneInputPlaceholder}
      pattern={phoneInputPattern}
    />
  );
}
