import { Component, OnInit, computed, inject, signal, TemplateRef, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth';
import { NotificationService } from '../../../core/services/notification';
import { Group, User } from '../../../core/models/user.model';
import { PaginatedResponse } from '../../../core/models/api.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Badge } from '../../../shared/ui/badge/badge';
import { Input } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';
import { Table, TableColumn, TableAction, CellContext } from '../../../shared/ui/table/table';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { HasPermission } from '../../../shared/directives/has-permission';

@Component({
  selector: 'app-user-list',
  imports: [
    FormsModule, RouterLink, PageHeader, Card, Button, Badge, Input, Select, Table,
    ConfirmDialog, HasPermission,
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css',
})
export class UserList implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);
  private router = inject(Router);

  protected readonly groupsCell = viewChild.required<TemplateRef<CellContext>>('groupsCell');
  protected readonly activeCell = viewChild.required<TemplateRef<CellContext>>('activeCell');

  protected loading = signal(false);
  protected users = signal<User[]>([]);
  protected totalCount = signal(0);
  protected page = signal(1);
  protected readonly pageSize = 20;

  protected filterSearch = signal('');
  protected filterActive = signal<'' | 'true' | 'false'>('');
  protected filterGroup = signal<number | ''>('');

  protected groupOptions = signal<SelectOption[]>([]);

  protected confirmOpen = signal(false);
  protected pendingDeleteId = signal<number | null>(null);
  protected deleting = signal(false);

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));

  protected readonly columns: TableColumn[] = [
    { key: 'username', label: 'Login', width: '160px' },
    { key: 'full_name', label: 'Imię i nazwisko' },
    { key: 'email', label: 'E-mail' },
    { key: 'groups', label: 'Grupy', width: '200px' },
    { key: 'active', label: 'Aktywny', width: '100px' },
  ];

  protected readonly cellTemplates = computed<Record<string, TemplateRef<CellContext>>>(() => ({
    groups: this.groupsCell(),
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
    this.loadGroups();
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    const filters = {
      search: this.filterSearch(),
      is_active: this.filterActive(),
      groups: this.filterGroup(),
      page: this.page(),
    };

    this.api.getPaginated<User>('/users/', filters).subscribe({
      next: (res: PaginatedResponse<User>) => {
        this.users.set(res.results);
        this.totalCount.set(res.count);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać listy użytkowników.');
      },
    });
  }

  protected fullName(u: User): string {
    return `${u.first_name} ${u.last_name}`.trim() || u.username;
  }

  protected onSearchChange(value: string): void {
    this.filterSearch.set(value);
    this.page.set(1);
    this.load();
  }

  protected onActiveChange(value: string | number): void {
    this.filterActive.set(value as '' | 'true' | 'false');
    this.page.set(1);
    this.load();
  }

  protected onGroupChange(value: string | number): void {
    this.filterGroup.set(value === '' ? '' : Number(value));
    this.page.set(1);
    this.load();
  }

  protected clearFilters(): void {
    this.filterSearch.set('');
    this.filterActive.set('');
    this.filterGroup.set('');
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
    const user = event.row as User;
    if (event.action === 'edit') {
      this.router.navigate(['/app/users', user.id, 'edit']);
    } else if (event.action === 'delete') {
      this.pendingDeleteId.set(user.id);
      this.confirmOpen.set(true);
    }
  }

  protected confirmDelete(): void {
    const id = this.pendingDeleteId();
    if (!id) return;
    this.deleting.set(true);
    this.api.delete<void>(`/users/${id}/`).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmOpen.set(false);
        this.pendingDeleteId.set(null);
        this.notify.success('Użytkownik został usunięty.');
        this.load();
      },
      error: () => {
        this.deleting.set(false);
        this.notify.error('Nie udało się usunąć użytkownika.');
      },
    });
  }

  protected cancelDelete(): void {
    this.confirmOpen.set(false);
    this.pendingDeleteId.set(null);
  }

  private loadGroups(): void {
    this.api.getPaginated<Group>('/groups/', { page_size: 1000 }).subscribe({
      next: (res) => {
        this.groupOptions.set([
          { value: '', label: 'Wszystkie grupy' },
          ...res.results.map((g) => ({ value: g.id, label: g.name })),
        ]);
      },
    });
  }

  protected readonly activeOptions: SelectOption[] = [
    { value: '', label: 'Wszyscy' },
    { value: 'true', label: 'Aktywni' },
    { value: 'false', label: 'Nieaktywni' },
  ];
}
