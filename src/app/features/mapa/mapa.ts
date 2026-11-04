import { Component, DestroyRef, ElementRef, ViewChild, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import type * as maplibregl from 'maplibre-gl';
import { BottomNav } from '../../shared/components/bottom-nav/bottom-nav';
import { Topbar } from '../../shared/components/topbar/topbar';
import { environment } from '../../../environments/environment';
import { IncidenteService } from '../../core/services/incidente.service';
import { MapaService } from '../../core/services/mapa.service';
import { mensajeError } from '../../core/http-utils';
import { Refugio, ViaBloqueada, ZonaInundacion } from '../../models/mapa';

type StyleKind = 'base' | 'satellite';

@Component({
  selector: 'app-mapa',
  imports: [ReactiveFormsModule, BottomNav, Topbar],
  templateUrl: './mapa.html',
  styleUrl: './mapa.css'
})
export class Mapa {
  protected readonly mapError = signal(false);
  protected readonly capaLoading = signal(false);
  protected readonly capaError = signal<string | null>(null);
  protected readonly reportOpen = signal(false);
  protected readonly reportState = signal<'idle' | 'sending' | 'done'>('idle');
  protected readonly reportError = signal<string | null>(null);

  @ViewChild('canvas')
  private readonly canvas?: ElementRef<HTMLDivElement>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly mapaService = inject(MapaService);
  private readonly incidenteService = inject(IncidenteService);
  private readonly route = inject(ActivatedRoute);

  protected readonly reportForm = new FormGroup({
    titulo: new FormControl('', [Validators.required]),
    descripcion: new FormControl('', [Validators.required]),
    latitud: new FormControl<number | null>(null),
    longitud: new FormControl<number | null>(null)
  });

  private refugios: Refugio[] = [];
  private vias: ViaBloqueada[] = [];
  private zonas: ZonaInundacion[] = [];
  private ml?: typeof maplibregl;
  private map?: maplibregl.Map;
  private styleKind: StyleKind = 'base';
  private markersAdded = false;
  private destroyed = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.map?.remove();
      this.map = undefined;
    });
    this.cargarCapas();
    afterNextRender(() => {
      void this.initMap();
    });
  }

  protected locate(): void {
    if (!this.map || !navigator.geolocation) {
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (this.destroyed) {
          return;
        }
        this.map?.flyTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 16
        });
      },
      () => undefined,
      { timeout: 5000 }
    );
  }

  protected zoomIn(): void {
    this.map?.zoomIn();
  }

  protected zoomOut(): void {
    this.map?.zoomOut();
  }

  protected toggleLayer(): void {
    if (!this.map) {
      return;
    }
    this.styleKind = this.styleKind === 'base' ? 'satellite' : 'base';
    this.map.setStyle(this.styleUrl(this.styleKind));
    this.map.once('style.load', () => this.addZones());
  }

  protected toggleReport(): void {
    this.reportOpen.update((open) => !open);
    this.reportError.set(null);
    if (!this.reportOpen() || !navigator.geolocation) {
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      this.reportForm.patchValue({
        latitud: position.coords.latitude,
        longitud: position.coords.longitude
      });
    });
  }

  protected enviarIncidente(): void {
    if (this.reportForm.invalid || this.reportState() === 'sending') {
      this.reportForm.markAllAsTouched();
      return;
    }
    this.reportState.set('sending');
    this.reportError.set(null);
    this.incidenteService
      .crear({
        titulo: this.reportForm.controls.titulo.value ?? '',
        descripcion: this.reportForm.controls.descripcion.value ?? '',
        latitud: this.reportForm.controls.latitud.value ?? undefined,
        longitud: this.reportForm.controls.longitud.value ?? undefined,
        tipo: 'reporte'
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.reportState.set('done');
          this.reportForm.reset();
          const timer = setTimeout(() => {
            this.reportState.set('idle');
            this.reportOpen.set(false);
          }, 1200);
          this.destroyRef.onDestroy(() => clearTimeout(timer));
        },
        error: (err: unknown) => {
          this.reportState.set('idle');
          this.reportError.set(mensajeError(err, 'No se pudo reportar la incidencia.'));
        }
      });
  }

  private cargarCapas(): void {
    this.capaLoading.set(true);
    this.capaError.set(null);
    this.mapaService
      .obtenerCapas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (capas) => {
          this.refugios = capas.refugios;
          this.vias = capas.viasBloqueadas;
          this.zonas = capas.zonasInundacion;
          this.capaLoading.set(false);
          this.markersAdded = false;
          this.dibujarCapas();
        },
        error: (err: unknown) => {
          this.capaLoading.set(false);
          this.capaError.set(mensajeError(err, 'No se pudieron cargar las capas.'));
        }
      });
  }

  private styleUrl(kind: StyleKind): string {
    const style = kind === 'base' ? 'base-v4' : 'satellite';
    return `https://api.maptiler.com/maps/${style}/style.json?key=${environment.maptilerApiKey}`;
  }

  private async initMap(): Promise<void> {
    const container = this.canvas?.nativeElement;
    if (!container) {
      return;
    }

    try {
      const module = await import('maplibre-gl');
      if (this.destroyed) {
        return;
      }
      this.ml = module;
      module.setWorkerUrl('/maplibre-gl/maplibre-gl-worker.mjs');

      this.map = new module.Map({
        container,
        style: this.styleUrl('base'),
        center: [-80.6328, -5.1945],
        zoom: 14
      });

      this.map.on('error', (event) => {
        console.error('Error del mapa:', event.error);
        this.mapError.set(true);
      });

      this.map.on('load', () => {
        this.mapError.set(false);
        this.dibujarCapas();
        this.enfocarConsulta();
      });
    } catch (error) {
      console.error('Error del mapa:', error);
      this.mapError.set(true);
    }
  }

  private dibujarCapas(): void {
    if (!this.map || this.markersAdded || this.capaLoading()) {
      return;
    }
    this.addZones();
    this.addMarkers();
    this.markersAdded = true;
  }

  private enfocarConsulta(): void {
    const latRaw = this.route.snapshot.queryParamMap.get('lat');
    const lngRaw = this.route.snapshot.queryParamMap.get('lng');
    if (!latRaw || !lngRaw) {
      return;
    }
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      this.map?.flyTo({ center: [lng, lat], zoom: 15 });
    }
  }

  private buildPinElement(): HTMLElement {
    const pin = document.createElement('div');
    pin.className = 'map-pin';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined filled';
    icon.textContent = 'home';
    pin.appendChild(icon);
    return pin;
  }

  private buildBlockElement(): HTMLElement {
    const block = document.createElement('div');
    block.className = 'road-block';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined';
    icon.textContent = 'close';
    block.appendChild(icon);
    return block;
  }

  private addMarkers(): void {
    if (!this.ml || !this.map) {
      return;
    }
    const { Marker, Popup } = this.ml;

    this.refugios.forEach((shelter) => {
      new Marker({ element: this.buildPinElement(), anchor: 'bottom' })
        .setLngLat([shelter.longitud, shelter.latitud])
        .setPopup(new Popup({ offset: 28 }).setText(shelter.nombre))
        .addTo(this.map!);
    });

    this.vias.forEach((road) => {
      new Marker({ element: this.buildBlockElement() })
        .setLngLat([road.longitud, road.latitud])
        .addTo(this.map!);
    });
  }

  private addZones(): void {
    if (!this.map || this.map.getSource('flood-zones')) {
      return;
    }
    this.map.addSource('flood-zones', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: this.zonas.map((zone) => ({
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: [zone.longitud, zone.latitud]
          },
          properties: { radius: zone.radio }
        }))
      }
    });

    this.map.addLayer({
      id: 'flood-circles',
      type: 'circle',
      source: 'flood-zones',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 60, 16, 500],
        'circle-color': 'rgba(186, 26, 26, 0.18)',
        'circle-stroke-color': 'transparent'
      }
    });
  }
}
