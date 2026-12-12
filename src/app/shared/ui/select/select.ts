import { Component, EventEmitter, Output, forwardRef, Input as NgInput } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SelectOption {
  value: string | number;
  label: string;
}

@Component({
  selector: 'app-select',
  imports: [],
  templateUrl: './select.html',
  styleUrl: './select.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => Select),
      multi: true,
    },
  ],
})
export class Select implements ControlValueAccessor {
  @NgInput() label = '';
  @NgInput() options: SelectOption[] = [];
  @NgInput() placeholder = 'Wybierz...';
  @NgInput() error = '';
  @NgInput() hint = '';
  @NgInput() disabled = false;
  @NgInput() required = false;
  @NgInput() multiple = false;

  @Output() valueChange = new EventEmitter<string | number | (string | number)[]>();

  value: string | number | (string | number)[] | null = null;
  private propagateChange: (value: string | number | (string | number)[] | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | number | (string | number)[] | null): void {
    this.value = value ?? (this.multiple ? [] : null);
  }

  registerOnChange(fn: (value: string | number | (string | number)[] | null) => void): void {
    this.propagateChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  isSelected(optValue: string | number): boolean {
    if (this.multiple) {
      return Array.isArray(this.value) && this.value.includes(optValue);
    }
    return this.value === optValue;
  }

  onSelectionChange(event: Event): void {
    const target = event.target as HTMLSelectElement;

    if (this.multiple) {
      const selected = Array.from(target.options)
        .filter((o) => o.selected)
        .map((o) => o.value);
      this.value = selected;
      this.propagateChange(selected);
      this.valueChange.emit(selected);
    } else {
      const val = target.value;
      this.value = val;
      this.propagateChange(val);
      this.valueChange.emit(val);
    }
  }

  onBlur(): void {
    this.onTouched();
  }
}
