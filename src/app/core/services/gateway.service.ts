import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Gateway } from '../models/gateway.model';

const MOCK_GATEWAYS: Gateway[] = [
  {
    id: 'gw-001', name: 'Gateway Alpha', area: 'Field A - North', status: 'online',
    wifiStrength: 87, lastDataTime: new Date(), totalSensors: 6, onlineSensors: 5,
    offlineSensors: 1, ipAddress: '192.168.1.101', firmwareVersion: 'v2.4.1',
    location: 'Plot 12, Block A', createdAt: new Date('2024-01-15')
  },
  {
    id: 'gw-002', name: 'Gateway Beta', area: 'Field B - South', status: 'online',
    wifiStrength: 62, lastDataTime: new Date(Date.now() - 60000), totalSensors: 4,
    onlineSensors: 4, offlineSensors: 0, ipAddress: '192.168.1.102', firmwareVersion: 'v2.4.1',
    location: 'Plot 7, Block B', createdAt: new Date('2024-02-10')
  },
  {
    id: 'gw-003', name: 'Gateway Gamma', area: 'Greenhouse 1', status: 'online',
    wifiStrength: 34, lastDataTime: new Date(Date.now() - 300000), totalSensors: 5,
    onlineSensors: 3, offlineSensors: 2, ipAddress: '192.168.1.103', firmwareVersion: 'v2.3.8',
    location: 'Greenhouse Complex', createdAt: new Date('2024-03-05')
  },
  {
    id: 'gw-004', name: 'Gateway Delta', area: 'Storage Unit', status: 'offline',
    wifiStrength: 0, lastDataTime: new Date(Date.now() - 7200000), totalSensors: 3,
    onlineSensors: 0, offlineSensors: 3, ipAddress: '192.168.1.104', firmwareVersion: 'v2.3.5',
    location: 'Warehouse Block C', createdAt: new Date('2024-01-28')
  },
  {
    id: 'gw-005', name: 'Gateway Epsilon', area: 'Field C - East', status: 'online',
    wifiStrength: 91, lastDataTime: new Date(), totalSensors: 5, onlineSensors: 5,
    offlineSensors: 0, ipAddress: '192.168.1.105', firmwareVersion: 'v2.4.1',
    location: 'Plot 3, Block C', createdAt: new Date('2024-04-12')
  },
];

@Injectable({ providedIn: 'root' })
export class GatewayService {
  private gateways$ = new BehaviorSubject<Gateway[]>([...MOCK_GATEWAYS]);

  getAll(): Observable<Gateway[]> {
    return this.gateways$.asObservable();
  }

  getById(id: string): Gateway | undefined {
    return this.gateways$.value.find(g => g.id === id);
  }

  add(gateway: Omit<Gateway, 'id' | 'createdAt' | 'lastDataTime'>): void {
    const newGw: Gateway = {
      ...gateway,
      id: 'gw-' + Date.now(),
      createdAt: new Date(),
      lastDataTime: new Date(),
    };
    this.gateways$.next([...this.gateways$.value, newGw]);
  }

  update(id: string, updates: Partial<Gateway>): void {
    const list = this.gateways$.value.map(g => g.id === id ? { ...g, ...updates } : g);
    this.gateways$.next(list);
  }

  delete(id: string): void {
    this.gateways$.next(this.gateways$.value.filter(g => g.id !== id));
  }

  private isSimulating = false;

  simulateRealtime(): void {
    if (this.isSimulating) return;
    this.isSimulating = true;
    const updated = this.gateways$.value.map(gw => {
      if (gw.status === 'offline') return gw;
      const drift = (Math.random() - 0.5) * 6;
      return {
        ...gw,
        wifiStrength: Math.round(Math.min(100, Math.max(10, gw.wifiStrength + drift))),
        lastDataTime: gw.status === 'online' ? new Date() : gw.lastDataTime,
      };
    });
    this.gateways$.next(updated);
  }
}
