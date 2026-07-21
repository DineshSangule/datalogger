import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import mqtt, { type MqttClient } from 'mqtt';

import { environment } from '../config/environment';
import { GatewayService } from './gateway.service';
import { SensorService } from './sensor.service';
import { ToastService } from './toast.service';
import { AuthService } from './auth.service';
import type { Gateway } from '../models/gateway.model';

export type GatewayMqttLinkStatus = 'waiting' | 'connecting' | 'loading' | 'online' | 'offline';

export interface GatewayMqttLinkState {
  gatewayId: string;
  hwid: string;
  status: GatewayMqttLinkStatus;
}

export interface DeviceTelemetryState {
  id: string;
  hwid: string;
  connected: number;
  v1?: number;
  v2?: number;
  v3?: number;
  c1?: number;
  c2?: number;
  c3?: number;
  s1?: number;
  s2?: number;
  s3?: number;
  time?: string;
  vf1?: number;
  vf2?: number;
  vf3?: number;
  cf1?: number;
  cf2?: number;
  cf3?: number;
  tanklevel?: number;
  [key: string]: any;
}

/** Telemetry is marked stale if no packet received within 30 seconds */
export const TELEMETRY_STALE_MS = 30000;
/** Check for stale telemetry every 2 seconds */
export const STALE_CHECK_INTERVAL_MS = 2000;

@Injectable({ providedIn: 'root' })
export class MqttService {
  private readonly auth = inject(AuthService);
  private readonly gatewayService = inject(GatewayService);
  private readonly sensorService = inject(SensorService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  client: MqttClient | null = null;
  lastPayload: string | null = null;
  connectStatus = signal<'disconnected' | 'connecting' | 'connected'>('disconnected');
  receivedCount = 0;
  error: Error | null = null;

  topic = 'sl';
  maintopic = environment.mqtt.topicPrefix || 'vidani';

  private connectToastShown = false;
  private readonly subscribedTopics = new Set<string>();
  private readonly hwidToGatewayId = new Map<string, string>();
  private readonly lastReceivedTime = new Map<string, number>();
  private readonly gatewayStartTime = new Map<string, number>();
  private readonly connectedList: { [k: string]: any } = {};

  devicesState: { [gatewayId: string]: DeviceTelemetryState } = {};
  scheduleState: { [gatewayId: string]: any[] } = {};
  deviceConfigState: { [gatewayId: string]: any[] } = {};
  deviceAnalogLimitState: { [gatewayId: string]: any[] } = {};

  // Compatibility state structure for legacy component bindings
  _state: any = {
    devices_list: [],
    devices: this.devicesState,
    schedule: this.scheduleState,
    device_config: this.deviceConfigState,
    device_analog_limit: this.deviceAnalogLimitState,
    token: null,
    clearToken: () => { },
  };

  /** Link states signal for datalogger gateways. */
  private readonly linkStates = signal<GatewayMqttLinkState[]>([]);
  readonly gatewayLinkStates = this.linkStates.asReadonly();

  private readonly connectionTimeouts = new Map<string, number>();

  readonly connectionStatus = signal<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  readonly lastError = signal<string | null>(null);

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      if (!user) {
        untracked(() => this.disconnect());
        return;
      }
      untracked(() => this.connect());
    });

    this.connect();

    // Subscribe to gateways list changes to manage topic subscriptions
    this.gatewayService.getAll().subscribe(gateways => {
      this._state.devices_list = gateways;
      this.syncLinkStates(gateways);
      if (this.client?.connected) {
        this.syncSubscriptions(gateways);
      }
    });

    // Connecting watchdog effect
    effect(() => {
      const states = this.linkStates();
      untracked(() => {
        for (const state of states) {
          const existingTimeout = this.connectionTimeouts.get(state.gatewayId);
          if (state.status === 'connecting') {
            if (!existingTimeout) {
              const timeout = window.setTimeout(() => {
                this.setLinkStatus(state.gatewayId, 'offline');
              }, 30000);
              this.connectionTimeouts.set(state.gatewayId, timeout as unknown as number);
            }
          } else {
            if (existingTimeout) {
              window.clearTimeout(existingTimeout);
              this.connectionTimeouts.delete(state.gatewayId);
            }
          }
        }
        for (const [gatewayId, timeout] of this.connectionTimeouts.entries()) {
          if (!states.find(s => s.gatewayId === gatewayId)) {
            window.clearTimeout(timeout);
            this.connectionTimeouts.delete(gatewayId);
          }
        }
      });
    });

    // Watchdog timer to check for stale telemetry
    const watchdogInterval = window.setInterval(() => {
      this.checkStaleTelemetry();
    }, STALE_CHECK_INTERVAL_MS);

    this.destroyRef.onDestroy(() => {
      window.clearInterval(watchdogInterval);
    });
  }

  connect(): void {
    if (this.client?.connected || this.client) {
      return;
    }

    this.connectStatus.set('connecting');
    this.connectionStatus.set('connecting');
    this.error = null;
    this.lastError.set(null);

    const { host, port, username, password, protocol, path } = environment.mqtt;
    const url = `${protocol}://${host}:${port}${path}`;

    console.log(`[MQTT] Connecting to ${url}...`);

    try {
      this.client = mqtt.connect(url, {
        username,
        password,
        reconnectPeriod: 5_000,
        connectTimeout: 30_000,
        keepalive: 60,
        clean: true,
      });

      this.client.on('connect', () => {
        console.log(`%c[MQTT] Connected to ${host}:${port}${path}`, 'color: #00ff88; font-weight: bold;');
        this.connectStatus.set('connected');
        this.connectionStatus.set('connected');

        // Subscribe to global telemetry wildcards
        const globalTopics = ['+/data', '+/config', '+/notify', 'datalogger/+/data', `/+/data`];
        this.client?.subscribe(globalTopics, err => {
          if (!err) {
            console.log('[MQTT] Subscribed to global topics:', globalTopics);
          }
        });

        // Subscribe to configured gateways
        const gateways = (this.gatewayService as any).gateways$?.value || [];
        this.syncSubscriptions(gateways);

        if (!this.connectToastShown) {
          this.connectToastShown = true;
          this.toast.success('Connected to MQTT Live Data Broker');
        }
      });

      this.client.on('reconnect', () => {
        console.warn('[MQTT] Reconnecting to broker...');
        this.connectStatus.set('connecting');
        this.connectionStatus.set('connecting');
      });

      this.client.on('error', err => {
        console.error('[MQTT ERROR]', err.message || err);
        this.error = err;
        this.lastError.set(err.message);
        this.connectStatus.set('disconnected');
        this.connectionStatus.set('error');
        this.toast.error(`MQTT Connection Error: ${err.message}`);
      });

      this.client.on('close', () => {
        console.warn('[MQTT] Connection closed');
        if (this.connectStatus() !== 'disconnected') {
          this.connectStatus.set('disconnected');
          this.connectionStatus.set('idle');
        }
      });

      this.client.on('message', (topic, buffer) => {
        this.receivedCount++;
        const raw = buffer.toString('utf8');
        this.lastPayload = raw;

        console.log(`%c[MQTT REAL DATA #${this.receivedCount}] ${topic}`, 'color: #00e5ff; font-weight: bold;', raw);
        this.handleMessage(topic, raw);
      });
    } catch (err: any) {
      console.error('[MQTT INIT ERROR]', err);
      this.error = err;
      this.lastError.set(err.message || String(err));
      this.connectStatus.set('disconnected');
      this.connectionStatus.set('error');
    }
  }

  async start_connection(): Promise<void> {
    this.gatewayService.getAll().subscribe({
      next: (gateways: Gateway[]) => {
        this._state.devices_list = gateways || [];
        if (gateways && gateways.length) {
          gateways.forEach((gw: Gateway) => this.add_conn(gw));
        }
      },
      error: (err: any) => {
        if (err && err.status === 401) {
          this.auth.logout();
        } else {
          console.error('Failed to load gateways', err);
        }
      }
    });
  }

  get allDevices(): Gateway[] {
    const devices = this._state.devices_list || [];
    return devices.sort((a: any, b: any) => {
      const aOnline = this.devicesState[a.id]?.connected === 1;
      const bOnline = this.devicesState[b.id]?.connected === 1;
      if (aOnline && !bOnline) return -1;
      if (!aOnline && bOnline) return 1;
      return 0;
    });
  }

  get onlineDevices(): Gateway[] {
    return (this._state.devices_list || []).filter((dev: any) => this.devicesState[dev.id]?.connected === 1);
  }

  get offlineDevices(): Gateway[] {
    return (this._state.devices_list || []).filter((dev: any) => this.devicesState[dev.id]?.connected !== 1);
  }

  get faultedDevices(): Gateway[] {
    return [];
  }

  add_conn(device: Gateway | any): void {
    if (!device) return;
    const id = device.id;
    const hwid = device.imei || device.hwid || device.uuid || device.id;

    if (!this.client) return;

    const topicsToSub = [
      this.dataTopicForHwid(hwid),
      this.notifyTopicForHwid(hwid),
      this.configTopicForHwid(hwid),
    ];

    topicsToSub.forEach(t => {
      this.client?.subscribe(t, err => {
        if (!err) this.subscribedTopics.add(t);
      });
    });

    if (!this.devicesState[id]) {
      this.devicesState[id] = {
        id,
        hwid,
        connected: 0,
        v1: undefined, v2: 0, v3: 0,
        c1: 0, c2: 0, c3: 0,
        s1: undefined, s2: undefined, s3: undefined,
        vf1: 0, vf2: 0, vf3: 0,
        cf1: 0, cf2: 0, cf3: 0,
      };
    }
  }

  remove_conn(device: Gateway | any): void {
    if (!device || !this.client) return;
    const id = device.id;
    const hwid = device.imei || device.hwid || device.uuid || device.id;

    const topicsToUnsub = [
      this.dataTopicForHwid(hwid),
      this.notifyTopicForHwid(hwid),
      this.configTopicForHwid(hwid),
    ];

    topicsToUnsub.forEach(t => {
      try {
        this.client?.unsubscribe(t);
        this.subscribedTopics.delete(t);
      } catch (e) {
        console.warn('Error unsubscribing', e);
      }
    });

    delete this.devicesState[id];
  }

  private handleMessage(topic: string, raw: string): void {
    let payload: any;
    try {
      payload = JSON.parse(raw);
    } catch {
      console.log('[MQTT RAW TEXT]', raw);
      return;
    }

    const parsed = this.parseTopic(topic);
    let hwid = parsed ? parsed.hwid : topic.split('/')[0];
    if (payload && payload.ID) {
      hwid = String(payload.ID);
    } else if (payload && payload.id) {
      hwid = String(payload.id);
    }

    const channel = parsed ? parsed.channel : (topic.split('/')[1] || 'data');
    const gatewayId = this.hwidToGatewayId.get(hwid) || hwid;

    if (channel === 'data' || channel === 'notify') {
      this.handleTelemetryData(gatewayId, hwid, payload, channel);
    } else if (channel === 'config') {
      this.handleConfigMessage(gatewayId, payload);
    }
  }

  private handleTelemetryData(gatewayId: string, hwid: string, payload: any, channel: string): void {
    this.lastReceivedTime.set(gatewayId, Date.now());
    this.setLinkStatus(gatewayId, 'online');

    if (this.connectedList[gatewayId]) {
      clearTimeout(this.connectedList[gatewayId]);
    }
    this.connectedList[gatewayId] = setTimeout(() => {
      this.setLinkStatus(gatewayId, 'offline');
    }, TELEMETRY_STALE_MS);

    // Extract real WiFi / Signal strength from payload (Signal, wifi, rssi, CSQ)
    let wifiSig: number | undefined = undefined;
    if (payload.Signal !== undefined) wifiSig = Number(payload.Signal);
    else if (payload.wifi !== undefined) wifiSig = Number(payload.wifi);
    else if (payload.rssi !== undefined) wifiSig = Number(payload.rssi);
    else if (payload.CSQ !== undefined) wifiSig = Math.round((Number(payload.CSQ) / 31) * 100);
    else if (payload.data && payload.data.Signal !== undefined) wifiSig = Number(payload.data.Signal);

    // Update status to online specifically for THIS receiving gateway
    this.gatewayService.updateLocalStatus(gatewayId, 'online', wifiSig, new Date());

    // Process detailed telemetry into deviceState
    const devData = payload.devices && payload.devices[0] ? payload.devices[0] : payload;
    const di = devData.di || payload.di || [];

    if (!this.devicesState[gatewayId]) {
      this.devicesState[gatewayId] = { id: gatewayId, hwid, connected: 1 };
    }

    const state = this.devicesState[gatewayId];
    state.connected = 1;
    state.time = payload.time || payload.DT || new Date().toISOString();

    // Map telemetry values to SensorService sensors by gateway, slaveId, and key
    const sensors = this.sensorService.getSensorsByGatewaySync(gatewayId);
    if (sensors && sensors.length > 0) {
      sensors.forEach(sensor => {
        // Special logic for CARD type sensor
        if (sensor.type === 'card') {
          let cardDataObj: any = undefined;
          const targetSlaveId = Number(sensor.slaveId);

          // Check inside payload.data first
          if (payload.data && typeof payload.data === 'object') {
            for (const sKey of Object.keys(payload.data)) {
              if (Number(sKey.trim()) === targetSlaveId) {
                cardDataObj = payload.data[sKey];
                break;
              }
            }
          }

          // If not found in payload.data, check root payload keys
          if (!cardDataObj && typeof payload === 'object') {
            for (const sKey of Object.keys(payload)) {
              if (Number(sKey.trim()) === targetSlaveId) {
                cardDataObj = payload[sKey];
                break;
              }
            }
          }

          if (cardDataObj && typeof cardDataObj === 'object') {
            // Update the pins configuration
            const currentPins = sensor.pins || [];
            const updatedPins = [...currentPins];
            
            // Populate/update D1 to D13 pins
            for (let i = 1; i <= 13; i++) {
              const pinKey = `D${i}`;
              if (cardDataObj[pinKey] !== undefined) {
                const pinVal = Number(cardDataObj[pinKey]);
                const pinIdx = updatedPins.findIndex(p => p.pin === pinKey);
                if (pinIdx !== -1) {
                  updatedPins[pinIdx] = { ...updatedPins[pinIdx], value: pinVal };
                } else {
                  updatedPins.push({ pin: pinKey, name: `Pin ${i}`, value: pinVal });
                }
              }
            }

            // Count active pins
            const onCount = updatedPins.filter(p => p.value === 1).length;

            // Update local value for CARD sensor
            this.sensorService.updateLocalValue(sensor.id, onCount, 'online', new Date(), {
              pins: updatedPins,
              formattedDisplayValue: onCount.toString(),
              wifiStrength: wifiSig
            });
          }
          return;
        }

        // Special logic for ENERGY type sensor
        if (sensor.type === 'energy') {
          let energyDataObj: any = undefined;
          const targetSlaveId = Number(sensor.slaveId);

          // Check inside payload.data first
          if (payload.data && typeof payload.data === 'object') {
            for (const sKey of Object.keys(payload.data)) {
              if (Number(sKey.trim()) === targetSlaveId) {
                energyDataObj = payload.data[sKey];
                break;
              }
            }
          }

          // If not found in payload.data, check root payload keys
          if (!energyDataObj && typeof payload === 'object') {
            for (const sKey of Object.keys(payload)) {
              if (Number(sKey.trim()) === targetSlaveId) {
                energyDataObj = payload[sKey];
                break;
              }
            }
          }

          if (energyDataObj && typeof energyDataObj === 'object') {
            // Calculate KWH
            const kwhInt = energyDataObj['KWH-INT'] !== undefined ? Number(energyDataObj['KWH-INT']) : 0;
            const kwhDec = energyDataObj['KWH-DEC'] !== undefined ? Number(energyDataObj['KWH-DEC']) : 0;
            const kwh = +(kwhInt + kwhDec).toFixed(2);

            // Populate normalized energyData structure
            const energyData = {
              VR: energyDataObj.VR !== undefined ? Number(energyDataObj.VR) : 0,
              VY: energyDataObj.VY !== undefined ? Number(energyDataObj.VY) : 0,
              VB: energyDataObj.VB !== undefined ? Number(energyDataObj.VB) : 0,
              VAVRG: energyDataObj.VAVRG !== undefined ? Number(energyDataObj.VAVRG) : 0,
              IR: energyDataObj.IR !== undefined ? Number(energyDataObj.IR) : 0,
              IY: energyDataObj.IY !== undefined ? Number(energyDataObj.IY) : 0,
              IB: energyDataObj.IB !== undefined ? Number(energyDataObj.IB) : 0,
              PFR: energyDataObj['PF-R'] !== undefined ? Number(energyDataObj['PF-R']) : 0,
              PFY: energyDataObj['PF-Y'] !== undefined ? Number(energyDataObj['PF-Y']) : 0,
              PFB: energyDataObj['PF-B'] !== undefined ? Number(energyDataObj['PF-B']) : 0,
              KWR: energyDataObj['KW-R'] !== undefined ? Number(energyDataObj['KW-R']) : 0,
              KWY: energyDataObj['KW-Y'] !== undefined ? Number(energyDataObj['KW-Y']) : 0,
              KWB: energyDataObj['KW-B'] !== undefined ? Number(energyDataObj['KW-B']) : 0,
              KWTOTAL: energyDataObj['KW-TOTAL'] !== undefined ? Number(energyDataObj['KW-TOTAL']) : 0,
              KWH: kwh
            };

            // Update local value for ENERGY sensor
            this.sensorService.updateLocalValue(sensor.id, kwh, 'online', new Date(), {
              energyData,
              formattedDisplayValue: kwh.toFixed(2),
              wifiStrength: wifiSig
            });
          }
          return;
        }

        // Special logic for FLOW type sensor
        if (sensor.type === 'flow') {
          let flowDataObj: any = undefined;
          const targetSlaveId = Number(sensor.slaveId);

          // Check inside payload.data first
          if (payload.data && typeof payload.data === 'object') {
            for (const sKey of Object.keys(payload.data)) {
              if (Number(sKey.trim()) === targetSlaveId) {
                flowDataObj = payload.data[sKey];
                break;
              }
            }
          }

          // If not found in payload.data, check root payload keys
          if (!flowDataObj && typeof payload === 'object') {
            for (const sKey of Object.keys(payload)) {
              if (Number(sKey.trim()) === targetSlaveId) {
                flowDataObj = payload[sKey];
                break;
              }
            }
          }

          if (flowDataObj && typeof flowDataObj === 'object') {
            // Calculate Flow and Total
            const flowRate = ((flowDataObj['FR-1'] !== undefined ? Number(flowDataObj['FR-1']) : 0) + (flowDataObj['FR-2'] !== undefined ? Number(flowDataObj['FR-2']) : 0)) / 1000;
            const totalFlow = (flowDataObj['T-1'] !== undefined ? Number(flowDataObj['T-1']) : 0) + (flowDataObj['T-2'] !== undefined ? Number(flowDataObj['T-2']) : 0);

            const flowData = {
              flowRate,
              totalFlow,
              rawFR1: flowDataObj['FR-1'] || 0,
              rawFR2: flowDataObj['FR-2'] || 0,
              rawT1: flowDataObj['T-1'] || 0,
              rawT2: flowDataObj['T-2'] || 0
            };

            // Update local value for FLOW sensor
            this.sensorService.updateLocalValue(sensor.id, flowRate, 'online', new Date(), {
              flowData,
              formattedDisplayValue: flowRate.toFixed(2),
              wifiStrength: wifiSig
            });
          }
          return;
        }

        let rawVal: any = undefined;
        let matched = false;

        // 1. Check nested payload.data[slaveId][key] e.g. data: { "1": { "WL-1": 1228 } }
        if (payload.data && typeof payload.data === 'object') {
          const slaveKeyStr = String(sensor.slaveId || 1);
          const slaveObj = payload.data[slaveKeyStr] || payload.data[Number(sensor.slaveId)];
          if (slaveObj && slaveObj[sensor.key] !== undefined) {
            rawVal = slaveObj[sensor.key];
            matched = true;
          } else {
            // Check any slave block if slaveId is unconfigured
            for (const sKey of Object.keys(payload.data)) {
              if (payload.data[sKey] && payload.data[sKey][sensor.key] !== undefined) {
                rawVal = payload.data[sKey][sensor.key];
                matched = true;
                break;
              }
            }
          }
        }

        // 2. Direct root key match e.g. payload["WL-1"]
        if (!matched && payload[sensor.key] !== undefined) {
          rawVal = payload[sensor.key];
          matched = true;
        }

        // 3. Robust case-insensitive / normalized key matching (e.g. "Flow", "PM2.5", "PM2_5", "TDS")
        if (!matched && payload.data && typeof payload.data === 'object') {
          const normSensorKey = sensor.key.toLowerCase().replace(/[^a-z0-9]/g, '');
          for (const sKey of Object.keys(payload.data)) {
            const slaveObj = payload.data[sKey];
            if (slaveObj && typeof slaveObj === 'object') {
              const matchedKey = Object.keys(slaveObj).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normSensorKey);
              if (matchedKey && slaveObj[matchedKey] !== undefined) {
                rawVal = slaveObj[matchedKey];
                matched = true;
                break;
              }
            }
          }
        }

        if (!matched && typeof payload === 'object') {
          const normSensorKey = sensor.key.toLowerCase().replace(/[^a-z0-9]/g, '');
          const rootKey = Object.keys(payload).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normSensorKey);
          if (rootKey && payload[rootKey] !== undefined) {
            rawVal = payload[rootKey];
            matched = true;
          }
        }

        // 4. Fallback to di array keys
        if (!matched) {
          if (sensor.key.startsWith('di') && di.length > 0) {
            const idx = parseInt(sensor.key.replace('di', ''), 10) - 1;
            if (!isNaN(idx) && di[idx] !== undefined) { rawVal = di[idx]; matched = true; }
          }
        }

        // 4. Perform all sensor and tank calculations in MqttService (0 database HTTP calls)
        if (matched && rawVal !== undefined && rawVal !== null) {
          let numVal = Number(rawVal);

          const isNumeric = (typeof rawVal === 'number' && !isNaN(rawVal)) ||
            (typeof rawVal === 'string' && rawVal.trim() !== '' && !isNaN(numVal) &&
              !['timeout', 'error', 'offline'].includes(rawVal.trim().toLowerCase()));

          if (isNumeric && numVal >= 0) {
            const isTank = this.isTankOrUltrasonicSensor(sensor);

            // Calculate percentage (%) using central calculation method
            const percentage = this.calculatePercentage({
              currentValue: numVal,
              minValue: sensor.minValue,
              maxValue: sensor.maxValue,
              unit: sensor.unit,
              type: sensor.type,
              key: sensor.key,
              name: sensor.name,
              tankHeight: sensor.tankHeight,
              sensorOffset: sensor.sensorOffset
            });

            // Calculate tank volume in Liters (L)
            let calculatedVolume: number | undefined;
            if (percentage !== undefined && isTank) {
              const totalCap = sensor.tankArea ? (sensor.tankArea * (sensor.tankHeight || 2000)) : 5000;
              calculatedVolume = Math.round((percentage / 100) * totalCap);
            }

            // Format display value
            const formattedDisplayValue = numVal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

            // Update in-memory Sensor with REAL WiFi signal
            this.sensorService.updateLocalValue(sensor.id, numVal, 'online', new Date(), {
              percentage,
              calculatedVolume,
              formattedDisplayValue,
              wifiStrength: wifiSig
            });
          } else {
            // String error / "timeout" / "offline" -> OFFLINE
            this.sensorService.updateLocalValue(sensor.id, sensor.currentValue, 'offline', new Date());
          }
        }
      });
    }
  }

  private handleConfigMessage(gatewayId: string, data: any): void {
    if (data.type === 'time') {
      this.scheduleState[gatewayId] = [];
      const timeList = data.value || [];
      timeList.forEach((timeStr: string) => {
        const parts = timeStr.split(',');
        const status = parts[0] === '1';
        const fromMinutes = Number(parts[1]) || 0;
        const toMinutes = Number(parts[2]) || 0;
        const from = (('0' + Math.floor(fromMinutes / 60)).slice(-2)) + ':' + (('0' + (fromMinutes % 60)).slice(-2));
        const to = (('0' + Math.floor(toMinutes / 60)).slice(-2)) + ':' + (('0' + (toMinutes % 60)).slice(-2));
        this.scheduleState[gatewayId].push([status, from, to]);
      });
    } else if (data.type === 'config') {
      this.deviceConfigState[gatewayId] = [];
      Object.keys(data).forEach((key) => {
        this.deviceConfigState[gatewayId].push({ key, value: data[key] });
        if (key === 'analog_limit') {
          this.deviceAnalogLimitState[gatewayId] = [];
          data[key].forEach((element: string) => {
            this.deviceAnalogLimitState[gatewayId].push(element.split(','));
          });
        }
      });
    }
  }

  private checkStaleTelemetry(): void {
    const now = Date.now();
    for (const state of this.linkStates()) {
      const lastAt = this.lastReceivedTime.get(state.gatewayId);
      const startTime = this.gatewayStartTime.get(state.gatewayId) || now;

      if (lastAt) {
        // Data has arrived at least once -> Check 30 seconds since last packet
        if (now - lastAt > TELEMETRY_STALE_MS) {
          this.setLinkStatus(state.gatewayId, 'offline');
          if (this.devicesState[state.gatewayId]) {
            this.devicesState[state.gatewayId].connected = 0;
          }
          this.gatewayService.updateLocalStatus(state.gatewayId, 'offline');

          const sensors = this.sensorService.getSensorsByGatewaySync(state.gatewayId);
          sensors.forEach(sensor => {
            if (sensor.status === 'online') {
              this.sensorService.updateLocalValue(sensor.id, sensor.currentValue, 'offline');
            }
          });
        }
      } else {
        // No data received yet -> Wait FULL 30 seconds while showing 'loading'
        if (now - startTime > TELEMETRY_STALE_MS) {
          this.setLinkStatus(state.gatewayId, 'offline');
          if (this.devicesState[state.gatewayId]) {
            this.devicesState[state.gatewayId].connected = 0;
          }
          this.gatewayService.updateLocalStatus(state.gatewayId, 'offline');
        } else {
          this.setLinkStatus(state.gatewayId, 'loading');
          this.gatewayService.updateLocalStatus(state.gatewayId, 'loading');
        }
      }
    }
  }

  private syncSubscriptions(gateways: Gateway[]): void {
    const nextHwids = new Map<string, string>();
    for (const gw of gateways) {
      const hwid = gw.imei || gw.id;
      if (hwid) {
        nextHwids.set(hwid, gw.id);
      }
    }

    this.hwidToGatewayId.clear();
    for (const [hwid, gatewayId] of nextHwids) {
      this.hwidToGatewayId.set(hwid, gatewayId);
    }

    const desiredTopics = new Set<string>();
    for (const hwid of nextHwids.keys()) {
      desiredTopics.add(this.dataTopicForHwid(hwid));
      desiredTopics.add(this.configTopicForHwid(hwid));
      desiredTopics.add(this.notifyTopicForHwid(hwid));
    }

    if (!this.client?.connected) {
      return;
    }

    for (const topic of Array.from(this.subscribedTopics)) {
      if (!desiredTopics.has(topic)) {
        this.client.unsubscribe(topic);
        this.subscribedTopics.delete(topic);
      }
    }

    for (const topic of desiredTopics) {
      if (!this.subscribedTopics.has(topic)) {
        const parsed = this.parseTopic(topic);
        this.client.subscribe(topic, err => {
          if (!err) {
            this.subscribedTopics.add(topic);
            if (parsed && parsed.channel === 'data') {
              this.setLinkStatusForHwid(parsed.hwid, 'loading');
            }
          }
        });
      }
    }
  }

  private syncLinkStates(gateways: Gateway[]): void {
    const now = Date.now();
    const previous = new Map(this.linkStates().map(entry => [entry.gatewayId, entry]));

    const next: GatewayMqttLinkState[] = gateways.map(gw => {
      const hwid = gw.imei || gw.id;
      if (!hwid) {
        return { gatewayId: gw.id, hwid: '', status: 'waiting' };
      }

      if (!this.gatewayStartTime.has(gw.id)) {
        this.gatewayStartTime.set(gw.id, now);
      }

      const existing = previous.get(gw.id);
      if (existing) {
        return existing;
      }

      return { gatewayId: gw.id, hwid, status: 'loading' };
    });

    const unchanged =
      next.length === this.linkStates().length &&
      next.every(
        (entry, index) =>
          entry.gatewayId === this.linkStates()[index]?.gatewayId &&
          entry.hwid === this.linkStates()[index]?.hwid &&
          entry.status === this.linkStates()[index]?.status,
      );

    if (!unchanged) {
      this.linkStates.set(next);
    }
  }

  private setLinkStatus(gatewayId: string, status: GatewayMqttLinkStatus): void {
    this.linkStates.update(entries =>
      entries.map(entry => (entry.gatewayId === gatewayId ? { ...entry, status } : entry)),
    );
  }

  private setLinkStatusForHwid(hwid: string, status: GatewayMqttLinkStatus): void {
    const gatewayId = this.hwidToGatewayId.get(hwid);
    if (gatewayId) {
      this.setLinkStatus(gatewayId, status);
    }
  }

  private dataTopicForHwid(hwid: string): string {
    const prefix = environment.mqtt.topicPrefix;
    return prefix ? `${prefix}/${hwid}/data` : `${hwid}/data`;
  }

  private configTopicForHwid(hwid: string): string {
    const prefix = environment.mqtt.topicPrefix;
    return prefix ? `${prefix}/${hwid}/config` : `${hwid}/config`;
  }

  private notifyTopicForHwid(hwid: string): string {
    const prefix = environment.mqtt.topicPrefix;
    return prefix ? `${prefix}/${hwid}/notify` : `${hwid}/notify`;
  }

  private parseTopic(topic: string): { hwid: string; channel: 'data' | 'config' | 'notify' } | null {
    let match = topic.match(/^([^/]+)\/(data|config|notify)$/);
    if (match) {
      return { hwid: match[1], channel: match[2] as any };
    }

    const prefix = environment.mqtt.topicPrefix;
    if (prefix) {
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`^${escaped}\/([^/]+)\/(data|config|notify)$`);
      match = topic.match(pattern);
      if (match) {
        return { hwid: match[1], channel: match[2] as any };
      }
    }

    return null;
  }

  /**
   * Helper to check if a sensor is a Tank / Ultrasonic sensor based on configured type.
   * All parameters (tankHeight, tankArea, sensorOffset, min, max, unit) are read directly from sensor config.
   */
  isTankOrUltrasonicSensor(sensor: { type?: string }): boolean {
    if (!sensor) return false;
    return sensor.type === 'ultrasonic' || sensor.type === 'level';
  }

  /**
   * Centralized method to calculate percentage (%) for any sensor object or raw telemetry values.
   */
  calculatePercentage(sensor: {
    currentValue?: number;
    minValue?: number;
    maxValue?: number;
    unit?: string;
    type?: string;
    key?: string;
    name?: string;
    tankHeight?: number;
    sensorOffset?: number;
    percentage?: number;
  }): number | undefined {
    if (!sensor) return undefined;

    if (sensor.currentValue === null || sensor.currentValue === undefined) {
      return 0;
    }

    const val = Number(sensor.currentValue);
    if (isNaN(val)) return undefined;

    const min = Number(sensor.minValue !== undefined ? sensor.minValue : 0);
    const max = Number(sensor.maxValue !== undefined ? sensor.maxValue : 100);
    const unitLower = String(sensor.unit || '').trim().toLowerCase();
    const typeLower = String(sensor.type || '').trim().toLowerCase();

    // ─── 1. ULTRASONIC & WATER TANK LEVEL SENSORS (% Tank Filled) ───
    if (this.isTankOrUltrasonicSensor(sensor)) {
      const measuredDistCm = val; // Direct raw value in cm

      // Tank Height & Offset in cm directly from config
      let totalHeightCm = 200; // default 200 cm
      if (sensor.tankHeight && sensor.tankHeight > 0) {
        totalHeightCm = sensor.tankHeight;
      }

      let offsetCm = 0;
      if (sensor.sensorOffset && sensor.sensorOffset > 0) {
        offsetCm = sensor.sensorOffset;
      }

      // Formula: (Total Height - (Sensor Reading - Sensor Offset)) / Total Height * 100
      const actualDistFromTop = Math.max(0, measuredDistCm - offsetCm);
      const liquidHeightCm = Math.max(0, totalHeightCm - actualDistFromTop);

      if (totalHeightCm > 0) {
        const pct = (liquidHeightCm / totalHeightCm) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
    }

    // ─── 2. HUMIDITY SENSORS (Direct Raw Value) ───
    if (typeLower === 'humidity' || unitLower === '%rh' || unitLower === 'rh') {
      return Math.min(100, Math.max(0, Math.round(val * 10) / 10));
    }

    // ─── 3. FLOW METER SENSORS ───
    if (typeLower === 'flow') {
      if (max > min) {
        3
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 4. PM2.5 / PM2 AIR QUALITY SENSORS ───
    if (typeLower === 'pm2.5' || typeLower === 'pm2_5' || typeLower === 'pm2' || unitLower.includes('µg')) {
      if (max > min) {
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 5. TDS WATER QUALITY SENSORS ───
    if (typeLower === 'tds' || unitLower === 'ppm') {
      if (max > min) {
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 6. CO2 SENSORS ───
    if (typeLower === 'co2') {
      if (max > min) {
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 7. LIGHT / LUX SENSORS ───
    if (typeLower === 'light' || typeLower === 'lux' || unitLower === 'lux' || unitLower === 'lx') {
      if (max > min) {
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 8. TEMPERATURE SENSORS ───
    if (typeLower === 'temperature' || unitLower.includes('°c') || unitLower.includes('°f')) {
      if (max > min) {
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 9. PRESSURE SENSORS ───
    if (typeLower === 'pressure' || unitLower === 'bar' || unitLower === 'psi') {
      if (max > min) {
        const pct = ((val - min) / (max - min)) * 100;
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
      }
      return undefined;
    }

    // ─── 8. DIRECT PERCENTAGE (%) UNIT SENSORS ───
    if (unitLower === '%') {
      return Math.min(100, Math.max(0, Math.round(val * 10) / 10));
    }

    // ─── 9. GENERIC MIN/MAX RANGE SENSORS (FALLBACK) ───
    if (max > min) {
      const pct = ((val - min) / (max - min)) * 100;
      return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
    }

    return undefined;
  }

  /**
   * Centralized method to calculate Volume in Liters for ultrasonic / tank sensors.
   */
  calculateVolume(sensor: {
    currentValue?: number;
    minValue?: number;
    maxValue?: number;
    unit?: string;
    type?: string;
    key?: string;
    tankHeight?: number;
    tankArea?: number;
    sensorOffset?: number;
    calculatedVolume?: number;
    percentage?: number;
  }): number {
    if (!sensor) return 0;
    if (sensor.calculatedVolume !== undefined && sensor.calculatedVolume !== null) {
      return sensor.calculatedVolume;
    }

    const pct = this.calculatePercentage(sensor) ?? 0;
    const heightCm = sensor.tankHeight || 200;
    const areaSqCm = sensor.tankArea || 7854;

    // Capacity in Liters (Direct area * height)
    const totalCapacityLiters = areaSqCm * heightCm;

    return Math.round((pct / 100) * totalCapacityLiters);
  }

  disconnect(): void {
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
    this.subscribedTopics.clear();
    this.hwidToGatewayId.clear();
    this.lastReceivedTime.clear();
    this.connectionTimeouts.forEach(t => window.clearTimeout(t));
    this.connectionTimeouts.clear();
    this.linkStates.set([]);
    this.connectStatus.set('disconnected');
    this.connectionStatus.set('idle');
    this.connectToastShown = false;
  }
}
