import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Gateway, GatewayStatus } from '../models/gateway.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class GatewayService {
  private api = inject(ApiService);
  private gateways$ = new BehaviorSubject<Gateway[]>([]);

  constructor() {
    this.loadAll();
  }

  private loadAll(): void {
    this.api.get<{ data: any[] }>('/gateways').subscribe({
      next: (res) => {
        const currentList = this.gateways$.value;
        const list = res.data.map(g => {
          const mapped = this.mapGateway(g);
          const existing = currentList.find(c => c.id === mapped.id || (c.imei && c.imei === mapped.imei));
          if (existing) {
            return {
              ...mapped,
              status: existing.status,
              wifiStrength: existing.wifiStrength || mapped.wifiStrength,
              lastDataTime: existing.lastDataTime || mapped.lastDataTime
            };
          }
          return mapped;
        });
        this.gateways$.next(list);
      },
      error: (err) => console.error('Failed to load gateways', err)
    });
  }

  fetchById(id: string): Observable<Gateway> {
    return this.api.get<{ data: any }>(`/gateways/${id}`).pipe(
      map(res => {
        const mapped = this.mapGateway(res.data);
        const existing = this.gateways$.value.find(g => g.id === id || (mapped.imei && g.imei === mapped.imei));
        if (existing) {
          return {
            ...mapped,
            status: existing.status,
            wifiStrength: existing.wifiStrength || mapped.wifiStrength,
            lastDataTime: existing.lastDataTime || mapped.lastDataTime
          };
        }
        return mapped;
      })
    );
  }

  getAll(): Observable<Gateway[]> {
    return this.gateways$.asObservable();
  }

  getDevices(): Observable<Gateway[]> {
    return this.getAll();
  }

  getById(id: string): Gateway | undefined {
    return this.gateways$.value.find(g => g.id === id || g.imei === id);
  }

  updateLocalStatus(id: string, status: GatewayStatus, wifiStrength?: number, lastDataTime = new Date()): void {
    const list = [...this.gateways$.value];
    const idx = list.findIndex(g => g.id === id || g.imei === id || (g.imei && id && g.imei.trim().toLowerCase() === id.trim().toLowerCase()));
    if (idx !== -1) {
      const existing = list[idx];
      const newWifi = wifiStrength !== undefined ? Number(wifiStrength) : existing.wifiStrength;

      // Avoid triggering UI flicker if status and wifiStrength are unchanged
      if (existing.status === status && existing.wifiStrength === newWifi) {
        return;
      }

      list[idx] = {
        ...existing,
        status,
        wifiStrength: newWifi,
        lastDataTime
      };
      this.gateways$.next(list);
    }
  }

  add(gateway: Omit<Gateway, 'id' | 'createdAt' | 'lastDataTime'>): Observable<any> {
    const externalId = 'gw-' + Date.now();
    return this.api.post<{ data: any }>('/gateways', {
      external_id: externalId,
      hwid: gateway.imei,
      name: gateway.name,
      area: gateway.area,
      location: gateway.location,
    }).pipe(
      tap(() => this.loadAll())
    );
  }

  update(id: string, updates: Partial<Gateway>): Observable<any> {
    return this.api.put<{ data: any }>(`/gateways/${id}`, {
      name: updates.name,
      area: updates.area,
      location: updates.location,
      hwid: updates.imei,
    }).pipe(
      tap(() => this.loadAll())
    );
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`/gateways/${id}`).pipe(
      tap(() => this.loadAll())
    );
  }

  simulateRealtime(): void {
    // No-op for real backend integration
  }

  private mapGateway(g: any): Gateway {
    return {
      id: g.id,
      name: g.name,
      area: g.area,
      status: (g.status === 'online' ? 'online' : 'loading') as GatewayStatus,
      wifiStrength: Number(g.wifiStrength || 0),
      lastDataTime: g.lastDataTime ? new Date(g.lastDataTime) : new Date(),
      totalSensors: Number(g.totalSensors || 0),
      onlineSensors: Number(g.onlineSensors || 0),
      offlineSensors: Number(g.offlineSensors || 0),
      location: g.location || '',
      createdAt: g.createdAt ? new Date(g.createdAt) : new Date(),
      imei: g.hwid || '',
    };
  }
}
