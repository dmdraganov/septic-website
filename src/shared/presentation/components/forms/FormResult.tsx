import { Check } from 'lucide-react';
import type { ReactNode, Ref } from 'react';

export function FormResult({
  title,
  heading: Heading,
  headingRef,
  announce = false,
  children,
}: {
  title: string;
  heading: 'h1' | 'h2' | 'h3';
  headingRef: Ref<HTMLHeadingElement>;
  announce?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="form-result"
      role={announce ? 'status' : undefined}
      aria-live={announce ? 'polite' : undefined}
    >
      <span className="result-icon">
        <Check aria-hidden="true" />
      </span>
      <Heading ref={headingRef} tabIndex={-1}>
        {title}
      </Heading>
      {children}
    </div>
  );
}
