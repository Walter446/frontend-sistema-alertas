import { Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionService } from '@core/auth/services/session.service';
import { NetworkStatusService } from '@core/services/network-status.service';
import { NavigationDrawerService } from '../../services/navigation-drawer.service';

interface SidebarLink {
  icon: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './app-sidebar.component.html',
  styleUrl: './app-sidebar.component.css'
})
export class AppSidebarComponent {
  protected readonly drawer = inject(NavigationDrawerService);
  protected readonly session = inject(SessionService);
  private readonly authService = inject(AuthService);
  protected readonly network = inject(NetworkStatusService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly primaryLinks: SidebarLink[] = [
    { icon: 'newspaper', label: 'Alertas y Noticias', route: '/feed' },
    { icon: 'map', label: 'Mapa en Vivo', route: '/mapa' },
    { icon: 'monitoring', label: 'Clima y Sismos', route: '/monitoreo' },
    { icon: 'volunteer_activism', label: 'Voluntariado y Ayuda', route: '/voluntariado' },
    { icon: 'support_agent', label: 'Mesa de Soporte', route: '/soporte' },
    { icon: 'info', label: 'Acerca del Sistema', route: '/acerca-de' }
  ];

  protected readonly adminLinks: SidebarLink[] = [
    { icon: 'monitoring', label: 'Métricas', route: '/admin/metrics' },
    { icon: 'confirmation_number', label: 'Tickets ITSM', route: '/admin/tickets' },
    { icon: 'inventory_2', label: 'Recursos y Mapa', route: '/admin/recursos' },
    { icon: 'location_city', label: 'Zonas', route: '/admin/zonas' },
    { icon: 'assignment', label: 'Misiones', route: '/admin/misiones' },
    { icon: 'campaign', label: 'Noticias COER', route: '/admin/noticias' }
  ];

  protected readonly userInitial = computed(() => {
    const name = this.session.user()?.name?.trim();
    return name ? name.charAt(0).toUpperCase() : 'P';
  });

  protected readonly roleLabel = computed(() => {
    if (this.session.isAdmin()) return 'Administrador';
    if (this.session.isVolunteer()) return 'Voluntario';
    if (this.session.isAuthenticated()) return 'Ciudadano';
    return 'Invitado';
  });

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.drawer.close();
      });
  }

  protected closeDrawer(): void {
    this.drawer.close();
  }

  protected logout(): void {
    this.drawer.close();
    this.authService.logout().subscribe({
      next: () => void this.router.navigate(['/feed']),
      error: () => void this.router.navigate(['/feed'])
    });
  }
}
