import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Alerta, TipoAlerta } from '../../models/alerta';
import { asRecord, campo, lista, numero, texto } from '../http-utils';

@Injectable({ providedIn: 'root' })
export class AlertaService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Alerta[]> {
    return this.http
      .get<unknown>(`${environment.apiBaseUrl}/alertas`)
      .pipe(map((body) => lista(body, ['data', 'items', 'alertas']).map((item, index) => mapAlerta(item, index))));
  }
}

function mapAlerta(item: unknown, index: number): Alerta {
  const record = asRecord(item) ?? {};
  const fecha = campo(record, ['fecha', 'creadoEn', 'createdAt', 'time']);
  return {
    id: texto(campo(record, ['id', '_id']), String(index)),
    tipo: tipoAlerta(campo(record, ['tipo', 'severidad', 'kind', 'nivel'])),
    titulo: texto(campo(record, ['titulo', 'title', 'nombre']), 'Alerta'),
    descripcion: texto(campo(record, ['descripcion', 'description', 'content'])) || undefined,
    imagenUrl: texto(campo(record, ['imagenUrl', 'imagen', 'image'])) || undefined,
    fecha: typeof fecha === 'string' || typeof fecha === 'number' ? String(fecha) : '',
    latitud: numero(campo(record, ['latitud', 'lat', 'latitude'])),
    longitud: numero(campo(record, ['longitud', 'lng', 'lon', 'longitude']))
  };
}

function tipoAlerta(value: unknown): TipoAlerta {
  const raw = texto(value).toLowerCase();
  if (['roja', 'red', 'critica', 'crítica', 'alta', 'peligro'].includes(raw)) {
    return 'ROJA';
  }
  if (['precaucion', 'precaución', 'warning', 'media', 'amarilla'].includes(raw)) {
    return 'PRECAUCION';
  }
  return 'INFORMACION';
}
