'use client';

export default function OfficeError({ reset }: { reset: () => void }) {
  return (
    <main className="office-main">
      <div className="office-content">
        <h1>Не удалось загрузить панель</h1>
        <p>Проверьте подключение и повторите попытку.</p>
        <button className="office-button" onClick={reset}>
          Повторить
        </button>
      </div>
    </main>
  );
}
