import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { Asset } from '../../../core/models/asset.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Badge } from '../../../shared/ui/badge/badge';
import { Loader } from '../../../shared/ui/loader/loader';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { HasPermission } from '../../../shared/directives/has-permission';
import { StatusLabelPipe } from '../../../shared/pipes/status-label-pipe';
import { AssetQr } from '../asset-qr/asset-qr';

@Component({
  selector: 'app-asset-detail',
  imports: [
    RouterLink, PageHeader, Card, Button, Badge, Loader, EmptyState,
    ConfirmDialog, HasPermission, StatusLabelPipe, AssetQr,
  ],
  templateUrl: './asset-detail.html',
  styleUrl: './asset-detail.css',
})
export class AssetDetail implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  protected loading = signal(true);
  protected asset = signal<Asset | null>(null);
  protected confirmOpen = signal(false);
  protected deleting = signal(false);

  protected readonly statusVariant = computed<'success' | 'danger' | 'warning' | 'default'>(() => {
    const s = this.asset()?.status;
    if (s === 'operational') return 'success';
    if (s === 'damaged') return 'danger';
    if (s === 'under_repair') return 'warning';
    return 'default';
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.router.navigate(['/app/assets']);
      return;
    }
    this.load(id);
  }

  protected load(id: number): void {
    this.loading.set(true);
    this.api.get<Asset>(`/assets/${id}/`).subscribe({
      next: (a) => {
        this.asset.set(a);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać zasobu.');
        this.router.navigate(['/app/assets']);
      },
    });
  }

  protected edit(): void {
    const a = this.asset();
    if (a) this.router.navigate(['/app/assets', a.id, 'edit']);
  }

  protected openDelete(): void {
    this.confirmOpen.set(true);
  }

  protected confirmDelete(): void {
    const a = this.asset();
    if (!a) return;
    this.deleting.set(true);
    this.api.delete<void>(`/assets/${a.id}/`).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmOpen.set(false);
        this.notify.success('Zasób został usunięty.');
        this.router.navigate(['/app/assets']);
      },
      error: () => {
        this.deleting.set(false);
        this.notify.error('Nie udało się usunąć zasobu.');
      },
    });
  }

  protected cancelDelete(): void {
    this.confirmOpen.set(false);
  }

  protected openHistory(): void {
    const a = this.asset();
    if (a) this.router.navigate(['/app/assets', a.id, 'history']);
  }
}
