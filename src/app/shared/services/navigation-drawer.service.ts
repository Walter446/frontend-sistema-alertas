import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class NavigationDrawerService {
  readonly isOpen = signal(false);

  open(): void {
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }

  toggle(): void {
    this.isOpen.update((value) => !value);
  }
}
