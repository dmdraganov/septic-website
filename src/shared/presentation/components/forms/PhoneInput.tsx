'use client';

import { useMaskito } from '@maskito/react';
import type { ComponentProps } from 'react';
import {
  phoneInputPattern,
  phoneInputPlaceholder,
  phoneMaskOptions,
} from '../../lib/phone-input';

type PhoneInputProps = Omit<ComponentProps<'input'>, 'onChange'> & {
  onChange?: ComponentProps<'input'>['onInput'];
};

export function PhoneInput({
  ref,
  onChange,
  onInput,
  ...props
}: PhoneInputProps) {
  const maskRef = useMaskito({ options: phoneMaskOptions });

  return (
    <input
      {...props}
      ref={(element) => {
        if (typeof ref === 'function') ref(element);
        else if (ref) ref.current = element;
        maskRef(element);
      }}
      onInput={onInput ?? onChange}
      type="tel"
      autoComplete="tel"
      placeholder={phoneInputPlaceholder}
      pattern={phoneInputPattern}
    />
  );
}
