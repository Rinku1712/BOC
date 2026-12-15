import React from 'react';

export function GameButton({
  children,
  onClick,
  variant = 'menu', // 'menu' | 'primary' | 'ghost' | 'danger'
  disabled = false,
  icon: Icon = null,
  className = '',
  active = false,
  ...rest
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`btc-btn btc-btn--${variant} ${active ? 'is-active' : ''} ${className}`}
      {...rest}
    >
      {Icon && <Icon size={16} strokeWidth={2} className="btc-btn-icon" />}
      <span>{children}</span>
    </button>
  );
}
