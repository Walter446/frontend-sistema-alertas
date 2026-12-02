import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '@env/environment';
import { API_ENDPOINTS } from '@core/api/api-endpoints';
import {
  Mission,
  MissionApplication,
  MissionApplicationStatus,
  NewsPublication,
  NewsSource,
  NewsStatus,
  ScraperSourceInfo,
  ScrapingSyncResult
} from '@core/models/community.models';

export interface MissionPayload {
  title: string;
  description: string;
  zoneId: string;
  priority?: string;
  status?: string;
  slots?: number;
  startsAt?: string;
  endsAt?: string;
}

export interface NewsPayload {
  title: string;
  content: string;
  severity: 'RED' | 'YELLOW' | 'GREEN';
  zoneId?: string | null;
  locationLabel?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

@Injectable({ providedIn: 'root' })
export class CommunityAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.services.users;

  getMissions(): Observable<Mission[]> {
    return this.http.get<Mission[]>(this.url(API_ENDPOINTS.missions.admin));
  }

  createMission(payload: MissionPayload): Observable<Mission> {
    return this.http.post<Mission>(this.url(API_ENDPOINTS.missions.create), payload);
  }

  updateMission(id: string, payload: Partial<MissionPayload>): Observable<Mission> {
    return this.http.patch<Mission>(this.url(API_ENDPOINTS.missions.detail(id)), payload);
  }

  deleteMission(id: string): Observable<void> {
    return this.http.delete<void>(this.url(API_ENDPOINTS.missions.detail(id)));
  }

  getMissionApplications(missionId: string): Observable<MissionApplication[]> {
    return this.http.get<MissionApplication[]>(
      this.url(API_ENDPOINTS.missions.applications(missionId))
    );
  }

  reviewMissionApplication(
    applicationId: string,
    status: MissionApplicationStatus
  ): Observable<MissionApplication> {
    return this.http.patch<MissionApplication>(
      this.url(API_ENDPOINTS.missions.reviewApplication(applicationId)),
      { status }
    );
  }

  getNews(status?: NewsStatus, source?: NewsSource): Observable<NewsPublication[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    if (source) {
      params = params.set('source', source);
    }
    return this.http.get<unknown>(this.url(API_ENDPOINTS.publications.admin), { params }).pipe(
      map((res) => {
        if (Array.isArray(res)) return res as NewsPublication[];
        if (res && typeof res === 'object') {
          const obj = res as { items?: unknown; data?: unknown; value?: unknown };
          if (Array.isArray(obj.items)) return obj.items as NewsPublication[];
          if (Array.isArray(obj.data)) return obj.data as NewsPublication[];
          if (Array.isArray(obj.value)) return obj.value as NewsPublication[];
        }
        return [];
      })
    );
  }

  createNews(payload: NewsPayload): Observable<NewsPublication> {
    return this.http.post<NewsPublication>(this.url(API_ENDPOINTS.publications.create), payload);
  }

  updateNews(id: string, payload: Partial<NewsPayload>): Observable<NewsPublication> {
    return this.http.patch<NewsPublication>(
      this.url(API_ENDPOINTS.publications.detail(id)),
      payload
    );
  }

  reviewNews(
    id: string,
    status: 'APPROVED' | 'REJECTED',
    note?: string
  ): Observable<NewsPublication> {
    return this.http.patch<NewsPublication>(this.url(API_ENDPOINTS.publications.review(id)), {
      status,
      note
    });
  }

  deleteNews(id: string): Observable<void> {
    return this.http.delete<void>(this.url(API_ENDPOINTS.publications.detail(id)));
  }

  getScraperSources(): Observable<{ sources: ScraperSourceInfo[] }> {
    return this.http.get<{ sources: ScraperSourceInfo[] }>(
      this.url(API_ENDPOINTS.coerScraper.sources)
    );
  }

  syncScraper(source?: NewsSource): Observable<ScrapingSyncResult> {
    let params = new HttpParams();
    if (source) {
      params = params.set('source', source);
    }
    return this.http.post<ScrapingSyncResult>(this.url(API_ENDPOINTS.coerScraper.sync), {}, { params });
  }

  private url(endpoint: string): string {
    return `${this.baseUrl}${endpoint}`;
  }
}
