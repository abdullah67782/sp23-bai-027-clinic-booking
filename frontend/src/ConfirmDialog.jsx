import { useEffect, useRef } from 'react';

export default function ConfirmDialog({ title, text, confirmLabel, onConfirm, onCancel }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} onCancel={onCancel} aria-labelledby="confirm-title">
      <h3 id="confirm-title">{title}</h3>
      <p>{text}</p>
      <div className="dialog-buttons">
        <button className="btn" onClick={onCancel}>Keep it</button>
        <button className="btn btn-danger-solid" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
