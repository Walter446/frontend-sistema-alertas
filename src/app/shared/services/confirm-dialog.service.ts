import { Injectable, signal } from '@angular/core';

export type DialogTone = 'primary' | 'success' | 'danger' | 'warning';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  previewTitle?: string;
  previewMeta?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: DialogTone;
  icon?: string;
  withInput?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  initialValue?: string;
}

interface ActiveDialogState extends ConfirmDialogOptions {
  resolve: (result: boolean | string | null) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly active = signal<ActiveDialogState | null>(null);
  readonly inputValue = signal('');

  confirm(options: ConfirmDialogOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.inputValue.set('');
      this.active.set({
        cancelLabel: 'Cancelar',
        confirmLabel: 'Confirmar',
        tone: 'primary',
        ...options,
        withInput: false,
        resolve: (result) => resolve(Boolean(result))
      });
    });
  }

  prompt(options: ConfirmDialogOptions): Promise<string | null> {
    return new Promise<string | null>((resolve) => {
      this.inputValue.set(options.initialValue ?? '');
      this.active.set({
        cancelLabel: 'Cancelar',
        confirmLabel: 'Enviar',
        tone: 'danger',
        ...options,
        withInput: true,
        resolve: (result) => resolve(typeof result === 'string' ? result : null)
      });
    });
  }

  accept(): void {
    const current = this.active();
    if (!current) return;
    const value = current.withInput ? this.inputValue().trim() : true;
    this.active.set(null);
    current.resolve(value);
  }

  cancel(): void {
    const current = this.active();
    if (!current) return;
    const cancelResult = current.withInput ? null : false;
    this.active.set(null);
    current.resolve(cancelResult);
  }
}
