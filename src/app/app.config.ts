import { ApplicationConfig, provideBrowserGlobalErrorListeners, ErrorHandler } from '@angular/core';
import { provideRouter, withViewTransitions } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';
import { provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts';

class CustomErrorHandler implements ErrorHandler {
  handleError(error: any): void {
    const msg = error?.message || error?.toString() || '';
    if (msg.includes('Transition was aborted') || msg.includes('InvalidStateError')) {
      // Suppress View Transition abort errors which are standard browser safety/lifecycle events
      return;
    }
    console.error(error);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withViewTransitions()),
    provideAnimationsAsync(),
    provideHttpClient(),
    provideEchartsCore({ echarts }),
    { provide: ErrorHandler, useClass: CustomErrorHandler }
  ]
};
