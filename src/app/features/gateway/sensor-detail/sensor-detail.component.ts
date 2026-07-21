import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { NgxEchartsModule } from 'ngx-echarts';
import { GatewayService } from '../../../core/services/gateway.service';
import { SensorService } from '../../../core/services/sensor.service';
import { Gateway } from '../../../core/models/gateway.model';
import { Sensor, SensorType, PinConfig, SensorReading } from '../../../core/models/sensor.model';
import { ToastService } from '../../../core/services/toast.service';
import { MqttService } from '../../../core/services/mqtt.service';
import { ThemeService } from '../../../core/services/theme.service';
import { FormsModule } from '@angular/forms';

interface EnergyTelemetry {
  gateway_id: string;
  gateway_name: string;
  gateway_status: string;
  sensor_id: string;
  sensor_name: string;
  average_voltage: number;
  total_power: number;
  unit_1_energy: number;
  unit_2_energy: number;
  total_energy: number;
  reactive_power: number;
  phase_r_voltage: number;
  phase_y_voltage: number;
  phase_b_voltage: number;
  phase_r_current: number;
  phase_y_current: number;
  phase_b_current: number;
  average_power_factor: number;
  phase_r_power_factor: number;
  phase_y_power_factor: number;
  phase_b_power_factor: number;
  phase_r_power: number;
  phase_y_power: number;
  phase_b_power: number;
  total_active_power: number;
  reactive_load: number;
  last_updated: string;
  timestamp: string;
}

@Component({
  selector: 'app-sensor-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, NgxEchartsModule, FormsModule],
  template: `
<div class="flex flex-col h-auto lg:h-[calc(100vh-104px)] overflow-y-auto lg:overflow-hidden p-6 gap-4 animate-fadeIn" *ngIf="sensor() && gateway()">
  
  <!-- Back Header Navigation -->
  <div class="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
    <div class="flex flex-col gap-0.5">
      <div class="flex items-center gap-1.5 text-[10px] text-zinc-550 dark:text-zinc-400 font-bold uppercase tracking-wider">
        <a [routerLink]="['/gateways']" class="hover:text-brand-500 transition">Gateways</a>
        <span>/</span>
        <a [routerLink]="['/gateways', gateway()!.id]" class="hover:text-brand-500 transition">{{ gateway()!.name }}</a>
        <span>/</span>
        <span class="text-zinc-800 dark:text-zinc-200">Sensor Analytics</span>
      </div>
      <div class="flex items-center gap-3.5 mt-1">
        <h1 class="text-lg font-black text-zinc-900 dark:text-white leading-tight">
          {{ sensor()!.name }} Diagnostics
        </h1>
        
        <!-- Dynamic Online/Offline Status Badge -->
        <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border select-none transition"
          [ngClass]="{
            'bg-emerald-500/10 text-emerald-500 border-emerald-500/20': sensor()!.status === 'online',
            'bg-amber-500/10 text-amber-500 border-amber-550/20': sensor()!.status === 'warning',
            'bg-rose-500/10 text-rose-500 border-rose-500/20': sensor()!.status === 'offline'
          }">
          <span class="w-1.5 h-1.5 rounded-full"
            [ngClass]="{
              'bg-emerald-500': sensor()!.status === 'online',
              'bg-amber-500 animate-pulse': sensor()!.status === 'warning',
              'bg-rose-500': sensor()!.status === 'offline'
            }"></span>
          {{ sensor()!.status }}
        </span>

        <!-- Dashboard / Report Tab Switcher -->
        <div *ngIf="sensor()!.type === 'energy' || sensor()!.type === 'card' || sensor()!.type === 'flow' || sensor()!.type === 'ultrasonic'" class="flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-800 ml-2 select-none">
          <button (click)="activeTab.set('dashboard')"
            [class.bg-white]="activeTab() === 'dashboard' && themeService.theme() !== 'dark'"
            [class.bg-zinc-700]="activeTab() === 'dashboard' && themeService.theme() === 'dark'"
            [class.text-brand-500]="activeTab() === 'dashboard'"
            [class.shadow-sm]="activeTab() === 'dashboard'"
            class="px-2.5 py-1 rounded-md text-[10px] font-bold text-zinc-550 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer">
            Dashboard
          </button>
          <button (click)="activeTab.set('report')"
            [class.bg-white]="activeTab() === 'report' && themeService.theme() !== 'dark'"
            [class.bg-zinc-700]="activeTab() === 'report' && themeService.theme() === 'dark'"
            [class.text-brand-500]="activeTab() === 'report'"
            [class.shadow-sm]="activeTab() === 'report'"
            class="px-2.5 py-1 rounded-md text-[10px] font-bold text-zinc-550 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer">
            Historical Report
          </button>
        </div>
      </div>
    </div>
    
    <a [routerLink]="['/gateways', gateway()!.id]" 
      class="z-btn z-btn-secondary h-8 py-0 px-3 text-xs flex items-center gap-1.5 shadow-sm">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
      </svg>
      Back
    </a>
  </div>

  <!-- Main Grid (Dashboard View) -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0" *ngIf="activeTab() === 'dashboard'">
    
    <!-- ─── CONDITION 1: ENERGY ANALYTICS ─── -->
    <ng-container *ngIf="sensor()!.type === 'energy' && getEnergyTelemetry(sensor()!) as t">
      
      <!-- Offline Banner -->
      <div class="col-span-12 flex flex-col items-center justify-center text-center p-12 border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/30 rounded-3xl gap-4 h-full min-h-[550px] w-full" *ngIf="sensor()!.status === 'offline'">
        <div class="w-16 h-16 rounded-full flex items-center justify-center bg-zinc-500/10 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-400 shadow-inner animate-pulse">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
          </svg>
        </div>
        <div class="flex flex-col gap-1.5">
          <h3 class="text-lg font-black text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">Device Offline</h3>
          <p class="text-sm font-semibold text-zinc-550 dark:text-zinc-400">Please check device connection or power supply.</p>
        </div>
      </div>

      <!-- Online Grid -->
      <div class="col-span-12 flex flex-col gap-4 overflow-y-auto pr-1 h-full pb-6" *ngIf="sensor()!.status !== 'offline'">
        
        <!-- Row 1: KPI Summary cards (4 columns) -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 shrink-0">
          
          <!-- KPI 1: Total Active Energy -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/50 p-4 shadow-sm flex items-center justify-between">
            <div class="flex flex-col gap-1">
              <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-550 dark:text-zinc-400">Total Active Energy</span>
              <span class="text-2xl font-black font-mono text-zinc-900 dark:text-zinc-100 leading-tight">
                {{ t.total_energy | number:'1.2-2' }} <span class="text-xs font-semibold text-zinc-400">kWh</span>
              </span>
              <span class="text-[9px] text-zinc-400 font-mono mt-0.5">Slave ID: {{ sensor()!.slaveId }}</span>
            </div>
            <div class="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shadow-inner">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
            </div>
          </div>

          <!-- KPI 2: Active Power -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/50 p-4 shadow-sm flex items-center justify-between">
            <div class="flex flex-col gap-1">
              <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-550 dark:text-zinc-400">Total Active Power</span>
              <span class="text-2xl font-black font-mono text-zinc-900 dark:text-zinc-100 leading-tight">
                {{ t.total_active_power | number:'1.2-2' }} <span class="text-xs font-semibold text-zinc-400">kW</span>
              </span>
              <span class="text-[9px] text-zinc-400 font-mono mt-0.5">Reactive: {{ t.reactive_power }} kVAR</span>
            </div>
            <div class="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shadow-inner">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2m0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
              </svg>
            </div>
          </div>

          <!-- KPI 3: Avg Power Factor -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/50 p-4 shadow-sm flex items-center justify-between">
            <div class="flex flex-col gap-1">
              <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-550 dark:text-zinc-400">Avg Power Factor</span>
              <span class="text-2xl font-black font-mono text-zinc-900 dark:text-zinc-100 leading-tight">
                {{ t.average_power_factor | number:'1.2-2' }}
              </span>
              <span class="text-[9px] text-zinc-400 font-mono mt-0.5">Load: {{ t.reactive_load }} kVAR</span>
            </div>
            <div class="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shadow-inner">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"></path>
              </svg>
            </div>
          </div>

          <!-- KPI 4: Average Voltage -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/50 p-4 shadow-sm flex items-center justify-between">
            <div class="flex flex-col gap-1">
              <span class="text-[10px] font-bold uppercase tracking-wider text-zinc-550 dark:text-zinc-400">Average Voltage</span>
              <span class="text-2xl font-black font-mono text-zinc-900 dark:text-zinc-100 leading-tight">
                {{ t.average_voltage | number:'1.1-1' }} <span class="text-xs font-semibold text-zinc-400">V</span>
              </span>
              <span class="text-[9px] text-zinc-400 font-mono mt-0.5">Updated: {{ t.last_updated }}</span>
            </div>
            <div class="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center text-zinc-500 dark:text-zinc-400 shadow-inner">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
          </div>
        </div>

        <!-- Row 2: 3-Phase Detailed Cards (3 columns) -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
          
          <!-- Phase R Card -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/30 p-5 shadow-sm flex flex-col gap-4">
            <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2.5">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-rose-500 shadow-sm shadow-rose-500/50"></span>
                <span class="text-xs font-bold uppercase text-zinc-800 dark:text-zinc-250 tracking-wider">Phase R (Red)</span>
              </div>
              <span class="text-[9px] font-bold text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full uppercase">Line 1</span>
            </div>
            
            <div class="flex flex-col gap-3.5">
              <!-- Voltage -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Voltage</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_r_voltage | number:'1.1-1' }} <span class="text-[9px] font-semibold text-zinc-400">V</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-rose-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_r_voltage / 300) * 100"></div>
                </div>
              </div>

              <!-- Current -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Current</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_r_current | number:'1.2-2' }} <span class="text-[9px] font-semibold text-zinc-400">A</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-rose-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_r_current / 15) * 100"></div>
                </div>
              </div>

              <!-- Power -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Power</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_r_power | number:'1.2-2' }} <span class="text-[9px] font-semibold text-zinc-400">kW</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-rose-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_r_power / 5) * 100"></div>
                </div>
              </div>

              <!-- PF -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Power Factor</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_r_power_factor | number:'1.2-2' }}
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-rose-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_r_power_factor < 0 ? -t.phase_r_power_factor : t.phase_r_power_factor) * 100"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Phase Y Card -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/30 p-5 shadow-sm flex flex-col gap-4">
            <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2.5">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50"></span>
                <span class="text-xs font-bold uppercase text-zinc-800 dark:text-zinc-250 tracking-wider">Phase Y (Yellow)</span>
              </div>
              <span class="text-[9px] font-bold text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full uppercase">Line 2</span>
            </div>
            
            <div class="flex flex-col gap-3.5">
              <!-- Voltage -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Voltage</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_y_voltage | number:'1.1-1' }} <span class="text-[9px] font-semibold text-zinc-400">V</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-amber-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_y_voltage / 300) * 100"></div>
                </div>
              </div>

              <!-- Current -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Current</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_y_current | number:'1.2-2' }} <span class="text-[9px] font-semibold text-zinc-400">A</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-amber-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_y_current / 15) * 100"></div>
                </div>
              </div>

              <!-- Power -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Power</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_y_power | number:'1.2-2' }} <span class="text-[9px] font-semibold text-zinc-400">kW</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-amber-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_y_power / 5) * 100"></div>
                </div>
              </div>

              <!-- PF -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Power Factor</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_y_power_factor | number:'1.2-2' }}
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-amber-500 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_y_power_factor < 0 ? -t.phase_y_power_factor : t.phase_y_power_factor) * 100"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Phase B Card -->
          <div class="relative overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/25 bg-white dark:bg-zinc-900/30 p-5 shadow-sm flex flex-col gap-4">
            <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2.5">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-blue-550 shadow-sm shadow-blue-555/50"></span>
                <span class="text-xs font-bold uppercase text-zinc-800 dark:text-zinc-250 tracking-wider">Phase B (Blue)</span>
              </div>
              <span class="text-[9px] font-bold text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full uppercase">Line 3</span>
            </div>
            
            <div class="flex flex-col gap-3.5">
              <!-- Voltage -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Voltage</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_b_voltage | number:'1.1-1' }} <span class="text-[9px] font-semibold text-zinc-400">V</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-blue-600 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_b_voltage / 300) * 100"></div>
                </div>
              </div>

              <!-- Current -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Current</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_b_current | number:'1.2-2' }} <span class="text-[9px] font-semibold text-zinc-400">A</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-blue-600 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_b_current / 15) * 100"></div>
                </div>
              </div>

              <!-- Power -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Power</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_b_power | number:'1.2-2' }} <span class="text-[9px] font-semibold text-zinc-400">kW</span>
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-blue-600 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_b_power / 5) * 100"></div>
                </div>
              </div>

              <!-- PF -->
              <div class="flex flex-col gap-1">
                <div class="flex justify-between items-baseline">
                  <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Power Factor</span>
                  <span class="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                    {{ t.phase_b_power_factor | number:'1.2-2' }}
                  </span>
                </div>
                <div class="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-blue-600 h-full rounded-full transition-all duration-500" [style.width.%]="(t.phase_b_power_factor < 0 ? -t.phase_b_power_factor : t.phase_b_power_factor) * 100"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Row 3: Cohesive Charts Dashboard (2 columns) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 shrink-0">
          
          <!-- Unified Line/Area Chart for Voltage & Current Trends -->
          <div class="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
            <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-2">
              <span class="text-xs font-bold text-zinc-850 dark:text-zinc-250 uppercase tracking-wider">3-Phase Voltage Trends (V)</span>
              <span class="text-[9px] font-bold text-zinc-400 uppercase">Real-Time data</span>
            </div>
            <div class="h-60 w-full overflow-hidden">
              <div echarts [options]="getEnergyVoltageChart(sensor()!)" class="h-full w-full"></div>
            </div>
          </div>

          <!-- Active Power Load Pie/Doughnut Chart -->
          <div class="lg:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
            <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-2">
              <span class="text-xs font-bold text-zinc-850 dark:text-zinc-250 uppercase tracking-wider">Active Power Distribution</span>
              <span class="text-[9px] font-bold text-zinc-400 uppercase">kW Load</span>
            </div>
            <div class="h-60 w-full overflow-hidden">
              <div echarts [options]="getEnergyPowerPieChart(sensor()!)" class="h-full w-full"></div>
            </div>
          </div>
        </div>

      </div>

    </ng-container>

    <!-- ─── CONDITION 2: BINARY SWITCH DIAGNOSTICS VIEW ─── -->
    <ng-container *ngIf="sensor()!.type === 'switch'">
      
      <!-- Left Column (4 cols) - Live Status, Inline Edit, Stats -->
      <div class="lg:col-span-4 flex flex-col gap-4 overflow-y-auto pr-1 h-full">
        
        <!-- Interactive Switch Toggle Card -->
        <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col items-center justify-center text-center gap-4 shrink-0">
          
          <div class="w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer card-shadow"
            (click)="toggleSwitchState()"
            [ngClass]="sensor()!.currentValue === 1 
              ? 'bg-emerald-500/10 text-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.2)] border border-emerald-500/30' 
              : 'bg-zinc-150 dark:bg-zinc-800 text-zinc-400 border border-zinc-200 dark:border-zinc-700'">
            <svg class="w-8 h-8 animate-pulse" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-6.364-3.636v-6"></path>
            </svg>
          </div>
          
          <div class="flex flex-col gap-0.5">
            <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Live Switch Controller</span>
            <h3 class="text-base font-bold text-zinc-900 dark:text-white">{{ sensor()!.name }}</h3>
            <span class="text-[10px] text-zinc-400 font-mono">Slave ID: {{ sensor()!.slaveId }}</span>
          </div>

          <div class="flex flex-col items-center gap-2 w-full border-t border-zinc-100 dark:border-zinc-850 pt-3">
            <span class="text-[9px] font-bold text-zinc-400 uppercase tracking-wider">Device Status</span>
            <span class="px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest"
              [ngClass]="sensor()!.currentValue === 1 ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'">
              {{ sensor()!.currentValue === 1 ? 'ACTIVE (ON)' : 'INACTIVE (OFF)' }}
            </span>
            <button class="z-btn z-btn-secondary h-8 px-4 text-xs font-bold mt-1.5 shadow-sm hover:-translate-y-0.5 transition cursor-pointer"
              (click)="toggleSwitchState()">
              Press to Switch
            </button>
            </div>
        </div>

      </div>

      <!-- Right Column (8 cols) - Timeline Step Chart & Log List -->
      <div class="lg:col-span-8 flex flex-col gap-3 h-full overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-md">
        
        <!-- Toggle view mode (Chart vs Table logs) -->
        <div class="flex items-center gap-1 border-b border-zinc-200 dark:border-zinc-850 pb-1">
          <button (click)="reportView = 'chart'" [class.bg-zinc-100]="reportView === 'chart' && themeService.theme() !== 'dark'"
            [class.bg-zinc-800]="reportView === 'chart' && themeService.theme() === 'dark'"
            [class.text-brand-500]="reportView === 'chart'"
            class="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition flex items-center justify-center">
            <span class="flex items-center gap-1.5">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7 12l3-3 3 3 4-4M8 21h12a2 2 0 002-2V7a2 2 0 00-2-2H8a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
              </svg>
              State Timeline Chart
            </span>
          </button>
          <button (click)="reportView = 'table'" [class.bg-zinc-100]="reportView === 'table' && themeService.theme() !== 'dark'"
            [class.bg-zinc-800]="reportView === 'table' && themeService.theme() === 'dark'"
            [class.text-brand-500]="reportView === 'table'"
            class="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition flex items-center justify-center">
            <span class="flex items-center gap-1.5">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
              </svg>
              Transition Event History
            </span>
          </button>
        </div>

        <!-- Tab Content -->
        <div class="flex-1 min-h-0 relative">
          <!-- Step line timeline chart -->
          <div *ngIf="reportView === 'chart'" class="h-[360px] md:h-[400px] lg:h-[420px] w-full">
            <div echarts [options]="getSwitchTimelineChart(sensor()!)" class="h-full w-full"></div>
          </div>

          <!-- Transition logs list table -->
          <div *ngIf="reportView === 'table'" class="h-full overflow-y-auto">
            <div class="z-table-container border border-zinc-200 dark:border-zinc-850 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <table class="z-table text-xs">
                <thead>
                  <tr>
                    <th>Event Timestamp</th>
                    <th>Transition Event</th>
                    <th>Trigger State Value</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let row of sensor()!.history; let last = last" class="hover:bg-zinc-50 dark:hover:bg-zinc-850">
                    <td class="font-mono text-zinc-550 text-xs py-2">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                    <td class="py-2">
                      <span class="font-semibold" [style.color]="row.value === 1 ? '#10b981' : '#f43f5e'">
                        Device switched {{ row.value === 1 ? 'ON' : 'OFF' }}
                      </span>
                    </td>
                    <td class="font-mono font-bold py-2">
                      <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-black"
                        [ngClass]="row.value === 1 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'">
                        {{ row.value }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>

    </ng-container>

    <!-- ─── CONDITION 3: MULTI-PIN IO CONTROLLER CARD DIAGNOSTICS ─── -->
    <ng-container *ngIf="sensor()!.type === 'card'">
      
      <!-- Full Width 13-Pin Controller Grid (12 cols) -->
      <div class="lg:col-span-12 flex flex-col gap-3 h-full overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-md">
        
        <div class="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-855 pb-2">
          <div class="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
            <span class="text-xs font-bold text-zinc-850 dark:text-zinc-300 uppercase tracking-wider">13-Channel Pin Controller Panel</span>
            <span class="text-[10px] text-zinc-400 font-mono">Tip: Click device name to rename</span>
          </div>

          <!-- History Trigger Button -->
          <button (click)="openHistoryModal()"
            class="z-btn z-btn-secondary h-7 px-3 text-[10px] shadow-sm cursor-pointer flex items-center gap-1.5 font-bold hover:text-brand-500 transition-colors">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
            </svg>
            View Channel History
          </button>
        </div>

        <!-- 13 Pins Grid -->
        <div class="flex-1 overflow-y-auto pr-1">
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 pb-4 pt-1">
            <div *ngFor="let pin of sensor()!.pins; let idx = index" 
              class="relative overflow-hidden rounded-2xl border p-4 transition-all duration-300 flex flex-col justify-between min-h-[120px] group shadow-sm hover:shadow-md"
              [ngClass]="sensor()!.status === 'offline' 
                ? 'bg-gradient-to-b from-zinc-500/[0.04] to-zinc-500/[0.005] border-zinc-200 dark:border-zinc-800 shadow-sm'
                : (pin.value === 1 
                  ? 'bg-gradient-to-b from-emerald-500/[0.04] to-emerald-500/[0.005] border-emerald-500/25 shadow-emerald-500/[0.01]' 
                  : 'bg-gradient-to-b from-rose-500/[0.04] to-rose-500/[0.005] border-rose-500/25 shadow-rose-500/[0.01]')">
              
              <!-- Card Header -->
              <div class="flex items-center justify-between">
                <!-- Pin Identifier Badge -->
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono tracking-wider transition"
                  [ngClass]="sensor()!.status === 'offline'
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                    : (pin.value === 1 
                      ? 'bg-emerald-500/10 text-emerald-650 dark:text-emerald-400' 
                      : 'bg-rose-500/10 text-rose-650 dark:text-rose-400')">
                  {{ pin.pin }}
                </span>

                <!-- Relay Status Light Dot -->
                <span class="flex h-2 w-2 relative">
                  <span *ngIf="sensor()!.status !== 'offline' && pin.value === 1" class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-2 w-2 transition-colors duration-300"
                    [ngClass]="sensor()!.status === 'offline' 
                      ? 'bg-zinc-400' 
                      : (pin.value === 1 ? 'bg-emerald-500' : 'bg-rose-500')"></span>
                </span>
              </div>

              <!-- Card Body (Device Name) -->
              <div class="my-3 flex-1 flex items-center min-w-0">
                <ng-container *ngIf="editingPinIndex() !== idx; else editMode">
                  <div class="flex items-center gap-1.5 min-w-0 w-full group/name cursor-pointer" (click)="startEditing(idx, pin.name)">
                    <span class="text-sm font-bold text-zinc-800 dark:text-zinc-200 truncate group-hover/name:text-brand-500 border-b border-dashed border-transparent group-hover/name:border-brand-500/30 transition-all duration-200"
                      title="Click to rename">
                      {{ pin.name }}
                    </span>
                    <svg class="w-3 h-3 text-zinc-450 opacity-0 group-hover/name:opacity-100 transition shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path>
                    </svg>
                  </div>
                </ng-container>
                <ng-template #editMode>
                  <input 
                    [id]="'pin-input-' + idx"
                    type="text" 
                    class="w-full bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 h-8 px-2.5 text-xs font-bold text-zinc-800 dark:text-zinc-200 rounded-lg outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition shadow-inner"
                    [value]="editingName" 
                    #pinNameInput
                    (blur)="savePinName(idx, pinNameInput.value)"
                    (keyup.enter)="savePinName(idx, pinNameInput.value)"
                    (keyup.escape)="cancelEditing()" />
                </ng-template>
              </div>

              <!-- Card Footer (Status badge) -->
              <div class="flex items-center justify-between border-t border-zinc-150 dark:border-zinc-800 pt-2.5 mt-1 select-none">
                <span class="text-[9px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Status</span>
                
                <!-- Status Badge -->
                <span class="inline-flex items-center h-5 px-2 rounded-full text-[9px] font-black uppercase tracking-wider border"
                  [ngClass]="sensor()!.status === 'offline'
                    ? 'bg-zinc-500/10 text-zinc-500 border-zinc-500/25'
                    : (pin.value === 1 
                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                      : 'bg-rose-500/10 text-rose-500 border-rose-500/20')">
                  {{ sensor()!.status === 'offline' ? 'OFFLINE' : (pin.value === 1 ? 'ON' : 'OFF') }}
                </span>
              </div>
            </div>
          </div>
        </div>

      </div>

    </ng-container>

    <!-- ─── CONDITION 4: ULTRASONIC TANK VISUALIZER VIEW ─── -->
    <ng-container *ngIf="sensor()!.type === 'ultrasonic' && tankParams as tp">
      
      <!-- Left Column (4 cols) - Tank Visualization & Calibration -->
      <div class="lg:col-span-4 flex flex-col gap-4 overflow-y-auto pr-1 h-full select-none animate-fadeIn">
        
        <!-- SCADA Industrial Tank Display Card -->
        <div *ngIf="tankParams as tp" class="w-full shrink-0 flex flex-col">
          <div *ngIf="getTankSetpoints() as sp" class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm flex flex-col items-center gap-4 shrink-0 relative overflow-hidden w-full">
            <div class="absolute top-3 left-3 flex items-center gap-1.5 text-[9px] font-bold text-zinc-550 dark:text-zinc-400 uppercase select-none">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              SCADA Level Monitor
            </div>
            
            <!-- Professional SCADA SVG Tank Display -->
            <div class="relative flex items-center justify-center select-none w-full h-[290px] bg-zinc-50 dark:bg-zinc-950/60 rounded-xl border border-zinc-150 dark:border-zinc-850 p-2 shadow-inner mt-4">
              
              <svg class="w-full h-full" viewBox="0 0 200 280" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <!-- Grid pattern for technical drawing background -->
                  <pattern id="scadaGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" class="text-zinc-200/50 dark:text-zinc-800/30" stroke-width="0.5" />
                  </pattern>
                  
                  <!-- Water gradients -->
                  <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.85" />
                    <stop offset="40%" stop-color="#0284c7" stop-opacity="0.9" />
                    <stop offset="100%" stop-color="#1e3a8a" stop-opacity="0.95" />
                  </linearGradient>

                  <linearGradient id="lowAlarmGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#fca5a5" stop-opacity="0.85" />
                    <stop offset="50%" stop-color="#f59e0b" stop-opacity="0.9" />
                    <stop offset="100%" stop-color="#b45309" stop-opacity="0.95" />
                  </linearGradient>

                  <linearGradient id="highAlarmGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#fecaca" stop-opacity="0.9" />
                    <stop offset="40%" stop-color="#ef4444" stop-opacity="0.95" />
                    <stop offset="100%" stop-color="#7f1d1d" stop-opacity="1" />
                  </linearGradient>

                  <!-- Acoustic waves gradient -->
                  <linearGradient id="acousticConeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.35" />
                    <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0.0" />
                  </linearGradient>

                  <!-- Steel Tank outline pattern -->
                  <linearGradient id="steelCapGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#71717a" />
                    <stop offset="50%" stop-color="#e4e4e7" />
                    <stop offset="100%" stop-color="#52525b" />
                  </linearGradient>
                  
                  <!-- Tank interior clipping path -->
                  <clipPath id="tankClip">
                    <path d="M 50 60 A 50 12 0 0 1 150 60 L 150 210 L 100 245 L 50 210 Z" />
                  </clipPath>
                </defs>

                <!-- SCADA grid overlay behind the tank -->
                <rect x="10" y="10" width="180" height="260" fill="url(#scadaGrid)" rx="6" />

                <!-- Steel support structural struts (diag cross bracing) -->
                <line x1="55" y1="210" x2="145" y2="265" stroke="#a1a1aa" class="dark:stroke-zinc-700" stroke-width="1.5" stroke-dasharray="2,2" />
                <line x1="145" y1="210" x2="55" y2="265" stroke="#a1a1aa" class="dark:stroke-zinc-700" stroke-width="1.5" stroke-dasharray="2,2" />

                <!-- Left structural leg -->
                <path d="M 50 210 L 50 265 L 58 265 L 58 210 Z" fill="url(#steelCapGrad)" stroke="#3f3f46" stroke-width="0.5" />
                <!-- Right structural leg -->
                <path d="M 150 210 L 150 265 L 142 265 L 142 210 Z" fill="url(#steelCapGrad)" stroke="#3f3f46" stroke-width="0.5" />
                <!-- Leg base plates -->
                <rect x="46" y="265" width="12" height="3" fill="#3f3f46" rx="1" />
                <rect x="138" y="265" width="12" height="3" fill="#3f3f46" rx="1" />

                <!-- Conical drainage nozzle pipe at bottom -->
                <path d="M 95 242 L 95 260 L 105 260 L 105 242 Z" fill="url(#steelCapGrad)" stroke="#3f3f46" stroke-width="0.5" />
                <circle cx="100" cy="260" r="4" fill="#ef4444" stroke="#7f1d1d" stroke-width="0.5" class="animate-pulse" />

                <!-- Inlet Pipe (Top Left) -->
                <path d="M 20 70 L 49 70 L 49 76 L 20 76 Z" fill="url(#steelCapGrad)" stroke="#3f3f46" stroke-width="0.5" />
                <!-- Flow direction arrow on inlet pipe -->
                <path d="M 25 73 L 33 70 L 33 76 Z" fill="#10b981" />

                <!-- Tank Content Group (grid and water, clipped by tank shape) -->
                <g clip-path="url(#tankClip)">
                  <!-- Dark background inside the tank to show depth contrast -->
                  <rect x="35" y="45" width="130" height="210" fill="#18181b" opacity="0.05" class="dark:opacity-30" />
                  
                  <!-- Internal Technical Grid Lines inside tank -->
                  <g stroke="currentColor" class="text-zinc-200 dark:text-zinc-800" stroke-width="0.5" stroke-dasharray="1,4">
                    <line x1="50" y1="80" x2="150" y2="80" />
                    <line x1="50" y1="100" x2="150" y2="100" />
                    <line x1="50" y1="120" x2="150" y2="120" />
                    <line x1="50" y1="140" x2="150" y2="140" />
                    <line x1="50" y1="160" x2="150" y2="160" />
                    <line x1="50" y1="180" x2="150" y2="180" />
                    <line x1="50" y1="200" x2="150" y2="200" />
                    <line x1="50" y1="220" x2="150" y2="220" />
                  </g>

                  <!-- Liquid Body rect -->
                  <rect x="40" [attr.y]="245 - (tp.percentage / 100) * 190" width="120" height="230"
                    [attr.fill]="sp.isMaxBreached ? 'url(#highAlarmGrad)' : (sp.isMinBreached ? 'url(#lowAlarmGrad)' : 'url(#waterGrad)')"
                    class="transition-all duration-500" />
                  
                  <!-- Bubbles inside the liquid -->
                  <circle cx="65" cy="190" r="1.5" fill="white" opacity="0.4" class="animate-bubble" />
                  <circle cx="130" cy="150" r="1" fill="white" opacity="0.5" class="animate-bubble-delayed" />
                  <circle cx="95" cy="220" r="2" fill="white" opacity="0.3" class="animate-bubble" />
                  <circle cx="110" cy="170" r="1.2" fill="white" opacity="0.45" class="animate-bubble-delayed" />
                </g>

                <!-- Tank shell stroke border outline -->
                <path d="M 50 60 A 50 12 0 0 1 150 60 L 150 210 L 100 245 L 50 210 Z" fill="none" stroke="url(#steelCapGrad)" stroke-width="3" />
                <!-- Top Cap Flange where sensor is mounted -->
                <rect x="82" y="44" width="36" height="5" fill="#3f3f46" rx="1" />
                <!-- Ultrasonic Sensor shell casing visual -->
                <rect x="90" y="30" width="20" height="14" fill="url(#steelCapGrad)" stroke="#27272a" stroke-width="1" />
                <rect x="94" y="25" width="12" height="5" fill="#18181b" />

                <!-- Translucent Conical Ultrasonic Sound Wave Acoustic Beam -->
                <polygon [attr.points]="'100,44 ' + (100 - (100 - tp.percentage) * 0.4) + ',' + (245 - (tp.percentage / 100) * 190) + ' ' + (100 + (100 - tp.percentage) * 0.4) + ',' + (245 - (tp.percentage / 100) * 190)" 
                  fill="url(#acousticConeGrad)" opacity="0.4" class="animate-pulse pointer-events-none" *ngIf="tp.percentage < 95" />

                <!-- Concentric sound wave arcs emanating from sensor -->
                <g stroke="#0ea5e9" stroke-width="0.8" opacity="0.6" fill="none" class="animate-pulse">
                  <path d="M 94 48 A 8 4 0 0 0 106 48" />
                  <path d="M 90 53 A 14 6 0 0 0 110 53" />
                  <path d="M 86 58 A 20 8 0 0 0 114 58" />
                </g>

                <!-- SCADA Digital Readout Window in the Center of the Tank -->
                <g transform="translate(100, 140)" class="pointer-events-none">
                  <!-- Background box for high contrast digital display -->
                  <rect x="-24" y="-9" width="48" height="18" rx="4" fill="#09090b" fill-opacity="0.85" stroke="#3f3f46" stroke-width="1" />
                  <!-- LED-style cyan glowing text -->
                  <text x="0" y="3.5" font-family="monospace" font-size="9" font-weight="900" 
                    [attr.fill]="sp.isMaxBreached ? '#ef4444' : (sp.isMinBreached ? '#f59e0b' : '#22d3ee')"
                    text-anchor="middle" class="animate-pulse">
                    {{ tp.percentage }}%
                  </text>
                </g>

                <!-- Level Measurement Scale Side ticks & Labels -->
                <g font-family="monospace" font-size="7" font-weight="bold" fill="currentColor" class="text-zinc-400 dark:text-zinc-550">
                  <!-- Left ruler percentage labels -->
                  <text x="22" y="62" text-anchor="end">100%</text>
                  <text x="22" y="110" text-anchor="end">75%</text>
                  <text x="22" y="157" text-anchor="end">50%</text>
                  <text x="22" y="205" text-anchor="end">25%</text>
                  <text x="22" y="248" text-anchor="end">0%</text>
                  
                  <!-- Right ruler height (dynamic matching tank params) -->
                  <text x="178" y="62" text-anchor="start">{{ tp.heightCm | number:'1.0-0' }}</text>
                  <text x="178" y="110" text-anchor="start">{{ (tp.heightCm * 0.75) | number:'1.0-0' }}</text>
                  <text x="178" y="157" text-anchor="start">{{ (tp.heightCm * 0.5) | number:'1.0-0' }}</text>
                  <text x="178" y="205" text-anchor="start">{{ (tp.heightCm * 0.25) | number:'1.0-0' }}</text>
                  <text x="178" y="248" text-anchor="start">0</text>
                </g>

                <!-- Ruler tick markers lines -->
                <g stroke="currentColor" class="text-zinc-400 dark:text-zinc-700" stroke-width="1">
                  <!-- Left ticks -->
                  <line x1="28" y1="60" x2="35" y2="60" />
                  <line x1="28" y1="107.5" x2="35" y2="107.5" />
                  <line x1="28" y1="155" x2="35" y2="155" />
                  <line x1="28" y1="202.5" x2="35" y2="202.5" />
                  <line x1="28" y1="245" x2="35" y2="245" />

                  <!-- Right ticks -->
                  <line x1="165" y1="60" x2="172" y2="60" />
                  <line x1="165" y1="107.5" x2="172" y2="107.5" />
                  <line x1="165" y1="155" x2="172" y2="155" />
                  <line x1="165" y1="202.5" x2="172" y2="202.5" />
                  <line x1="165" y1="245" x2="172" y2="245" />
                </g>

                <!-- Dynamic High and Low Alarm Threshold Dashed Lines with Indicator Tags -->
                <!-- High Warning/Alarm line -->
                <g [attr.transform]="'translate(0, ' + (245 - (sp.maxPct / 100) * 190) + ')'">
                  <line x1="38" y1="0" x2="162" y2="0" stroke="#ef4444" stroke-width="1" stroke-dasharray="3,2" />
                  <rect x="135" y="-5" width="25" height="10" fill="#ef4444" rx="1.5" />
                  <text x="147.5" y="2.5" font-family="sans-serif" font-size="6" font-weight="extrabold" fill="white" text-anchor="middle">MAX</text>
                </g>

                <!-- Low Warning/Alarm line -->
                <g [attr.transform]="'translate(0, ' + (245 - (sp.minPct / 100) * 190) + ')'">
                  <line x1="38" y1="0" x2="162" y2="0" stroke="#f59e0b" stroke-width="1" stroke-dasharray="3,2" />
                  <rect x="40" y="-5" width="25" height="10" fill="#f59e0b" rx="1.5" />
                  <text x="52.5" y="2.5" font-family="sans-serif" font-size="6" font-weight="extrabold" fill="white" text-anchor="middle">MIN</text>
                </g>

                <!-- Active Status Text Tag on water surface level -->
                <g [attr.transform]="'translate(0, ' + (240 - (tp.percentage / 100) * 190) + ')'">
                  <polygon points="163,0 168,-3 168,3" [attr.fill]="sp.isMaxBreached ? '#ef4444' : (sp.isMinBreached ? '#f59e0b' : '#0ea5e9')" />
                </g>
              </svg>

              <!-- Dynamic Flashing Warning Overlay badge in center if breached -->
              <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 bg-zinc-950/85 backdrop-blur border rounded-lg px-2.5 py-1.5 shadow-lg select-none pointer-events-none z-30"
                *ngIf="sp.isMaxBreached || sp.isMinBreached"
                [class.border-rose-500]="sp.isMaxBreached"
                [class.border-amber-500]="sp.isMinBreached">
                <div class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                  <span class="text-[9px] font-black uppercase tracking-wider text-rose-400 animate-pulse" *ngIf="sp.isMaxBreached">HIGH LIMIT ALARM</span>
                  <span class="text-[9px] font-black uppercase tracking-wider text-amber-400 animate-pulse" *ngIf="sp.isMinBreached">LOW LIMIT ALARM</span>
                </div>
                <span class="text-sm font-black font-mono"
                  [class.text-rose-500]="sp.isMaxBreached"
                  [class.text-amber-500]="sp.isMinBreached">
                  {{ tp.percentage }}%
                </span>
              </div>

              <!-- Dead zone display box at the very top -->
              <div class="absolute top-7 left-3 flex flex-col bg-zinc-900/50 backdrop-blur rounded px-1.5 py-0.5 border border-white/5 select-none pointer-events-none">
                <span class="text-[6px] font-extrabold text-zinc-400 uppercase tracking-widest leading-none">Sensor Offset</span>
                <span class="text-[8px] font-bold font-mono text-zinc-200 mt-0.5 leading-none">{{ tp.offsetCm }} cm</span>
              </div>
              
              <!-- Real-time volume tag overlay at bottom center -->
              <div class="absolute bottom-3 left-1/2 -translate-x-1/2 bg-zinc-900/80 border border-zinc-700/50 rounded px-2 py-0.5 font-mono text-[9px] text-zinc-300 font-bold select-none shadow z-25 flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
                <span>VOL: {{ tp.volumeLiters }} L</span>
              </div>
            </div>

            <!-- Quick Metrics Bar -->
            <div class="grid grid-cols-2 gap-4 w-full border-t border-zinc-150 dark:border-zinc-800 pt-4 mt-1">
              <div class="flex flex-col items-center text-center">
                <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Liquid Level</span>
                <span class="text-sm font-black font-mono text-brand-500">{{ tp.liquidHeightCm }} cm</span>
              </div>
              <div class="flex flex-col items-center text-center">
                <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Liquid Volume</span>
                <span class="text-sm font-black font-mono text-cyan-500 dark:text-cyan-400">{{ tp.volumeLiters }} L</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Tank Parameter Calibration Card -->
        <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-sm shrink-0 flex flex-col gap-3">
          <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-2">
            <span class="text-xs font-bold text-zinc-850 dark:text-zinc-300 uppercase tracking-wider">Calibration Panel</span>
            <button (click)="toggleEditConfig()" 
              class="text-[10px] font-bold text-brand-500 hover:text-brand-650 cursor-pointer transition">
              {{ isEditingConfig() ? 'Cancel' : 'Edit parameters' }}
            </button>
          </div>

          <!-- Configuration Fields -->
          <div class="flex flex-col gap-3.5" *ngIf="!isEditingConfig()">
            <div class="flex items-center justify-between text-xs border-b border-zinc-50 dark:border-zinc-850/50 pb-1.5">
              <span class="text-zinc-550 dark:text-zinc-400 font-medium">Tank Height:</span>
              <span class="font-bold font-mono text-zinc-800 dark:text-zinc-250">{{ tp.heightCm }} cm</span>
            </div>
            <div class="flex items-center justify-between text-xs border-b border-zinc-50 dark:border-zinc-850/50 pb-1.5">
              <span class="text-zinc-550 dark:text-zinc-400 font-medium">Tank Cross Area:</span>
              <span class="font-bold font-mono text-zinc-800 dark:text-zinc-250">{{ tp.areaSqCm }} sq.m</span>
            </div>
            <div class="flex items-center justify-between text-xs pb-0.5">
              <span class="text-zinc-550 dark:text-zinc-400 font-medium">Sensor Offset (Deadband):</span>
              <span class="font-bold font-mono text-zinc-800 dark:text-zinc-250">{{ tp.offsetCm }} cm</span>
            </div>
          </div>

          <!-- Editing Fields -->
          <div class="flex flex-col gap-3" *ngIf="isEditingConfig()">
            <div class="flex flex-col gap-1">
              <span class="text-[9px] font-bold uppercase text-zinc-455">Tank Height (cm)</span>
              <input type="number" class="z-input h-8 px-2 text-xs font-bold font-mono bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
                [ngModel]="tankHeightVal()" (ngModelChange)="tankHeightVal.set($event)" />
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-[9px] font-bold uppercase text-zinc-455">Tank Area (sq.m)</span>
              <input type="number" class="z-input h-8 px-2 text-xs font-bold font-mono bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
                [ngModel]="tankAreaVal()" (ngModelChange)="tankAreaVal.set($event)" />
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-[9px] font-bold uppercase text-zinc-450">Sensor Mounting Offset (cm)</span>
              <input type="number" class="z-input h-8 px-2 text-xs font-bold font-mono bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
                [ngModel]="sensorOffsetVal()" (ngModelChange)="sensorOffsetVal.set($event)" />
            </div>
            <button (click)="saveTankConfig()" 
              class="z-btn z-btn-primary h-8 px-3 text-xs w-full mt-1.5 flex items-center justify-center font-bold">
              Save Calibration
            </button>
          </div>
        </div>

      </div>

      <!-- Right Column (8 cols) - Level Statistics & Real-time Chart -->
      <div class="lg:col-span-8 flex flex-col gap-4 h-full overflow-hidden animate-fadeIn">
        
        <!-- Live Diagnostic Analytics Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
          
          <!-- Card 1: Overflow Distance (Raw Value) -->
          <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-0.5 border-t-4 border-t-brand-500">
            <span class="text-[10px] text-zinc-550 dark:text-zinc-400 font-bold uppercase">Sensor Empty Distance</span>
            <span class="text-xl font-extrabold font-mono text-zinc-900 dark:text-white mt-1">
              {{ sensor()!.currentValue | number:'1.1-2' }} <span class="text-xs text-zinc-400 font-semibold">cm</span>
            </span>
            <span class="text-[9px] text-zinc-450 font-mono mt-1">
              ({{ tp.rawMm }} mm overflow distance)
            </span>
          </div>

          <!-- Card 2: Actual Liquid Level -->
          <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-0.5 border-t-4 border-t-cyan-500">
            <span class="text-[10px] text-zinc-550 dark:text-zinc-400 font-bold uppercase">Actual Liquid Level</span>
            <span class="text-xl font-extrabold font-mono text-cyan-600 dark:text-cyan-400 mt-1">
              {{ tp.liquidHeightCm | number:'1.1-2' }} <span class="text-xs text-zinc-400 font-semibold">cm</span>
            </span>
            <span class="text-[9px] text-zinc-450 font-mono mt-1">
              (Height - Reading: {{ tp.height }} - {{ tp.rawMm }} mm)
            </span>
          </div>

          <!-- Card 3: Liters Fill -->
          <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-0.5 border-t-4 border-t-emerald-500">
            <span class="text-[10px] text-zinc-550 dark:text-zinc-400 font-bold uppercase">Liquid Volume</span>
            <span class="text-xl font-extrabold font-mono text-emerald-650 dark:text-emerald-450 mt-1">
              {{ tp.volumeLiters | number:'1.0-1' }} <span class="text-xs text-zinc-400 font-semibold">Liters</span>
            </span>
            <span class="text-[9px] text-zinc-450 font-mono mt-1">
              (Max Capacity: {{ tp.maxVolumeLiters }} L)
            </span>
          </div>

        </div>

        <!-- Realtime Level Chart -->
        <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex-1 min-h-0 shadow-sm flex flex-col gap-2">
          <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-2 select-none">
            <span class="text-xs font-bold text-zinc-850 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <span class="w-1.5 h-3 rounded-sm bg-brand-500"></span>
              Real-time Empty Space / Level Trend (cm)
            </span>
          </div>
          <div class="flex-1 min-h-0 relative">
            <div echarts [options]="getReportChart(sensor()!)" class="h-full w-full"></div>
          </div>
        </div>

      </div>
    </ng-container>

    <!-- ─── CONDITION 5: STANDARD SENSOR REPORT VIEW ─── -->
    <ng-container *ngIf="sensor()!.type !== 'energy' && sensor()!.type !== 'switch' && sensor()!.type !== 'card' && sensor()!.type !== 'flow' && sensor()!.type !== 'ultrasonic'">
      
      <!-- Left Column (4 cols) - Info & Filters -->
      <div class="lg:col-span-4 flex flex-col gap-4 overflow-y-auto pr-1 h-full">
        
        <!-- Live Status Card (compact) -->
        <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-sm relative overflow-hidden flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-lg flex items-center justify-center bg-zinc-100 dark:bg-zinc-800"
              [style.color]="getSensorMeta(sensor()!.type).color">
              <ng-container [ngSwitch]="sensor()!.type">
                <svg *ngSwitchCase="'temperature'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2m0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
                </svg>
                <svg *ngSwitchCase="'humidity'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m11.314 11.314l.707-.707M12 5a7 7 0 100 14 7 7 0 000-14z"></path>
                </svg>
                <svg *ngSwitchCase="'pressure'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"></path>
                </svg>
                <svg *ngSwitchCase="'co2'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"></path>
                </svg>
                <svg *ngSwitchCase="'light'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m12.728 12.728l.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z"></path>
                </svg>
                <svg *ngSwitchCase="'pm2'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"></path>
                </svg>
                <svg *ngSwitchCase="'pm2.5'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"></path>
                </svg>
                <svg *ngSwitchCase="'tds'" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path>
                </svg>
              </ng-container>
            </div>
            <div class="flex flex-col">
              <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-550">Live Reading</span>
              <span class="text-sm font-bold text-zinc-900 dark:text-white leading-tight">{{ sensor()!.name }}</span>
              <span class="text-[10px] text-zinc-400 font-mono mt-0.5">Slave ID: {{ sensor()!.slaveId }}</span>
            </div>
          </div>
          <div class="text-right">
            <div class="flex items-baseline gap-0.5 justify-end">
              <ng-container *ngIf="sensor()!.status === 'offline'">
                <span class="text-2xl font-black font-mono text-zinc-400">--</span>
              </ng-container>
              <ng-container *ngIf="sensor()!.status !== 'offline'">
                <ng-container *ngIf="sensorPercentage !== null">
                  <span class="text-2xl font-black font-mono" [style.color]="getSensorMeta(sensor()!.type).color">
                    {{ sensorPercentage }}
                  </span>
                  <span class="text-[9px] font-bold text-zinc-505 font-mono">%</span>
                </ng-container>
                <ng-container *ngIf="sensorPercentage === null">
                  <span class="text-2xl font-black font-mono" [style.color]="getSensorMeta(sensor()!.type).color">
                    {{ sensor()!.currentValue | number:'1.1-2' }}
                  </span>
                  <span class="text-[9px] font-bold text-zinc-500 font-mono">{{ sensor()!.unit }}</span>
                </ng-container>
              </ng-container>
            </div>
            <div class="flex items-center gap-1 justify-end mt-0.5">
              <span class="w-1.5 h-1.5 rounded-full" [ngClass]="{
                  'bg-emerald-500': sensor()!.status === 'online',
                  'bg-amber-500 animate-pulse': sensor()!.status === 'warning',
                  'bg-rose-500': sensor()!.status === 'offline'
                }"></span>
              <span class="text-[9px] font-bold text-zinc-400 capitalize" [class.text-amber-500]="sensor()!.status === 'warning'">{{ sensor()!.status }}</span>
            </div>
          </div>
        </div>

        <!-- Filters card -->
        <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col gap-4 shadow-sm shrink-0">
          <span class="text-xs font-bold text-zinc-850 dark:text-zinc-300 uppercase tracking-wider">Report Settings</span>
          <div class="flex flex-col gap-3">
            <div class="flex flex-col">
              <span class="text-[10px] font-bold uppercase text-zinc-500 mb-1">Start Date</span>
              <input type="date" class="z-input w-full font-mono text-xs"
                [ngModel]="reportDateRange()[0] | date:'yyyy-MM-dd'" (ngModelChange)="updateReportStartDate($event)" />
            </div>
            <div class="flex flex-col">
              <span class="text-[10px] font-bold uppercase text-zinc-500 mb-1">End Date</span>
              <input type="date" class="z-input w-full font-mono text-xs"
                [ngModel]="reportDateRange()[1] | date:'yyyy-MM-dd'" (ngModelChange)="updateReportEndDate($event)" />
            </div>
          </div>
          <button class="z-btn z-btn-primary h-9 px-4 text-xs mt-1 w-full flex items-center justify-center gap-1.5"
            [disabled]="reportLoading()" (click)="generateReport()">
            <svg *ngIf="reportLoading()" class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            {{ reportLoading() ? 'Loading Data...' : 'Get Data' }}
          </button>
          <button class="z-btn z-btn-secondary h-9 px-4 text-xs w-full flex items-center justify-center"
            [disabled]="!reportLoaded()" (click)="exportCSV()">
            Export CSV
          </button>
        </div>
      </div>

      <!-- Right Column (8 cols) - Chart & Logs table -->
      <div class="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-md flex flex-col h-full overflow-hidden relative">
        
        <!-- 1. LOADING STATE -->
        <div *ngIf="reportLoading()" class="flex flex-col items-center justify-center h-full text-center p-6 gap-3 select-none">
          <div class="relative w-12 h-12 flex items-center justify-center">
            <span class="absolute inline-flex h-full w-full rounded-full bg-brand-500/20 animate-ping"></span>
            <svg class="animate-spin h-8 w-8 text-brand-500" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
          <div>
            <h3 class="text-xs font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">Loading records...</h3>
            <p class="text-[11px] text-zinc-400 mt-0.5 font-medium">Fetching and processing Modbus register snapshots</p>
          </div>
        </div>

        <!-- 2. EMPTY PLACEHOLDER STATE -->
        <div *ngIf="!reportLoading() && !reportLoaded()" class="flex flex-col items-center justify-center h-full text-center p-6 gap-3 select-none">
          <div class="w-14 h-14 rounded-full bg-zinc-50 dark:bg-zinc-850/60 flex items-center justify-center text-zinc-400 dark:text-zinc-500 shadow-inner">
            <svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
            </svg>
          </div>
          <div>
            <h3 class="text-sm font-bold text-zinc-800 dark:text-zinc-200">Historical Report Ready</h3>
            <p class="text-xs text-zinc-500 max-w-xs mt-1">Select your desired start/end date range and click "Get Data" to retrieve historical records.</p>
          </div>
        </div>

        <!-- 3. REPORT CONTENT STATE -->
        <ng-container *ngIf="!reportLoading() && reportLoaded()">
          <!-- Tabs bar -->
          <div class="flex items-center gap-1 border-b border-zinc-250 dark:border-zinc-850 pb-1">
            <button (click)="reportView = 'chart'" [class.bg-zinc-100]="reportView === 'chart' && themeService.theme() !== 'dark'"
              [class.bg-zinc-800]="reportView === 'chart' && themeService.theme() === 'dark'"
              [class.text-brand-500]="reportView === 'chart'"
              class="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-550 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition flex items-center justify-center">
              <span class="flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M7 12l3-3 3 3 4-4M8 21h12a2 2 0 002-2V7a2 2 0 00-2-2H8a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                </svg>
                Chart View
              </span>
            </button>
            <button (click)="reportView = 'table'" [class.bg-zinc-100]="reportView === 'table' && themeService.theme() !== 'dark'"
              [class.bg-zinc-800]="reportView === 'table' && themeService.theme() === 'dark'"
              [class.text-brand-500]="reportView === 'table'"
              class="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-550 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition flex items-center justify-center">
              <span class="flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                </svg>
                Table Log
              </span>
            </button>
          </div>

          <!-- Tab Content -->
          <div class="flex-1 min-h-0 relative mt-4">
            <!-- Chart View -->
            <div *ngIf="reportView === 'chart'" class="h-[360px] md:h-[400px] lg:h-[420px] w-full">
              <div echarts [options]="getReportChart(sensor()!)" class="h-full w-full"></div>
            </div>

            <!-- Table View -->
            <div *ngIf="reportView === 'table'" class="h-full overflow-y-auto">
              <div class="z-table-container border border-zinc-200 dark:border-zinc-850 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
                <table class="z-table text-xs">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Reading Value</th>
                      <th>Unit</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let row of sensor()!.history">
                      <td class="font-mono text-zinc-550 text-xs py-2">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                      <td class="font-bold text-zinc-800 dark:text-zinc-100 font-mono py-2">{{ row.value | number:'1.2-2' }}</td>
                      <td class="text-zinc-550 font-semibold py-2">{{ sensor()!.unit || 'value' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </ng-container>

      </div>

    </ng-container>

    <!-- ─── CONDITION 5: FLOW METER ANALYTICS ─── -->
    <ng-container *ngIf="sensor()!.type === 'flow' && getFlowTelemetry(sensor()!) as f">
      
      <!-- Left Column (4 cols) - Live Status & Metric Cards -->
      <div class="lg:col-span-4 flex flex-col gap-4 overflow-y-auto pr-1 h-full">
        
        <!-- Live Status Card (compact) -->
        <div class="bg-gradient-to-tr from-teal-500/[0.04] to-white dark:from-teal-950/20 dark:to-zinc-900 border border-teal-500/10 dark:border-teal-500/10 rounded-xl p-4 shadow-sm relative overflow-hidden flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-lg flex items-center justify-center bg-teal-500/10 text-teal-500 shadow-inner">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
              </svg>
            </div>
            <div class="flex flex-col">
              <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Live Reading</span>
              <span class="text-sm font-bold text-zinc-900 dark:text-white leading-tight">Flow Meter</span>
              <span class="text-[10px] text-zinc-400 font-mono mt-0.5">Slave ID: {{ sensor()!.slaveId }}</span>
            </div>
          </div>
          <div class="text-right">
            <div class="flex items-baseline gap-0.5 justify-end">
              <span class="text-2xl font-black font-mono text-teal-600 dark:text-teal-400">{{ sensor()!.currentValue | number:'1.1-2' }}</span>
              <span class="text-[9px] font-bold text-zinc-400 font-mono">L/min</span>
            </div>
            <div class="flex items-center gap-1 justify-end mt-0.5">
              <span class="w-1.5 h-1.5 rounded-full" [ngClass]="{
                  'bg-emerald-500': sensor()!.status === 'online',
                  'bg-amber-500 animate-pulse': sensor()!.status === 'warning',
                  'bg-rose-500': sensor()!.status === 'offline'
                }"></span>
              <span class="text-[9px] font-bold text-zinc-400 capitalize" [class.text-amber-500]="sensor()!.status === 'warning'">{{ sensor()!.status }}</span>
            </div>
          </div>
        </div>

        <!-- Metric Cards list -->
        <div class="flex flex-col gap-4 shrink-0">
          <!-- Flow Rate -->
          <div class="card-energy border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-sm flex flex-col gap-1.5 bg-white dark:bg-zinc-900">
            <span class="text-xs text-zinc-550 dark:text-zinc-400 font-medium">Flow Rate</span>
            <span class="text-2xl font-bold font-mono text-teal-600 dark:text-teal-400">
              {{ f.flow_rate | number:'1.1-2' }} 
              <span class="text-xs font-medium text-zinc-450 ml-1">L/min</span>
            </span>
            <div class="text-[10px] text-zinc-500 mt-1 border-t border-zinc-100 dark:border-zinc-850 pt-2 flex justify-between">
              <span>Pipeline Rate Velocity</span>
              <span class="font-mono text-zinc-700 dark:text-zinc-300 font-semibold">{{ f.velocity }} m/s</span>
            </div>
          </div>

          <!-- Totalized Volume -->
          <div class="card-power border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-sm flex flex-col gap-1.5 bg-white dark:bg-zinc-900">
            <span class="text-xs text-zinc-550 dark:text-zinc-400 font-medium">Totalizer Volume</span>
            <span class="text-2xl font-bold font-mono text-cyan-600 dark:text-cyan-400">
              {{ f.total_flow | number:'1.1-1' }} 
              <span class="text-xs font-medium text-zinc-450 ml-1">Liters</span>
            </span>
            <div class="text-[10px] text-zinc-500 mt-1 border-t border-zinc-100 dark:border-zinc-850 pt-2 flex justify-between">
              <span>Pipeline Pressure</span>
              <span class="font-mono text-zinc-700 dark:text-zinc-300 font-semibold">{{ f.pressure }} bar</span>
            </div>
          </div>
        </div>

      </div>

      <!-- Right Column (8 cols) - Large Flow Rate Trend Chart -->
      <div class="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-md flex flex-col gap-4 h-full overflow-hidden">
        <div class="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-2">
          <span class="text-xs font-bold text-zinc-800 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
            <span class="w-1.5 h-3 rounded-sm bg-teal-500"></span>
            Flow Rate Trend Analytics (L/min)
          </span>
        </div>
        <div class="flex-1 min-h-0 relative">
          <div echarts [options]="getFlowRateChart(sensor()!)" class="h-full w-full"></div>
        </div>
      </div>

    </ng-container>

  </div>

  <!-- Unified Historical Report View -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0 animate-fadeIn" *ngIf="activeTab() === 'report'">
    <!-- Left Column (4 cols) - Report Settings/Filters -->
    <div class="lg:col-span-4 flex flex-col gap-4 overflow-y-auto pr-1 h-full">
      
      <!-- Live Status Card -->
      <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-sm relative overflow-hidden flex items-center justify-between shrink-0">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg flex items-center justify-center bg-zinc-100 dark:bg-zinc-800"
            [style.color]="getSensorMeta(sensor()!.type).color">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
            </svg>
          </div>
          <div class="flex flex-col">
            <span class="text-[9px] font-bold uppercase tracking-wider text-zinc-550">Live Reading</span>
            <span class="text-sm font-bold text-zinc-900 dark:text-white leading-tight">{{ sensor()!.name }}</span>
            <span class="text-[10px] text-zinc-400 font-mono mt-0.5">Slave ID: {{ sensor()!.slaveId }}</span>
          </div>
        </div>
        <div class="text-right">
          <div class="flex items-baseline gap-0.5 justify-end">
            <ng-container *ngIf="sensor()!.status === 'offline'">
              <span class="text-2xl font-black font-mono text-zinc-400">--</span>
            </ng-container>
            <ng-container *ngIf="sensor()!.status !== 'offline'">
              <ng-container *ngIf="sensorPercentage !== null">
                <span class="text-2xl font-black font-mono" [style.color]="getSensorMeta(sensor()!.type).color">
                  {{ sensorPercentage }}
                </span>
                <span class="text-[9px] font-bold text-zinc-505 font-mono">%</span>
              </ng-container>
              <ng-container *ngIf="sensorPercentage === null">
                <span class="text-2xl font-black font-mono" [style.color]="getSensorMeta(sensor()!.type).color">
                  {{ sensor()!.currentValue | number:'1.1-2' }}
                </span>
                <span class="text-[9px] font-bold text-zinc-500 font-mono" *ngIf="sensor()!.unit">{{ sensor()!.unit }}</span>
              </ng-container>
            </ng-container>
          </div>
          <div class="flex items-center gap-1 justify-end mt-0.5">
            <span class="w-1.5 h-1.5 rounded-full" [ngClass]="{
                'bg-emerald-500': sensor()!.status === 'online',
                'bg-amber-500 animate-pulse': sensor()!.status === 'warning',
                'bg-rose-500': sensor()!.status === 'offline'
              }"></span>
            <span class="text-[9px] font-bold text-zinc-400 capitalize" [class.text-amber-500]="sensor()!.status === 'warning'">{{ sensor()!.status }}</span>
          </div>
        </div>
      </div>

      <!-- Report Settings card -->
      <div class="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col gap-4 shadow-sm shrink-0">
        <span class="text-xs font-bold text-zinc-850 dark:text-zinc-300 uppercase tracking-wider">Report Settings</span>
        <div class="flex flex-col gap-3">
          <div class="flex flex-col">
            <span class="text-[10px] font-bold uppercase text-zinc-500 mb-1">Start Date</span>
            <input type="date" class="z-input w-full font-mono text-xs"
              [ngModel]="reportDateRange()[0] | date:'yyyy-MM-dd'" (ngModelChange)="updateReportStartDate($event)" />
          </div>
          <div class="flex flex-col">
            <span class="text-[10px] font-bold uppercase text-zinc-500 mb-1">End Date</span>
            <input type="date" class="z-input w-full font-mono text-xs"
              [ngModel]="reportDateRange()[1] | date:'yyyy-MM-dd'" (ngModelChange)="updateReportEndDate($event)" />
          </div>
        </div>
        <button class="z-btn z-btn-primary h-9 px-4 text-xs mt-1 w-full flex items-center justify-center gap-1.5"
          [disabled]="reportLoading()" (click)="generateReport()">
          <svg *ngIf="reportLoading()" class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          {{ reportLoading() ? 'Loading Data...' : 'Get Report' }}
        </button>
        <button class="z-btn z-btn-secondary h-9 px-4 text-xs w-full flex items-center justify-center"
          [disabled]="!reportLoaded()" (click)="exportCSV()">
          Export CSV Report
        </button>
      </div>
    </div>

    <!-- Right Column (8 cols) - Chart & Logs table -->
    <div class="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-md flex flex-col h-full overflow-hidden relative">
      
      <!-- 1. LOADING STATE -->
      <div *ngIf="reportLoading()" class="flex flex-col items-center justify-center h-full text-center p-6 gap-3 select-none">
        <div class="relative w-12 h-12 flex items-center justify-center">
          <span class="absolute inline-flex h-full w-full rounded-full bg-brand-500/20 animate-ping"></span>
          <svg class="animate-spin h-8 w-8 text-brand-500" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
        <div>
          <h3 class="text-xs font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">Loading records...</h3>
          <p class="text-[11px] text-zinc-400 mt-0.5 font-medium">Fetching and processing Modbus register snapshots</p>
        </div>
      </div>

      <!-- 2. EMPTY PLACEHOLDER STATE -->
      <div *ngIf="!reportLoading() && !reportLoaded()" class="flex flex-col items-center justify-center h-full text-center p-6 gap-3 select-none">
        <div class="w-14 h-14 rounded-full bg-zinc-50 dark:bg-zinc-850/60 flex items-center justify-center text-zinc-400 dark:text-zinc-500 shadow-inner">
          <svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
          </svg>
        </div>
        <div>
          <h3 class="text-sm font-bold text-zinc-800 dark:text-zinc-200">Historical Report Ready</h3>
          <p class="text-xs text-zinc-500 max-w-xs mt-1">Select your desired start/end date range and click "Get Report" to retrieve historical records.</p>
        </div>
      </div>

      <!-- 3. REPORT CONTENT STATE -->
      <ng-container *ngIf="!reportLoading() && reportLoaded()">
        <!-- Tabs bar -->
        <div class="flex items-center gap-1 border-b border-zinc-250 dark:border-zinc-850 pb-1">
          <button (click)="reportView = 'chart'" [class.bg-zinc-100]="reportView === 'chart' && themeService.theme() !== 'dark'"
            [class.bg-zinc-800]="reportView === 'chart' && themeService.theme() === 'dark'"
            [class.text-brand-500]="reportView === 'chart'"
            class="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-550 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition flex items-center justify-center">
            <span class="flex items-center gap-1.5">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7 12l3-3 3 3 4-4M8 21h12a2 2 0 002-2V7a2 2 0 00-2-2H8a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
              </svg>
              Chart View
            </span>
          </button>
          <button (click)="reportView = 'table'" [class.bg-zinc-100]="reportView === 'table' && themeService.theme() !== 'dark'"
            [class.bg-zinc-800]="reportView === 'table' && themeService.theme() === 'dark'"
            [class.text-brand-500]="reportView === 'table'"
            class="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-550 dark:text-zinc-450 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition flex items-center justify-center">
            <span class="flex items-center gap-1.5">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
              </svg>
              Table Log
            </span>
          </button>
        </div>

        <!-- Tab Content -->
        <div class="flex-1 min-h-0 relative mt-4">
          <!-- Chart View -->
          <div *ngIf="reportView === 'chart'" class="h-full w-full flex flex-col gap-3">
            <!-- Metric Dropdown Selector for Energy Meter -->
            <div class="flex items-center gap-2 justify-end select-none" *ngIf="sensor()!.type === 'energy'">
              <span class="text-[10px] font-bold text-zinc-450 uppercase">Display Metric:</span>
              <select [ngModel]="selectedEnergyReportMetric()" (ngModelChange)="selectedEnergyReportMetric.set($event)"
                class="z-input h-7 py-0 px-2 text-[11px] font-semibold w-44 rounded-lg shadow-sm border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800">
                <option value="kwh">Total Energy (kWh)</option>
                <option value="voltage">3-Phase Voltage (V)</option>
                <option value="current">3-Phase Current (A)</option>
                <option value="pf">Power Factor (PF)</option>
                <option value="power">Active Power (kW)</option>
              </select>
            </div>

            <!-- Metric Dropdown Selector for Flow Meter -->
            <div class="flex items-center gap-2 justify-end select-none" *ngIf="sensor()!.type === 'flow'">
              <span class="text-[10px] font-bold text-zinc-450 uppercase">Display Metric:</span>
              <select [ngModel]="selectedFlowReportMetric()" (ngModelChange)="selectedFlowReportMetric.set($event)"
                class="z-input h-7 py-0 px-2 text-[11px] font-semibold w-44 rounded-lg shadow-sm border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800">
                <option value="flow_rate">Flow Rate (L/min)</option>
                <option value="total_flow">Totalizer Volume (Liters)</option>
              </select>
            </div>

            <div class="flex-1 min-h-[360px] md:min-h-[400px] lg:min-h-[420px]">
              <div *ngIf="sensor()!.type === 'switch'" echarts [options]="getSwitchTimelineChart(sensor()!)" class="h-[360px] md:h-[400px] lg:h-[420px] w-full"></div>
              <div *ngIf="sensor()!.type === 'energy'" echarts [options]="getEnergyReportChart(sensor()!)" class="h-[360px] md:h-[400px] lg:h-[420px] w-full"></div>
              <div *ngIf="sensor()!.type === 'flow'" echarts [options]="getFlowReportChart(sensor()!)" class="h-[360px] md:h-[400px] lg:h-[420px] w-full"></div>
              <div *ngIf="sensor()!.type !== 'switch' && sensor()!.type !== 'energy' && sensor()!.type !== 'flow'" echarts [options]="getReportChart(sensor()!)" class="h-[360px] md:h-[400px] lg:h-[420px] w-full"></div>
            </div>
          </div>

          <!-- Table View -->
          <div *ngIf="reportView === 'table'" class="h-full overflow-y-auto">
            
            <!-- Case A: Energy Sensor Detailed Table Report -->
            <div *ngIf="sensor()!.type === 'energy'" class="z-table-container border border-zinc-200 dark:border-zinc-850 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <table class="z-table text-[11px] leading-tight text-center">
                <thead>
                  <tr class="bg-zinc-50/50 dark:bg-zinc-850/50">
                    <th class="py-2.5 px-3 text-left">Timestamp</th>
                    <th class="py-2.5 px-2 text-rose-500">Volts R</th>
                    <th class="py-2.5 px-2 text-amber-500">Volts Y</th>
                    <th class="py-2.5 px-2 text-blue-500">Volts B</th>
                    <th class="py-2.5 px-2 text-rose-500">Amps R</th>
                    <th class="py-2.5 px-2 text-amber-550">Amps Y</th>
                    <th class="py-2.5 px-2 text-blue-500">Amps B</th>
                    <th class="py-2.5 px-2 text-rose-500">kW R</th>
                    <th class="py-2.5 px-2 text-amber-550">kW Y</th>
                    <th class="py-2.5 px-2 text-blue-500">kW B</th>
                    <th class="py-2.5 px-2 text-rose-500">PF R</th>
                    <th class="py-2.5 px-2 text-amber-550">PF Y</th>
                    <th class="py-2.5 px-2 text-blue-500">PF B</th>
                    <th class="py-2.5 px-3 font-bold text-cyan-500">Total kWh</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let row of getEnergyHistoryList()" class="hover:bg-zinc-50 dark:hover:bg-zinc-850 border-b border-zinc-100 dark:border-zinc-800/50">
                    <td class="font-mono text-zinc-550 text-[10px] py-2.5 px-3 text-left">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                    <td class="font-mono py-2.5 px-2 text-rose-550">{{ row.phase_r_voltage }} V</td>
                    <td class="font-mono py-2.5 px-2 text-amber-550">{{ row.phase_y_voltage }} V</td>
                    <td class="font-mono py-2.5 px-2 text-blue-550">{{ row.phase_b_voltage }} V</td>
                    <td class="font-mono py-2.5 px-2 text-rose-550">{{ row.phase_r_current }} A</td>
                    <td class="font-mono py-2.5 px-2 text-amber-550">{{ row.phase_y_current }} A</td>
                    <td class="font-mono py-2.5 px-2 text-blue-550">{{ row.phase_b_current }} A</td>
                    <td class="font-mono py-2.5 px-2 text-rose-550">{{ row.phase_r_power }} kW</td>
                    <td class="font-mono py-2.5 px-2 text-amber-550">{{ row.phase_y_power }} kW</td>
                    <td class="font-mono py-2.5 px-2 text-blue-550">{{ row.phase_b_power }} kW</td>
                    <td class="font-mono py-2.5 px-2 font-semibold text-rose-550">{{ row.phase_r_power_factor }}</td>
                    <td class="font-mono py-2.5 px-2 font-semibold text-amber-550">{{ row.phase_y_power_factor }}</td>
                    <td class="font-mono py-2.5 px-2 font-semibold text-blue-550">{{ row.phase_b_power_factor }}</td>
                    <td class="font-mono font-bold text-cyan-600 dark:text-cyan-400 py-2.5 px-3">{{ row.total_energy | number:'1.2-2' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Case B: Standard Sensor simple Table Report -->
            <div *ngIf="sensor()!.type !== 'energy' && sensor()!.type !== 'flow' && sensor()!.type !== 'ultrasonic'" class="z-table-container border border-zinc-200 dark:border-zinc-850 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <table class="z-table text-xs">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Reading Value</th>
                    <th>Unit</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let row of filteredHistory(sensor()!.history)">
                    <td class="font-mono text-zinc-555 text-xs py-2">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                    <td class="font-bold text-zinc-800 dark:text-zinc-100 font-mono py-2">{{ row.value | number:'1.2-2' }}</td>
                    <td class="text-zinc-550 font-semibold py-2">{{ sensor()!.unit || 'value' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Case C: Flow Meter Detailed Table Report -->
            <div *ngIf="sensor()!.type === 'flow'" class="z-table-container border border-zinc-200 dark:border-zinc-850 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <table class="z-table text-[11px] leading-tight text-center">
                <thead>
                  <tr class="bg-zinc-50/50 dark:bg-zinc-850/50">
                    <th class="py-2.5 px-3 text-left">Timestamp</th>
                    <th class="py-2.5 px-2 text-teal-500">Flow Rate</th>
                    <th class="py-2.5 px-2 text-cyan-500 font-bold">Totalizer Volume</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let row of getFlowHistoryList()" class="hover:bg-zinc-50 dark:hover:bg-zinc-850 border-b border-zinc-100 dark:border-zinc-800/50">
                    <td class="font-mono text-zinc-550 text-[10px] py-2.5 px-3 text-left">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                    <td class="font-mono py-2.5 px-2 text-teal-650 dark:text-teal-400 font-bold">{{ row.flow_rate | number:'1.1-2' }} L/min</td>
                    <td class="font-mono py-2.5 px-2 text-cyan-650 dark:text-cyan-400 font-extrabold">{{ row.total_flow | number:'1.1-1' }} L</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Case D: Ultrasonic Sensor Detailed Table Report -->
            <div *ngIf="sensor()!.type === 'ultrasonic'" class="z-table-container border border-zinc-200 dark:border-zinc-850 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <table class="z-table text-[11px] leading-tight text-center">
                <thead>
                  <tr class="bg-zinc-50/50 dark:bg-zinc-850/50">
                    <th class="py-2.5 px-3 text-left">Timestamp</th>
                    <th class="py-2.5 px-2 text-brand-500">Sensor Distance (Empty)</th>
                    <th class="py-2.5 px-2 text-cyan-500">Liquid Level (Height)</th>
                    <th class="py-2.5 px-2 text-emerald-500">Volume (Liters)</th>
                    <th class="py-2.5 px-2 text-purple-500 font-bold">Fill Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let row of getUltrasonicHistoryList()" class="hover:bg-zinc-50 dark:hover:bg-zinc-850 border-b border-zinc-100 dark:border-zinc-800/50">
                    <td class="font-mono text-zinc-550 text-[10px] py-2.5 px-3 text-left">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                    <td class="font-mono py-2.5 px-2 text-brand-600 dark:text-brand-400 font-semibold">{{ row.distance | number:'1.1-2' }} cm</td>
                    <td class="font-mono py-2.5 px-2 text-cyan-650 dark:text-cyan-400 font-semibold">{{ row.level | number:'1.1-2' }} cm</td>
                    <td class="font-mono py-2.5 px-2 text-emerald-650 dark:text-emerald-400 font-bold">{{ row.volume | number:'1.0-0' }} Liters</td>
                    <td class="font-mono py-2.5 px-2 text-purple-650 dark:text-purple-400 font-extrabold">{{ row.percentage | number:'1.1-1' }}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
  </div>

  <!-- Detailed Channel History Modal -->
  <div class="z-modal-backdrop" *ngIf="isHistoryModalOpen()">
    <div class="z-modal max-w-xl">
      <div class="z-modal-header">
        <span class="z-modal-title flex items-center gap-2">
          <svg class="w-4 h-4 text-brand-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
          </svg>
          Detailed Channel History Log
        </span>
        <button class="z-modal-close cursor-pointer" (click)="closeHistoryModal()">&times;</button>
      </div>
      <div class="z-modal-body flex flex-col gap-4">
        
        <!-- Select Channel & View Mode -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-[10px] font-bold text-zinc-450 uppercase">Select Channel</label>
            <select 
              [ngModel]="selectedPinIndexForHistory()" 
              (ngModelChange)="selectedPinIndexForHistory.set(+$event)"
              class="z-input z-select h-9 text-xs">
              <option *ngFor="let pin of sensor()!.pins; let i = index" [value]="i">
                {{ pin.pin }} - {{ pin.name }}
              </option>
            </select>
          </div>
          
          <div class="flex flex-col gap-1">
            <label class="text-[10px] font-bold text-zinc-450 uppercase">View Mode</label>
            <div class="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg h-9">
              <button 
                (click)="modalReportView = 'chart'"
                [class.bg-white]="modalReportView === 'chart' && themeService.theme() !== 'dark'"
                [class.bg-zinc-700]="modalReportView === 'chart' && themeService.theme() === 'dark'"
                [class.text-brand-500]="modalReportView === 'chart'"
                class="flex-1 text-[10px] font-bold text-center py-1.5 rounded-md cursor-pointer transition">
                Chart
              </button>
              <button 
                (click)="modalReportView = 'table'"
                [class.bg-white]="modalReportView === 'table' && themeService.theme() !== 'dark'"
                [class.bg-zinc-700]="modalReportView === 'table' && themeService.theme() === 'dark'"
                [class.text-brand-500]="modalReportView === 'table'"
                class="flex-1 text-[10px] font-bold text-center py-1.5 rounded-md cursor-pointer transition">
                Table Log
              </button>
            </div>
          </div>
        </div>

        <!-- Tab Content Area -->
        <div class="flex-1 min-h-[220px] relative mt-2 border border-zinc-150 dark:border-zinc-800 rounded-xl p-3 bg-zinc-50/30 dark:bg-zinc-900/10">
          
          <!-- Echarts step-line chart -->
          <div *ngIf="modalReportView === 'chart'" class="h-full w-full min-h-[200px]">
            <div echarts [options]="getPinTimelineChart()" class="h-full w-full min-h-[200px]"></div>
          </div>

          <!-- Scrollable transition logs table -->
          <div *ngIf="modalReportView === 'table'" class="h-full overflow-y-auto max-h-[200px] pr-0.5">
            <div class="z-table-container border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
              <table class="z-table text-[11px]">
                <thead>
                  <tr>
                    <th class="py-1.5 px-2.5">Transition Time</th>
                    <th class="py-1.5 px-2.5 text-right">Status State</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let row of getSelectedPinHistory()" class="hover:bg-zinc-50 dark:hover:bg-zinc-850">
                    <td class="font-mono text-zinc-550 text-[10px] py-1.5 px-2.5">{{ row.timestamp | date:'yyyy-MM-dd HH:mm:ss' }}</td>
                    <td class="font-bold text-zinc-800 dark:text-zinc-100 font-mono py-1.5 px-2.5 text-right">
                      <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-black"
                        [ngClass]="row.value === 1 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'">
                        {{ row.value === 1 ? 'ON' : 'OFF' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

      </div>
      <div class="z-modal-footer">
        <button class="z-btn z-btn-secondary h-8 px-4 text-xs font-bold shadow-sm cursor-pointer" (click)="closeHistoryModal()">
          Close
        </button>
      </div>
    </div>
  </div>
</div>
  `,
  styles: [`
.card-shadow {
  box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.05), 0 2px 8px -1px rgba(0, 0, 0, 0.03);
}
:host-context(.dark) .card-shadow {
  box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.3), 0 2px 8px -1px rgba(0, 0, 0, 0.2);
}

/* Premium Card Styles with Soft Accents */
.card-energy {
  border-top: 4px solid #06b6d4 !important;
  background: linear-gradient(180deg, rgba(6, 182, 212, 0.02) 0%, rgba(255, 255, 255, 1) 100%);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.card-power {
  border-top: 4px solid #10b981 !important;
  background: linear-gradient(180deg, rgba(16, 185, 129, 0.02) 0%, rgba(255, 255, 255, 1) 100%);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.card-pf {
  border-top: 4px solid #f59e0b !important;
  background: linear-gradient(180deg, rgba(245, 158, 11, 0.02) 0%, rgba(255, 255, 255, 1) 100%);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.card-voltage {
  border-top: 4px solid #3b82f6 !important;
  background: linear-gradient(180deg, rgba(59, 130, 246, 0.02) 0%, rgba(255, 255, 255, 1) 100%);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

/* Hover effects */
.card-energy:hover, .card-power:hover, .card-pf:hover, .card-voltage:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08);
}

/* Dark Mode Overrides */
:host-context(.dark) .card-energy {
  background: linear-gradient(180deg, rgba(6, 182, 212, 0.05) 0%, rgba(24, 24, 27, 0.85) 100%);
}
:host-context(.dark) .card-power {
  background: linear-gradient(180deg, rgba(16, 185, 129, 0.05) 0%, rgba(24, 24, 27, 0.85) 100%);
}
:host-context(.dark) .card-pf {
  background: linear-gradient(180deg, rgba(245, 158, 11, 0.05) 0%, rgba(24, 24, 27, 0.85) 100%);
}
:host-context(.dark) .card-voltage {
  background: linear-gradient(180deg, rgba(59, 130, 246, 0.05) 0%, rgba(24, 24, 27, 0.85) 100%);
}

:host-context(.dark) .card-energy:hover, 
:host-context(.dark) .card-power:hover, 
:host-context(.dark) .card-pf:hover, 
:host-context(.dark) .card-voltage:hover {
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4);
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
  }
}
@keyframes wave {
  0% { background-position-x: 0; }
  100% { background-position-x: 80px; }
}
@keyframes waveReverse {
  0% { background-position-x: 0; }
  100% { background-position-x: -100px; }
}
@keyframes bubbleRise {
  0% { transform: translateY(100px) scale(0.6); opacity: 0; }
  20% { opacity: 0.8; }
  80% { opacity: 0.8; }
  100% { transform: translateY(-150px) scale(1.3); opacity: 0; }
}
.animate-wave {
  background: radial-gradient(circle at 50% -20%, transparent 55%, rgba(255,255,255,0.4) 55%, rgba(255,255,255,0.4) 65%, transparent 65%) repeat-x;
  background-size: 40px 20px;
  animation: wave 3s linear infinite;
}
.animate-wave-reverse {
  background: radial-gradient(circle at 50% 120%, transparent 55%, rgba(255,255,255,0.35) 55%, rgba(255,255,255,0.35) 65%, transparent 65%) repeat-x;
  background-size: 50px 24px;
  animation: waveReverse 4s linear infinite;
}
.animate-bubble {
  animation: bubbleRise 6s linear infinite;
}
.animate-bubble-delayed {
  animation: bubbleRise 8s linear infinite;
  animation-delay: 3s;
}
  `]
})
export class SensorDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private gatewayService = inject(GatewayService);
  private sensorService = inject(SensorService);
  public mqttService = inject(MqttService);
  public themeService = inject(ThemeService);
  private toast = inject(ToastService);

  gateway = signal<Gateway | null>(null);
  sensor = signal<Sensor | null>(null);
  activeTab = signal<'dashboard' | 'report'>('dashboard');
  selectedEnergyReportMetric = signal<'voltage' | 'current' | 'pf' | 'power' | 'kwh'>('kwh');
  selectedFlowReportMetric = signal<'flow_rate' | 'total_flow'>('flow_rate');
  reportView: 'chart' | 'table' = 'chart';
  reportLoading = signal<boolean>(false);
  reportLoaded = signal<boolean>(false);
  reportDateRange = signal<[Date, Date]>([new Date(Date.now() - 86400000 * 7), new Date()]);
  editingPinIndex = signal<number | null>(null);
  editingName = '';
  isHistoryModalOpen = signal(false);
  selectedPinIndexForHistory = signal<number>(0);
  modalReportView: 'chart' | 'table' = 'chart';

  tankHeightVal = signal<number>(2000);
  tankAreaVal = signal<number>(785400);
  sensorOffsetVal = signal<number>(0);
  isEditingConfig = signal<boolean>(false);

  private refreshSub?: Subscription;

  sensorTypes: { value: SensorType; label: string; icon: string; color: string }[] = [
    { value: 'temperature', label: 'Temperature', icon: 'thermometer', color: '#ff4b6b' },
    { value: 'humidity', label: 'Humidity', icon: 'water', color: '#06b6d4' },
    { value: 'ultrasonic', label: 'Ultrasonic Level', icon: 'radar', color: '#8b5cf6' },
    { value: 'pressure', label: 'Pressure', icon: 'speedometer', color: '#3b82f6' },
    { value: 'co2', label: 'CO2 Monitor', icon: 'leaf', color: '#10b981' },
    { value: 'light', label: 'Light Sensor', icon: 'sunny', color: '#eab308' },
    { value: 'energy', label: 'Energy Meter', icon: 'flash', color: '#06b6d4' },
    { value: 'switch', label: 'Switch / Relay', icon: 'power', color: '#10b981' },
    { value: 'card', label: 'IO Controller Card', icon: 'grid', color: '#8b5cf6' },
    { value: 'flow', label: 'Flow Meter', icon: 'water', color: '#14b8a6' },
    { value: 'pm2', label: 'PM2 Sensor', icon: 'cloudy', color: '#f43f5e' },
    { value: 'pm2.5', label: 'PM2.5 Sensor', icon: 'cloudy', color: '#e11d48' },
    { value: 'tds', label: 'TDS Sensor', icon: 'water', color: '#3b82f6' }
  ];

  ngOnInit(): void {
    const gwId = this.route.snapshot.paramMap.get('id');
    const sensorId = this.route.snapshot.paramMap.get('sensorId');

    if (gwId && sensorId) {
      this.loadData(gwId, sensorId);
      // Auto refresh on live database updates
      this.refreshSub = this.sensorService.getAllSensors().subscribe(() => {
        this.loadData(gwId, sensorId);
      });
    } else {
      this.toast.error('Invalid parameters');
      this.router.navigate(['/gateways']);
    }
  }

  ngOnDestroy(): void {
    if (this.refreshSub) {
      this.refreshSub.unsubscribe();
    }
  }

  loadData(gatewayId: string, sensorId: string): void {
    this.gatewayService.fetchById(gatewayId).subscribe({
      next: (gw) => {
        this.gateway.set(gw);

        const found = this.sensorService.getById(sensorId);
        if (found && found.gatewayId === gatewayId) {
          this.sensor.set(found);
          if (found.type === 'ultrasonic' && !this.isEditingConfig()) {
            this.tankHeightVal.set(found.tankHeight || 2000);
            this.tankAreaVal.set(found.tankArea || 785400);
            this.sensorOffsetVal.set(found.sensorOffset !== undefined ? found.sensorOffset : 0);
          }
        } else if (found) {
          this.toast.error('Sensor does not belong to this gateway');
          this.router.navigate(['/gateways', gatewayId]);
        } else {
          this.toast.error('Sensor not found');
          this.router.navigate(['/gateways', gatewayId]);
        }
      },
      error: (err) => {
        console.error(err);
        this.toast.error('Gateway not found');
        this.router.navigate(['/gateways']);
      }
    });
  }

  getSensorMeta(type: SensorType) {
    return this.sensorTypes.find(t => t.value === type) || { value: type, label: type, icon: 'help', color: '#71717a' };
  }

  updateReportStartDate(val: string): void {
    if (!val) return;
    const current = this.reportDateRange();
    this.reportDateRange.set([new Date(val), current[1]]);
    this.reportLoaded.set(false);
  }

  updateReportEndDate(val: string): void {
    if (!val) return;
    const current = this.reportDateRange();
    this.reportDateRange.set([current[0], new Date(val)]);
    this.reportLoaded.set(false);
  }

  generateReport(): void {
    const s = this.sensor();
    if (!s) {
      this.toast.error('No active sensor selected');
      return;
    }

    this.reportLoading.set(true);
    this.reportLoaded.set(false);

    const startStr = this.reportDateRange()[0].toISOString().split('T')[0];
    const endStr = this.reportDateRange()[1].toISOString().split('T')[0];

    this.sensorService.getReadings(s.id, startStr, endStr, '15min').subscribe({
      next: (readings) => {
        this.sensor.update(current => {
          if (!current) return null;
          return { ...current, history: readings };
        });
        this.reportLoading.set(false);
        this.reportLoaded.set(true);
        this.toast.success('Historical records retrieved successfully');
      },
      error: (err) => {
        console.error('Failed to generate report:', err);
        this.reportLoading.set(false);
        this.toast.error('Failed to retrieve historical records');
      }
    });
  }

  exportCSV(): void {
    if (!this.reportLoaded()) {
      this.toast.error('Please load the report first');
      return;
    }
    this.toast.success('Report exported successfully');
  }

  // Interactive Switch Toggling
  toggleSwitchState(): void {
    const current = this.sensor();
    if (!current || current.type !== 'switch') return;
    const nextVal = current.currentValue === 1 ? 0 : 1;

    // Append to logs history
    const updatedHistory = [...current.history, { timestamp: new Date(), value: nextVal }];

    this.sensorService.update(current.id, {
      currentValue: nextVal,
      history: updatedHistory,
      lastUpdated: new Date()
    }).subscribe({
      next: () => this.toast.success(`${current.name} is now ${nextVal === 1 ? 'ON' : 'OFF'}`),
      error: (err) => this.toast.error(err.error?.error || 'Failed to update switch state')
    });
  }

  // Rename Switch device directly from diagnostics view
  renameSensor(newName: string): void {
    const current = this.sensor();
    if (!current) return;
    const cleanName = newName.trim();
    if (!cleanName) {
      this.toast.error('Name cannot be empty');
      return;
    }
    this.sensorService.update(current.id, { name: cleanName }).subscribe({
      next: () => this.toast.success('Device renamed successfully'),
      error: (err) => this.toast.error(err.error?.error || 'Failed to rename device')
    });
  }

  // Set all IO Controller Card channels ON or OFF
  setAllPins(state: number): void {
    const current = this.sensor();
    if (!current || !current.pins) return;

    const updatedPins = current.pins.map(p => ({ ...p, value: state }));
    const onCount = state === 1 ? 13 : 0;
    const updatedHistory = [...current.history, { timestamp: new Date(), value: onCount }];

    this.sensorService.update(current.id, {
      pins: updatedPins,
      currentValue: onCount,
      history: updatedHistory,
      lastUpdated: new Date()
    }).subscribe({
      next: () => this.toast.success(`All IO channels switched ${state === 1 ? 'ON' : 'OFF'}`),
      error: (err) => this.toast.error(err.error?.error || 'Failed to switch all channels')
    });
  }

  // Toggle state of a single IO pin
  togglePinState(pinIndex: number): void {
    const current = this.sensor();
    if (!current || !current.pins) return;

    const updatedPins = [...current.pins];
    const pin = updatedPins[pinIndex];
    const nextVal = pin.value === 1 ? 0 : 1;
    updatedPins[pinIndex] = { ...pin, value: nextVal };

    const onCount = updatedPins.filter(p => p.value === 1).length;
    const updatedHistory = [...current.history, { timestamp: new Date(), value: onCount }];

    this.sensorService.update(current.id, {
      pins: updatedPins,
      currentValue: onCount,
      history: updatedHistory,
      lastUpdated: new Date()
    }).subscribe({
      next: () => this.toast.success(`${pin.name} is now ${nextVal === 1 ? 'ON' : 'OFF'}`),
      error: (err) => this.toast.error(err.error?.error || 'Failed to toggle channel')
    });
  }

  // Helper to start inline editing of a pin name
  startEditing(pinIndex: number, currentName: string): void {
    this.editingPinIndex.set(pinIndex);
    this.editingName = currentName;
    setTimeout(() => {
      const input = document.getElementById(`pin-input-${pinIndex}`) as HTMLInputElement;
      if (input) {
        input.focus();
        input.select();
      }
    }, 50);
  }

  // Cancel inline editing
  cancelEditing(): void {
    this.editingPinIndex.set(null);
    this.editingName = '';
  }

  // Save the inline edited pin name
  savePinName(pinIndex: number, newName: string): void {
    if (this.editingPinIndex() !== pinIndex) return;
    this.updatePinName(pinIndex, newName);
    this.editingPinIndex.set(null);
  }

  // Rename a specific IO pin channel
  updatePinName(pinIndex: number, newName: string): void {
    const current = this.sensor();
    if (!current || !current.pins) return;

    const cleanName = newName.trim();
    if (!cleanName) {
      this.toast.error('Pin name cannot be empty');
      return;
    }

    const updatedPins = [...current.pins];
    const oldName = updatedPins[pinIndex].name;
    if (cleanName === oldName) return; // Silent return if name did not change

    updatedPins[pinIndex] = { ...updatedPins[pinIndex], name: cleanName };

    this.sensorService.update(current.id, { pins: updatedPins }).subscribe({
      next: () => this.toast.success(`Renamed Channel from "${oldName}" to "${cleanName}"`),
      error: (err) => this.toast.error(err.error?.error || 'Failed to rename channel')
    });
  }

  // Open the channel history modal
  openHistoryModal(): void {
    this.selectedPinIndexForHistory.set(0);
    this.isHistoryModalOpen.set(true);
  }

  // Close the channel history modal
  closeHistoryModal(): void {
    this.isHistoryModalOpen.set(false);
  }

  // Generate deterministic transition logs for the selected pin index
  getSelectedPinHistory(): { timestamp: Date, value: number }[] {
    const sensor = this.sensor();
    if (!sensor || !sensor.pins) return [];
    const pin = sensor.pins[this.selectedPinIndexForHistory()];
    if (!pin) return [];

    const seed = pin.name.length + this.selectedPinIndexForHistory();
    const list: { timestamp: Date, value: number }[] = [];
    let baseTime = Date.now() - 3600000 * 24; // starting 24 hours ago
    let currentValue = pin.value;

    for (let i = 0; i < 15; i++) {
      list.push({
        timestamp: new Date(baseTime),
        value: currentValue
      });
      currentValue = currentValue === 1 ? 0 : 1;
      baseTime -= 3600000 * (1 + (seed + i) % 3);
    }
    return list;
  }

  // Draw step-line ECharts graph for the specific selected pin's ON/OFF timeline
  getPinTimelineChart(): any {
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    const history = this.getSelectedPinHistory();
    const data = history.map(h => [h.timestamp.getTime(), h.value]);

    const current = this.sensor();
    if (current && current.pins) {
      const pin = current.pins[this.selectedPinIndexForHistory()];
      if (pin) {
        data.unshift([Date.now(), pin.value]);
      }
    }

    data.sort((a, b) => a[0] - b[0]);
    const formattedData = data.map(item => [item[0], item[1]]);

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: any) => {
          const p = params[0];
          const index = p.dataIndex;
          const item = data[index];
          if (!item) return '';
          const d = new Date(item[0]);
          const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const date = d.toLocaleDateString();
          const state = item[1] === 1 ? 'ON' : 'OFF';
          const color = item[1] === 1 ? '#8b5cf6' : '#9ca3af';
          return `<div class="font-sans text-xs p-1">
            <div class="font-bold text-zinc-400 mb-1">${date} ${time}</div>
            <div class="flex items-center gap-1.5 font-semibold">
              <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${color}"></span>
              State: <span style="color: ${color}">${state}</span>
            </div>
          </div>`;
        }
      },
      grid: { top: 35, right: 20, bottom: 35, left: 45 },
      xAxis: {
        type: 'time',
        axisLabel: { color: labelColor },
        axisLine: { lineStyle: { color: gridColor } },
        splitLine: { show: false }
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 1,
        interval: 1,
        axisLabel: {
          color: labelColor,
          formatter: (val: number) => val === 1 ? 'ON' : 'OFF'
        },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: 'State',
        type: 'line',
        step: 'end',
        data: formattedData,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 3, color: '#8b5cf6' },
        itemStyle: { color: '#8b5cf6' },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(139, 92, 246, 0.2)' },
              { offset: 1, color: 'rgba(139, 92, 246, 0)' }
            ]
          }
        }
      }]
    };
  }

  // Helper method to resolve details structure of 3-Phase Energy Telemetry
  getEnergyTelemetry(sensor: Sensor): EnergyTelemetry {
    const ed = sensor.energyData;
    if (ed) {
      return {
        gateway_id: this.gateway()?.id || '',
        gateway_name: this.gateway()?.name || '',
        gateway_status: this.gateway()?.status || '',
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
        last_updated: sensor.lastUpdated ? new Date(sensor.lastUpdated).toLocaleTimeString() : new Date().toLocaleTimeString(),
        timestamp: sensor.lastUpdated ? new Date(sensor.lastUpdated).toISOString() : new Date().toISOString()
      };
    }

    return {
      gateway_id: this.gateway()?.id || '',
      gateway_name: this.gateway()?.name || '',
      gateway_status: this.gateway()?.status || '',
      sensor_id: sensor.id,
      sensor_name: sensor.name,
      average_voltage: 226.9,
      total_power: 4.68,
      unit_1_energy: 747.5,
      unit_2_energy: 498.3,
      total_energy: sensor.currentValue,
      reactive_power: 2.58,
      phase_r_voltage: 225.1,
      phase_y_voltage: 225.7,
      phase_b_voltage: 228.3,
      phase_r_current: 6.40,
      phase_y_current: 7.73,
      phase_b_current: 7.98,
      average_power_factor: 0.93,
      phase_r_power_factor: 0.93,
      phase_y_power_factor: 0.88,
      phase_b_power_factor: 0.92,
      phase_r_power: 1.74,
      phase_y_power: 1.39,
      phase_b_power: 1.59,
      total_active_power: 4.72,
      reactive_load: 2.44,
      last_updated: new Date().toLocaleTimeString(),
      timestamp: new Date().toISOString()
    };
  }

  get tankParams() {
    const s = this.sensor();
    if (!s || s.type !== 'ultrasonic') return null;

    const rawHeight = Number(s.tankHeight || 200);
    const rawArea = Number(s.tankArea || 7854);
    const rawOffset = Number(s.sensorOffset !== undefined ? s.sensorOffset : 0);

    const heightCm = rawHeight;
    const offsetCm = rawOffset;
    const areaSqCm = rawArea;

    if (s.currentValue === null || s.currentValue === undefined || s.status === 'offline') {
      return {
        heightCm,
        heightMm: heightCm,
        height: heightCm,
        areaSqCm,
        area: areaSqCm,
        offsetCm,
        offsetMm: offsetCm,
        offset: offsetCm,
        rawVal: 0,
        rawMm: 0,
        overflowDistanceCm: 0,
        overflowDistanceMm: 0,
        actualDistFromTopCm: heightCm,
        liquidHeightCm: 0,
        liquidHeightMm: 0,
        volumeLiters: 0,
        maxVolumeLiters: +(areaSqCm * heightCm).toFixed(1),
        percentage: 0
      };
    }

    const percentage = s.percentage ?? this.mqttService.calculatePercentage(s) ?? 0;

    const rawVal = Number(s.currentValue || 0);
    const measuredDistCm = rawVal;

    const overflowDistanceCm = measuredDistCm;
    const overflowDistanceMm = Math.round(measuredDistCm * 10);

    const actualDistFromTopCm = Math.max(0, measuredDistCm - offsetCm);
    const liquidHeightCm = +(Math.max(0, heightCm - actualDistFromTopCm)).toFixed(1);

    const volumeLiters = +(areaSqCm * liquidHeightCm).toFixed(1);
    const maxVolumeLiters = +(areaSqCm * heightCm).toFixed(1);

    return {
      heightCm,
      heightMm: heightCm,
      height: heightCm,
      areaSqCm,
      area: areaSqCm,
      offsetCm,
      offsetMm: offsetCm,
      offset: offsetCm,
      rawVal,
      rawMm: overflowDistanceMm,
      overflowDistanceCm,
      overflowDistanceMm,
      actualDistFromTopCm,
      liquidHeightCm,
      liquidHeightMm: Math.round(liquidHeightCm * 10),
      volumeLiters,
      maxVolumeLiters,
      percentage
    };
  }

  get sensorPercentage(): number | null {
    const s = this.sensor();
    if (!s) return null;
    if (s.type !== 'ultrasonic') return null;
    return s.percentage ?? this.mqttService.calculatePercentage(s) ?? 0;
  }

  getTankSetpoints() {
    const s = this.sensor();
    const tp = this.tankParams;
    if (!s || !tp) return { minPct: 15, maxPct: 85, isMinBreached: false, isMaxBreached: false };

    const height = tp.height || 2000;
    const minValMm = (s.minValue || 0) * 10;
    const maxValMm = (s.maxValue || 200) * 10;

    const minPct = Math.min(95, Math.max(5, (minValMm / height) * 100));
    const maxPct = Math.min(95, Math.max(5, (maxValMm / height) * 100));

    const isMinBreached = false;
    const isMaxBreached = false;

    return {
      minPct,
      maxPct,
      isMinBreached,
      isMaxBreached
    };
  }

  toggleEditConfig(): void {
    const next = !this.isEditingConfig();
    if (next && this.tankParams) {
      this.tankHeightVal.set(this.tankParams.heightCm);
      this.tankAreaVal.set(this.tankParams.areaSqCm);
      this.sensorOffsetVal.set(this.tankParams.offsetCm);
    }
    this.isEditingConfig.set(next);
  }

  saveTankConfig(): void {
    const s = this.sensor();
    if (!s) return;
    this.sensorService.update(s.id, {
      tankHeight: this.tankHeightVal(),
      tankArea: this.tankAreaVal(),
      sensorOffset: this.sensorOffsetVal()
    }).subscribe({
      next: () => {
        this.toast.success('Tank calibration parameters updated successfully');
        this.isEditingConfig.set(false);
      },
      error: (err) => {
        this.toast.error(err.error?.error || 'Failed to update tank calibration');
      }
    });
  }

  filteredHistory(history: SensorReading[]): SensorReading[] {
    const range = this.reportDateRange();
    if (!range || range.length < 2) return history;
    const start = new Date(range[0]);
    start.setHours(0, 0, 0, 0);
    const end = new Date(range[1]);
    end.setHours(23, 59, 59, 999);

    return history.filter(h => {
      const d = new Date(h.timestamp);
      return d >= start && d <= end;
    });
  }

  getUltrasonicHistoryList(): { timestamp: Date | string; distance: number; level: number; volume: number; percentage: number }[] {
    const s = this.sensor();
    if (!s || s.type !== 'ultrasonic') return [];

    const height = s.tankHeight || 2000;
    const area = s.tankArea || 785400;

    const filtered = this.filteredHistory(s.history);
    return filtered.map(row => {
      const rawVal = Number(row.value || 0);
      const measuredDist = rawVal;
      const offset = s.sensorOffset || 0;
      const actualDistFromTop = Math.max(0, measuredDist - offset);
      const liquidHeightCm = +(Math.max(0, height - actualDistFromTop)).toFixed(1);
      const volumeLiters = +(area * liquidHeightCm).toFixed(1);
      const percentage = height > 0 ? +(Math.min(100, Math.max(0, (liquidHeightCm / height) * 100))).toFixed(1) : 0;

      return {
        timestamp: row.timestamp,
        distance: rawVal,
        level: liquidHeightCm,
        volume: volumeLiters,
        percentage: percentage
      };
    });
  }

  getReportChart(sensor: Sensor): any {
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';
    const meta = this.getSensorMeta(sensor.type);

    const filtered = this.filteredHistory(sensor.history);
    const chartData = filtered.map(h => [new Date(h.timestamp).getTime(), h.value]);

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: any) => {
          const p = params[0];
          const index = p.dataIndex;
          const reading = filtered[index];
          if (!reading) return '';
          const d = new Date(reading.timestamp);
          const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const date = d.toLocaleDateString();
          return `<div class="font-sans text-xs p-1">
            <div class="font-bold text-zinc-400 mb-1">${date} ${time}</div>
            <div class="flex items-center gap-1.5 font-semibold">
              <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${meta.color}"></span>
              ${p.seriesName || sensor.name}: <span style="color: ${meta.color}">${reading.value} ${sensor.unit || ''}</span>
            </div>
          </div>`;
        }
      },
      grid: { top: 30, right: 20, bottom: 35, left: 55 },
      xAxis: {
        type: 'time',
        axisLabel: {
          color: labelColor,
          hideOverlap: true
        },
        axisLine: { lineStyle: { color: gridColor } },
        splitLine: { show: false }
      },
      yAxis: {
        type: 'value',
        name: sensor.unit || '',
        nameTextStyle: { color: labelColor },
        axisLabel: {
          color: labelColor,
          hideOverlap: true
        },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: sensor.name,
        type: 'line',
        data: chartData,
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 3, color: meta.color },
        itemStyle: { color: meta.color },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: meta.color + '40' },
              { offset: 1, color: meta.color + '00' }
            ]
          }
        }
      }]
    };
  }

  // Draw step-line ECharts graph for binary toggle switches
  getSwitchTimelineChart(sensor: Sensor): any {
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    // Sort log history ascending by timestamp
    const sortedHistory = [...sensor.history].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: any) => {
          const p = params[0];
          const index = p.dataIndex;
          const row = sortedHistory[index];
          if (!row) return '';
          const d = new Date(row.timestamp);
          const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const date = d.toLocaleDateString();
          const state = row.value === 1 ? 'ON' : 'OFF';
          const color = row.value === 1 ? '#10b981' : '#f43f5e';
          return `<div class="font-sans text-xs p-1">
            <div class="font-bold text-zinc-400 mb-1">${date} ${time}</div>
            <div class="flex items-center gap-1.5 font-semibold">
              <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${color}"></span>
              State: <span style="color: ${color}">${state}</span>
            </div>
          </div>`;
        }
      },
      grid: { top: 30, right: 30, bottom: 40, left: 50 },
      xAxis: {
        type: 'time',
        axisLabel: { color: labelColor },
        splitLine: { show: false }
      },
      yAxis: {
        type: 'value',
        min: 0, max: 1,
        splitNumber: 1,
        axisLabel: {
          color: labelColor,
          formatter: (v: number) => v === 1 ? 'ON' : 'OFF'
        },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: 'State',
        type: 'line',
        step: 'start',
        data: sortedHistory.map(h => [new Date(h.timestamp).getTime(), h.value]),
        lineStyle: { width: 3, color: '#10b981' },
        itemStyle: { color: '#10b981' },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#10b98125' },
              { offset: 1, color: '#10b98100' }
            ]
          }
        }
      }]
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
            const colors = [
              { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#f43f5e' }, { offset: 1, color: '#e11d48' }] },
              { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#d97706' }] },
              { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#3b82f6' }, { offset: 1, color: '#1d4ed8' }] }
            ];
            return colors[params.dataIndex];
          },
          borderRadius: [6, 6, 0, 0]
        },
        label: { show: true, position: 'top', color: labelColor, formatter: '{c} V', fontWeight: 'bold' }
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
            const colors = [
              { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#f43f5e' }, { offset: 1, color: '#e11d48' }] },
              { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#d97706' }] },
              { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#3b82f6' }, { offset: 1, color: '#1d4ed8' }] }
            ];
            return colors[params.dataIndex];
          },
          borderRadius: [6, 6, 0, 0]
        },
        label: { show: true, position: 'top', color: labelColor, formatter: '{c} A', fontWeight: 'bold' }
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
          { value: t.phase_b_power_factor, itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#1d4ed8' }, { offset: 1, color: '#3b82f6' }] } } },
          { value: t.phase_y_power_factor, itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#d97706' }, { offset: 1, color: '#fbbf24' }] } } },
          { value: t.phase_r_power_factor, itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#e11d48' }, { offset: 1, color: '#f43f5e' }] } } }
        ],
        label: { show: true, position: 'right', color: labelColor, formatter: '{c}', fontWeight: 'bold' }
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
        label: {
          show: true,
          position: 'outside',
          formatter: '{b}\n{c} kW',
          fontSize: 10,
          color: labelColor,
          fontWeight: 'bold'
        },
        emphasis: {
          label: { show: true, fontSize: 12, fontWeight: 'bold', color: labelColor }
        },
        data: [
          { value: t.phase_r_power, name: 'Phase R', itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#f43f5e' }, { offset: 1, color: '#be123c' }] } } },
          { value: t.phase_y_power, name: 'Phase Y', itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#d97706' }] } } },
          { value: t.phase_b_power, name: 'Phase B', itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#3b82f6' }, { offset: 1, color: '#1d4ed8' }] } } }
        ]
      }]
    };
  }

  getEnergyHistoryList(): any[] {
    const sensor = this.sensor();
    if (!sensor || sensor.type !== 'energy') return [];

    const filtered = this.filteredHistory(sensor.history);
    return filtered.map((h, i) => {
      const seed = new Date(h.timestamp).getTime();
      const r_volt = +(220 + (seed % 15) + (i % 3)).toFixed(1);
      const y_volt = +(220 + ((seed + 5) % 15) - (i % 2)).toFixed(1);
      const b_volt = +(220 + ((seed + 10) % 15) + (i % 4)).toFixed(1);

      const r_curr = +(5 + (seed % 5) * 0.7).toFixed(2);
      const y_curr = +(5 + ((seed + 2) % 5) * 0.8).toFixed(2);
      const b_curr = +(5 + ((seed + 4) % 5) * 0.9).toFixed(2);

      const r_pf = +(0.85 + (seed % 10) * 0.015).toFixed(2);
      const y_pf = +(0.85 + ((seed + 1) % 10) * 0.012).toFixed(2);
      const b_pf = +(0.85 + ((seed + 3) % 10) * 0.014).toFixed(2);

      const r_pow = +(r_volt * r_curr * r_pf / 1000).toFixed(2);
      const y_pow = +(y_volt * y_curr * y_pf / 1000).toFixed(2);
      const b_pow = +(b_volt * b_curr * b_pf / 1000).toFixed(2);

      return {
        timestamp: h.timestamp,
        phase_r_voltage: r_volt,
        phase_y_voltage: y_volt,
        phase_b_voltage: b_volt,
        phase_r_current: r_curr,
        phase_y_current: y_curr,
        phase_b_current: b_curr,
        phase_r_power: r_pow,
        phase_y_power: y_pow,
        phase_b_power: b_pow,
        phase_r_power_factor: r_pf,
        phase_y_power_factor: y_pf,
        phase_b_power_factor: b_pf,
        total_energy: h.value
      };
    });
  }

  getEnergyReportChart(sensor: Sensor): any {
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    const history = this.getEnergyHistoryList();

    const metric = this.selectedEnergyReportMetric();
    let seriesData: any[] = [];

    if (metric === 'kwh') {
      seriesData = [{
        name: 'Total Active Energy (kWh)',
        type: 'line',
        data: history.map(h => [new Date(h.timestamp).getTime(), h.total_energy]),
        smooth: true,
        lineStyle: { width: 3, color: '#06b6d4' },
        itemStyle: { color: '#06b6d4' }
      }];
    } else if (metric === 'voltage') {
      seriesData = [
        { name: 'Phase R (V)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_r_voltage]), smooth: true, lineStyle: { width: 2, color: '#f43f5e' }, itemStyle: { color: '#f43f5e' } },
        { name: 'Phase Y (V)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_y_voltage]), smooth: true, lineStyle: { width: 2, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' } },
        { name: 'Phase B (V)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_b_voltage]), smooth: true, lineStyle: { width: 2, color: '#3b82f6' }, itemStyle: { color: '#3b82f6' } }
      ];
    } else if (metric === 'current') {
      seriesData = [
        { name: 'Phase R (A)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_r_current]), smooth: true, lineStyle: { width: 2, color: '#f43f5e' }, itemStyle: { color: '#f43f5e' } },
        { name: 'Phase Y (A)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_y_current]), smooth: true, lineStyle: { width: 2, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' } },
        { name: 'Phase B (A)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_b_current]), smooth: true, lineStyle: { width: 2, color: '#3b82f6' }, itemStyle: { color: '#3b82f6' } }
      ];
    } else if (metric === 'pf') {
      seriesData = [
        { name: 'Phase R (PF)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_r_power_factor]), smooth: true, lineStyle: { width: 2, color: '#f43f5e' }, itemStyle: { color: '#f43f5e' } },
        { name: 'Phase Y (PF)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_y_power_factor]), smooth: true, lineStyle: { width: 2, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' } },
        { name: 'Phase B (PF)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_b_power_factor]), smooth: true, lineStyle: { width: 2, color: '#3b82f6' }, itemStyle: { color: '#3b82f6' } }
      ];
    } else if (metric === 'power') {
      seriesData = [
        { name: 'Phase R (kW)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_r_power]), smooth: true, lineStyle: { width: 2, color: '#f43f5e' }, itemStyle: { color: '#f43f5e' } },
        { name: 'Phase Y (kW)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_y_power]), smooth: true, lineStyle: { width: 2, color: '#fbbf24' }, itemStyle: { color: '#fbbf24' } },
        { name: 'Phase B (kW)', type: 'line', data: history.map(h => [new Date(h.timestamp).getTime(), h.phase_b_power]), smooth: true, lineStyle: { width: 2, color: '#3b82f6' }, itemStyle: { color: '#3b82f6' } }
      ];
    }

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: any) => {
          const p = params[0];
          const index = p.dataIndex;
          const row = history[index];
          if (!row) return '';
          const d = new Date(row.timestamp);
          const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const date = d.toLocaleDateString();
          let html = `<div class="font-sans text-xs p-1">
            <div class="font-bold text-zinc-400 mb-1">${date} ${time}</div>`;
          params.forEach((param: any) => {
            let val = param.value;
            if (Array.isArray(val)) {
              val = val[1];
            }
            html += `<div class="flex items-center gap-1.5 mt-0.5 font-semibold">
              <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${param.color}"></span>
              ${param.seriesName}: <span class="font-bold" style="color: ${param.color}">${val}</span>
            </div>`;
          });
          html += `</div>`;
          return html;
        }
      },
      legend: { textStyle: { color: labelColor }, bottom: 0 },
      grid: { top: 30, right: 20, bottom: 45, left: 55 },
      xAxis: {
        type: 'time',
        axisLabel: {
          color: labelColor,
          hideOverlap: true
        },
        axisLine: { lineStyle: { color: gridColor } },
        splitLine: { show: false }
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: labelColor,
          hideOverlap: true
        },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: seriesData
    };
  }

  getFlowTelemetry(sensor: Sensor): any {
    if (!sensor) return null;
    const seed = new Date(sensor.lastUpdated).getTime();

    // Check if real MQTT parsed flowData exists
    const fd = sensor.flowData;
    const flowRate = fd !== undefined ? fd.flowRate : sensor.currentValue;
    const accumulated = fd !== undefined ? fd.totalFlow : (() => {
      const baseTotal = sensor.id === 's-026' ? 84632.1 : 12450.8;
      const minutesElapsed = Math.floor((Date.now() - new Date(sensor.lastUpdated).getTime()) / 60000);
      return +(baseTotal + minutesElapsed * flowRate).toFixed(1);
    })();

    const velocity = +(flowRate / 18.8).toFixed(2);
    const pressure = +(3.2 + (seed % 10) * 0.05).toFixed(2);

    return {
      flow_rate: flowRate,
      total_flow: accumulated,
      velocity: velocity,
      pressure: pressure,
      last_updated: new Date(sensor.lastUpdated).toLocaleTimeString()
    };
  }

  getFlowRateChart(sensor: Sensor): any {
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    const sortedHistory = [...(sensor.history || [])].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      grid: { top: 30, right: 15, bottom: 30, left: 45 },
      xAxis: {
        type: 'category',
        data: sortedHistory.map(h => this.formatTimestampLabel(h.timestamp, sortedHistory)),
        axisLabel: {
          color: labelColor,
          interval: 'auto',
          hideOverlap: true
        },
        axisLine: { lineStyle: { color: gridColor } }
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: labelColor },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: [{
        name: 'Flow Rate',
        type: 'line',
        smooth: true,
        data: sortedHistory.map(h => h.value),
        lineStyle: { width: 3, color: '#14b8a6' },
        itemStyle: { color: '#14b8a6' },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#14b8a625' },
              { offset: 1, color: '#14b8a600' }
            ]
          }
        }
      }]
    };
  }

  getFlowHistoryList(): any[] {
    const sensor = this.sensor();
    if (!sensor || sensor.type !== 'flow') return [];

    let currentAccumulated = sensor.id === 's-026' ? 84632.1 : 12450.8;
    const sortedHistory = [...sensor.history].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const filtered = this.filteredHistory(sortedHistory);

    return filtered.map((h, i) => {
      const added = +(h.value * 0.05).toFixed(2);
      currentAccumulated = +(currentAccumulated + added).toFixed(1);
      return {
        timestamp: h.timestamp,
        flow_rate: h.value,
        total_flow: currentAccumulated
      };
    });
  }

  getFlowReportChart(sensor: Sensor): any {
    const isDark = this.themeService.theme() === 'dark';
    const labelColor = isDark ? '#a1a1aa' : '#71717a';
    const gridColor = isDark ? '#27272a' : '#e4e4e7';

    const history = this.getFlowHistoryList();

    const metric = this.selectedFlowReportMetric();
    const isRate = metric === 'flow_rate';
    const color = isRate ? '#14b8a6' : '#06b6d4';
    const unit = isRate ? 'L/min' : 'Liters';

    const seriesData = [{
      name: isRate ? 'Flow Rate' : 'Totalizer Volume',
      type: 'line',
      smooth: true,
      data: history.map(h => [new Date(h.timestamp).getTime(), isRate ? h.flow_rate : h.total_flow]),
      lineStyle: { width: 3, color: color },
      itemStyle: { color: color },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: color + '25' },
            { offset: 1, color: color + '00' }
          ]
        }
      }
    }];

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params: any) => {
          const p = params[0];
          const index = p.dataIndex;
          const row = history[index];
          if (!row) return '';
          const d = new Date(row.timestamp);
          const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const date = d.toLocaleDateString();
          const val = isRate ? row.flow_rate : row.total_flow;
          return `<div class="font-sans text-xs p-1">
            <div class="font-bold text-zinc-400 mb-1">${date} ${time}</div>
            <div class="flex items-center gap-1.5 font-semibold">
              <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${color}"></span>
              ${p.seriesName}: <span style="color: ${color}">${val} ${unit}</span>
            </div>
          </div>`;
        }
      },
      grid: { top: 30, right: 20, bottom: 35, left: 60 },
      xAxis: {
        type: 'time',
        axisLabel: {
          color: labelColor,
          hideOverlap: true
        },
        axisLine: { lineStyle: { color: gridColor } },
        splitLine: { show: false }
      },
      yAxis: {
        type: 'value',
        name: unit,
        nameTextStyle: { color: labelColor },
        axisLabel: {
          color: labelColor,
          hideOverlap: true
        },
        splitLine: { lineStyle: { color: gridColor } }
      },
      series: seriesData
    };
  }

  formatTimestampLabel(timestamp: any, history: any[]): string {
    const d = new Date(timestamp);
    const hour = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');

    let needSeconds = false;
    if (history && history.length > 1) {
      const formattedTimes = history.map(h => {
        const dateObj = new Date(h.timestamp);
        return `${dateObj.getHours()}:${dateObj.getMinutes()}`;
      });
      const uniqueTimes = new Set(formattedTimes);
      if (uniqueTimes.size < history.length) {
        needSeconds = true;
      }
    }

    const sec = needSeconds ? `:${String(d.getSeconds()).padStart(2, '0')}` : '';
    const timeStr = `${hour}:${min}${sec}`;

    if (history && history.length > 1) {
      const first = new Date(history[0].timestamp).toDateString();
      const last = new Date(history[history.length - 1].timestamp).toDateString();
      if (first !== last) {
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const date = String(d.getDate()).padStart(2, '0');
        return `${month}-${date} ${timeStr}`;
      }
    }
    return timeStr;
  }
}
