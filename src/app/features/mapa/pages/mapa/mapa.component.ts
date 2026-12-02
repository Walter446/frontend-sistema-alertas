import {
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  afterNextRender,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Feature, FeatureCollection, Polygon } from 'geojson';
import type * as maplibregl from 'maplibre-gl';
import { TopbarComponent, BottomNavComponent } from '@shared/index';
import { environment } from '@env/environment';
import { NetworkStatusService } from '@core/services/network-status.service';
import { RealtimeEventsService, SessionService } from '@core/index';
import {
  AlertMarker,
  BlockedRoad,
  FloodZone,
  IncidentMarker,
  IncidentRequest,
  Shelter
} from '../../models/mapa.model';
import { MapaService } from '../../services/mapa.service';
import { MapControlsComponent } from '../../components/map-controls/map-controls.component';
import { MapLegendComponent } from '../../components/map-legend/map-legend.component';

type StyleKind = 'base' | 'satellite';

@Component({
  selector: 'app-mapa',
  imports: [TopbarComponent, BottomNavComponent, MapControlsComponent, MapLegendComponent],
  templateUrl: './mapa.component.html',
  styleUrl: './mapa.component.css'
})
export class MapaComponent {
  private readonly mapaService = inject(MapaService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly network = inject(NetworkStatusService);
  private readonly session = inject(SessionService);
  private readonly realtime = inject(RealtimeEventsService);

  protected readonly mapError = signal(false);
  protected readonly loading = signal(true);
  protected readonly reportMessage = signal<string | null>(null);
  protected readonly shelters = signal<Shelter[]>([]);
  protected readonly blockedRoads = signal<BlockedRoad[]>([]);
  protected readonly floodZones = signal<FloodZone[]>([]);
  protected readonly incidents = signal<IncidentMarker[]>([]);
  protected readonly alerts = signal<AlertMarker[]>([]);
  protected readonly panelOpen = signal(false);
  protected readonly activePanelTab = signal<'shelters' | 'roads' | 'alerts' | 'zones'>('shelters');

  @ViewChild('canvas')
  private readonly canvas?: ElementRef<HTMLDivElement>;

  private ml?: typeof maplibregl;
  private map?: maplibregl.Map;
  private styleKind: StyleKind = 'base';
  private baseMarkers: maplibregl.Marker[] = [];
  private alertMarkers: maplibregl.Marker[] = [];
  private alertMarkerById = new Map<string, maplibregl.Marker>();
  private incidentMarkersAdded = false;
  private usingFallbackStyle = false;
  private destroyed = false;
  private focusedAlertId: string | null = null;

  constructor() {
    this.focusedAlertId = this.route.snapshot.queryParamMap.get('alertId');

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.map?.remove();
      this.map = undefined;
    });
    afterNextRender(() => {
      void this.initMap();
    });
    this.loadMapData();
    this.loadAdminIncidents();

    this.realtime
      .on('new-publication')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadMapData();
      });
  }

  private loadMapData(): void {
    this.mapaService
      .getMapData()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.shelters.set(
            data.shelters.filter((item) => this.isValidCoordinate(item.lat, item.lng))
          );
          this.blockedRoads.set(
            data.blockedRoads.filter((item) => this.isValidCoordinate(item.lat, item.lng))
          );
          this.floodZones.set(
            data.floodZones.filter((item) => this.isValidCoordinate(item.lat, item.lng))
          );
          this.alerts.set(
            (data.alerts ?? []).filter((item) =>
              this.isValidCoordinate(item.latitude, item.longitude)
            )
          );
          this.loading.set(false);
          if (this.map?.isStyleLoaded()) {
            this.addZones();
            this.addMarkers();
            this.addAlertMarkers();
            this.focusRequestedAlert();
          }
        },
        error: () => {
          this.loading.set(false);
          this.showReportMessage('No se pudieron cargar los datos del mapa.');
        }
      });
  }

  private loadAdminIncidents(): void {
    if (!this.session.isAdmin()) {
      return;
    }

    this.mapaService
      .getAdminIncidents('ACTIVE')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (incidents) => {
          this.incidents.set(
            incidents.filter((incident) =>
              this.isValidCoordinate(incident.latitude, incident.longitude)
            )
          );
          if (this.map?.isStyleLoaded()) {
            this.addIncidentMarkers();
          }
        },
        error: () => undefined
      });
  }

  private isValidCoordinate(lat: number, lng: number): boolean {
    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  }

  private styleUrl(kind: StyleKind): string {
    const style = kind === 'base' ? 'streets-v2' : 'satellite';
    return `https://api.maptiler.com/maps/${style}/style.json?key=${environment.maptilerApiKey}`;
  }

  private fallbackStyle(): maplibregl.StyleSpecification {
    return {
      version: 8,
      sources: {
        openstreetmap: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '&copy; OpenStreetMap contributors'
        }
      },
      layers: [
        {
          id: 'openstreetmap',
          type: 'raster',
          source: 'openstreetmap'
        }
      ]
    };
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
      module.setWorkerUrl('maplibre-gl/maplibre-gl-worker.mjs');

      this.map = new module.Map({
        container,
        style: this.styleUrl('base'),
        center: [-80.6328, -5.1945],
        zoom: 12
      });

      this.map.on('error', (event) => {
        console.error('Error del mapa:', event.error);
        if (!this.usingFallbackStyle && this.map) {
          this.usingFallbackStyle = true;
          this.map.setStyle(this.fallbackStyle());
          this.map.once('style.load', () => this.addZones());
          return;
        }
        this.mapError.set(true);
      });

      this.map.on('load', () => {
        this.mapError.set(false);
        this.addZones();
        this.addMarkers();
        this.addAlertMarkers();
        this.addIncidentMarkers();
        this.focusRequestedAlert();
      });
    } catch (error) {
      console.error('Error del mapa:', error);
      this.mapError.set(true);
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

  private buildAlertElement(kind: AlertMarker['kind']): HTMLElement {
    const marker = document.createElement('div');
    marker.className = `map-alert map-alert--${kind}`;
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined filled';
    icon.textContent = kind === 'roja' ? 'warning' : kind === 'informacion' ? 'info' : 'campaign';
    marker.appendChild(icon);
    return marker;
  }

  private buildIncidentElement(): HTMLElement {
    const incident = document.createElement('div');
    incident.className = 'map-incident';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined filled';
    icon.textContent = 'emergency';
    incident.appendChild(icon);
    return incident;
  }

  private addMarkers(): void {
    if (!this.ml || !this.map) {
      return;
    }
    this.baseMarkers.forEach((m) => m.remove());
    this.baseMarkers = [];

    const { Marker, Popup } = this.ml;

    this.shelters().forEach((shelter) => {
      const m = new Marker({ element: this.buildPinElement(), anchor: 'bottom' })
        .setLngLat([shelter.lng, shelter.lat])
        .setPopup(new Popup({ offset: 28 }).setText(shelter.name))
        .addTo(this.map!);
      this.baseMarkers.push(m);
    });

    this.blockedRoads().forEach((road) => {
      const m = new Marker({ element: this.buildBlockElement() })
        .setLngLat([road.lng, road.lat])
        .setPopup(new Popup({ offset: 20 }).setText(road.name || 'Vía bloqueada'))
        .addTo(this.map!);
      this.baseMarkers.push(m);
    });
  }

  private addAlertMarkers(): void {
    if (!this.ml || !this.map) {
      return;
    }
    this.alertMarkers.forEach((m) => m.remove());
    this.alertMarkers = [];
    this.alertMarkerById.clear();

    const { Marker, Popup } = this.ml;

    this.alerts().forEach((alert) => {
      const popupEl = document.createElement('div');
      popupEl.className = 'alert-popup';

      const tag = document.createElement('strong');
      tag.textContent = [alert.label, alert.sourceLabel].filter(Boolean).join(' · ');
      popupEl.appendChild(tag);

      const title = document.createElement('div');
      title.textContent = alert.title;
      popupEl.appendChild(title);

      if (alert.locationLabel) {
        const loc = document.createElement('small');
        loc.textContent = alert.locationLabel;
        popupEl.appendChild(loc);
      }

      const marker = new Marker({ element: this.buildAlertElement(alert.kind), anchor: 'bottom' })
        .setLngLat([alert.longitude, alert.latitude])
        .setPopup(new Popup({ offset: 26 }).setDOMContent(popupEl))
        .addTo(this.map!);

      this.alertMarkers.push(marker);
      this.alertMarkerById.set(alert.id, marker);
    });
  }

  private focusRequestedAlert(): void {
    if (!this.focusedAlertId || !this.map) {
      return;
    }
    const target = this.alerts().find((a) => a.id === this.focusedAlertId);
    const marker = this.alertMarkerById.get(this.focusedAlertId);
    if (!target || !marker) {
      return;
    }
    this.map.flyTo({
      center: [target.longitude, target.latitude],
      zoom: 13
    });
    marker.togglePopup();
    this.focusedAlertId = null;
  }

  private addIncidentMarkers(): void {
    if (
      !this.ml ||
      !this.map ||
      this.incidentMarkersAdded ||
      !this.session.isAdmin() ||
      this.incidents().length === 0
    ) {
      return;
    }
    const { Marker, Popup } = this.ml;

    this.incidents().forEach((incident) => {
      new Marker({ element: this.buildIncidentElement(), anchor: 'bottom' })
        .setLngLat([incident.longitude, incident.latitude])
        .setPopup(new Popup({ offset: 28 }).setText(`${incident.type} - ${incident.description}`))
        .addTo(this.map!);
    });

    this.incidentMarkersAdded = true;
  }

  private addZones(): void {
    if (!this.map || !this.map.isStyleLoaded()) {
      return;
    }

    const data: FeatureCollection<Polygon> = {
      type: 'FeatureCollection',
      features: this.zoneFeatures()
    };
    const source = this.map.getSource('flood-zones') as maplibregl.GeoJSONSource | undefined;

    if (source) {
      void source.setData(data);
      return;
    }

    this.map.addSource('flood-zones', { type: 'geojson', data });
    this.map.addLayer({
      id: 'flood-zones-fill',
      type: 'fill',
      source: 'flood-zones',
      paint: {
        'fill-color': '#dc2626',
        'fill-opacity': 0.18
      }
    });
    this.map.addLayer({
      id: 'flood-zones-outline',
      type: 'line',
      source: 'flood-zones',
      paint: {
        'line-color': '#b91c1c',
        'line-width': 1.6
      }
    });
  }

  private zoneFeatures(): Feature<Polygon>[] {
    return this.floodZones().map((zone) => {
      const points = Array.isArray(zone.polygon)
        ? zone.polygon.filter((point) => this.isValidCoordinate(point.lat, point.lng))
        : [];
      const ring =
        zone.shape === 'POLYGON' && points.length >= 3
          ? this.closeRing(points.map<[number, number]>((point) => [point.lng, point.lat]))
          : this.closeRing(this.circleRing(zone.lat, zone.lng, Math.max(zone.radius, 0)));

      return {
        type: 'Feature',
        properties: { id: zone.id, name: zone.name ?? '' },
        geometry: { type: 'Polygon', coordinates: [ring] }
      };
    });
  }

  private circleRing(lat: number, lng: number, radius: number, steps = 64): [number, number][] {
    const earthRadius = 6371000;
    const toDeg = 180 / Math.PI;
    const cosLat = Math.max(Math.cos(lat * (Math.PI / 180)), 0.000001);
    const ring: [number, number][] = [];

    for (let index = 0; index < steps; index += 1) {
      const angle = (index / steps) * Math.PI * 2;
      const dLat = ((radius * Math.sin(angle)) / earthRadius) * toDeg;
      const dLng = ((radius * Math.cos(angle)) / (earthRadius * cosLat)) * toDeg;
      ring.push([lng + dLng, lat + dLat]);
    }

    return ring;
  }

  private closeRing(ring: [number, number][]): [number, number][] {
    if (ring.length === 0) {
      return ring;
    }
    const [firstLng, firstLat] = ring[0];
    const [lastLng, lastLat] = ring[ring.length - 1];
    if (firstLng !== lastLng || firstLat !== lastLat) {
      ring.push([firstLng, firstLat]);
    }
    return ring;
  }

  protected togglePanel(): void {
    this.panelOpen.update((v) => !v);
  }

  protected setPanelTab(tab: 'shelters' | 'roads' | 'alerts' | 'zones'): void {
    this.activePanelTab.set(tab);
  }

  protected focusLocation(lat: number, lng: number, zoom = 14): void {
    if (this.map) {
      this.map.flyTo({ center: [lng, lat], zoom });
    }
    this.panelOpen.set(false);
  }

  protected focusAlertItem(alert: AlertMarker): void {
    this.focusLocation(alert.latitude, alert.longitude, 13.5);
    const marker = this.alertMarkerById.get(alert.id);
    marker?.togglePopup();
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
    this.usingFallbackStyle = false;
    this.map.setStyle(this.styleUrl(this.styleKind));
    this.map.once('style.load', () => this.addZones());
  }

  protected reportIncident(): void {
    if (!navigator.geolocation) {
      this.showReportMessage(
        'Tu navegador no permite obtener la ubicación. La incidencia no se pudo enviar.'
      );
      return;
    }

    this.showReportMessage('Obteniendo tu ubicación...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const incident: IncidentRequest = {
          type: 'OTHER',
          description: 'Incidencia reportada desde el mapa',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        this.mapaService
          .reportIncident(incident)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => this.showReportMessage('Incidencia reportada correctamente.'),
            error: () =>
              this.showReportMessage('No se pudo reportar la incidencia. Verifica tu conexión.')
          });
      },
      () =>
        this.showReportMessage(
          'No se pudo obtener tu ubicación. Activa el GPS o los permisos del navegador.'
        ),
      { timeout: 5000 }
    );
  }

  private showReportMessage(message: string): void {
    this.reportMessage.set(message);
    setTimeout(() => {
      if (this.reportMessage() === message) {
        this.reportMessage.set(null);
      }
    }, 4500);
  }
}
