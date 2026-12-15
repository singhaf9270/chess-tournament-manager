import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmDialog({ open, title, message, confirmText = 'تأیید', danger = false, onConfirm, onCancel }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={onCancel}>
      <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 id="confirm-title" className="modal-title">
            <AlertTriangle size={20} color={danger ? '#ef4444' : '#f59e0b'} />
            {title}
          </h3>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="بستن">
            <X size={18} />
          </button>
        </div>
        <p style={{ margin: 0, lineHeight: 1.8, fontSize: '0.93rem', color: 'var(--text-muted)' }}>{message}</p>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            انصراف
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
