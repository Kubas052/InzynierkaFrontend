import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Modal } from '../modal/modal';

@Component({
  selector: 'app-confirm-dialog',
  imports: [Modal],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})
export class ConfirmDialog {
  @Input() open = false;
  @Input() title = 'Potwierdzenie';
  @Input() message = 'Czy na pewno chcesz wykonać tę operację?';
  @Input() confirmLabel = 'Potwierdź';
  @Input() cancelLabel = 'Anuluj';
  @Input() variant: 'primary' | 'danger' = 'danger';
  @Input() loading = false;

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  onConfirm(): void {
    this.confirmed.emit();
  }

  onCancel(): void {
    this.cancelled.emit();
  }
}
