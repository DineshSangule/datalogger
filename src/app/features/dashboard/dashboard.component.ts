import { Component, OnInit, OnDestroy, signal, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { NgxEchartsModule } from 'ngx-echarts';
import { GatewayService } from '../../core/services/gateway.service';
import { SensorService } from '../../core/services/sensor.service';
import { ThemeService } from '../../core/services/theme.service';
import { Gateway } from '../../core/models/gateway.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, NgxEchartsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, OnDestroy {
  gateways = signal<Gateway[]>([]);
  private sub!: Subscription;

  stats = signal({ total: 0, online: 0, offline: 0, totalSensors: 0, activeSensors: 0 });

  donutChart: any = {};
  trendChart: any = {};

  activities = [
    { time: '12:01', msg: 'Gateway Alpha sent 48 readings', type: 'info' },
    { time: '11:58', msg: 'Sensor Ultrasonic Level updated: 145.6 cm', type: 'success' },
    { time: '11:52', msg: 'Gateway Gamma — Low WiFi signal (34%)', type: 'warning' },
    { time: '11:45', msg: 'Pressure Sensor offline (gw-001)', type: 'error' },
    { time: '11:30', msg: 'Gateway Epsilon reconnected', type: 'success' },
    { time: '11:15', msg: 'System health check passed', type: 'info' },
  ];

  referenceTime = Date.now();

  private gatewayService = inject(GatewayService);
  private sensorService = inject(SensorService);
  private themeService = inject(ThemeService);
  public router = inject(Router);

  constructor() {
    // Dynamically rebuild chart options when theme changes
    effect(() => {
      const theme = this.themeService.theme();
      const online = this.stats().online;
      const offline = this.stats().offline;
      this.buildDonut(online, offline, theme);
      this.buildTrend(theme);
    });
  }

  ngOnInit(): void {
    this.sub = this.gatewayService.getAll().subscribe(gws => {
      this.referenceTime = Date.now();
      this.gateways.set(gws);
      const online = gws.filter(g => g.status === 'online').length;
      const offline = gws.filter(g => g.status === 'offline').length;
      const totalSensors = gws.reduce((s, g) => s + g.totalSensors, 0);
      const activeSensors = gws.reduce((s, g) => s + g.onlineSensors, 0);
      this.stats.set({ total: gws.length, online, offline, totalSensors, activeSensors });
      this.buildDonut(online, offline, this.themeService.theme());
    });
  }

  buildDonut(on: number, off: number, theme: string): void {
    const isDark = theme === 'dark';
    const textColor = isDark ? '#fafafa' : '#09090b';
    const borderColor = isDark ? '#18181b' : '#ffffff';
    const tooltipBg = isDark ? '#18181b' : '#ffffff';
    const tooltipBorder = isDark ? '#27272a' : '#e4e4e7';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';

    this.donutChart = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        textStyle: { color: textColor }
      },
      legend: { bottom: 0, textStyle: { color: labelColor } },
      series: [{
        type: 'pie', radius: ['52%', '78%'],
        center: ['50%', '46%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: borderColor },
        label: { show: true, position: 'center', formatter: `{c}\nTotal`, color: textColor, fontSize: 18, fontWeight: 700 },
        emphasis: { label: { show: true } },
        data: [
          { value: on, name: 'Online', itemStyle: { color: '#16a34a' } },
          { value: off, name: 'Offline', itemStyle: { color: '#f43f5e' } },
        ]
      }]
    };
  }

  buildTrend(theme: string): void {
    const isDark = theme === 'dark';
    const textColor = isDark ? '#fafafa' : '#09090b';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridLineColor = isDark ? '#18181b' : '#f4f4f5';
    const axisLineColor = isDark ? '#27272a' : '#e4e4e7';
    const tooltipBg = isDark ? '#18181b' : '#ffffff';
    const tooltipBorder = isDark ? '#27272a' : '#e4e4e7';

    const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`);
    const online = Array.from({ length: 24 }, () => Math.floor(Math.random() * 2 + 3));

    this.trendChart = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        textStyle: { color: textColor }
      },
      legend: { top: 0, right: 10, data: ['Online Gateways'], textStyle: { color: labelColor } },
      grid: { top: 30, right: 20, bottom: 40, left: 40 },
      xAxis: {
        type: 'category',
        data: hours,
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: labelColor, fontSize: 11 }
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: labelColor },
        splitLine: { lineStyle: { color: gridLineColor } }
      },
      series: [
        { name: 'Online Gateways', type: 'line', smooth: true, data: online, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(22,163,74,0.2)' }, { offset: 1, color: 'rgba(22,163,74,0)' }] } }, lineStyle: { color: '#16a34a', width: 2.5 }, itemStyle: { color: '#16a34a' } },
      ]
    };
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  getWifiColor(pct: number): string {
    if (pct >= 70) return '#16a34a';
    if (pct >= 40) return '#f59e0b';
    return '#f43f5e';
  }

  timeSince(d: Date): string {
    const s = Math.floor((this.referenceTime - new Date(d).getTime()) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    return `${Math.floor(s / 3600)}h ago`;
  }
}
