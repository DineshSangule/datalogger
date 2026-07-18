import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Sensor, SensorReading, SensorType, SensorStatus, PinConfig } from '../models/sensor.model';

function genHistory(base: number, range: number, count = 24): SensorReading[] {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(now - (count - i) * 3600000),
    value: +(base + (Math.random() - 0.5) * range * 2).toFixed(2),
  }));
}

function genSwitchHistory(count = 24): SensorReading[] {
  const now = Date.now();
  let val = Math.random() > 0.5 ? 1 : 0;
  return Array.from({ length: count }, (_, i) => {
    if (Math.random() > 0.7) {
      val = val === 1 ? 0 : 1;
    }
    return {
      timestamp: new Date(now - (count - i) * 3600000),
      value: val
    };
  });
}

function genPins(): PinConfig[] {
  const pinNames = [
    "Auto Mode", "Water Motor", "Main Valve", "Heater Switch",
    "Exhaust Fan", "Lighting Group A", "Lighting Group B", "Booster Pump",
    "Fire Alarm Trigger", "Warning Siren", "Backup Generator", "Air Compressor", "Status LED Indicator"
  ];
  return Array.from({ length: 13 }, (_, i) => ({
    pin: `D${i + 1}`,
    name: pinNames[i] || `Pin D${i + 1}`,
    value: Math.random() > 0.6 ? 1 : 0
  }));
}

const MOCK_SENSORS: Sensor[] = [
  // Gateway Alpha sensors
  { id: 's-001', slaveId: 1, name: 'Temp Sensor 1', type: 'temperature', unit: '°C', status: 'online', currentValue: 28.4, minValue: -10, maxValue: 60, history: genHistory(28, 4), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 90 },
  { id: 's-002', slaveId: 2, name: 'Humidity Sensor 1', type: 'humidity', unit: '%RH', status: 'online', currentValue: 72.1, minValue: 0, maxValue: 100, history: genHistory(72, 10), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 62 },
  { id: 's-003', slaveId: 3, name: 'Ultrasonic Level', type: 'ultrasonic', unit: 'cm', status: 'online', currentValue: 145.6, minValue: 0, maxValue: 400, history: genHistory(145, 20), gatewayId: 'gw-001', lastUpdated: new Date(), tankHeight: 2000, tankArea: 785400, sensorOffset: 150, wifiStrength: 32 },
  { id: 's-004', slaveId: 4, name: 'CO2 Monitor', type: 'co2', unit: 'ppm', status: 'online', currentValue: 412.0, minValue: 300, maxValue: 2000, history: genHistory(412, 50), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 85 },
  { id: 's-005', slaveId: 5, name: 'Light Sensor', type: 'light', unit: 'lux', status: 'online', currentValue: 3200, minValue: 0, maxValue: 10000, history: genHistory(3200, 800), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 72 },
  { id: 's-006', slaveId: 6, name: 'Pressure Sensor', type: 'pressure', unit: 'hPa', status: 'offline', currentValue: 0, minValue: 900, maxValue: 1100, history: genHistory(1013, 5), gatewayId: 'gw-001', lastUpdated: new Date(Date.now() - 3600000), wifiStrength: 25 },
  { id: 's-021', slaveId: 7, name: 'Energy Meter 1', type: 'energy', unit: 'kWh', status: 'online', currentValue: 1245.8, minValue: 0, maxValue: 99999, history: genHistory(1245, 15), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 94 },
  { id: 's-025', slaveId: 10, name: '13-Ch IO Controller', type: 'card', unit: 'Pins', status: 'online', currentValue: 5, minValue: 0, maxValue: 13, history: genHistory(5, 2), gatewayId: 'gw-001', lastUpdated: new Date(), pins: genPins(), wifiStrength: 88 },
  { id: 's-026', slaveId: 8, name: 'Main Flow Meter', type: 'flow', unit: 'L/min', status: 'online', currentValue: 34.29, minValue: 0, maxValue: 100, history: genHistory(34, 3), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 68 },
  { id: 's-027', slaveId: 9, name: 'Dust PM2.5 Monitor', type: 'pm2.5', unit: 'µg/m³', status: 'online', currentValue: 34.2, minValue: 0, maxValue: 500, history: genHistory(35, 10), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 76 },
  { id: 's-028', slaveId: 11, name: 'Air PM2.0 Sensor', type: 'pm2', unit: 'µg/m³', status: 'online', currentValue: 22.8, minValue: 0, maxValue: 500, history: genHistory(25, 8), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 81 },
  { id: 's-029', slaveId: 12, name: 'Water TDS Analyzer', type: 'tds', unit: 'ppm', status: 'online', currentValue: 245.5, minValue: 0, maxValue: 1000, history: genHistory(250, 50), gatewayId: 'gw-001', lastUpdated: new Date(), wifiStrength: 58 },

  // Gateway Beta sensors
  { id: 's-007', slaveId: 1, name: 'Temp Sensor B1', type: 'temperature', unit: '°C', status: 'online', currentValue: 31.2, minValue: -10, maxValue: 60, history: genHistory(31, 5), gatewayId: 'gw-002', lastUpdated: new Date(), wifiStrength: 91 },
  { id: 's-008', slaveId: 2, name: 'Humidity Sensor B1', type: 'humidity', unit: '%RH', status: 'online', currentValue: 65.8, minValue: 0, maxValue: 100, history: genHistory(65, 12), gatewayId: 'gw-002', lastUpdated: new Date(), wifiStrength: 82 },
  { id: 's-009', slaveId: 3, name: 'Soil Moisture', type: 'humidity', unit: '%', status: 'online', currentValue: 43.5, minValue: 0, maxValue: 100, history: genHistory(43, 8), gatewayId: 'gw-002', lastUpdated: new Date(), wifiStrength: 74 },
  { id: 's-010', slaveId: 4, name: 'Ultrasonic B1', type: 'ultrasonic', unit: 'cm', status: 'online', currentValue: 220.3, minValue: 0, maxValue: 400, history: genHistory(220, 15), gatewayId: 'gw-002', lastUpdated: new Date(), tankHeight: 2000, tankArea: 785400, sensorOffset: 150, wifiStrength: 87 },
  { id: 's-022', slaveId: 5, name: 'Main Power Meter', type: 'energy', unit: 'kWh', status: 'online', currentValue: 4512.3, minValue: 0, maxValue: 99999, history: genHistory(4512, 30), gatewayId: 'gw-002', lastUpdated: new Date(), wifiStrength: 93 },

  // Gateway Gamma sensors
  { id: 's-011', slaveId: 1, name: 'Greenhouse Temp', type: 'temperature', unit: '°C', status: 'online', currentValue: 34.7, minValue: -10, maxValue: 60, history: genHistory(34, 6), gatewayId: 'gw-003', lastUpdated: new Date(), wifiStrength: 89 },
  { id: 's-012', slaveId: 2, name: 'Greenhouse Humidity', type: 'humidity', unit: '%RH', status: 'online', currentValue: 88.2, minValue: 0, maxValue: 100, history: genHistory(88, 5), gatewayId: 'gw-003', lastUpdated: new Date(), wifiStrength: 84 },
  { id: 's-013', slaveId: 3, name: 'CO2 Level', type: 'co2', unit: 'ppm', status: 'online', currentValue: 680.0, minValue: 300, maxValue: 2000, history: genHistory(680, 100), gatewayId: 'gw-003', lastUpdated: new Date(), wifiStrength: 78 },
  { id: 's-014', slaveId: 4, name: 'Water Level', type: 'ultrasonic', unit: 'cm', status: 'online', currentValue: 18.5, minValue: 0, maxValue: 100, history: genHistory(18, 5), gatewayId: 'gw-003', lastUpdated: new Date(), tankHeight: 2000, tankArea: 785400, sensorOffset: 150, wifiStrength: 64 },
  { id: 's-015', slaveId: 5, name: 'Light Control', type: 'light', unit: 'lux', status: 'offline', currentValue: 0, minValue: 0, maxValue: 10000, history: genHistory(5000, 1000), gatewayId: 'gw-003', lastUpdated: new Date(Date.now() - 1800000), wifiStrength: 15 },

  // Gateway Epsilon sensors
  { id: 's-016', slaveId: 1, name: 'Field Temp E1', type: 'temperature', unit: '°C', status: 'online', currentValue: 29.1, minValue: -10, maxValue: 60, history: genHistory(29, 4), gatewayId: 'gw-005', lastUpdated: new Date(), wifiStrength: 92 },
  { id: 's-017', slaveId: 2, name: 'Field Humidity E1', type: 'humidity', unit: '%RH', status: 'online', currentValue: 55.3, minValue: 0, maxValue: 100, history: genHistory(55, 10), gatewayId: 'gw-005', lastUpdated: new Date(), wifiStrength: 83 },
  { id: 's-018', slaveId: 3, name: 'Pressure E1', type: 'pressure', unit: 'hPa', status: 'online', currentValue: 1014.2, minValue: 900, maxValue: 1100, history: genHistory(1014, 5), gatewayId: 'gw-005', lastUpdated: new Date(), wifiStrength: 75 },
  { id: 's-019', slaveId: 4, name: 'Tank Level E1', type: 'ultrasonic', unit: 'cm', status: 'online', currentValue: 180.7, minValue: 0, maxValue: 400, history: genHistory(180, 20), gatewayId: 'gw-005', lastUpdated: new Date(), tankHeight: 2000, tankArea: 785400, sensorOffset: 150, wifiStrength: 79 },
  { id: 's-020', slaveId: 5, name: 'CO2 E1', type: 'co2', unit: 'ppm', status: 'online', currentValue: 398.0, minValue: 300, maxValue: 2000, history: genHistory(398, 40), gatewayId: 'gw-005', lastUpdated: new Date(), wifiStrength: 86 },
];

@Injectable({ providedIn: 'root' })
export class SensorService {
  private sensors$ = new BehaviorSubject<Sensor[]>([...MOCK_SENSORS]);

  getByGateway(gatewayId: string): Observable<Sensor[]> {
    return new BehaviorSubject(this.sensors$.value.filter(s => s.gatewayId === gatewayId)).asObservable();
  }

  getAllSensors(): Observable<Sensor[]> {
    return this.sensors$.asObservable();
  }

  getById(id: string): Sensor | undefined {
    return this.sensors$.value.find(s => s.id === id);
  }

  add(sensor: Omit<Sensor, 'id' | 'lastUpdated' | 'history' | 'currentValue'>): void {
    const isSwitch = sensor.type === 'switch';
    const isCard = sensor.type === 'card';

    let initHistory = [];
    let initPins: PinConfig[] | undefined = undefined;
    let initialValue = sensor.minValue;

    if (isSwitch) {
      initHistory = genSwitchHistory(12);
      initialValue = 1;
    } else if (isCard) {
      initPins = genPins();
      initialValue = initPins.filter(p => p.value === 1).length;
      initHistory = genHistory(initialValue, 2, 12);
    } else {
      initHistory = genHistory(sensor.minValue + (sensor.maxValue - sensor.minValue) / 2, (sensor.maxValue - sensor.minValue) / 5, 12);
    }

    const newSensor: Sensor = {
      ...sensor,
      id: 's-' + Date.now(),
      lastUpdated: new Date(),
      currentValue: initialValue,
      history: initHistory,
      pins: initPins,
      wifiStrength: Math.floor(Math.random() * 45) + 50
    };
    this.sensors$.next([...this.sensors$.value, newSensor]);
  }

  update(id: string, updates: Partial<Sensor>): void {
    this.sensors$.next(this.sensors$.value.map(s => s.id === id ? { ...s, ...updates } : s));
  }

  delete(id: string): void {
    this.sensors$.next(this.sensors$.value.filter(s => s.id !== id));
  }

  private isSimulating = false;

  simulateRealtime(): void {
    if (this.isSimulating) return;
    this.isSimulating = true;
    setInterval(() => {
      const updated = this.sensors$.value.map(sensor => {
        if (sensor.status === 'offline') return sensor;

        let newVal = sensor.currentValue;
        let updatedPins = sensor.pins ? [...sensor.pins] : undefined;

        if (sensor.type === 'switch') {
          // 10% chance to toggle switch state
          if (Math.random() > 0.9) {
            newVal = sensor.currentValue === 1 ? 0 : 1;
          }
        } else if (sensor.type === 'card' && updatedPins) {
          // 5% chance to toggle each pin
          let pinChanged = false;
          updatedPins = updatedPins.map(p => {
            if (Math.random() > 0.95) {
              pinChanged = true;
              return { ...p, value: p.value === 1 ? 0 : 1 };
            }
            return p;
          });
          if (pinChanged) {
            newVal = updatedPins.filter(p => p.value === 1).length;
          }
        } else {
          // Default analog sensors: drift (allow exceeding thresholds to trigger alerts)
          const range = sensor.maxValue - sensor.minValue;
          const drift = (Math.random() - 0.5) * range * 0.04;
          newVal = +(sensor.currentValue + drift).toFixed(2);

          // Clamp to absolute physical boundaries (10% beyond min/max limits)
          const absMin = sensor.minValue - range * 0.1;
          const absMax = sensor.maxValue + range * 0.1;
          newVal = +Math.min(absMax, Math.max(absMin, newVal)).toFixed(2);
        }

        const newReading: SensorReading = {
          timestamp: new Date(),
          value: newVal
        };

        const status: SensorStatus = 'online';
        return {
          ...sensor,
          currentValue: newVal,
          status,
          pins: updatedPins,
          lastUpdated: new Date(),
          history: [...sensor.history.slice(-47), newReading],
        };
      });
      this.sensors$.next(updated);
    }, 3000);
  }
}
