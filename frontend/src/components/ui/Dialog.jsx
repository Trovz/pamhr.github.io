import { useRef } from 'react';
import {
  Dialog as DialogRoot,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './dialog-primitives';

export default function Dialog({ children, title, subtitle, onClose, className }) {
  const opener = useRef(document.activeElement);

  return (
    <DialogRoot open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className={className}
        showCloseButton={false}
        onCloseAutoFocus={event => {
          event.preventDefault();
          opener.current?.focus?.();
        }}
        onOpenAutoFocus={event => {
          const field = event.currentTarget.querySelector('input:not([type=hidden]), select, textarea, [role=combobox]');
          if (field) {
            event.preventDefault();
            field.focus();
          }
        }}
      >
        <div className="mb-1 flex items-start justify-between gap-4">
          <DialogHeader className="space-y-0">
            <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
            {subtitle && <DialogDescription className="mt-1">{subtitle}</DialogDescription>}
          </DialogHeader>
          <DialogClose
            aria-label="Close dialog"
            className="rounded-md px-2 py-1 text-xl leading-none text-muted hover:bg-accent hover:text-accent-foreground"
          >
            ×
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </DialogRoot>
  );
}
