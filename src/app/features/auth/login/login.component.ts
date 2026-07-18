import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  loginForm: FormGroup;
  loading = signal(false);
  passwordVisible = signal(false);

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    public toast: ToastService,
    public theme: ThemeService
  ) {
    this.loginForm = this.fb.group({
      email: ['admin@agromation.in', [Validators.required, Validators.email]],
      password: ['admin123', [Validators.required, Validators.minLength(4)]],
      remember: [true]
    });
  }

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      Object.values(this.loginForm.controls).forEach(c => {
        c.markAsDirty();
        c.updateValueAndValidity();
      });
      return;
    }
    this.loading.set(true);
    const { email, password } = this.loginForm.value;
    const success = await this.auth.login(email, password);
    this.loading.set(false);
    if (success) {
      this.toast.success('Welcome back! Redirecting to dashboard...');
      setTimeout(() => this.router.navigate(['/dashboard']), 1000);
    } else {
      this.toast.error('Invalid credentials. Please try again.');
    }
  }
}
