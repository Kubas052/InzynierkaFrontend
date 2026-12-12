import { Component, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Permission } from '../../../core/models/user.model';

@Component({
  selector: 'app-permission-picker',
  imports: [],
  templateUrl: './permission-picker.html',
  styleUrl: './permission-picker.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PermissionPicker),
      multi: true,
    },
  ],
})
export class PermissionPicker implements ControlValueAccessor {
  @Input() permissions: Permission[] = [];
  @Input() disabled = false;

  value: number[] = [];
  private propagateChange: (value: number[]) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: number[]): void {
    this.value = value ?? [];
  }

  registerOnChange(fn: (value: number[]) => void): void {
    this.propagateChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  isChecked(id: number): boolean {
    return this.value.includes(id);
  }

  toggle(id: number): void {
    if (this.disabled) return;
    const next = this.isChecked(id)
      ? this.value.filter((v) => v !== id)
      : [...this.value, id];
    this.value = next;
    this.propagateChange(next);
    this.onTouched();
  }

  groupedByApp(): { app: string; items: Permission[] }[] {
    const groups = new Map<string, Permission[]>();
    for (const p of this.permissions) {
      if (!groups.has(p.app_label)) groups.set(p.app_label, []);
      groups.get(p.app_label)!.push(p);
    }
    return Array.from(groups.entries()).map(([app, items]) => ({ app, items }));
  }
}
