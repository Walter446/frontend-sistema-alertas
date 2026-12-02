import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TopbarComponent, BottomNavComponent } from '@shared/index';
import { RealtimeEventsService, SessionService } from '@core/index';
import { AlertCardComponent } from '../../components/alert-card/alert-card.component';
import { SolicitarAyudaModalComponent } from '@features/voluntariado/components/solicitar-ayuda/solicitar-ayuda-modal.component';
import { AlertItem } from '../../models/alert.model';
import { AlertasService } from '../../services/alertas.service';
import { NetworkStatusService } from '@core/services/network-status.service';

@Component({
  selector: 'app-feed',
  imports: [
    RouterLink,
    TopbarComponent,
    BottomNavComponent,
    AlertCardComponent,
    SolicitarAyudaModalComponent
  ],
  templateUrl: './feed.component.html',
  styleUrl: './feed.component.css'
})
export class FeedComponent {
  private readonly alertasService = inject(AlertasService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeEventsService);
  protected readonly session = inject(SessionService);
  protected readonly network = inject(NetworkStatusService);

  protected readonly searchQuery = signal('');
  protected readonly selectedKind = signal<string | null>(null);
  protected readonly selectedSource = signal<string | null>(null);
  protected readonly alerts = signal<AlertItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly syncing = signal(false);
  protected readonly syncMessage = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly showHelpModal = signal(false);

  protected readonly redCount = computed(
    () => this.alerts().filter((a) => a.kind === 'roja').length
  );
  protected readonly warningCount = computed(
    () => this.alerts().filter((a) => a.kind === 'precaucion').length
  );
  protected readonly infoCount = computed(
    () => this.alerts().filter((a) => a.kind === 'informacion').length
  );

  protected readonly availableSources = computed(() => {
    const labels = new Set<string>();
    for (const item of this.alerts()) {
      if (item.sourceLabel) {
        labels.add(item.sourceLabel);
      }
    }
    return Array.from(labels);
  });

  protected readonly isUsingOfflineCache = computed(() => {
    return typeof this.alertasService?.isUsingOfflineCache === 'function'
      ? this.alertasService.isUsingOfflineCache()
      : false;
  });

  constructor() {
    this.loadAlerts();

    this.network.reconnected$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadAlerts();
      });

    this.realtime
      .on('new-publication')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadAlerts();
        this.syncMessage.set('Nueva alerta oficial publicada en tiempo real');
        setTimeout(() => this.syncMessage.set(null), 3500);
      });
  }

  protected readonly filteredAlerts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const kind = this.selectedKind();
    const source = this.selectedSource();

    return this.alerts().filter((alert) => {
      const haystack = `${alert.title} ${alert.label} ${alert.sourceLabel ?? ''} ${alert.locationLabel ?? ''} ${alert.description ?? ''}`
        .toLowerCase();
      const matchesQuery = haystack.includes(query);
      const matchesKind = !kind || alert.kind === kind;
      const matchesSource = !source || alert.sourceLabel === source;
      return matchesQuery && matchesKind && matchesSource;
    });
  });

  protected onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected setFilter(kind: string | null): void {
    this.selectedKind.set(this.selectedKind() === kind ? null : kind);
  }

  protected setSourceFilter(source: string | null): void {
    this.selectedSource.set(this.selectedSource() === source ? null : source);
  }

  protected loadAlerts(): void {
    this.loading.set(true);
    this.error.set(null);
    this.alertasService
      .getAlerts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (alerts) => {
          this.alerts.set(alerts);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('No se pudieron cargar las alertas desde el servidor backend.');
        }
      });
  }

  protected refreshFeed(): void {
    if (this.session.isAdmin()) {
      this.ejecutarScraping();
      return;
    }
    if (!this.network.isOnline()) {
      this.syncMessage.set('Sin conexión a internet. Mostrando datos locales.');
      setTimeout(() => this.syncMessage.set(null), 3000);
      return;
    }
    this.loadAlerts();
    this.syncMessage.set('Alertas actualizadas.');
    setTimeout(() => this.syncMessage.set(null), 2500);
  }

  protected ejecutarScraping(): void {
    if (!this.network.isOnline()) {
      this.syncMessage.set('Sin conexión a internet. No se puede sincronizar en este momento.');
      setTimeout(() => this.syncMessage.set(null), 3000);
      return;
    }

    if (!this.session.isAdmin()) {
      this.loadAlerts();
      this.syncMessage.set('Alertas actualizadas.');
      setTimeout(() => this.syncMessage.set(null), 2500);
      return;
    }

    this.syncing.set(true);
    this.syncMessage.set('Recolectando reportes de COER Piura, SENAMHI, SUTRAN, MTC, PNP e INDECI...');

    this.alertasService
      .triggerCoerScraping()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.syncing.set(false);
          const created = res.totalCreatedPending ?? res.count ?? 0;
          this.syncMessage.set(
            created > 0
              ? `Se recolectaron ${created} noticia(s) nuevas pendientes de aprobación en Noticias COER.`
              : res.message || 'Recolección completada. Sin novedades pendientes.'
          );
          this.loadAlerts();
          setTimeout(() => this.syncMessage.set(null), 5000);
        },
        error: () => {
          this.syncing.set(false);
          this.loadAlerts();
          this.syncMessage.set('No se pudo sincronizar fuentes oficiales en este momento.');
          setTimeout(() => this.syncMessage.set(null), 3500);
        }
      });
  }

  protected openAlert(alert: AlertItem): void {
    void this.router.navigate(['/alertas', alert.id]);
  }

  protected onHelpSubmitted(): void {
    this.loadAlerts();
  }
}
