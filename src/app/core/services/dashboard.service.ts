import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface DashboardSummary {
  totalGateways: number;
  onlineGateways: number;
  offlineGateways: number;
  totalSensors: number;
  activeSensors: number;
}

export interface ActivityLog {
  time: string;
  msg: string;
  type: 'info' | 'success' | 'warning' | 'error';
  hwid?: string;
}

export interface OnlineTrendItem {
  hour: string;
  count: number;
}

export interface DailyReadingCountItem {
  date: string;
  readingCount: number;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private api = inject(ApiService);

  getSummary(): Observable<{ data: DashboardSummary }> {
    return this.api.get<{ data: DashboardSummary }>('/dashboard/summary');
  }

  getActivity(): Observable<{ data: ActivityLog[] }> {
    return this.api.get<{ data: ActivityLog[] }>('/dashboard/activity');
  }

  getOnlineTrend(): Observable<{ data: OnlineTrendItem[] }> {
    return this.api.get<{ data: OnlineTrendItem[] }>('/dashboard/online-trend');
  }

  getDailyReadingCounts(): Observable<{ data: DailyReadingCountItem[] }> {
    return this.api.get<{ data: DailyReadingCountItem[] }>('/dashboard/daily-reading-counts');
  }
}
