import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { Group, User } from '../../../core/models/user.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Input } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';

@Component({
  selector: 'app-user-form',
  imports: [ReactiveFormsModule, PageHeader, Card, Button, Input, Select],
  templateUrl: './user-form.html',
  styleUrl: './user-form.css',
})
export class UserForm implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private notify = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected saving = signal(false);
  protected loading = signal(false);
  protected isEdit = signal(false);
  protected userId = signal<number | null>(null);
  protected groupOptions = signal<SelectOption[]>([]);

  protected form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.email]],
    first_name: [''],
    last_name: [''],
    phone: [''],
    department: [''],
    password: [''],
    is_active: [true],
    group_ids: [[] as number[]],
  });

  ngOnInit(): void {
    this.loadGroups();

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit.set(true);
      this.userId.set(id);
      this.loadUser(id);
    }
  }

  protected get usernameError(): string {
    const c = this.form.controls.username;
    if (c.touched && c.hasError('required')) return 'Pole jest wymagane';
    return '';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload: Record<string, unknown> = {
      username: raw.username,
      email: raw.email || '',
      first_name: raw.first_name || '',
      last_name: raw.last_name || '',
      phone: raw.phone || null,
      department: raw.department || null,
      is_active: raw.is_active,
      group_ids: raw.group_ids,
    };

    if (!this.isEdit() && raw.password) {
      payload['password'] = raw.password;
    }

    this.saving.set(true);
    if (this.isEdit() && this.userId()) {
      this.api.patch<User>(`/users/${this.userId()}/`, payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.notify.success('Użytkownik został zaktualizowany.');
          this.router.navigate(['/app/users']);
        },
        error: () => {
          this.saving.set(false);
          this.notify.error('Nie udało się zapisać zmian.');
        },
      });
    } else {
      this.api.post<User>('/users/', payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.notify.success('Użytkownik został dodany.');
          this.router.navigate(['/app/users']);
        },
        error: () => {
          this.saving.set(false);
          this.notify.error('Nie udało się dodać użytkownika.');
        },
      });
    }
  }

  protected cancel(): void {
    this.router.navigate(['/app/users']);
  }

  private loadGroups(): void {
    this.api.getPaginated<Group>('/groups/', { page_size: 1000 }).subscribe({
      next: (res) => {
        this.groupOptions.set(res.results.map((g) => ({ value: g.id, label: g.name })));
      },
    });
  }

  private loadUser(id: number): void {
    this.loading.set(true);
    this.api.get<User>(`/users/${id}/`).subscribe({
      next: (u) => {
        this.form.patchValue({
          username: u.username,
          email: u.email,
          first_name: u.first_name,
          last_name: u.last_name,
          phone: u.phone ?? '',
          department: u.department ?? '',
          is_active: u.is_active,
          group_ids: u.groups.map((g) => g.id),
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać użytkownika.');
        this.router.navigate(['/app/users']);
      },
    });
  }
}
