'use client';

import { steps } from '../data/steps';

export function StepsSection() {
  return (
    <section className="section" aria-labelledby="steps-title">
      <div className="container">
        <h2 id="steps-title">Понятный путь к комфорту</h2>
        <ol className="steps-grid">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number">0{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
