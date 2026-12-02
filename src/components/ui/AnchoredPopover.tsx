import React, { useEffect, useRef, useState } from 'react';

interface AnchoredPopoverProps {
  open: boolean;
  onClose: () => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  ariaLabel: string;
}

export const AnchoredPopover: React.FC<AnchoredPopoverProps> = ({
  open,
  onClose,
  trigger,
  children,
  ariaLabel,
}) => {
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [flipUp, setFlipUp] = useState(false);

  useEffect(() => {
    if (!open) return;

    const anchor = anchorRef.current;
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setFlipUp(spaceBelow < 320 && rect.top > 320);
    }

    const onPointerDown = (e: PointerEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <div ref={anchorRef} className="popover-anchor">
      {trigger}
      {open && (
        <div className={`popover-panel ${flipUp ? 'flip-up' : ''}`} role="dialog" aria-label={ariaLabel}>
          {children}
        </div>
      )}
    </div>
  );
};
