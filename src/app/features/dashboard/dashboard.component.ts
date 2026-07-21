import { Component, OnInit, OnDestroy, signal, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { NgxEchartsModule } from 'ngx-echarts';
import { GatewayService } from '../../core/services/gateway.service';
import { SensorService } from '../../core/services/sensor.service';
import { ThemeService } from '../../core/services/theme.service';
import { DashboardService } from '../../core/services/dashboard.service';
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

  activities: any[] = [];

  referenceTime = Date.now();

  private gatewayService = inject(GatewayService);
  private sensorService = inject(SensorService);
  private themeService = inject(ThemeService);
  private dashboardService = inject(DashboardService);
  public router = inject(Router);

  constructor() {
    effect(() => {
      const theme = this.themeService.theme();
      const online = this.stats().online;
      const offline = this.stats().offline;
      this.buildDonut(online, offline, theme);
      this.buildTrend(theme);
    });
  }

  ngOnInit(): void {
    this.dashboardService.getSummary().subscribe({
      next: (res) => {
        const summary = res.data;
        const gws = this.gateways();
        const online = gws.length > 0 ? gws.filter(g => g.status === 'online').length : summary.onlineGateways;
        const offline = gws.length > 0 ? gws.filter(g => g.status !== 'online').length : summary.offlineGateways;

        this.stats.update(st => ({
          total: summary.totalGateways || st.total,
          online,
          offline,
          totalSensors: summary.totalSensors || st.totalSensors,
          activeSensors: st.activeSensors || summary.activeSensors
        }));
        this.buildDonut(online, offline, this.themeService.theme());
      },
      error: (err) => console.error('Failed to load summary stats', err)
    });

    this.sub = this.gatewayService.getAll().subscribe({
      next: (gws) => {
        this.referenceTime = Date.now();
        this.gateways.set(gws);

        const total = gws.length;
        const online = gws.filter(g => g.status === 'online').length;
        const offline = gws.filter(g => g.status !== 'online').length;

        this.stats.update(st => ({
          ...st,
          total,
          online,
          offline
        }));
        this.buildDonut(online, offline, this.themeService.theme());
      },
      error: (err) => console.error('Failed to load gateways list', err)
    });

    this.sensorService.getAllSensors().subscribe({
      next: (sensors) => {
        if (sensors && sensors.length > 0) {
          const totalSensors = sensors.length;
          const activeSensors = sensors.filter(s => s.status === 'online').length;
          this.stats.update(st => ({
            ...st,
            totalSensors,
            activeSensors
          }));
        }
      }
    });

    this.dashboardService.getActivity().subscribe({
      next: (res) => {
        if (res.data && res.data.length > 0) {
          this.activities = res.data.map(act => ({
            time: this.formatActivityTime(act.time),
            msg: act.msg,
            type: act.type || 'info'
          }));
        } else {
          this.activities = [
            { time: 'Just now', msg: 'System check completed successfully', type: 'success' },
            { time: '1m ago', msg: 'Awaiting first gateway connection', type: 'info' }
          ];
        }
      },
      error: (err) => console.error('Failed to load activity logs', err)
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

    this.dashboardService.getOnlineTrend().subscribe({
      next: (res) => {
        const trendData = res.data || [];
        const hours = trendData.map(t => t.hour);
        const online = trendData.map(t => t.count);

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
      },
      error: (err) => {
        console.error('Failed to load online trend', err);
        const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`);
        const online = Array.from({ length: 24 }, () => 0);
        this.trendChart = {
          backgroundColor: 'transparent',
          xAxis: { type: 'category', data: hours },
          yAxis: { type: 'value' },
          series: [{ name: 'Online Gateways', type: 'line', data: online }]
        };
      }
    });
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

  trackByGw(index: number, item: Gateway): string {
    return item.id;
  }

  private formatActivityTime(timeStr: string): string {
    const d = new Date(timeStr);
    const diffMs = Date.now() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return d.toLocaleDateString();
  }
}
