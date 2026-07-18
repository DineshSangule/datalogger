import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly MOCK_USER: User = {
    id: 'usr-001',
    name: 'Arjun Sharma',
    email: 'admin@agromation.in',
    role: 'admin',
    avatar: '',
  };

  currentUser = signal<User | null>(null);
  isLoggedIn = signal(false);

  constructor(private router: Router) {
    const stored = sessionStorage.getItem('dl_user');
    if (stored) {
      this.currentUser.set(JSON.parse(stored));
      this.isLoggedIn.set(true);
    }
  }

  login(email: string, password: string): Promise<boolean> {
    return new Promise((resolve) => {
      setTimeout(() => {
        if (email && password.length >= 4) {
          sessionStorage.setItem('dl_user', JSON.stringify(this.MOCK_USER));
          this.currentUser.set(this.MOCK_USER);
          this.isLoggedIn.set(true);
          resolve(true);
        } else {
          resolve(false);
        }
      }, 1000);
    });
  }

  logout(): void {
    sessionStorage.removeItem('dl_user');
    this.currentUser.set(null);
    this.isLoggedIn.set(false);
    this.router.navigate(['/login']);
  }
}
