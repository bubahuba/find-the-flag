/// <reference types="vite/client" />

interface Window {
  webkitAudioContext?: typeof AudioContext;
}

interface Navigator {
  standalone?: boolean;
}

declare module "virtual:pwa-register" {
  export function registerSW(options: {
    immediate?: boolean;
    onRegisteredSW?: (
      url: string,
      registration: ServiceWorkerRegistration | undefined,
    ) => void;
  }): (reloadPage?: boolean) => Promise<void>;
}