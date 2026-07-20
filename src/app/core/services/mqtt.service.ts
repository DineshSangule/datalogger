import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import mqtt, { type MqttClient } from 'mqtt';

import { environment } from '../config/environment';
import { GatewayService } from './gateway.service';
import { SensorService } from './sensor.service';
import { ToastService } from './toast.service';
import { AuthService } from './auth.service';
import type { Gateway } from '../models/gateway.model';

export type GatewayMqttLinkStatus = 'waiting' | 'connecting' | 'online' | 'offline';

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
  flt?: string;
  vf1?: number;
  vf2?: number;
  vf3?: number;
  cf1?: number;
  cf2?: number;
  cf3?: number;
  tanklevel?: number;
  [key: string]: any;
}

/** Telemetry is marked stale if no packet received within 45 seconds */
export const TELEMETRY_STALE_MS = 45000;
/** Check for stale telemetry every 5 seconds */
export const STALE_CHECK_INTERVAL_MS = 5000;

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
    return (this._state.devices_list || []).filter((dev: any) => {
      const deviceState = this.devicesState[dev.id];
      return deviceState && deviceState.flt && deviceState.flt.length > 0;
    });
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
        flt: '',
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

    // Update Gateway model in memory (0 REST HTTP calls)
    const wifiSig = payload.Signal !== undefined ? payload.Signal : payload.wifi;
    this.gatewayService.updateLocalStatus(gatewayId, 'online', wifiSig, new Date());

    // Process detailed telemetry into deviceState
    const devData = payload.devices && payload.devices[0] ? payload.devices[0] : payload;
    const ai = devData.ai || payload.ai || [];
    const di = devData.di || payload.di || [];
    const digitalOutputs = devData.do || payload.do || [];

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

        // 3. Fallback to ai, di, do array keys
        if (!matched) {
          if (sensor.key.startsWith('ai') && ai.length > 0) {
            const idx = parseInt(sensor.key.replace('ai', ''), 10) - 1;
            if (!isNaN(idx) && ai[idx] !== undefined) { rawVal = ai[idx]; matched = true; }
          } else if (sensor.key.startsWith('di') && di.length > 0) {
            const idx = parseInt(sensor.key.replace('di', ''), 10) - 1;
            if (!isNaN(idx) && di[idx] !== undefined) { rawVal = di[idx]; matched = true; }
          } else if (sensor.key.startsWith('do') && digitalOutputs.length > 0) {
            const idx = parseInt(sensor.key.replace('do', ''), 10) - 1;
            if (!isNaN(idx) && digitalOutputs[idx] !== undefined) { rawVal = digitalOutputs[idx]; matched = true; }
          }
        }

        // 4. Perform all sensor and tank calculations in MqttService (0 database HTTP calls)
        if (matched && rawVal !== undefined && rawVal !== null) {
          let numVal = Number(rawVal);

          const isNumeric = (typeof rawVal === 'number' && !isNaN(rawVal)) ||
            (typeof rawVal === 'string' && rawVal.trim() !== '' && !isNaN(numVal) &&
             !['timeout', 'error', 'offline'].includes(rawVal.trim().toLowerCase()));

          if (isNumeric) {
            // Smart unit scaling (e.g. 1229 mm -> 122.9 cm for ultrasonic/water level)
            const max = sensor.maxValue || 400;
            if ((sensor.type === 'ultrasonic' || sensor.key?.startsWith('WL')) && max && numVal > max && numVal > 100 && max <= 500) {
              numVal = numVal / 10;
            }

            // Calculate percentage (%)
            let percentage: number | undefined;
            if (sensor.unit === '%') {
              percentage = Math.min(100, Math.max(0, Math.round(numVal * 10) / 10));
            } else if (sensor.type === 'ultrasonic' || sensor.key?.startsWith('WL') || max > 0) {
              const range = max - (sensor.minValue || 0);
              if (range > 0) {
                const pct = ((numVal - (sensor.minValue || 0)) / range) * 100;
                percentage = Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
              }
            }

            // Calculate tank volume in Liters (L)
            let calculatedVolume: number | undefined;
            if (percentage !== undefined && (sensor.type === 'ultrasonic' || sensor.key?.startsWith('WL') || sensor.tankArea)) {
              const totalCap = sensor.tankArea ? (sensor.tankArea * (sensor.tankHeight || 2000)) / 1_000_000 : 5000;
              calculatedVolume = Math.round((percentage / 100) * totalCap);
            }

            // Format display value
            const formattedDisplayValue = numVal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

            // Update in-memory Sensor (0 database HTTP calls)
            this.sensorService.updateLocalValue(sensor.id, numVal, 'online', new Date(), {
              percentage,
              calculatedVolume,
              formattedDisplayValue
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
      if (state.status === 'online') {
        const lastAt = this.lastReceivedTime.get(state.gatewayId);
        if (!lastAt || (now - lastAt > TELEMETRY_STALE_MS)) {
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
              this.setLinkStatusForHwid(parsed.hwid, 'connecting');
            }
          }
        });
      }
    }
  }

  private syncLinkStates(gateways: Gateway[]): void {
    const previous = new Map(this.linkStates().map(entry => [entry.gatewayId, entry]));

    const next: GatewayMqttLinkState[] = gateways.map(gw => {
      const hwid = gw.imei || gw.id;
      if (!hwid) {
        return { gatewayId: gw.id, hwid: '', status: 'waiting' };
      }

      const existing = previous.get(gw.id);
      if (gw.status === 'online') {
        return { gatewayId: gw.id, hwid, status: 'online' };
      }

      if (gw.status === 'offline') {
        return { gatewayId: gw.id, hwid, status: 'offline' };
      }

      if (existing && existing.hwid === hwid) {
        return existing;
      }

      return { gatewayId: gw.id, hwid, status: 'connecting' };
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

  private commandTopicForHwid(hwid: string): string {
    const prefix = environment.mqtt.topicPrefix;
    return prefix ? `${prefix}/${hwid}/cmd` : `${hwid}/cmd`;
  }

  private notifyTopicForHwid(hwid: string): string {
    const prefix = environment.mqtt.topicPrefix;
    return prefix ? `${prefix}/${hwid}/notify` : `${hwid}/notify`;
  }

  private parseTopic(topic: string): { hwid: string; channel: 'data' | 'config' | 'notify' | 'cmd' } | null {
    let match = topic.match(/^([^/]+)\/(data|config|notify|cmd)$/);
    if (match) {
      return { hwid: match[1], channel: match[2] as any };
    }

    const prefix = environment.mqtt.topicPrefix;
    if (prefix) {
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`^${escaped}\/([^/]+)\/(data|config|notify|cmd)$`);
      match = topic.match(pattern);
      if (match) {
        return { hwid: match[1], channel: match[2] as any };
      }
    }

    return null;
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
