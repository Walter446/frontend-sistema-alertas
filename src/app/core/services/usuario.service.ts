import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UsuarioPerfil } from '../../models/usuario';
import { asRecord, campo, texto } from '../http-utils';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  obtenerPerfil(): Observable<UsuarioPerfil> {
    return this.http.get<unknown>(`${environment.apiBaseUrl}/users/me`).pipe(
      map((body) => mapUsuario(body)),
      catchError((error) => {
        const desdeToken = perfilDesdeToken(this.auth);
        if (desdeToken) {
          return of(desdeToken);
        }
        return throwError(() => error);
      })
    );
  }

  actualizarPerfil(datos: Partial<UsuarioPerfil>): Observable<UsuarioPerfil> {
    return this.http
      .patch<unknown>(`${environment.apiBaseUrl}/users/me`, {
        name: datos.nombre,
        phone: datos.telefono,
        location: datos.ubicacion
      })
      .pipe(map((body) => mapUsuario(body)));
  }
}

function mapUsuario(item: unknown): UsuarioPerfil {
  const record = asRecord(item) ?? {};
  const anidado = asRecord(record['usuario']) ?? asRecord(record['user']) ?? record;
  return {
    id: texto(campo(anidado, ['id', 'sub'])),
    nombre: texto(campo(anidado, ['nombre', 'name', 'preferred_username']), 'Usuario'),
    email: texto(campo(anidado, ['email', 'correo'])),
    telefono: texto(campo(anidado, ['telefono', 'phone'])),
    ubicacion: texto(campo(anidado, ['ubicacion', 'location']), 'Piura, Perú'),
    fechaRegistro: texto(campo(anidado, ['fechaRegistro', 'createdAt', 'joinDate'])),
    rol: texto(campo(anidado, ['rol', 'role'])) || undefined
  };
}

function perfilDesdeToken(auth: AuthService): UsuarioPerfil | null {
  const claims = auth.claims();
  if (!claims) {
    return null;
  }
  const realm = asRecord(claims['realm_access']);
  const roles = realm?.['roles'];
  const rol = Array.isArray(roles) ? roles.filter((item) => typeof item === 'string').join(', ') : '';
  return {
    id: texto(claims['sub']),
    nombre: texto(claims['name'] ?? claims['preferred_username'], 'Usuario'),
    email: texto(claims['email']),
    telefono: '',
    ubicacion: 'Piura, Perú',
    fechaRegistro: '',
    rol: rol || undefined
  };
}
