import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title?: string;
  onClose?: () => void;
  children: ReactNode;
  size?: 'small' | 'medium' | 'large';
  className?: string;
  dismissible?: boolean;
}

export function Modal({
  open,
  title,
  onClose,
  children,
  size = 'medium',
  className = '',
  dismissible = true,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) onClose?.();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && dismissible) onClose?.();
      }}
    >
      <div className={`modal-card modal-${size} ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        {(title || (dismissible && onClose)) && (
          <div className="modal-head">
            <h2>{title}</h2>
            {dismissible && onClose && (
              <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
                <X size={20} />
              </button>
            )}
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
