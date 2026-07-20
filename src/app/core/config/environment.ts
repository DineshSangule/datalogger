import { isDevMode } from '@angular/core';

/** Backend API base URL — dev: local API; prod: same host `/api`. */
export function resolveApiUrl(): string {
  if (isDevMode()) {
    return 'http://localhost:20066';
  }

  if (typeof globalThis !== 'undefined' && 'location' in globalThis) {
    const origin = (globalThis as Window & typeof globalThis).location.origin;
    return new URL('/api', origin).href;
  }

  return '/api';
}

export const environment = {
  get production() {
    return !isDevMode();
  },
  get apiUrl() {
    return resolveApiUrl();
  },
  mqtt: {
    //protocol: 'wss' as const,
    //  host: 'mc.shreeiot.com',
    //protocol: (typeof document !== 'undefined' && document.location.protocol === 'https:') ? ('wss' as const) : ('ws' as const),
    // host: typeof document !== 'undefined' ? document.location.hostname : 'mc.shreeiot.com',
    get protocol() {
      if (isDevMode()) {
        return 'wss' as const;
      }
      return (typeof document !== 'undefined' && document.location.protocol === 'https:') ? ('wss' as const) : ('ws' as const);
    },
    get host() {
      if (isDevMode()) {
        return 'mc.shreeiot.com';
      }
      // return typeof document !== 'undefined' ? document.location.hostname : 'mc.shreeiot.com';
      return 'mc.shreeiot.com';
    },
    port: 443,
    path: '/mqtt/',
    username: 'mc',
    password: 'mc123456',
    topicPrefix: '',
  },
};
