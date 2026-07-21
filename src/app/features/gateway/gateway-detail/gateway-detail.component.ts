import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { NgxEchartsModule } from 'ngx-echarts';
import { GatewayService } from '../../../core/services/gateway.service';
import { SensorService } from '../../../core/services/sensor.service';
import { MqttService } from '../../../core/services/mqtt.service';
import { Gateway } from '../../../core/models/gateway.model';
import { Sensor, SensorType } from '../../../core/models/sensor.model';
import { ToastService } from '../../../core/services/toast.service';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-gateway-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, NgxEchartsModule, RouterModule],
  templateUrl: './gateway-detail.component.html',
  styleUrls: ['./gateway-detail.component.css']
})
export class GatewayDetailComponent implements OnInit, OnDestroy {
  gateway = signal<Gateway | null>(null);
  sensors = signal<Sensor[]>([]);
  reportView: 'chart' | 'table' = 'chart';
  private subs: Subscription[] = [];

  sensorModal = signal(false);
  reportModal = signal(false);
  reportModalOpened = signal(false);
  sensorEditMode = signal(false);
  sensorEditId = signal<string | null>(null);
  selectedSensor = signal<Sensor | null>(null);
  sensorForm!: FormGroup;

  // Custom UI variables for delete confirmation dropdown tracking
  activeDeleteConfirmId = signal<string | null>(null);

  reportDateRange = signal<[Date, Date]>([new Date(Date.now() - 86400000 * 7), new Date()]);

  sensorTypes: { value: SensorType; label: string; icon: string; color: string }[] = [
    { value: 'temperature', label: 'Temperature', icon: '', color: '#ff7043' },
    { value: 'humidity', label: 'Humidity', icon: '', color: '#29b6f6' },
    { value: 'ultrasonic', label: 'Ultrasonic', icon: '', color: '#ab47bc' },
    { value: 'pressure', label: 'Pressure', icon: '', color: '#42a5f5' },
    { value: 'co2', label: 'CO₂', icon: '', color: '#66bb6a' },
    { value: 'light', label: 'Light', icon: '', color: '#ffca28' },
    { value: 'energy', label: 'Energy Meter', icon: '', color: '#06b6d4' },
    { value: 'switch', label: 'Switch / Relay', icon: '', color: '#10b981' },
    { value: 'card', label: 'IO Controller Card', icon: '', color: '#8b5cf6' },
    { value: 'flow', label: 'Flow Meter', icon: '', color: '#14b8a6' },
    { value: 'pm2', label: 'PM2 Sensor', icon: '', color: '#f43f5e' },
    { value: 'pm2.5', label: 'PM2.5 Sensor', icon: '', color: '#e11d48' },
    { value: 'tds', label: 'TDS Sensor', icon: '', color: '#3b82f6' }
  ];

  private route = inject(ActivatedRoute);
  public router = inject(Router);
  private gatewayService = inject(GatewayService);
  private sensorService = inject(SensorService);
  public mqttService = inject(MqttService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  public themeService = inject(ThemeService);

  ngOnInit(): void {
    this.initSensorForm();
    const gwId = this.route.snapshot.paramMap.get('id')!;

    this.gatewayService.fetchById(gwId).subscribe({
      next: (gw) => this.gateway.set(gw),
      error: (err) => {
        console.error(err);
        this.toast.error('Gateway not found');
        this.router.navigate(['/gateways']);
      }
    });

    const gwSub = this.gatewayService.getAll().subscribe(gws => {
      const found = gws.find(g => g.id === gwId || g.imei === gwId);
      if (found) {
        this.gateway.set(found);
      }
    });
    this.subs.push(gwSub);

    const sub = this.sensorService.getByGateway(gwId).subscribe(sList => this.sensors.set(sList));
    this.subs.push(sub);

    const typeSub = this.sensorForm.get('type')?.valueChanges.subscribe(t => this.autoFillUnit(t));
    if (typeSub) this.subs.push(typeSub);
  }

  initSensorForm(): void {
    this.sensorForm = this.fb.group({
      name: ['', [Validators.required]],
      type: ['temperature' as SensorType, [Validators.required]],
      slaveId: [1, [Validators.required, Validators.min(1), Validators.max(255)]],
      key: ['', [Validators.required]],
      unit: ['°C', [Validators.required]],
      minValue: [0],
      maxValue: [100],
      status: ['online'],
      tankHeight: [2000],
      tankArea: [785400],
      sensorOffset: [0],
    });
  }

  autoFillUnit(type: SensorType): void {
    const map: Record<SensorType, string> = {
      temperature: '°C', humidity: '%RH', ultrasonic: 'cm',
      pressure: 'hPa', co2: 'ppm', light: 'lux', energy: 'kWh',
      switch: 'Status', card: 'Pins', flow: 'L/min',
      pm2: 'µg/m³', 'pm2.5': 'µg/m³', tds: 'ppm'
    };
    const ranges: Record<SensorType, [number, number]> = {
      temperature: [-10, 60], humidity: [0, 100], ultrasonic: [0, 400],
      pressure: [900, 1100], co2: [300, 2000], light: [0, 10000], energy: [0, 99999],
      switch: [0, 1], card: [0, 13], flow: [0, 100],
      pm2: [0, 500], 'pm2.5': [0, 500], tds: [0, 1000]
    };
    this.sensorForm.patchValue({ unit: map[type], minValue: ranges[type][0], maxValue: ranges[type][1] });
  }

  getSensorMeta(type: SensorType) {
    return this.sensorTypes.find(t => t.value === type) || this.sensorTypes[0];
  }

  getUltrasonicPercent(sensor: any): number {
    return this.mqttService.calculatePercentage(sensor) ?? 0;
  }

  getUltrasonicLiters(sensor: any): number {
    return this.mqttService.calculateVolume(sensor);
  }

  getLineChart(sensor: Sensor): any {
    if (!sensor.history?.length) return {};
    const isDark = this.themeService.theme() === 'dark';
    const axisColor = isDark ? '#27272a' : '#e4e4e7';
    const splitColor = isDark ? '#18181b' : '#f4f4f5';
    const textColor = isDark ? '#71717a' : '#a1a1aa';
    const tooltipBg = isDark ? '#18181b' : '#ffffff';
    const tooltipBorder = isDark ? '#27272a' : '#e4e4e7';
    const tooltipText = isDark ? '#fafafa' : '#09090b';

    const meta = this.getSensorMeta(sensor.type);
    const labels = sensor.history.map(h => {
      const d = new Date(h.timestamp);
      return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    });
    const values = sensor.history.map(h => +h.value.toFixed(2));
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: tooltipBg, borderColor: tooltipBorder, textStyle: { color: tooltipText }, formatter: (p: any) => `${p[0].name}<br/>${p[0].value} ${sensor.unit}` },
      grid: { top: 10, right: 10, bottom: 20, left: 44 },
      xAxis: { type: 'category', data: labels, axisLabel: { color: textColor, fontSize: 10 }, axisLine: { lineStyle: { color: axisColor } } },
      yAxis: { type: 'value', min: Math.min(...values) - 2, max: Math.max(...values) + 2, axisLabel: { color: textColor, fontSize: 10, formatter: (v: number) => `${v}${sensor.unit}` }, axisLine: { lineStyle: { color: axisColor } }, splitLine: { lineStyle: { color: splitColor } } },
      series: [{
        type: 'line', data: values, smooth: true, symbol: 'none',
        lineStyle: { color: meta.color, width: 2 },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: meta.color + '40' }, { offset: 1, color: meta.color + '00' }] } }
      }]
    };
  }

  getGaugeChart(sensor: Sensor): any {
    const isDark = this.themeService.theme() === 'dark';
    const trackColor = isDark ? '#27272a' : '#e4e4e7';
    const textColor = isDark ? '#fafafa' : '#09090b';
    const meta = this.getSensorMeta(sensor.type);
    return {
      backgroundColor: 'transparent',
      series: [{
        type: 'gauge',
        radius: '90%',
        startAngle: 200, endAngle: -20,
        min: sensor.minValue, max: sensor.maxValue,
        splitNumber: 4,
        progress: { show: true, width: 10, itemStyle: { color: meta.color } },
        axisLine: { lineStyle: { width: 10, color: [[1, trackColor]] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        detail: { show: true, formatter: `{value}\n${sensor.unit}`, fontSize: 14, fontFamily: 'JetBrains Mono', color: textColor, offsetCenter: [0, '20%'] },
        data: [{ value: +sensor.currentValue.toFixed(1) }]
      }]
    };
  }

  getReportChart(sensor: Sensor): any {
    if (!sensor.history?.length) return {};
    const isDark = this.themeService.theme() === 'dark';
    const axisColor = isDark ? '#27272a' : '#e4e4e7';
    const splitColor = isDark ? '#18181b' : '#f4f4f5';
    const textColor = isDark ? '#71717a' : '#a1a1aa';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const tooltipBg = isDark ? '#18181b' : '#ffffff';
    const tooltipBorder = isDark ? '#27272a' : '#e4e4e7';
    const tooltipText = isDark ? '#fafafa' : '#09090b';

    const meta = this.getSensorMeta(sensor.type);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: tooltipBg, borderColor: tooltipBorder, textStyle: { color: tooltipText } },
      grid: { top: 30, right: 20, bottom: 40, left: 60 },
      legend: { textStyle: { color: labelColor } },
      xAxis: { type: 'category', data: sensor.history.map(h => new Date(h.timestamp).toLocaleTimeString()), axisLabel: { color: labelColor, rotate: 30, fontSize: 10 }, axisLine: { lineStyle: { color: axisColor } } },
      yAxis: { type: 'value', name: sensor.unit, nameTextStyle: { color: labelColor }, axisLabel: { color: labelColor }, splitLine: { lineStyle: { color: splitColor } } },
      series: [
        { name: sensor.name, type: 'line', smooth: true, data: sensor.history.map(h => +h.value.toFixed(2)), lineStyle: { color: meta.color, width: 2.5 }, areaStyle: { color: meta.color + '22' }, itemStyle: { color: meta.color } },
      ]
    };
  }

  getEnergyTelemetry(sensor: Sensor) {
    const ed = sensor.energyData;
    if (ed) {
      return {
        gateway_id: this.gateway()?.id || 'gw-001',
        gateway_name: this.gateway()?.name || 'Gateway Alpha',
        gateway_status: this.gateway()?.status || 'online',
        sensor_id: sensor.id,
        sensor_name: sensor.name,

        average_voltage: ed.VAVRG,
        total_power: ed.KWTOTAL,
        unit_1_energy: ed.KWH,
        unit_2_energy: 0,
        total_energy: ed.KWH,
        reactive_power: 0,

        phase_r_voltage: ed.VR,
        phase_y_voltage: ed.VY,
        phase_b_voltage: ed.VB,

        phase_r_current: ed.IR,
        phase_y_current: ed.IY,
        phase_b_current: ed.IB,

        average_power_factor: +((ed.PFR + ed.PFY + ed.PFB) / 3).toFixed(2),
        phase_r_power_factor: ed.PFR,
        phase_y_power_factor: ed.PFY,
        phase_b_power_factor: ed.PFB,

        phase_r_power: ed.KWR,
        phase_y_power: ed.KWY,
        phase_b_power: ed.KWB,
        total_active_power: ed.KWTOTAL,

        reactive_load: 0,

        energy_day_1: 0,
        energy_day_2: 0,
        energy_day_3: 0,
        energy_day_4: 0,
        energy_day_5: 0,
        energy_day_6: 0,
        energy_day_7: 0,

        last_updated: sensor.lastUpdated ? new Date(sensor.lastUpdated).toLocaleTimeString() : new Date().toLocaleTimeString(),
        timestamp: sensor.lastUpdated ? new Date(sensor.lastUpdated).toISOString() : new Date().toISOString()
      };
    }

    const baseEnergy = sensor.currentValue;
    const basePower = 5.2 + Math.sin(Date.now() / 10000) * 2.5; // kW
    const avgVoltage = 228.4 + Math.cos(Date.now() / 8000) * 3;
    const reactivePower = basePower * 0.35; // kVAR

    const vr = avgVoltage + Math.sin(Date.now() / 5000) * 2.1;
    const vy = avgVoltage + Math.cos(Date.now() / 4000) * 2.4;
    const vb = avgVoltage - Math.sin(Date.now() / 6000) * 2.2;

    const cr = 7.5 + Math.sin(Date.now() / 7000) * 1.1;
    const cy = 7.8 + Math.cos(Date.now() / 9000) * 1.3;
    const cb = 7.2 - Math.sin(Date.now() / 8000) * 0.9;

    const pfr = 0.88 + Math.abs(Math.sin(Date.now() / 15000)) * 0.08;
    const pfy = 0.87 + Math.abs(Math.cos(Date.now() / 12000)) * 0.08;
    const pfb = 0.89 + Math.abs(Math.sin(Date.now() / 14000)) * 0.08;
    const avgPf = (pfr + pfy + pfb) / 3;

    const pr = (vr * cr * pfr) / 1000;
    const py = (vy * cy * pfy) / 1000;
    const pb = (vb * cb * pfb) / 1000;
    const totalActive = pr + py + pb;

    return {
      gateway_id: this.gateway()?.id || 'gw-001',
      gateway_name: this.gateway()?.name || 'Gateway Alpha',
      gateway_status: this.gateway()?.status || 'online',
      sensor_id: sensor.id,
      sensor_name: sensor.name,

      average_voltage: +avgVoltage.toFixed(1),
      total_power: +basePower.toFixed(2),
      unit_1_energy: +(baseEnergy * 0.6).toFixed(1),
      unit_2_energy: +(baseEnergy * 0.4).toFixed(1),
      total_energy: +baseEnergy.toFixed(1),
      reactive_power: +reactivePower.toFixed(2),

      phase_r_voltage: +vr.toFixed(1),
      phase_y_voltage: +vy.toFixed(1),
      phase_b_voltage: +vb.toFixed(1),

      phase_r_current: +cr.toFixed(2),
      phase_y_current: +cy.toFixed(2),
      phase_b_current: +cb.toFixed(2),

      average_power_factor: +avgPf.toFixed(2),
      phase_r_power_factor: +pfr.toFixed(2),
      phase_y_power_factor: +pfy.toFixed(2),
      phase_b_power_factor: +pfb.toFixed(2),

      phase_r_power: +pr.toFixed(2),
      phase_y_power: +py.toFixed(2),
      phase_b_power: +pb.toFixed(2),
      total_active_power: +totalActive.toFixed(2),

      reactive_load: +(reactivePower * 1.1).toFixed(2),

      energy_day_1: +(24.5 + Math.sin(Date.now() / 20000) * 2).toFixed(1),
      energy_day_2: +(28.2 + Math.cos(Date.now() / 18000) * 2).toFixed(1),
      energy_day_3: +(22.8 + Math.sin(Date.now() / 15000) * 2).toFixed(1),
      energy_day_4: +(31.4 + Math.cos(Date.now() / 22000) * 3).toFixed(1),
      energy_day_5: +(27.9 - Math.sin(Date.now() / 19000) * 2).toFixed(1),
      energy_day_6: +(29.5 + Math.cos(Date.now() / 16000) * 2).toFixed(1),
      energy_day_7: +(32.4 + Math.sin(Date.now() / 14000) * 3).toFixed(1),

      last_updated: new Date().toLocaleTimeString(),
      timestamp: new Date().toISOString()
    };
  }

  getEnergyVoltageChart(sensor: Sensor): any {
    const t = this.getEnergyTelemetry(sensor);
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 40, right: 20, bottom: 30, left: 50 },
      xAxis: {
        type: 'category',
        data: ['Phase R', 'Phase Y', 'Phase B'],
        axisLabel: { color: labelColor },
        axisLine: { lineStyle: { color: gridColor } }
      },
      yAxis: {
        type: 'value',
        name: 'Voltage (V)',
        min: 200, max: 250,
        nameTextStyle: { color: labelColor },
        axisLabel: { color: labelColor },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: 'Voltage (V)',
        type: 'bar',
        barWidth: '40%',
        data: [t.phase_r_voltage, t.phase_y_voltage, t.phase_b_voltage],
        itemStyle: {
          color: (params: any) => {
            const colors = ['#ef4444', '#eab308', '#2563eb'];
            return colors[params.dataIndex];
          },
          borderRadius: [4, 4, 0, 0]
        },
        label: { show: true, position: 'top', color: labelColor, formatter: '{c} V' }
      }]
    };
  }

  getEnergyCurrentChart(sensor: Sensor): any {
    const t = this.getEnergyTelemetry(sensor);
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 40, right: 20, bottom: 30, left: 50 },
      xAxis: {
        type: 'category',
        data: ['Phase R', 'Phase Y', 'Phase B'],
        axisLabel: { color: labelColor },
        axisLine: { lineStyle: { color: gridColor } }
      },
      yAxis: {
        type: 'value',
        name: 'Current (A)',
        min: 0, max: 15,
        nameTextStyle: { color: labelColor },
        axisLabel: { color: labelColor },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: 'Current (A)',
        type: 'bar',
        barWidth: '40%',
        data: [t.phase_r_current, t.phase_y_current, t.phase_b_current],
        itemStyle: {
          color: (params: any) => {
            const colors = ['#ef4444', '#eab308', '#2563eb'];
            return colors[params.dataIndex];
          },
          borderRadius: [4, 4, 0, 0]
        },
        label: { show: true, position: 'top', color: labelColor, formatter: '{c} A' }
      }]
    };
  }

  getEnergyPFChart(sensor: Sensor): any {
    const t = this.getEnergyTelemetry(sensor);
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 30, right: 20, bottom: 30, left: 60 },
      xAxis: {
        type: 'value',
        min: 0.5, max: 1.0,
        name: 'PF',
        nameTextStyle: { color: labelColor },
        axisLabel: { color: labelColor },
        splitLine: { lineStyle: { color: gridColor } }
      },
      yAxis: {
        type: 'category',
        data: ['Phase B', 'Phase Y', 'Phase R'],
        axisLabel: { color: labelColor },
        axisLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: 'Power Factor',
        type: 'bar',
        barWidth: '50%',
        data: [
          { value: t.phase_b_power_factor, itemStyle: { color: '#2563eb' } },
          { value: t.phase_y_power_factor, itemStyle: { color: '#eab308' } },
          { value: t.phase_r_power_factor, itemStyle: { color: '#ef4444' } }
        ],
        label: { show: true, position: 'right', color: labelColor, formatter: '{c}' }
      }]
    };
  }

  getEnergyPowerPieChart(sensor: Sensor): any {
    const t = this.getEnergyTelemetry(sensor);
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', formatter: '{a} <br/>{b} ({d}%)' },
      legend: { textStyle: { color: labelColor }, bottom: 0, left: 'center', itemWidth: 10, itemHeight: 10 },
      series: [{
        name: 'Power Distribution',
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 6 },
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 12, fontWeight: 'bold', color: labelColor }
        },
        data: [
          { value: t.phase_r_power, name: 'Phase R', itemStyle: { color: '#ef4444' } },
          { value: t.phase_y_power, name: 'Phase Y', itemStyle: { color: '#eab308' } },
          { value: t.phase_b_power, name: 'Phase B', itemStyle: { color: '#2563eb' } }
        ]
      }]
    };
  }

  openAdd(): void {
    this.sensorEditMode.set(false); this.sensorEditId.set(null);
    this.sensorForm.reset({
      type: 'temperature',
      slaveId: this.sensors().length + 1,
      key: '',
      status: 'online',
      minValue: -10,
      maxValue: 60,
      unit: '°C',
      tankHeight: 2000,
      tankArea: 785400,
      sensorOffset: 0
    });
    this.sensorModal.set(true);
  }

  openEdit(sensor: Sensor, e: MouseEvent): void {
    e.stopPropagation();
    this.sensorEditMode.set(true); this.sensorEditId.set(sensor.id);
    this.sensorForm.patchValue({
      ...sensor,
      key: sensor.key || '',
      tankHeight: sensor.tankHeight || 2000,
      tankArea: sensor.tankArea || 785400,
      sensorOffset: sensor.sensorOffset !== undefined ? sensor.sensorOffset : 0
    });
    this.sensorModal.set(true);
  }

  saveSensor(): void {
    if (this.sensorForm.invalid) {
      Object.values(this.sensorForm.controls).forEach(c => {
        c.markAsDirty();
        c.updateValueAndValidity();
      });
      return;
    }
    const val = this.sensorForm.value;
    const gwId = this.gateway()!.id;
    if (this.sensorEditMode()) {
      this.sensorService.update(this.sensorEditId()!, val).subscribe({
        next: () => {
          this.toast.success('Sensor updated successfully');
          this.sensorModal.set(false);
        },
        error: (err) => {
          this.toast.error(err.error?.error || 'Failed to update sensor');
        }
      });
    } else {
      this.sensorService.add({ ...val, gatewayId: gwId }).subscribe({
        next: () => {
          this.toast.success('Sensor added successfully');
          this.sensorModal.set(false);
        },
        error: (err) => {
          this.toast.error(err.error?.error || 'Failed to add sensor');
        }
      });
    }
  }

  toggleDeleteConfirm(id: string, event: MouseEvent): void {
    event.stopPropagation();
    if (this.activeDeleteConfirmId() === id) {
      this.activeDeleteConfirmId.set(null);
    } else {
      this.activeDeleteConfirmId.set(id);
    }
  }

  deleteSensor(id: string, event: MouseEvent): void {
    event.stopPropagation();
    this.sensorService.delete(id).subscribe({
      next: () => {
        this.toast.warning('Sensor deleted');
        this.activeDeleteConfirmId.set(null);
      },
      error: (err) => {
        this.toast.error(err.error?.error || 'Failed to delete sensor');
      }
    });
  }

  openReport(sensor: Sensor, e: MouseEvent): void {
    e.stopPropagation();
    this.selectedSensor.set(sensor);
    this.reportModal.set(true);
  }

  updateReportStartDate(val: string): void {
    if (!val) return;
    this.reportDateRange.set([new Date(val), this.reportDateRange()[1]]);
  }

  updateReportEndDate(val: string): void {
    if (!val) return;
    this.reportDateRange.set([this.reportDateRange()[0], new Date(val)]);
  }

  getWifiColor(pct: number): string {
    if (pct >= 70) return '#10b981';
    if (pct >= 40) return '#f59e0b';
    return '#f43f5e';
  }

  getSensorWifi(sensor: Sensor): number {
    return sensor.wifiStrength ?? this.gateway()?.wifiStrength ?? 0;
  }

  trackBySensor(index: number, sensor: Sensor): string {
    return sensor.id;
  }

  ngOnDestroy(): void { this.subs.forEach(s => s.unsubscribe()); }
}
