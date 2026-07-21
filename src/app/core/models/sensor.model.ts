export type SensorType = 'temperature' | 'humidity' | 'ultrasonic' | 'pressure' | 'co2' | 'light' | 'energy' | 'switch' | 'card' | 'flow' | 'pm2' | 'pm2.5' | 'tds';

export type SensorStatus = 'online' | 'offline' | 'warning';

export interface SensorReading {
  timestamp: Date | string;
  value: number;
}

export interface PinConfig {
  pin: string;
  name: string;
  value: number;
}

export interface Sensor {
  id: string;
  slaveId: number;
  key: string;
  name: string;
  type: SensorType;
  unit?: string;
  status: SensorStatus;
  currentValue: number;
  minValue: number;
  maxValue: number;
  history: SensorReading[];
  gatewayId: string;
  lastUpdated: Date | string;
  pins?: PinConfig[];
  tankHeight?: number;
  tankArea?: number;
  sensorOffset?: number;
  wifiStrength?: number;
  gatewayName?: string;
  percentage?: number;
  calculatedVolume?: number;
  formattedDisplayValue?: string;
  energyData?: any;
  flowData?: any;
}
