export default function Toasts({ toasts, onClose }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map(toast => (
        <div key={toast.id} className={'toast ' + toast.type}>
          <span>{toast.text}</span>
          <button onClick={() => onClose(toast.id)} aria-label="Dismiss message">×</button>
        </div>
      ))}
    </div>
  );
}
