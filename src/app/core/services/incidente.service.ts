import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CrearIncidente, Incidente } from '../../models/incidente';
import { asRecord, campo, texto, numero } from '../http-utils';

@Injectable({ providedIn: 'root' })
export class IncidenteService {
  private readonly http = inject(HttpClient);

  crear(datos: CrearIncidente): Observable<Incidente> {
    return this.http
      .post<unknown>(`${environment.apiBaseUrl}/incidents`, {
        description: datos.descripcion,
        type: ['FLOOD', 'EARTHQUAKE', 'LANDSLIDE', 'ROAD_CLOSURE', 'REFUGE', 'OTHER'].includes(
          String(datos.tipo)
        )
          ? String(datos.tipo)
          : 'OTHER',
        latitude: datos.latitud,
        longitude: datos.longitud,
        source: 'USER'
      })
      .pipe(map((body) => mapIncidente(body)));
  }
}

function mapIncidente(item: unknown): Incidente {
  const record = asRecord(item) ?? {};
  return {
    id: texto(campo(record, ['id', '_id'])),
    titulo: texto(campo(record, ['titulo', 'title'])),
    descripcion: texto(campo(record, ['descripcion', 'description'])),
    latitud: numero(campo(record, ['latitud', 'lat', 'latitude'])),
    longitud: numero(campo(record, ['longitud', 'lng', 'lon', 'longitude'])),
    tipo: texto(campo(record, ['tipo', 'type'])) || undefined,
    fecha: texto(campo(record, ['fecha', 'creadoEn'])) || undefined
  };
}
