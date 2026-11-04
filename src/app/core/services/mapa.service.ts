import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CapasMapa, Refugio, ViaBloqueada, ZonaInundacion } from '../../models/mapa';
import { asRecord, campo, lista, numero, texto } from '../http-utils';

@Injectable({ providedIn: 'root' })
export class MapaService {
  private readonly http = inject(HttpClient);

  obtenerCapas(): Observable<CapasMapa> {
    return forkJoin({
      refugios: this.http.get<unknown>(`${environment.apiBaseUrl}/map/shelters`),
      zonas: this.http.get<unknown>(`${environment.apiBaseUrl}/map/flood-zones`),
      vias: this.http.get<unknown>(`${environment.apiBaseUrl}/map/blocked-roads`)
    }).pipe(
      map((body) => ({
        refugios: (body.refugios as unknown[]).map((item, index) => mapRefugio(item, index)),
        viasBloqueadas: (body.vias as unknown[]).map((item, index) => mapVia(item, index)),
        zonasInundacion: (body.zonas as unknown[]).map((item, index) => mapZona(item, index))
      }))
    );
  }
}

function mapCapas(body: unknown): CapasMapa {
  const record = asRecord(body) ?? {};
  const refugios = lista(record['refugios'] ?? record['albergues'] ?? record['shelters'] ?? [], []);
  const vias = lista(record['viasBloqueadas'] ?? record['vias'] ?? record['blockedRoads'] ?? [], []);
  const zonas = lista(record['zonasInundacion'] ?? record['zonas'] ?? record['floodZones'] ?? [], []);
  return {
    refugios: refugios.map((item, index) => mapRefugio(item, index)),
    viasBloqueadas: vias.map((item, index) => mapVia(item, index)),
    zonasInundacion: zonas.map((item, index) => mapZona(item, index))
  };
}

function mapRefugio(item: unknown, index: number): Refugio {
  const record = asRecord(item) ?? {};
  return {
    id: texto(campo(record, ['id']), String(index)),
    nombre: texto(campo(record, ['nombre', 'name']), 'Refugio'),
    latitud: numero(campo(record, ['latitud', 'lat'])) ?? 0,
    longitud: numero(campo(record, ['longitud', 'lng', 'lon'])) ?? 0
  };
}

function mapVia(item: unknown, index: number): ViaBloqueada {
  const record = asRecord(item) ?? {};
  return {
    id: texto(campo(record, ['id']), String(index)),
    latitud: numero(campo(record, ['latitud', 'lat'])) ?? 0,
    longitud: numero(campo(record, ['longitud', 'lng', 'lon'])) ?? 0
  };
}

function mapZona(item: unknown, index: number): ZonaInundacion {
  const record = asRecord(item) ?? {};
  return {
    id: texto(campo(record, ['id']), String(index)),
    latitud: numero(campo(record, ['latitud', 'lat'])) ?? 0,
    longitud: numero(campo(record, ['longitud', 'lng', 'lon'])) ?? 0,
    radio: numero(campo(record, ['radio', 'radius'])) ?? 400
  };
}
