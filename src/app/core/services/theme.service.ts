import { Injectable, signal } from '@angular/core';

export type Theme = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  theme = signal<Theme>('dark');

  constructor() {
    const saved = (localStorage.getItem('dl_theme') as Theme) || 'dark';
    this.apply(saved);
  }

  toggle(): void {
    const next = this.theme() === 'dark' ? 'light' : 'dark';
    this.apply(next);
  }

  private apply(t: Theme): void {
    // Create temporary stylesheet to disable transitions during toggle
    const css = document.createElement('style');
    css.type = 'text/css';
    css.appendChild(
      document.createTextNode(
        `* {
           -webkit-transition: none !important;
           -moz-transition: none !important;
           -o-transition: none !important;
           -ms-transition: none !important;
           transition: none !important;
         }`
      )
    );
    document.head.appendChild(css);

    this.theme.set(t);
    localStorage.setItem('dl_theme', t);
    document.documentElement.setAttribute('data-theme', t);
    if (t === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // Force DOM reflow to apply new styles instantly
    const targetElement = document.body || document.documentElement;
    const _ = window.getComputedStyle(targetElement).opacity;

    // Clean up temporary stylesheet
    document.head.removeChild(css);
  }
}
