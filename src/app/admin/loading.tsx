import { LoaderCircle } from 'lucide-react';

export default function OfficeLoading() {
  return (
    <div className="office-panel office-route-state" role="status">
      <p className="action-row">
        <LoaderCircle className="loading-spinner" size={18} aria-hidden />
        Загружаем раздел…
      </p>
    </div>
  );
}
