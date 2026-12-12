import { Component, Input, OnChanges, OnDestroy, inject, signal } from '@angular/core';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { ApiService } from '../../../core/api/api';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Loader } from '../../../shared/ui/loader/loader';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';

@Component({
  selector: 'app-asset-qr',
  imports: [Card, Button, Loader, EmptyState],
  templateUrl: './asset-qr.html',
  styleUrl: './asset-qr.css',
})
export class AssetQr implements OnChanges, OnDestroy {
  private api = inject(ApiService);
  private sanitizer = inject(DomSanitizer);

  @Input() assetId!: number;

  protected loading = signal(false);
  protected error = signal(false);
  protected qrUrl = signal<SafeUrl | null>(null);
  private objectUrl: string | null = null;

  ngOnChanges(): void {
    if (this.assetId) {
      this.load();
    }
  }

  ngOnDestroy(): void {
    this.revoke();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.revoke();

    this.api.getBlob(`/assets/${this.assetId}/qr/`).subscribe({
      next: (blob) => {
        this.objectUrl = URL.createObjectURL(blob);
        this.qrUrl.set(this.sanitizer.bypassSecurityTrustUrl(this.objectUrl));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set(true);
      },
    });
  }

  protected download(): void {
    if (!this.objectUrl) return;
    const a = document.createElement('a');
    a.href = this.objectUrl;
    a.download = `qr-asset-${this.assetId}.png`;
    a.click();
  }

  private revoke(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
      this.qrUrl.set(null);
    }
  }
}
