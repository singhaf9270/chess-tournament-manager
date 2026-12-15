import React, { useEffect, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

export default function HelpTip({ title, text, size = 15 }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="help-tip-btn"
        title={title || 'راهنما'}
        aria-label={`راهنمای ${title || 'این بخش'}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        <HelpCircle size={size} />
      </button>

      {open && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 140 }}
          role="dialog"
          aria-modal="true"
          aria-label={title || 'راهنما'}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            className="modal-card help-tip-modal"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h4 className="modal-title" style={{ fontSize: '0.98rem' }}>
                <HelpCircle size={18} color="#667eea" />
                {title || 'راهنما'}
              </h4>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setOpen(false)}
                aria-label="بستن راهنما"
              >
                <X size={16} />
              </button>
            </div>
            <div className="help-tip-body">{text}</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>
                متوجه شدم
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
