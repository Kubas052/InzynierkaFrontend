import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  readonly items = signal<Toast[]>([]);
  private seq = 0;

  success(message: string): void { this.push(message, 'success'); }
  error(message: string): void { this.push(message, 'error'); }
  info(message: string): void { this.push(message, 'info'); }
  warning(message: string): void { this.push(message, 'warning'); }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((t) => t.id !== id));
  }

  private push(message: string, variant: ToastVariant): void {
    const id = ++this.seq;
    this.items.update((list) => [...list, { id, message, variant }]);
    setTimeout(() => this.dismiss(id), 4000);
  }
}
