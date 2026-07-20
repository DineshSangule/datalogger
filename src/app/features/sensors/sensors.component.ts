import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { SensorService } from '../../core/services/sensor.service';
import { Sensor, SensorType, SensorStatus } from '../../core/models/sensor.model';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-sensors',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule],
  templateUrl: './sensors.component.html',
  styleUrls: ['./sensors.component.css']
})
export class SensorsComponent implements OnInit, OnDestroy {
  sensors = signal<Sensor[]>([]);
  filtered = signal<Sensor[]>([]);

  searchTerm = signal('');
  selectedType = signal<string>('all');
  selectedTab = signal<string>('all'); // all, online, warning, offline

  private sub!: Subscription;

  sensorService = inject(SensorService);
  themeService = inject(ThemeService);
  toast = inject(ToastService);
  fb = inject(FormBuilder);
  router = inject(Router);

  // Edit / Delete modals controls
  sensorForm!: FormGroup;
  sensorModal = signal(false);
  sensorEditMode = signal(false);
  sensorEditId = signal<string | null>(null);
  activeDeleteConfirmId = signal<string | null>(null);

  sensorTypes = [
    { value: 'all', label: 'All Types' },
    { value: 'temperature', label: 'Temperature' },
    { value: 'humidity', label: 'Humidity' },
    { value: 'ultrasonic', label: 'Ultrasonic' },
    { value: 'pressure', label: 'Pressure' },
    { value: 'co2', label: 'CO2' },
    { value: 'light', label: 'Light' },
    { value: 'energy', label: 'Energy' },
    { value: 'switch', label: 'Switch' },
    { value: 'card', label: 'Card' },
    { value: 'flow', label: 'Flow' },
    { value: 'pm2', label: 'PM2' },
    { value: 'pm2.5', label: 'PM2.5' },
    { value: 'tds', label: 'TDS' },
  ];

  ngOnInit(): void {
    this.initSensorForm();
    this.sub = this.sensorService.getAllSensors().subscribe(list => {
      this.sensors.set(list);
      this.applyFilters();
    });

    const typeSub = this.sensorForm.get('type')?.valueChanges.subscribe(t => this.autoFillUnit(t));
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
      sensorOffset: [150],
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

    if (map[type]) {
      this.sensorForm.patchValue({
        unit: map[type],
        minValue: ranges[type][0],
        maxValue: ranges[type][1]
      });
    }
  }

  onSearch(query: string): void {
    this.searchTerm.set(query);
    this.applyFilters();
  }

  onTypeChange(type: string): void {
    this.selectedType.set(type);
    this.applyFilters();
  }

  onTabChange(tab: string): void {
    this.selectedTab.set(tab);
    this.applyFilters();
  }

  applyFilters(): void {
    let result = this.sensors();
    const query = this.searchTerm().trim().toLowerCase();
    const type = this.selectedType();
    const tab = this.selectedTab();

    // 1. Search Query Filter
    if (query) {
      result = result.filter(s =>
        s.name.toLowerCase().includes(query) ||
        s.key.toLowerCase().includes(query) ||
        s.type.toLowerCase().includes(query) ||
        (s.gatewayName || '').toLowerCase().includes(query)
      );
    }

    // 2. Type Dropdown Filter
    if (type !== 'all') {
      result = result.filter(s => s.type === type);
    }

    // 3. Tab Status Filter
    if (tab === 'online') {
      result = result.filter(s => s.status === 'online');
    } else if (tab === 'warning') {
      result = result.filter(s => s.status === 'warning');
    } else if (tab === 'offline') {
      result = result.filter(s => s.status === 'offline');
    }

    this.filtered.set(result);
  }

  openEdit(sensor: Sensor, e: MouseEvent): void {
    e.stopPropagation();
    this.sensorEditMode.set(true);
    this.sensorEditId.set(sensor.id);
    this.sensorForm.patchValue({
      ...sensor,
      key: sensor.key || '',
      tankHeight: sensor.tankHeight || 2000,
      tankArea: sensor.tankArea || 785400,
      sensorOffset: sensor.sensorOffset || 150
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

  getSensorMeta(type: SensorType): { icon: string; color: string; bg: string } {
    const meta: Record<SensorType, { icon: string; color: string; bg: string }> = {
      temperature: { icon: 'thermometer', color: '#f59e0b', bg: '#f59e0b15' },
      humidity: { icon: 'droplet', color: '#3b82f6', bg: '#3b82f615' },
      ultrasonic: { icon: 'radar', color: '#10b981', bg: '#10b98115' },
      pressure: { icon: 'gauge', color: '#06b6d4', bg: '#06b6d415' },
      co2: { icon: 'leaf', color: '#84cc16', bg: '#84cc1615' },
      light: { icon: 'sun', color: '#eab308', bg: '#eab30815' },
      energy: { icon: 'bolt', color: '#a855f7', bg: '#a855f715' },
      switch: { icon: 'power', color: '#ef4444', bg: '#ef444415' },
      card: { icon: 'grid', color: '#6366f1', bg: '#6366f115' },
      flow: { icon: 'flow', color: '#14b8a6', bg: '#14b8a615' },
      pm2: { icon: 'cloud', color: '#64748b', bg: '#64748b15' },
      'pm2.5': { icon: 'cloud', color: '#475569', bg: '#47556915' },
      tds: { icon: 'filter', color: '#0284c7', bg: '#0284c715' },
    };
    return meta[type] || { icon: 'cog', color: '#8b5cf6', bg: '#8b5cf615' };
  }

  getWifiColor(pct: number): string {
    if (pct >= 70) return '#10b981';
    if (pct >= 40) return '#f59e0b';
    return '#f43f5e';
  }

  getPercentage(s: Sensor): number | null {
    if (!s || s.status === 'offline') return null;
    if (s.percentage !== undefined) return s.percentage;

    if (s.unit === '%') return Math.min(100, Math.max(0, Math.round(s.currentValue * 10) / 10));
    if (s.maxValue && s.maxValue > (s.minValue || 0)) {
      const pct = ((s.currentValue - (s.minValue || 0)) / (s.maxValue - (s.minValue || 0))) * 100;
      return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
    }
    return null;
  }

  getFormattedValue(s: Sensor): string {
    if (!s) return '0';
    if (s.formattedDisplayValue) return s.formattedDisplayValue;
    return s.currentValue.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }

  countByStatus(status: 'all' | SensorStatus): number {
    if (status === 'all') return this.sensors().length;
    return this.sensors().filter(s => s.status === status).length;
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
