import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth';
import { NotificationService } from '../../../core/services/notification';
import { Asset, AssetPayload, AssetStatus, Category, Location } from '../../../core/models/asset.model';
import { User } from '../../../core/models/user.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Input } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';

@Component({
  selector: 'app-asset-form',
  imports: [ReactiveFormsModule, PageHeader, Card, Button, Input, Select],
  templateUrl: './asset-form.html',
  styleUrl: './asset-form.css',
})
export class AssetForm implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected saving = signal(false);
  protected loading = signal(false);
  protected isEdit = signal(false);
  protected assetId = signal<number | null>(null);
  protected categories = signal<SelectOption[]>([]);
  protected locations = signal<SelectOption[]>([]);
  protected users = signal<SelectOption[]>([]);

  private initialValue: Record<string, unknown> = {};

  protected readonly canEditBasic = this.auth.hasPermission('can_edit_assets');
  protected readonly canEditStatus = this.auth.hasPermission('can_change_asset_status');
  protected readonly canEditLocation = this.auth.hasPermission('can_change_asset_location');
  protected readonly canEditResponsible = this.auth.hasPermission('can_change_asset_responsible');

  protected readonly statusOptions: SelectOption[] = [
    { value: 'operational', label: 'Sprawny' },
    { value: 'damaged', label: 'Uszkodzony' },
    { value: 'under_repair', label: 'W naprawie' },
    { value: 'disposed', label: 'Zlikwidowany' },
  ];

  protected form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: [''],
    manufacturer: [''],
    model: [''],
    serial_number: [''],
    production_year: [''],
    purchase_date: [''],
    initial_value: [''],
    depreciation_value: [''],
    status: ['operational' as AssetStatus, [Validators.required]],
    category_id: [null as number | null],
    current_location_id: [null as number | null],
    responsible_person_id: [null as number | null],
  });

  ngOnInit(): void {
    this.loadCategories();
    this.loadLocations();
    this.loadUsers();

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit.set(true);
      this.assetId.set(id);
      this.loadAsset(id);
    }
  }

  protected get nameError(): string {
    const c = this.form.controls.name;
    if (c.touched && c.hasError('required')) return 'Pole jest wymagane';
    if (c.touched && c.hasError('maxlength')) return 'Maksymalnie 200 znaków';
    return '';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.isEdit()) {
      this.submitUpdate();
    } else {
      this.submitCreate();
    }
  }

  protected cancel(): void {
    if (this.isEdit() && this.assetId()) {
      this.router.navigate(['/app/assets', this.assetId()]);
    } else {
      this.router.navigate(['/app/assets']);
    }
  }

  private submitCreate(): void {
    this.saving.set(true);
    const payload = this.buildFullPayload();

    this.api.post<unknown>('/assets/', payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success('Zasób został dodany.');
        this.router.navigate(['/app/assets']);
      },
      error: () => {
        this.saving.set(false);
        this.notify.error('Nie udało się dodać zasobu.');
      },
    });
  }

  private submitUpdate(): void {
    const id = this.assetId();
    if (!id) return;

    const diff = this.buildDiffPayload();
    if (Object.keys(diff).length === 0) {
      this.notify.info('Brak zmian do zapisania.');
      return;
    }

    this.saving.set(true);
    this.api.patch<Asset>(`/assets/${id}/`, diff).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success('Zasób został zaktualizowany.');
        this.router.navigate(['/app/assets', id]);
      },
      error: (err) => {
        this.saving.set(false);
        if (err?.error && typeof err.error === 'object') {
          const first = Object.values(err.error)[0];
          this.notify.error(Array.isArray(first) ? String(first[0]) : 'Nie udało się zapisać zmian.');
        } else {
          this.notify.error('Nie udało się zapisać zmian.');
        }
      },
    });
  }

  private buildFullPayload(): AssetPayload {
    const raw = this.form.getRawValue();
    return {
      name: raw.name,
      description: raw.description || null,
      manufacturer: raw.manufacturer || null,
      model: raw.model || null,
      serial_number: raw.serial_number || null,
      production_year: this.toNumberOrNull(raw.production_year),
      purchase_date: raw.purchase_date || null,
      initial_value: this.toStringOrNull(raw.initial_value),
      depreciation_value: raw.depreciation_value || '0',
      status: raw.status,
      category_id: raw.category_id,
      current_location_id: raw.current_location_id,
      responsible_person_id: raw.responsible_person_id,
    };
  }

  private buildDiffPayload(): Record<string, unknown> {
    const raw = this.form.getRawValue();
    const diff: Record<string, unknown> = {};

    const basicFields: (keyof typeof raw)[] = [
      'name', 'description', 'manufacturer', 'model', 'serial_number',
      'production_year', 'purchase_date', 'initial_value', 'depreciation_value',
    ];

    if (this.canEditBasic) {
      for (const field of basicFields) {
        const newVal = this.normalize(field, raw[field]);
        const oldVal = this.normalize(field, this.initialValue[field as string]);
        if (newVal !== oldVal) {
          diff[field] = newVal;
        }
      }
      const newCat = raw.category_id ?? null;
      const oldCat = (this.initialValue['category_id'] as number | null) ?? null;
      if (newCat !== oldCat) diff['category_id'] = newCat;
    }

    if (this.canEditStatus) {
      if (raw.status !== this.initialValue['status']) diff['status'] = raw.status;
    }

    if (this.canEditLocation) {
      const newLoc = raw.current_location_id ?? null;
      const oldLoc = (this.initialValue['current_location_id'] as number | null) ?? null;
      if (newLoc !== oldLoc) diff['current_location_id'] = newLoc;
    }

    if (this.canEditResponsible) {
      const newResp = raw.responsible_person_id ?? null;
      const oldResp = (this.initialValue['responsible_person_id'] as number | null) ?? null;
      if (newResp !== oldResp) diff['responsible_person_id'] = newResp;
    }

    return diff;
  }

  private normalize(field: string, value: unknown): unknown {
    if (value === null || value === undefined || value === '') return null;
    if (field === 'production_year') return this.toNumberOrNull(value);
    if (field === 'initial_value' || field === 'depreciation_value') return this.toStringOrNull(value);
    return String(value);
  }

  private loadAsset(id: number): void {
    this.loading.set(true);
    this.api.get<Asset>(`/assets/${id}/`).subscribe({
      next: (a) => {
        const patch: Record<string, unknown> = {
          name: a.name,
          description: a.description ?? '',
          manufacturer: a.manufacturer ?? '',
          model: a.model ?? '',
          serial_number: a.serial_number ?? '',
          production_year: a.production_year != null ? String(a.production_year) : '',
          purchase_date: a.purchase_date ?? '',
          initial_value: a.initial_value ?? '',
          depreciation_value: a.depreciation_value ?? '',
          status: a.status,
          category_id: a.category?.id ?? null,
          current_location_id: a.current_location?.id ?? null,
          responsible_person_id: null,
        };

        const respId = this.users().find((u) => u.label === a.responsible_person);
        if (respId) patch['responsible_person_id'] = respId.value;

        this.form.patchValue(patch);
        this.initialValue = { ...this.form.getRawValue() };
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać zasobu.');
        this.router.navigate(['/app/assets']);
      },
    });
  }

  private toNumberOrNull(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isNaN(n) ? null : n;
  }

  private toStringOrNull(value: unknown): string | null {
    if (value === null || value === undefined || value === '') return null;
    return String(value);
  }

  private loadCategories(): void {
    this.api.getPaginated<Category>('/categories/', { page_size: 1000 }).subscribe({
      next: (res) => {
        this.categories.set(res.results.map((c) => ({ value: c.id, label: c.name })));
        this.reloadResponsibleIfPossible();
      },
    });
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
        this.reloadResponsibleIfPossible();
      },
      error: () => {
        this.users.set([]);
      },
    });
  }

  private reloadResponsibleIfPossible(): void {
    const id = this.assetId();
    if (!id || this.users().length === 0) return;
    if (this.form.controls.responsible_person_id.value) return;

    this.api.get<Asset>(`/assets/${id}/`).subscribe({
      next: (a) => {
        if (a.responsible_person) {
          const match = this.users().find((u) => u.label === a.responsible_person);
          if (match) {
            this.form.patchValue({ responsible_person_id: match.value as number });
            this.initialValue['responsible_person_id'] = match.value;
          }
        }
      },
    });
  }
}
