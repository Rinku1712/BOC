import React from 'react';
import { X } from 'lucide-react';

export function ContextModal({ title, subtitle = null, onClose, width = 'md', children, footer = null }) {
  return (
    <div className="btc-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`btc-modal btc-modal--${width}`} role="dialog" aria-modal="true">
        <header className="btc-modal-header">
          <div>
            <h2 className="btc-modal-title">{title}</h2>
            {subtitle && <p className="btc-modal-subtitle">{subtitle}</p>}
          </div>
          {onClose && (
            <button type="button" className="btc-icon-close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          )}
        </header>
        <div className="btc-modal-body">{children}</div>
        {footer && <footer className="btc-modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}
