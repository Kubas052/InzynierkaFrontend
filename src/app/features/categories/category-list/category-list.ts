import { Component, OnInit, computed, inject, signal, TemplateRef, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth';
import { NotificationService } from '../../../core/services/notification';
import { Category } from '../../../core/models/asset.model';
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
  selector: 'app-category-list',
  imports: [
    FormsModule, RouterLink, PageHeader, Card, Button, Badge, Input, Table,
    ConfirmDialog, HasPermission,
  ],
  templateUrl: './category-list.html',
  styleUrl: './category-list.css',
})
export class CategoryList implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);
  private router = inject(Router);

  protected readonly parentCell = viewChild.required<TemplateRef<CellContext>>('parentCell');
  protected readonly childrenCell = viewChild.required<TemplateRef<CellContext>>('childrenCell');

  protected loading = signal(false);
  protected categories = signal<Category[]>([]);
  protected totalCount = signal(0);
  protected page = signal(1);
  protected readonly pageSize = 20;

  protected filterSearch = signal('');

  protected confirmOpen = signal(false);
  protected pendingDeleteId = signal<number | null>(null);
  protected deleting = signal(false);

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));

  protected readonly columns: TableColumn[] = [
    { key: 'name', label: 'Nazwa' },
    { key: 'parent', label: 'Kategoria nadrzędna', width: '240px' },
    { key: 'children', label: 'Podkategorie', width: '160px' },
  ];

  protected readonly cellTemplates = computed<Record<string, TemplateRef<CellContext>>>(() => ({
    parent: this.parentCell(),
    children: this.childrenCell(),
  }));

  protected readonly actions = computed<TableAction[]>(() => {
    const list: TableAction[] = [];
    if (this.auth.hasPermission('can_manage_categories')) {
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
    this.api.getPaginated<Category>('/categories/', {
      search: this.filterSearch(),
      page: this.page(),
    }).subscribe({
      next: (res: PaginatedResponse<Category>) => {
        this.categories.set(res.results);
        this.totalCount.set(res.count);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać kategorii.');
      },
    });
  }

  protected parentName(cat: Category): string {
    if (!cat.parent) return '-';
    return this.categories().find((c) => c.id === cat.parent)?.name ?? '-';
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
    const cat = event.row as Category;
    if (event.action === 'edit') {
      this.router.navigate(['/app/categories', cat.id, 'edit']);
    } else if (event.action === 'delete') {
      this.pendingDeleteId.set(cat.id);
      this.confirmOpen.set(true);
    }
  }

  protected confirmDelete(): void {
    const id = this.pendingDeleteId();
    if (!id) return;
    this.deleting.set(true);
    this.api.delete<void>(`/categories/${id}/`).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmOpen.set(false);
        this.pendingDeleteId.set(null);
        this.notify.success('Kategoria została usunięta.');
        this.load();
      },
      error: () => {
        this.deleting.set(false);
        this.notify.error('Nie udało się usunąć kategorii.');
      },
    });
  }

  protected cancelDelete(): void {
    this.confirmOpen.set(false);
    this.pendingDeleteId.set(null);
  }
}
