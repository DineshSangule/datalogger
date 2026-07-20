import { Component, OnInit, OnDestroy, signal, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { AuthService } from '../core/services/auth.service';
import { ThemeService } from '../core/services/theme.service';
import { GatewayService } from '../core/services/gateway.service';
import { SensorService } from '../core/services/sensor.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.css']
})
export class LayoutComponent implements OnInit, OnDestroy {
  isCollapsed = signal(window.innerWidth < 768);
  isMobile = signal(window.innerWidth < 768);
  currentRoute = signal('/dashboard');
  private sub!: Subscription;

  breadcrumbs = signal<{ label: string; path?: string }[]>([]);

  menuItems = [
    { path: '/dashboard', label: 'Dashboard' },
    { path: '/gateways', label: 'Gateways' },
    { path: '/sensors', label: 'Sensors' },
  ];

  notifications = [
    { id: 1, msg: 'Gateway Gamma: Low WiFi signal', time: '2 min ago', type: 'warning' },
    { id: 2, msg: 'Sensor s-006 went offline', time: '8 min ago', type: 'error' },
    { id: 3, msg: 'Gateway Alpha reconnected', time: '15 min ago', type: 'success' },
  ];

  // Custom UI dropdown visibility signals
  notifOpen = signal(false);
  userOpen = signal(false);

  auth = inject(AuthService);
  theme = inject(ThemeService);
  toast = inject(ToastService);
  private router = inject(Router);
  private gatewayService = inject(GatewayService);
  private sensorService = inject(SensorService);

  ngOnInit(): void {
    // Start real-time simulation
    this.gatewayService.simulateRealtime();
    this.sensorService.simulateRealtime();

    this.currentRoute.set(this.router.url);

    this.sub = this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe((e: any) => {
      const activeUrl = e.urlAfterRedirects || e.url;
      this.currentRoute.set(activeUrl);
      this.updateBreadcrumbs(activeUrl);
      if (this.isMobile()) {
        this.isCollapsed.set(true);
      }
      // Reset scroll position of the main layout container to top on navigation
      setTimeout(() => {
        const mainEl = document.querySelector('main');
        if (mainEl) {
          mainEl.scrollTop = 0;
        }
      }, 0);
    });
    this.updateBreadcrumbs(this.router.url);
  }

  @HostListener('window:resize', [])
  onResize() {
    const mobile = window.innerWidth < 768;
    const oldMobile = this.isMobile();
    this.isMobile.set(mobile);
    if (mobile !== oldMobile) {
      this.isCollapsed.set(mobile);
    }
  }

  updateBreadcrumbs(url: string): void {
    const crumbs: { label: string; path?: string }[] = [{ label: 'Home', path: '/dashboard' }];
    if (url.includes('/dashboard')) crumbs.push({ label: 'Dashboard' });
    else if (url.includes('/gateways/')) crumbs.push({ label: 'Gateways', path: '/gateways' }, { label: 'Gateway Detail' });
    else if (url.includes('/gateways')) crumbs.push({ label: 'Gateways' });
    else if (url.includes('/sensors')) crumbs.push({ label: 'Sensors' });
    this.breadcrumbs.set(crumbs);
  }

  logout(): void {
    this.auth.logout();
    this.toast.success('Logged out successfully');
  }

  isActive(path: string): boolean {
    return this.currentRoute().startsWith(path);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
