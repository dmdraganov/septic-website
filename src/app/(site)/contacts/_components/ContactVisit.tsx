import contactsStyles from '../contacts.module.css';
export function ContactVisit() {
  return (
    <div className={contactsStyles.contactVisit}>
      <h2>Встречу согласуем заранее</h2>
      <p className="muted">
        Позвоните, чтобы обсудить выезд на участок или встречу с нашей командой.
      </p>
    </div>
  );
}
