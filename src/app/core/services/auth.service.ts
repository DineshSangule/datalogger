import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { User } from '../models/user.model';
import { ApiService } from './api.service';
import { catchError, map } from 'rxjs/operators';
import { of, firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);

  currentUser = signal<User | null>(null);
  isLoggedIn = signal(false);

  constructor() {
    const stored = sessionStorage.getItem('dl_user');
    if (stored) {
      this.currentUser.set(JSON.parse(stored));
      this.isLoggedIn.set(true);
    }
  }

  async login(email: string, password: string): Promise<boolean> {
    try {
      const response = await firstValueFrom(
        this.api.post<{ token: string; user: User }>('/auth/login', { email, password })
      );
      if (response && response.token) {
        sessionStorage.setItem('dl_token', response.token);
        sessionStorage.setItem('dl_user', JSON.stringify(response.user));
        this.currentUser.set(response.user);
        this.isLoggedIn.set(true);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  }

  logout(): void {
    this.api.post('/auth/logout', {}).pipe(
      catchError(() => of(null))
    ).subscribe();

    sessionStorage.removeItem('dl_token');
    sessionStorage.removeItem('dl_user');
    this.currentUser.set(null);
    this.isLoggedIn.set(false);
    this.router.navigate(['/login']);
  }
}
