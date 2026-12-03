import React, { useEffect, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  label: string;
  wide?: boolean;
  size?: 'default' | 'wide' | 'cmd';
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  label,
  wide = false,
  size,
  className,
  onClose,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      triggerRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  const sizeClass = size === 'cmd' ? 'cmd-size' : wide || size === 'wide' ? 'wide' : '';
  const dialogClassName = ['app-dialog', sizeClass, className].filter(Boolean).join(' ');

  return (
    <dialog
      ref={dialogRef}
      className={dialogClassName}
      aria-label={label}
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (open) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog || e.target !== dialog) return;
        if ('closedBy' in HTMLDialogElement.prototype) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= e.clientY &&
          e.clientY <= rect.top + rect.height &&
          rect.left <= e.clientX &&
          e.clientX <= rect.left + rect.width;
        if (!inside) onClose();
      }}
    >
      {children}
    </dialog>
  );
};
