import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { Group, Permission, User } from '../../../core/models/user.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Input } from '../../../shared/ui/input/input';
import { PermissionPicker } from '../../../shared/ui/permission-picker/permission-picker';

@Component({
  selector: 'app-group-form',
  imports: [ReactiveFormsModule, PageHeader, Card, Button, Input, PermissionPicker],
  templateUrl: './group-form.html',
  styleUrl: './group-form.css',
})
export class GroupForm implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private notify = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected saving = signal(false);
  protected loading = signal(false);
  protected isEdit = signal(false);
  protected groupId = signal<number | null>(null);
  protected permissions = signal<Permission[]>([]);

  protected form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    is_active: [true],
    permission_ids: [[] as number[]],
  });

  ngOnInit(): void {
    this.loadPermissions();

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit.set(true);
      this.groupId.set(id);
      this.loadGroup(id);
    }
  }

  protected get nameError(): string {
    const c = this.form.controls.name;
    if (c.touched && c.hasError('required')) return 'Pole jest wymagane';
    return '';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name,
      is_active: raw.is_active,
      permission_ids: raw.permission_ids,
    };

    this.saving.set(true);
    if (this.isEdit() && this.groupId()) {
      this.api.patch<Group>(`/groups/${this.groupId()}/`, payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.notify.success('Grupa została zaktualizowana.');
          this.router.navigate(['/app/groups']);
        },
        error: () => {
          this.saving.set(false);
          this.notify.error('Nie udało się zapisać zmian.');
        },
      });
    } else {
      this.api.post<Group>('/groups/', payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.notify.success('Grupa została dodana.');
          this.router.navigate(['/app/groups']);
        },
        error: () => {
          this.saving.set(false);
          this.notify.error('Nie udało się dodać grupy.');
        },
      });
    }
  }

  protected cancel(): void {
    this.router.navigate(['/app/groups']);
  }

  private loadPermissions(): void {
    this.api.get<{ message: string; data: Permission[] }>('/permissions/').subscribe({
      next: (res) => {
        this.permissions.set(res.data);
      },
    });
  }

  private loadGroup(id: number): void {
    this.loading.set(true);
    this.api.get<Group>(`/groups/${id}/`).subscribe({
      next: (g) => {
        this.form.patchValue({
          name: g.name,
          is_active: g.is_active ?? true,
          permission_ids: g.permissions?.map((p) => p.id) ?? [],
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać grupy.');
        this.router.navigate(['/app/groups']);
      },
    });
  }
}
