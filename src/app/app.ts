import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ToastService } from './core/services/toast.service';
import { MqttService } from './core/services/mqtt.service';
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet],
  template: `
    <!-- Main App Outlet -->
    <router-outlet />

    <!-- Global Floating Toast Notification Container (Shadcn-style) -->
    <div class="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none max-w-sm w-full">
      <div *ngFor="let toast of toastService.toasts()"
        class="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-lg flex items-center gap-3 pointer-events-auto animate-fade-in transition-all duration-300"
        [ngClass]="{
          'border-l-4 border-l-brand-500': toast.type === 'info',
          'border-l-4 border-l-leaf-500': toast.type === 'success',
          'border-l-4 border-l-rose-500': toast.type === 'error',
          'border-l-4 border-l-amber-500': toast.type === 'warning'
        }">
        
        <!-- Icon -->
        <ng-container [ngSwitch]="toast.type">
          <!-- Success Icon -->
          <svg *ngSwitchCase="'success'" class="w-5 h-5 text-leaf-600 dark:text-leaf-400 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          <!-- Error Icon -->
          <svg *ngSwitchCase="'error'" class="w-5 h-5 text-rose-600 dark:text-rose-400 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          <!-- Warning Icon -->
          <svg *ngSwitchCase="'warning'" class="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
          </svg>
          <!-- Info Icon -->
          <svg *ngSwitchCase="'info'" class="w-5 h-5 text-brand-600 dark:text-brand-400 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
        </ng-container>

        <!-- Message -->
        <span class="text-sm font-semibold flex-1 text-[var(--text-primary)] leading-snug">{{ toast.message }}</span>

        <!-- Close Button -->
        <button (click)="toastService.remove(toast.id)" 
          class="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer p-0.5 rounded transition">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100vh; }
    
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-8px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .animate-fade-in {
      animation: fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
  `]
})
export class App {
  toastService = inject(ToastService);
  private mqttService = inject(MqttService);
}
