export type GatewayStatus = 'online' | 'offline' | 'loading' | 'connecting';

export interface Gateway {
  id: string;
  name: string;
  area: string;
  status: GatewayStatus;
  wifiStrength: number;       // 0-100 %
  lastDataTime: Date;
  totalSensors: number;
  onlineSensors: number;
  offlineSensors: number;
  ipAddress?: string;
  firmwareVersion?: string;
  location: string;
  createdAt: Date;

  // Extended fields
  imei?: string;              // Device IMEI number
  lat?: number;               // GPS Latitude
  lng?: number;               // GPS Longitude
  registerDate?: string;      // Device registration date (ISO date string)
  expiryDate?: string;        // License/subscription expiry date (ISO date string)
  lastData?: string;          // Last received data timestamp (ISO date string)
}

