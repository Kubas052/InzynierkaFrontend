import { Component, EventEmitter, Input, Output, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

export interface TableColumn {
  key: string;
  label: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

export interface TableAction {
  label: string;
  action: string;
  variant?: 'primary' | 'danger';
}

export interface CellContext {
  $implicit: unknown;
  row: unknown;
}

@Component({
  selector: 'app-table',
  imports: [NgTemplateOutlet],
  templateUrl: './table.html',
  styleUrl: './table.css',
})
export class Table {
  @Input() columns: TableColumn[] = [];
  @Input() rows: unknown[] = [];
  @Input() actions: TableAction[] = [];
  @Input() loading = false;
  @Input() emptyMessage = 'Brak danych';
  @Input() cellTemplates: Record<string, TemplateRef<CellContext>> = {};

  @Output() actionClick = new EventEmitter<{ action: string; row: unknown }>();

  onAction(action: string, row: unknown): void {
    this.actionClick.emit({ action, row });
  }

  getCellValue(row: unknown, key: string): unknown {
    return key.split('.').reduce<unknown>((acc, part) => {
      if (acc && typeof acc === 'object' && part in acc) {
        return (acc as Record<string, unknown>)[part];
      }
      return undefined;
    }, row);
  }
}
