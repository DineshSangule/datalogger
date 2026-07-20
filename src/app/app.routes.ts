import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    loadComponent: () => import('./layout/layout.component').then(m => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'gateways',
        loadComponent: () => import('./features/gateway/gateway-list/gateway-list.component').then(m => m.GatewayListComponent)
      },
      {
        path: 'gateways/:id',
        loadComponent: () => import('./features/gateway/gateway-detail/gateway-detail.component').then(m => m.GatewayDetailComponent)
      },
      {
        path: 'gateways/:id/sensors/:sensorId',
        loadComponent: () => import('./features/gateway/sensor-detail/sensor-detail.component').then(m => m.SensorDetailComponent)
      },
      {
        path: 'sensors',
        loadComponent: () => import('./features/sensors/sensors.component').then(m => m.SensorsComponent)
      },
    ]
  },
  { path: '**', redirectTo: '/dashboard' }
];
