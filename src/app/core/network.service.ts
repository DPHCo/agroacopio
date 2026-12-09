import { Injectable, signal } from '@angular/core';
import { Network } from '@capacitor/network';

@Injectable({ providedIn: 'root' })
export class NetworkService {
  readonly connected = signal(true);
  readonly error = signal<string | null>(null);
  private listenerAdded = false;

  async initialize(): Promise<void> {
    try {
      const status = await Network.getStatus();
      this.connected.set(status.connected);
      if (!this.listenerAdded) {
        await Network.addListener('networkStatusChange', (next) => {
          this.connected.set(next.connected);
        });
        this.listenerAdded = true;
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo consultar la conectividad.');
    }
  }
}
