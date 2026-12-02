import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AppSidebarComponent, ConfirmDialogComponent, NetworkBannerComponent } from '@shared/index';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NetworkBannerComponent, AppSidebarComponent, ConfirmDialogComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly title = signal('frontend-sistema-alertas');
  protected readonly showShell = signal(this.isShellRoute(this.router.url));

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        this.showShell.set(this.isShellRoute(event.urlAfterRedirects));
      });
  }

  private isShellRoute(url: string): boolean {
    const clean = url.split('?')[0].split('#')[0];
    return clean !== '/login' && clean !== '/register';
  }
}
