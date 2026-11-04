import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

const STORAGE_KEY = 'pontealerta.sesion';

export interface Sesion {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

interface TokenBody {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  token(): string | null {
    const sesion = this.leer();
    if (!sesion || sesion.expiresAt <= Date.now()) {
      return null;
    }
    return sesion.accessToken;
  }

  autenticado(): boolean {
    return this.token() !== null;
  }

  login(username: string, password: string): Observable<Sesion> {
    return this.http
      .post<TokenBody>(`${environment.apiBaseUrl}/auth/login`, { email: username, password })
      .pipe(
        catchError((error: HttpErrorResponse) => {
          if (error.status === 404) {
            return this.loginKeycloak(username, password);
          }
          return throwError(() => error);
        }),
        map((body) => this.guardar(body))
      );
  }

  cerrarSesion(): Observable<void> {
    const refreshToken = this.leer()?.refreshToken;
    this.cerrarLocal();
    if (!refreshToken) {
      return of(undefined);
    }
    return this.http
      .post<void>(`${environment.apiBaseUrl}/auth/logout`, { refreshToken })
      .pipe(catchError(() => of(undefined)));
  }

  cerrarLocal(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  claims(): Record<string, unknown> | null {
    const raw = this.leer()?.accessToken;
    if (!raw) {
      return null;
    }
    const part = raw.split('.')[1];
    if (!part) {
      return null;
    }
    try {
      const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(json) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  recuperarContrasenaUrl(): string {
    const { url, realm, clientId } = environment.keycloak;
    return `${url}/realms/${realm}/login-actions/reset-credentials?client_id=${encodeURIComponent(clientId)}`;
  }

  private loginKeycloak(username: string, password: string): Observable<TokenBody> {
    const body = new HttpParams()
      .set('grant_type', 'password')
      .set('client_id', environment.keycloak.clientId)
      .set('username', username)
      .set('password', password);
    const url = `${environment.keycloak.url}/realms/${environment.keycloak.realm}/protocol/openid-connect/token`;
    return this.http.post<TokenBody>(url, body);
  }

  private guardar(body: TokenBody): Sesion {
    const accessToken = body.access_token ?? body.accessToken;
    if (!accessToken) {
      throw new Error('Respuesta de autenticación sin token');
    }
    const expiresIn = body.expires_in ?? body.expiresIn ?? 300;
    const sesion: Sesion = {
      accessToken,
      refreshToken: body.refresh_token ?? body.refreshToken,
      expiresAt: Date.now() + expiresIn * 1000
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sesion));
    return sesion;
  }

  private leer(): Sesion | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as Sesion;
    } catch {
      return null;
    }
  }
}
