import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { Asset, AssetHistory } from '../../../core/models/asset.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Badge } from '../../../shared/ui/badge/badge';
import { Loader } from '../../../shared/ui/loader/loader';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';

type HistoryVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

@Component({
  selector: 'app-asset-history',
  imports: [RouterLink, PageHeader, Card, Button, Badge, Loader, EmptyState],
  templateUrl: './asset-history.html',
  styleUrl: './asset-history.css',
})
export class AssetHistoryView implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  protected loading = signal(true);
  protected asset = signal<Asset | null>(null);
  protected history = signal<AssetHistory[]>([]);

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
      next: (a) => this.asset.set(a),
      error: () => {
        this.notify.error('Nie udało się pobrać zasobu.');
        this.router.navigate(['/app/assets']);
      },
    });

    this.api.get<AssetHistory[]>(`/assets/${id}/history/`).subscribe({
      next: (h) => {
        this.history.set(h);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać historii.');
      },
    });
  }

  protected variantFor(type: AssetHistory['change_type']): HistoryVariant {
    if (type === 'status') return 'warning';
    if (type === 'location') return 'info';
    if (type === 'responsible') return 'success';
    return 'default';
  }

  protected labelFor(type: AssetHistory['change_type']): string {
    if (type === 'status') return 'Status';
    if (type === 'location') return 'Lokalizacja';
    if (type === 'responsible') return 'Odpowiedzialny';
    return 'Notatka';
  }

  protected formatDate(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString('pl-PL');
  }
}
