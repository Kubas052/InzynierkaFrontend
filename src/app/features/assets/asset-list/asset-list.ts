import { Component, OnInit, computed, inject, signal, TemplateRef, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth';
import { NotificationService } from '../../../core/services/notification';
import { Asset, AssetListFilters, AssetStatus } from '../../../core/models/asset.model';
import { PaginatedResponse } from '../../../core/models/api.model';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Badge } from '../../../shared/ui/badge/badge';
import { Input } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';
import { Table, TableColumn, TableAction, CellContext } from '../../../shared/ui/table/table';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { HasPermission } from '../../../shared/directives/has-permission';
import { StatusLabelPipe } from '../../../shared/pipes/status-label-pipe';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-asset-list',
  imports: [
    FormsModule, RouterLink,
    Card, Button, Badge, Input, Select, Table,
    ConfirmDialog, HasPermission, StatusLabelPipe,
  ],
  templateUrl: './asset-list.html',
  styleUrl: './asset-list.css',
})
export class AssetList implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);
  private router = inject(Router);

  protected readonly statusCell = viewChild.required<TemplateRef<CellContext>>('statusCell');

  protected loading = signal(false);
  protected assets = signal<Asset[]>([]);
  protected totalCount = signal(0);
  protected page = signal(1);
  protected readonly pageSize = 20;

  protected filterSearch = signal('');
  protected filterStatus = signal<AssetStatus | ''>('');
  protected filterCategory = signal<number | ''>('');
  protected filterLocation = signal<number | ''>('');
  protected filterResponsible = signal<number | ''>('');

  protected confirmOpen = signal(false);
  protected pendingDeleteId = signal<number | null>(null);
  protected deleting = signal(false);

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));

  protected readonly statusOptions: SelectOption[] = [
    { value: '', label: 'Wszystkie statusy' },
    { value: 'operational', label: 'Sprawny' },
    { value: 'damaged', label: 'Uszkodzony' },
    { value: 'under_repair', label: 'W naprawie' },
    { value: 'disposed', label: 'Zlikwidowany' },
  ];

  protected readonly columns: TableColumn[] = [
    { key: 'inventory_number', label: 'Nr inwentarzowy', width: '160px' },
    { key: 'name', label: 'Nazwa' },
    { key: 'status', label: 'Status', width: '140px' },
    { key: 'current_location.name', label: 'Lokalizacja', width: '180px' },
    { key: 'responsible_person', label: 'Odpowiedzialny', width: '180px' },
  ];

  protected readonly cellTemplates = computed<Record<string, TemplateRef<CellContext>>>(() => ({
    status: this.statusCell(),
  }));

  protected readonly actions = computed<TableAction[]>(() => {
    const list: TableAction[] = [{ label: 'Szczegóły', action: 'detail', variant: 'primary' }];
    if (this.auth.hasPermission('can_delete_assets')) {
      list.push({ label: 'Usuń', action: 'delete', variant: 'danger' });
    }
    return list;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    const filters: AssetListFilters = {
      status: this.filterStatus(),
      category: this.filterCategory(),
      current_location: this.filterLocation(),
      responsible_person: this.filterResponsible(),
      search: this.filterSearch(),
      page: this.page(),
    };

    this.api.getPaginated<Asset>('/assets/', filters).subscribe({
      next: (res: PaginatedResponse<Asset>) => {
        this.assets.set(res.results);
        this.totalCount.set(res.count);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać listy zasobów.');
      },
    });
  }

  protected onSearchChange(value: string): void {
    this.filterSearch.set(value);
    this.page.set(1);
    this.load();
  }

  protected onStatusChange(value: string | number): void {
    this.filterStatus.set(value as AssetStatus | '');
    this.page.set(1);
    this.load();
  }

  protected clearFilters(): void {
    this.filterSearch.set('');
    this.filterStatus.set('');
    this.filterCategory.set('');
    this.filterLocation.set('');
    this.filterResponsible.set('');
    this.page.set(1);
    this.load();
  }

  protected prevPage(): void {
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
      this.load();
    }
  }

  protected nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((p) => p + 1);
      this.load();
    }
  }

  protected onAction(event: { action: string; row: unknown }): void {
    const asset = event.row as Asset;
    if (event.action === 'detail') {
      this.router.navigate(['/app/assets', asset.id]);
    } else if (event.action === 'delete') {
      this.pendingDeleteId.set(asset.id);
      this.confirmOpen.set(true);
    }
  }

  protected confirmDelete(): void {
    const id = this.pendingDeleteId();
    if (!id) return;
    this.deleting.set(true);
    this.api.delete<void>(`/assets/${id}/`).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmOpen.set(false);
        this.pendingDeleteId.set(null);
        this.notify.success('Zasób został usunięty.');
        this.load();
      },
      error: () => {
        this.deleting.set(false);
        this.notify.error('Nie udało się usunąć zasobu.');
      },
    });
  }

  protected cancelDelete(): void {
    this.confirmOpen.set(false);
    this.pendingDeleteId.set(null);
  }
}
