import { Component, EventEmitter, Input, Output } from '@angular/core';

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

@Component({
  selector: 'app-table',
  imports: [],
  templateUrl: './table.html',
  styleUrl: './table.css',
})
export class Table {
  @Input() columns: TableColumn[] = [];
  @Input() rows: any[] = [];
  @Input() actions: TableAction[] = [];
  @Input() loading = false;
  @Input() emptyMessage = 'Brak danych';

  @Output() actionClick = new EventEmitter<{ action: string; row: any }>();

  onAction(action: string, row: any): void {
    this.actionClick.emit({ action, row });
  }

  getCellValue(row: any, key: string): any {
    return key.split('.').reduce((acc, part) => acc?.[part], row);
  }
}
