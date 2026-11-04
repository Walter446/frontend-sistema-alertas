import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { BottomNav } from '../../shared/components/bottom-nav/bottom-nav';
import { Topbar } from '../../shared/components/topbar/topbar';
import { AlertaService } from '../../core/services/alerta.service';
import { mensajeError } from '../../core/http-utils';
import { Alerta } from '../../models/alerta';

interface TarjetaAlerta {
  alerta: Alerta;
  kind: 'roja' | 'precaucion' | 'informacion';
  icon: string;
  label: string;
  time: string;
  actionLabel: string;
  actionIcon: string;
}

@Component({
  selector: 'app-feed',
  imports: [BottomNav, Topbar],
  templateUrl: './feed.html',
  styleUrl: './feed.css'
})
export class Feed {
  private readonly alertaService = inject(AlertaService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly searchQuery = signal('');
  protected readonly alertas = signal<Alerta[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly filteredAlerts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.alertas()
      .filter((alerta) => {
        if (!query) {
          return true;
        }
        return `${alerta.titulo} ${alerta.descripcion ?? ''} ${alerta.tipo}`.toLowerCase().includes(query);
      })
      .map((alerta) => presentar(alerta));
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.loading.set(true);
    this.error.set(null);
    this.alertaService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (alertas) => {
          this.alertas.set(alertas);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(mensajeError(err, 'No se pudieron cargar las alertas.'));
        }
      });
  }

  protected onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected abrir(alerta: Alerta): void {
    const queryParams: Record<string, number> = {};
    if (alerta.latitud !== undefined) {
      queryParams['lat'] = alerta.latitud;
    }
    if (alerta.longitud !== undefined) {
      queryParams['lng'] = alerta.longitud;
    }
    void this.router.navigate(['/mapa'], { queryParams });
  }
}

function presentar(alerta: Alerta): TarjetaAlerta {
  if (alerta.tipo === 'ROJA') {
    return {
      alerta,
      kind: 'roja',
      icon: 'warning',
      label: 'Alerta Roja',
      time: tiempoRelativo(alerta.fecha),
      actionLabel: 'Rutas Evacuación',
      actionIcon: 'directions_run'
    };
  }
  if (alerta.tipo === 'PRECAUCION') {
    return {
      alerta,
      kind: 'precaucion',
      icon: 'construction',
      label: 'Precaución',
      time: tiempoRelativo(alerta.fecha),
      actionLabel: 'Ver Desvíos',
      actionIcon: 'map'
    };
  }
  return {
    alerta,
    kind: 'informacion',
    icon: 'check_circle',
    label: 'Información',
    time: tiempoRelativo(alerta.fecha),
    actionLabel: 'Cómo llegar',
    actionIcon: 'directions'
  };
}

function tiempoRelativo(fecha: string): string {
  const date = new Date(fecha);
  if (Number.isNaN(date.getTime())) {
    return fecha || 'Ahora';
  }
  const minutos = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutos < 1) {
    return 'Ahora';
  }
  if (minutos < 60) {
    return `Hace ${minutos} min`;
  }
  const horas = Math.round(minutos / 60);
  if (horas < 24) {
    return `Hace ${horas} h`;
  }
  return `Hace ${Math.round(horas / 24)} d`;
}
