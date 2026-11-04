import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MetaAyuda, RegistroVoluntario } from '../../models/ayuda';
import { asRecord, campo, lista, numero, texto } from '../http-utils';

@Injectable({ providedIn: 'root' })
export class AyudaService {
  private readonly http = inject(HttpClient);

  metas(): Observable<MetaAyuda[]> {
    return this.http
      .get<unknown>(`${environment.apiBaseUrl}/resources/goals`)
      .pipe(map((body) => lista(body, ['data', 'items', 'metas']).map((item, index) => mapMeta(item, index))));
  }

  registrarVoluntario(datos: RegistroVoluntario): Observable<void> {
    return this.http
      .post(`${environment.apiBaseUrl}/volunteers`, {
        nombre: datos.nombre,
        dni: datos.documento,
        habilidad: datos.habilidad
      })
      .pipe(map(() => undefined));
  }
}

function mapMeta(item: unknown, index: number): MetaAyuda {
  const record = asRecord(item) ?? {};
  return {
    id: texto(campo(record, ['id', '_id']), String(index)),
    nombre: texto(campo(record, ['nombre', 'label']), 'Meta'),
    avance: numero(campo(record, ['avance', 'current', 'recaudado'])) ?? 0,
    meta: numero(campo(record, ['meta', 'target', 'objetivo', 'total'])) ?? 0,
    unidad: texto(campo(record, ['unidad', 'unit', 'mono']), '')
  };
}
