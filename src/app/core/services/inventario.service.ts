import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EstadoStock, ItemInventario } from '../../models/inventario';
import { asRecord, campo, lista, numero, texto } from '../http-utils';

@Injectable({ providedIn: 'root' })
export class InventarioService {
  private readonly http = inject(HttpClient);

  listar(): Observable<ItemInventario[]> {
    return this.http
      .get<unknown>(`${environment.apiBaseUrl}/inventory`)
      .pipe(
        map((body) =>
          lista(body, ['data', 'items', 'inventario']).map((item, index) => mapItem(item, index))
        )
      );
  }
}

function mapItem(item: unknown, index: number): ItemInventario {
  const record = asRecord(item) ?? {};
  const cantidad = numero(campo(record, ['cantidad', 'stock', 'quantity'])) ?? 0;
  return {
    id: texto(campo(record, ['id', '_id']), String(index)),
    nombre: texto(campo(record, ['nombre', 'name']), 'Recurso'),
    cantidad,
    unidad: texto(campo(record, ['unidad', 'unit']), 'unid.'),
    estado: estado(cantidad)
  };
}

function estado(cantidad: number): EstadoStock {
  if (cantidad <= 0) {
    return 'agotado';
  }
  if (cantidad < 10) {
    return 'critico';
  }
  return 'adecuado';
}
