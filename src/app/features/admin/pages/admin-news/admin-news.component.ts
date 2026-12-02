import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AdminNavComponent,
  BottomNavComponent,
  ConfirmDialogService,
  TopbarComponent
} from '@shared/index';
import { RealtimeEventsService } from '@core/index';
import {
  NewsPublication,
  NewsSource,
  ScrapingSyncResult,
  Zone
} from '@core/models/community.models';
import { ZonesService } from '@core/services/zones.service';
import { CommunityAdminService } from '../../services/community-admin.service';

type NewsTab = 'PENDING' | 'APPROVED' | 'REJECTED';

const SOURCE_OPTIONS: Array<{ value: NewsSource; label: string }> = [
  { value: 'COER_PIURA', label: 'COER Piura' },
  { value: 'SENAMHI', label: 'SENAMHI' },
  { value: 'SUTRAN', label: 'SUTRAN' },
  { value: 'MTC', label: 'MTC' },
  { value: 'PNP', label: 'Policía Nacional (PNP)' },
  { value: 'INDECI', label: 'INDECI / COEN' },
  { value: 'MANUAL', label: 'Manual / Equipo' }
];

@Component({
  selector: 'app-admin-news',
  imports: [ReactiveFormsModule, TopbarComponent, AdminNavComponent, BottomNavComponent],
  templateUrl: './admin-news.component.html',
  styleUrl: './admin-news.component.css'
})
export class AdminNewsComponent {
  private readonly admin = inject(CommunityAdminService);
  private readonly zonesService = inject(ZonesService);
  private readonly realtime = inject(RealtimeEventsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly zones = signal<Zone[]>([]);
  protected readonly pending = signal<NewsPublication[]>([]);
  protected readonly approved = signal<NewsPublication[]>([]);
  protected readonly rejected = signal<NewsPublication[]>([]);
  protected readonly activeTab = signal<NewsTab>('PENDING');
  protected readonly searchQuery = signal('');
  protected readonly showCreateModal = signal(false);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly syncing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly selectedSource = signal<NewsSource | ''>('');
  protected readonly syncSource = signal<NewsSource | ''>('');
  protected readonly syncSummary = signal<ScrapingSyncResult | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);

  protected readonly severities: Array<'RED' | 'YELLOW' | 'GREEN'> = ['RED', 'YELLOW', 'GREEN'];
  protected readonly scraperSourceOptions = signal<Array<{ value: NewsSource; label: string }>>(
    SOURCE_OPTIONS.filter((s) => s.value !== 'MANUAL')
  );
  protected readonly sourceOptions = computed(() => [
    ...this.scraperSourceOptions(),
    { value: 'MANUAL' as NewsSource, label: 'Manual / Equipo' }
  ]);

  protected readonly filteredPending = computed(() => this.filterItems(this.pending()));
  protected readonly filteredApproved = computed(() => this.filterItems(this.approved()));
  protected readonly filteredRejected = computed(() => this.filterItems(this.rejected()));

  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)]
    }),
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(10)]
    }),
    severity: new FormControl<'RED' | 'YELLOW' | 'GREEN'>('YELLOW', { nonNullable: true }),
    zoneId: new FormControl('', { nonNullable: true }),
    locationLabel: new FormControl('', { nonNullable: true }),
    latitude: new FormControl<number | null>(null),
    longitude: new FormControl<number | null>(null)
  });

  protected readonly editForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)]
    }),
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)]
    }),
    severity: new FormControl<'RED' | 'YELLOW' | 'GREEN'>('YELLOW', { nonNullable: true }),
    zoneId: new FormControl('', { nonNullable: true }),
    locationLabel: new FormControl('', { nonNullable: true }),
    latitude: new FormControl<number | null>(null),
    longitude: new FormControl<number | null>(null)
  });

  constructor() {
    this.load();
    this.realtime
      .on<{ count?: number }>('pending-publication')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((payload) => {
        const count = payload?.count ?? 1;
        this.showSuccess(`Llegaron ${count} noticia(s) nuevas para revisión.`);
        this.load();
      });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    const sourceFilter = this.selectedSource() || undefined;
    forkJoin({
      pending: this.admin.getNews('PENDING', sourceFilter),
      approved: this.admin.getNews('APPROVED', sourceFilter),
      rejected: this.admin.getNews('REJECTED', sourceFilter),
      zones: this.zonesService.getAll().pipe(catchError(() => of([] as Zone[]))),
      sources: this.admin.getScraperSources().pipe(catchError(() => of({ sources: [] })))
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.pending.set(this.sortByRecent(data.pending));
          this.approved.set(this.sortByRecent(data.approved));
          this.rejected.set(this.sortByRecent(data.rejected));
          this.zones.set(data.zones);
          if (data.sources.sources.length > 0) {
            this.scraperSourceOptions.set(
              data.sources.sources.map((s) => ({ value: s.source, label: s.label }))
            );
          }
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('No se pudieron cargar las noticias.');
        }
      });
  }

  protected setTab(tab: NewsTab): void {
    this.activeTab.set(tab);
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected syncSources(): void {
    this.syncing.set(true);
    this.error.set(null);
    const target = this.syncSource() || undefined;
    this.admin
      .syncScraper(target)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.syncing.set(false);
          this.syncSummary.set(res);
          if ((res.totalCreatedPending ?? 0) > 0) {
            this.activeTab.set('PENDING');
          }
          this.showSuccess(res.message);
          this.load();
        },
        error: (err) => {
          this.syncing.set(false);
          this.error.set(this.errorMessage(err, 'No se pudo ejecutar la recolección de fuentes.'));
        }
      });
  }

  protected onFilterSourceChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as NewsSource | '';
    this.selectedSource.set(value);
    this.load();
  }

  protected onSyncSourceChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as NewsSource | '';
    this.syncSource.set(value);
  }

  protected openCreateModal(): void {
    this.showCreateModal.set(true);
  }

  protected closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Completa el título y el contenido de la noticia.');
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.admin
      .createNews({
        title: value.title.trim(),
        content: value.content.trim(),
        severity: value.severity,
        zoneId: value.zoneId || null,
        locationLabel: value.locationLabel.trim() || null,
        latitude: value.latitude ?? undefined,
        longitude: value.longitude ?? undefined
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.showCreateModal.set(false);
          this.showSuccess('Noticia publicada en vivo');
          this.form.reset({
            title: '',
            content: '',
            severity: 'YELLOW',
            zoneId: '',
            locationLabel: '',
            latitude: null,
            longitude: null
          });
          this.load();
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(this.errorMessage(err, 'No se pudo publicar la noticia.'));
        }
      });
  }

  protected startEdit(item: NewsPublication): void {
    this.editingId.set(item.id);
    this.editForm.reset({
      title: item.title,
      content: item.content,
      severity: item.severity,
      zoneId: item.zoneId ?? item.zone?.id ?? '',
      locationLabel: item.locationLabel ?? '',
      latitude: item.latitude ?? null,
      longitude: item.longitude ?? null
    });
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
  }

  protected saveEdit(): void {
    const id = this.editingId();
    if (!id || this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const value = this.editForm.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.admin
      .updateNews(id, {
        title: value.title.trim(),
        content: value.content.trim(),
        severity: value.severity,
        zoneId: value.zoneId || null,
        locationLabel: value.locationLabel.trim() || null,
        latitude: value.latitude ?? undefined,
        longitude: value.longitude ?? undefined
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.editingId.set(null);
          this.showSuccess('Cambios guardados en la noticia.');
          this.load();
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(this.errorMessage(err, 'No se pudo actualizar la noticia.'));
        }
      });
  }

  protected async approve(item: NewsPublication): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Aprobar y publicar alerta',
      message: 'La noticia será visible de inmediato en el feed ciudadano y el mapa.',
      previewTitle: item.title,
      previewMeta: `${this.sourceDisplay(item)} · ${this.severityLabel(item.severity)}`,
      confirmLabel: 'Aprobar y publicar',
      tone: 'success',
      icon: 'publish'
    });
    if (!confirmed) {
      return;
    }
    this.review(item, 'APPROVED');
  }

  protected async reject(item: NewsPublication): Promise<void> {
    const note = await this.confirmDialog.prompt({
      title: 'Rechazar noticia',
      message: 'La noticia pasará a la bandeja de rechazadas. Puedes indicar un motivo opcional.',
      previewTitle: item.title,
      previewMeta: `${this.sourceDisplay(item)} · ${item.locationLabel || 'Región Piura'}`,
      inputLabel: 'Motivo del rechazo (opcional)',
      inputPlaceholder: 'Ej. Boletín duplicado, fuera de jurisdicción o datos incompletos...',
      confirmLabel: 'Rechazar',
      tone: 'danger',
      icon: 'cancel'
    });
    if (note === null) {
      return;
    }
    this.review(item, 'REJECTED', note);
  }

  protected async remove(item: NewsPublication): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar noticia',
      message: 'Esta acción eliminará permanentemente la publicación del sistema.',
      previewTitle: item.title,
      previewMeta: this.sourceDisplay(item),
      confirmLabel: 'Eliminar',
      tone: 'danger',
      icon: 'delete'
    });
    if (!confirmed) {
      return;
    }
    this.admin
      .deleteNews(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.showSuccess('Noticia eliminada');
          this.load();
        },
        error: () => this.error.set('No se pudo eliminar la noticia.')
      });
  }

  protected severityLabel(severity: string): string {
    return severity === 'RED' ? 'Alerta Roja' : severity === 'YELLOW' ? 'Precaución' : 'Informativa';
  }

  protected sourceDisplay(item: NewsPublication): string {
    if (item.source && item.source !== 'MANUAL') {
      return item.sourceLabel || item.source;
    }
    return item.proposedBy?.fullName || item.sourceLabel || 'Manual';
  }

  protected formatDate(value: string): string {
    const date = new Date(value);
    return isNaN(date.getTime())
      ? value
      : date.toLocaleDateString('es-PE', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
  }

  private sortByRecent(items: NewsPublication[]): NewsPublication[] {
    return [...items].sort((a, b) => {
      const timeA = Date.parse(a.publishedAt || a.createdAt || '') || 0;
      const timeB = Date.parse(b.publishedAt || b.createdAt || '') || 0;
      return timeB - timeA;
    });
  }

  private filterItems(items: NewsPublication[]): NewsPublication[] {
    const selected = this.selectedSource();
    const q = this.searchQuery().trim().toLowerCase();
    return items.filter((item) => {
      const matchesSource = !selected || (item.source ?? 'MANUAL') === selected;
      if (!matchesSource) return false;
      if (!q) return true;
      const haystack = `${item.title} ${item.content} ${item.locationLabel ?? ''} ${this.sourceDisplay(item)}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  private review(
    item: NewsPublication,
    status: 'APPROVED' | 'REJECTED',
    note?: string
  ): void {
    this.admin
      .reviewNews(item.id, status, note)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.showSuccess(
            status === 'APPROVED'
              ? 'Noticia aprobada y publicada en tiempo real'
              : 'Noticia rechazada'
          );
          this.load();
        },
        error: (err) => this.error.set(this.errorMessage(err, 'No se pudo revisar la noticia.'))
      });
  }

  private showSuccess(message: string): void {
    this.success.set(message);
    setTimeout(() => this.success.set(null), 4000);
  }

  private errorMessage(err: unknown, fallback: string): string {
    const detail = (err as { error?: { message?: string | string[] } })?.error?.message;
    if (Array.isArray(detail)) {
      return detail.join('. ');
    }
    return detail || fallback;
  }
}
