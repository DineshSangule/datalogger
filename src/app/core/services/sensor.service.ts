import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { Sensor, SensorReading, PinConfig } from '../models/sensor.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class SensorService {
  private api = inject(ApiService);
  private sensors$ = new BehaviorSubject<Sensor[]>([]);

  constructor() {
    this.loadAll();
  }

  private loadAll(): void {
    this.api.get<{ data: any[] }>('/sensors').subscribe({
      next: (res) => {
        const list = res.data.map(s => this.mapSensor(s));
        this.sensors$.next(list);
      },
      error: (err) => console.error('Failed to load sensors', err)
    });
  }

  getByGateway(gatewayId: string): Observable<Sensor[]> {
    return this.sensors$.pipe(
      map(list => list.filter(s => s.gatewayId === gatewayId))
    );
  }

  getSensorsByGatewaySync(gatewayId: string): Sensor[] {
    return this.sensors$.value.filter(s => s.gatewayId === gatewayId);
  }

  updateLocalValue(
    id: string,
    currentValue: number,
    status: 'online' | 'offline' | 'warning' = 'online',
    lastUpdated = new Date(),
    extra?: { percentage?: number; calculatedVolume?: number; formattedDisplayValue?: string; wifiStrength?: number; pins?: PinConfig[]; energyData?: any; flowData?: any }
  ): void {
    const list = [...this.sensors$.value];
    const idx = list.findIndex(s => String(s.id) === String(id));
    if (idx !== -1) {
      const existing = list[idx];

      // Auto-evaluate status against sensor min/max range thresholds
      let calculatedStatus: 'online' | 'offline' | 'warning' = status;
      if (status === 'online' && existing.minValue !== undefined && existing.maxValue !== undefined && existing.minValue !== existing.maxValue) {
        if (currentValue < existing.minValue || currentValue > existing.maxValue) {
          calculatedStatus = 'warning';
        }
      }

      const updatedSensor: Sensor = {
        ...existing,
        currentValue,
        status: calculatedStatus,
        lastUpdated,
        wifiStrength: extra?.wifiStrength !== undefined ? extra.wifiStrength : existing.wifiStrength,
        ...(extra || {})
      } as Sensor;

      if (
        existing.currentValue === currentValue &&
        existing.status === calculatedStatus &&
        (existing as any).percentage === (updatedSensor as any).percentage
      ) {
        return;
      }

      list[idx] = updatedSensor;
      this.sensors$.next(list);
    }
  }

  getAllSensors(): Observable<Sensor[]> {
    return this.sensors$.asObservable();
  }

  getById(id: string): Sensor | undefined {
    return this.sensors$.value.find(s => String(s.id) === String(id));
  }

  add(sensor: any): Observable<any> {
    return this.api.post<{ data: any }>('/sensors', {
      gatewayId: sensor.gatewayId,
      slaveId: sensor.slaveId,
      key: sensor.key,
      name: sensor.name,
      type: sensor.type === 'pm2.5' ? 'pm2_5' : sensor.type,
      unit: sensor.unit,
      minValue: sensor.minValue,
      maxValue: sensor.maxValue,
      tankHeight: sensor.tankHeight,
      tankArea: sensor.tankArea,
      sensorOffset: sensor.sensorOffset,
      pins: sensor.pins
    }).pipe(
      tap(() => this.loadAll())
    );
  }

  update(id: string, updates: Partial<Sensor>): Observable<any> {
    return this.api.put<{ data: any }>(`/sensors/${id}`, {
      name: updates.name,
      type: updates.type === 'pm2.5' ? 'pm2_5' : updates.type,
      unit: updates.unit,
      slaveId: updates.slaveId,
      key: updates.key,
      minValue: updates.minValue,
      maxValue: updates.maxValue,
      tankHeight: updates.tankHeight,
      tankArea: updates.tankArea,
      sensorOffset: updates.sensorOffset,
      pins: updates.pins
    }).pipe(
      tap(() => this.loadAll())
    );
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`/sensors/${id}`).pipe(
      tap(() => this.loadAll())
    );
  }

  getReadings(sensorId: string, startDate: string, endDate: string, frequency = '15min'): Observable<SensorReading[]> {
    return this.api.get<{ data: any[] }>(`/sensors/${sensorId}/readings`, {
      startDate,
      endDate,
      frequency
    }).pipe(
      map(res => res.data.map(r => ({
        timestamp: r.timestamp || r.recorded_at || r.recordedAt,
        value: Number(r.value)
      })))
    );
  }

  simulateRealtime(): void {
    // No-op for real backend
  }

  private mapSensor(s: any): Sensor {
    const existing = this.sensors$?.value?.find(ex => String(ex.id) === String(s.id));
    return {
      id: String(s.id),
      slaveId: Number(s.slaveId || 0),
      key: s.key || '',
      name: s.name,
      type: s.type === 'pm2_5' ? 'pm2.5' : s.type,
      unit: s.unit,
      status: existing?.status ?? (s.status || 'offline'),
      currentValue: existing?.currentValue ?? (s.currentValue !== undefined ? Number(s.currentValue) : 0),
      minValue: Number(s.minValue || 0),
      maxValue: Number(s.maxValue || 100),
      gatewayId: s.gatewayId,
      gatewayName: s.gatewayName || '',
      lastUpdated: existing?.lastUpdated ?? (s.updatedAt ? new Date(s.updatedAt) : new Date()),
      wifiStrength: existing?.wifiStrength ?? (s.wifiStrength !== undefined ? Number(s.wifiStrength) : 0),
      tankHeight: s.tankHeight ? Number(s.tankHeight) : undefined,
      tankArea: s.tankArea ? Number(s.tankArea) : undefined,
      sensorOffset: s.sensorOffset ? Number(s.sensorOffset) : undefined,
      pins: s.pins || undefined,
      history: existing?.history || [],
      percentage: existing?.percentage,
      calculatedVolume: existing?.calculatedVolume,
      formattedDisplayValue: existing?.formattedDisplayValue,
      energyData: existing?.energyData || s.energyData || undefined,
      flowData: existing?.flowData || s.flowData || undefined,
    };
  }
}
