import { Component, OnInit, computed, inject, signal, TemplateRef, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth';
import { NotificationService } from '../../../core/services/notification';
import { Group } from '../../../core/models/user.model';
import { PaginatedResponse } from '../../../core/models/api.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Badge } from '../../../shared/ui/badge/badge';
import { Input } from '../../../shared/ui/input/input';
import { Table, TableColumn, TableAction, CellContext } from '../../../shared/ui/table/table';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { HasPermission } from '../../../shared/directives/has-permission';

@Component({
  selector: 'app-group-list',
  imports: [
    FormsModule, RouterLink, PageHeader, Card, Button, Badge, Input, Table,
    ConfirmDialog, HasPermission,
  ],
  templateUrl: './group-list.html',
  styleUrl: './group-list.css',
})
export class GroupList implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);
  private router = inject(Router);

  protected readonly permissionsCell = viewChild.required<TemplateRef<CellContext>>('permissionsCell');
  protected readonly usersCell = viewChild.required<TemplateRef<CellContext>>('usersCell');
  protected readonly activeCell = viewChild.required<TemplateRef<CellContext>>('activeCell');

  protected loading = signal(false);
  protected groups = signal<Group[]>([]);
  protected totalCount = signal(0);
  protected page = signal(1);
  protected readonly pageSize = 20;

  protected filterSearch = signal('');

  protected confirmOpen = signal(false);
  protected pendingDeleteId = signal<number | null>(null);
  protected deleting = signal(false);

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));

  protected readonly columns: TableColumn[] = [
    { key: 'name', label: 'Nazwa', width: '220px' },
    { key: 'permissions', label: 'Permisje', width: '140px' },
    { key: 'users', label: 'Użytkownicy', width: '140px' },
    { key: 'active', label: 'Aktywna', width: '100px' },
  ];

  protected readonly cellTemplates = computed<Record<string, TemplateRef<CellContext>>>(() => ({
    permissions: this.permissionsCell(),
    users: this.usersCell(),
    active: this.activeCell(),
  }));

  protected readonly actions = computed<TableAction[]>(() => {
    const list: TableAction[] = [];
    if (this.auth.hasPermission('can_manage_users')) {
      list.push({ label: 'Edytuj', action: 'edit', variant: 'primary' });
      list.push({ label: 'Usuń', action: 'delete', variant: 'danger' });
    }
    return list;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.api.getPaginated<Group>('/groups/', {
      search: this.filterSearch(),
      page: this.page(),
    }).subscribe({
      next: (res: PaginatedResponse<Group>) => {
        this.groups.set(res.results);
        this.totalCount.set(res.count);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać listy grup.');
      },
    });
  }

  protected onSearchChange(value: string): void {
    this.filterSearch.set(value);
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
    const group = event.row as Group;
    if (event.action === 'edit') {
      this.router.navigate(['/app/groups', group.id, 'edit']);
    } else if (event.action === 'delete') {
      this.pendingDeleteId.set(group.id);
      this.confirmOpen.set(true);
    }
  }

  protected confirmDelete(): void {
    const id = this.pendingDeleteId();
    if (!id) return;
    this.deleting.set(true);
    this.api.delete<void>(`/groups/${id}/`).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmOpen.set(false);
        this.pendingDeleteId.set(null);
        this.notify.success('Grupa została usunięta.');
        this.load();
      },
      error: () => {
        this.deleting.set(false);
        this.notify.error('Nie udało się usunąć grupy.');
      },
    });
  }

  protected cancelDelete(): void {
    this.confirmOpen.set(false);
    this.pendingDeleteId.set(null);
  }
}
