import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { catchError, map, Observable, of, tap, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { API_ENDPOINTS } from '@core/api/api-endpoints';
import { AlertItem, AlertKind } from '../models/alert.model';

export interface ScrapingSyncResponse {
  success: boolean;
  message: string;
  count?: number;
  totalCreatedPending?: number;
  totalFetched?: number;
}

const OFFLINE_ALERTS_KEY = 'pontealerta_offline_alerts';
const LAST_SYNC_KEY = 'pontealerta_alerts_last_sync';

@Injectable({ providedIn: 'root' })
export class AlertasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.services.alerts;

  readonly isUsingOfflineCache = signal(false);
  readonly lastSyncTimestamp = signal<string | null>(this.getStoredLastSync());

  getAlerts(search?: string): Observable<AlertItem[]> {
    let params = new HttpParams();
    const trimmed = search?.trim();
    if (trimmed) {
      params = params.set('search', trimmed);
    }

    return this.http.get<unknown>(this.url(API_ENDPOINTS.alerts.list), { params }).pipe(
      map((res) => this.extractList(res).map((raw) => this.transformAlert(raw))),
      map((items) => this.sortByRecent(items)),
      tap((transformed) => {
        if (!trimmed) {
          this.saveAlertsToCache(transformed);
        }
        this.isUsingOfflineCache.set(false);
      }),
      catchError((err) => {
        console.warn('Fallo de red al obtener alertas. Intentando recuperar caché offline...', err);
        const cached = this.getAlertsFromCache();
        if (cached.length > 0) {
          this.isUsingOfflineCache.set(true);
          const filtered = trimmed
            ? cached.filter((item) =>
                `${item.title} ${item.description ?? ''} ${item.locationLabel ?? ''} ${item.sourceLabel ?? ''}`
                  .toLowerCase()
                  .includes(trimmed.toLowerCase())
              )
            : cached;
          return of(filtered);
        }
        return throwError(() => err);
      })
    );
  }

  getAlert(id: string): Observable<AlertItem> {
    return this.http
      .get<Record<string, unknown>>(this.url(API_ENDPOINTS.alerts.detail(id)))
      .pipe(
        map((raw) => this.transformAlert(raw)),
        catchError((err) => {
          const cached = this.getAlertsFromCache();
          const found = cached.find((a) => a.id === id);
          if (found) return of(found);
          return throwError(() => err);
        })
      );
  }

  /**
   * Dispara la recolección real de fuentes oficiales en el backend (solo ADMIN).
   */
  triggerCoerScraping(): Observable<ScrapingSyncResponse> {
    return this.http.post<ScrapingSyncResponse>(`${this.baseUrl}${API_ENDPOINTS.coerScraper.sync}`, {});
  }

  private extractList(res: unknown): Record<string, unknown>[] {
    if (Array.isArray(res)) {
      return res as Record<string, unknown>[];
    }
    if (res && typeof res === 'object') {
      const obj = res as { items?: unknown; data?: unknown; value?: unknown };
      if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
      if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
      if (Array.isArray(obj.value)) return obj.value as Record<string, unknown>[];
    }
    return [];
  }

  private sortByRecent(items: AlertItem[]): AlertItem[] {
    return [...items].sort((a, b) => {
      const timeA = Date.parse(a.publishedAt ?? '') || 0;
      const timeB = Date.parse(b.publishedAt ?? '') || 0;
      return timeB - timeA;
    });
  }

  private saveAlertsToCache(alerts: AlertItem[]): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(OFFLINE_ALERTS_KEY, JSON.stringify(alerts));
        const now = new Date().toISOString();
        localStorage.setItem(LAST_SYNC_KEY, now);
        this.lastSyncTimestamp.set(now);
      }
    } catch (e) {
      console.warn('No se pudo guardar la caché de alertas offline:', e);
    }
  }

  private getAlertsFromCache(): AlertItem[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(OFFLINE_ALERTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private getStoredLastSync(): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(LAST_SYNC_KEY);
    } catch {
      return null;
    }
  }

  private transformAlert(raw: any): AlertItem {
    const severity = (raw.severity || '').toUpperCase();
    let kind: AlertKind = 'precaucion';
    let icon = 'notification_important';
    let label = 'Precaución';

    if (raw.kind) {
      kind = raw.kind;
    } else if (severity === 'RED') {
      kind = 'roja';
      icon = 'warning';
      label = 'Alerta Roja';
    } else if (severity === 'GREEN') {
      kind = 'informacion';
      icon = 'info';
      label = 'COER Piura';
    } else {
      kind = 'precaucion';
      icon = 'notification_important';
      label = 'Precaución COER';
    }

    const effectiveIso = raw.publishedAt || raw.createdAt;
    let createdAtStr = raw.dateFormatted || raw.createdAt;
    if (effectiveIso) {
      const d = new Date(effectiveIso);
      if (!isNaN(d.getTime())) {
        createdAtStr = d.toLocaleDateString('es-PE', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      }
    }

    return {
      id: raw.id,
      title: raw.title || 'Alerta Oficial COER',
      description: raw.description || raw.content || '',
      kind,
      icon: raw.icon || icon,
      label: raw.label || label,
      createdAt: createdAtStr || 'Reciente',
      publishedAt: raw.publishedAt || raw.createdAt,
      image: raw.image,
      actionLabel: raw.actionLabel || (raw.latitude != null ? 'Ver en mapa' : 'Ver detalle'),
      actionIcon: raw.actionIcon || (raw.latitude != null ? 'map' : 'article'),
      latitude: raw.latitude ?? null,
      longitude: raw.longitude ?? null,
      source: raw.source ?? 'MANUAL',
      sourceLabel: raw.sourceLabel || undefined,
      sourceUrl: raw.sourceUrl ?? null,
      locationLabel: raw.locationLabel ?? raw.zoneName ?? null,
      zoneName: raw.zoneName ?? null
    };
  }

  private url(endpoint: string): string {
    return `${this.baseUrl}${endpoint}`;
  }
}
