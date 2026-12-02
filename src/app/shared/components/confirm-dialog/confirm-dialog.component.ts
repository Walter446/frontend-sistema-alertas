import { Component, HostListener, inject } from '@angular/core';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.css'
})
export class ConfirmDialogComponent {
  protected readonly dialog = inject(ConfirmDialogService);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.dialog.active()) {
      this.dialog.cancel();
    }
  }

  protected onInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.dialog.inputValue.set(target.value);
  }

  protected defaultIcon(tone?: string): string {
    switch (tone) {
      case 'success':
        return 'check_circle';
      case 'danger':
        return 'warning';
      case 'warning':
        return 'gpp_maybe';
      default:
        return 'help';
    }
  }
}
