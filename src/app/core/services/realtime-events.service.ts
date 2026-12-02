import { DestroyRef, inject, Injectable } from '@angular/core';
import { filter, map, Observable, Subject } from 'rxjs';
import { environment } from '@env/environment';

export interface RealtimeMessage<T = unknown> {
  event: string;
  data: T;
}

@Injectable({ providedIn: 'root' })
export class RealtimeEventsService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly eventsSubject = new Subject<RealtimeMessage>();
  private socket?: WebSocket;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private reconnectDelayMs = 2000;
  private destroyed = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
      }
      this.socket?.close();
    });
    this.connect();
  }

  on<T = unknown>(eventName: string): Observable<T> {
    return this.eventsSubject.asObservable().pipe(
      filter((msg) => msg.event === eventName),
      map((msg) => msg.data as T)
    );
  }

  private connect(): void {
    if (this.destroyed || typeof WebSocket === 'undefined') {
      return;
    }

    const wsUrl = this.buildSocketIoUrl(environment.services.alerts || environment.apiBaseUrl);
    try {
      const ws = new WebSocket(wsUrl);
      this.socket = ws;

      ws.onmessage = (message) => {
        const raw = typeof message.data === 'string' ? message.data : '';
        if (raw.startsWith('0')) {
          ws.send('40');
          this.reconnectDelayMs = 2000;
          return;
        }
        if (raw === '2') {
          ws.send('3');
          return;
        }
        if (raw.startsWith('42')) {
          try {
            const parsed = JSON.parse(raw.slice(2)) as [string, unknown];
            if (Array.isArray(parsed) && typeof parsed[0] === 'string') {
              this.eventsSubject.next({ event: parsed[0], data: parsed[1] });
            }
          } catch {
            return;
          }
        }
      };

      ws.onclose = () => {
        if (!this.destroyed) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.destroyed) {
      return;
    }
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(this.reconnectDelayMs * 1.5, 30000);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      this.connect();
    }, delay);
  }

  private buildSocketIoUrl(baseUrl: string): string {
    const normalized = baseUrl.replace(/\/+$/, '');
    const wsBase = normalized.startsWith('https://')
      ? normalized.replace(/^https:\/\//, 'wss://')
      : normalized.replace(/^http:\/\//, 'ws://');
    return `${wsBase}/socket.io/?EIO=4&transport=websocket`;
  }
}
