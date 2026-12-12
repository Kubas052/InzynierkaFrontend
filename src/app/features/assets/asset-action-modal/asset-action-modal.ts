import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { Asset, AssetStatus, Location } from '../../../core/models/asset.model';
import { User } from '../../../core/models/user.model';
import { Modal } from '../../../shared/ui/modal/modal';
import { Button } from '../../../shared/ui/button/button';
import { Input as UiInput } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';

export type AssetActionMode = 'status' | 'location' | 'responsible' | 'note';

@Component({
  selector: 'app-asset-action-modal',
  imports: [ReactiveFormsModule, Modal, Button, UiInput, Select],
  templateUrl: './asset-action-modal.html',
  styleUrl: './asset-action-modal.css',
})
export class AssetActionModal {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  @Input() mode: AssetActionMode | null = null;
  @Input() assetId: number | null = null;
  @Input() asset: Asset | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  protected saving = signal(false);
  protected locations = signal<SelectOption[]>([]);
  protected users = signal<SelectOption[]>([]);

  protected readonly statusOptions: SelectOption[] = [
    { value: 'operational', label: 'Sprawny' },
    { value: 'damaged', label: 'Uszkodzony' },
    { value: 'under_repair', label: 'W naprawie' },
    { value: 'disposed', label: 'Zlikwidowany' },
  ];

  protected form = this.fb.nonNullable.group({
    status: ['operational' as AssetStatus],
    current_location_id: [null as number | null],
    responsible_person_id: [null as number | null],
    text: [''],
  });

  protected readonly title = computed(() => {
    switch (this.mode) {
      case 'status': return 'Zmień status';
      case 'location': return 'Zmień lokalizację';
      case 'responsible': return 'Zmień osobę odpowiedzialną';
      case 'note': return 'Dodaj notatkę';
      default: return '';
    }
  });

  protected readonly isOpen = computed(() => this.mode !== null && this.assetId !== null);

  ngOnChanges(): void {
    if (!this.mode || !this.assetId) return;

    this.form.reset({
      status: this.asset?.status ?? 'operational',
      current_location_id: this.asset?.current_location?.id ?? null,
      responsible_person_id: null,
      text: '',
    });

    if (this.mode === 'location') this.loadLocations();
    if (this.mode === 'responsible') this.loadUsers();
  }

  protected close(): void {
    this.closed.emit();
  }

  protected submit(): void {
    const id = this.assetId;
    if (!id || !this.mode) return;

    const raw = this.form.getRawValue();
    this.saving.set(true);

    if (this.mode === 'status') {
      this.api.post<Asset>(`/assets/${id}/status/`, { status: raw.status }).subscribe({
        next: () => this.onSuccess('Status został zmieniony.'),
        error: () => this.onError(),
      });
    } else if (this.mode === 'location') {
      if (!raw.current_location_id) {
        this.saving.set(false);
        this.notify.warning('Wybierz lokalizację.');
        return;
      }
      this.api.post<unknown>(`/assets/${id}/scan/`, { new_location_id: raw.current_location_id }).subscribe({
        next: () => this.onSuccess('Lokalizacja została zmieniona.'),
        error: () => this.onError(),
      });
    } else if (this.mode === 'responsible') {
      this.api.post<Asset>(`/assets/${id}/responsible/`, {
        responsible_person_id: raw.responsible_person_id,
      }).subscribe({
        next: () => this.onSuccess('Osoba odpowiedzialna została zmieniona.'),
        error: () => this.onError(),
      });
    } else if (this.mode === 'note') {
      const text = raw.text.trim();
      if (!text) {
        this.saving.set(false);
        this.notify.warning('Wpisz treść notatki.');
        return;
      }
      this.api.post<unknown>(`/assets/${id}/note/`, { text }).subscribe({
        next: () => this.onSuccess('Notatka została dodana.'),
        error: () => this.onError(),
      });
    }
  }

  private onSuccess(message: string): void {
    this.saving.set(false);
    this.notify.success(message);
    this.saved.emit();
    this.closed.emit();
  }

  private onError(): void {
    this.saving.set(false);
    this.notify.error('Nie udało się wykonać akcji.');
  }

  private loadLocations(): void {
    this.api.getPaginated<Location>('/locations/', { page_size: 1000 }).subscribe({
      next: (res) => {
        this.locations.set(res.results.map((l) => ({ value: l.id, label: l.name })));
      },
    });
  }

  private loadUsers(): void {
    this.api.getPaginated<User>('/users/', { page_size: 1000 }).subscribe({
      next: (res) => {
        this.users.set(
          res.results.map((u) => ({
            value: u.id,
            label: `${u.first_name} ${u.last_name}`.trim() || u.username,
          })),
        );
      },
      error: () => this.users.set([]),
    });
  }
}
