import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { Category } from '../../../core/models/asset.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Input } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';

@Component({
  selector: 'app-category-form',
  imports: [ReactiveFormsModule, PageHeader, Card, Button, Input, Select],
  templateUrl: './category-form.html',
  styleUrl: './category-form.css',
})
export class CategoryForm implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private notify = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected saving = signal(false);
  protected loading = signal(false);
  protected isEdit = signal(false);
  protected categoryId = signal<number | null>(null);
  protected parentOptions = signal<SelectOption[]>([]);

  protected form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    parent: [null as number | null],
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit.set(true);
      this.categoryId.set(id);
    }

    this.loadParents();
    if (id) this.loadCategory(id);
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
    const payload = { name: raw.name, parent: raw.parent };

    this.saving.set(true);
    if (this.isEdit() && this.categoryId()) {
      this.api.patch<Category>(`/categories/${this.categoryId()}/`, payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.notify.success('Kategoria została zaktualizowana.');
          this.router.navigate(['/app/categories']);
        },
        error: () => {
          this.saving.set(false);
          this.notify.error('Nie udało się zapisać zmian.');
        },
      });
    } else {
      this.api.post<Category>('/categories/', payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.notify.success('Kategoria została dodana.');
          this.router.navigate(['/app/categories']);
        },
        error: () => {
          this.saving.set(false);
          this.notify.error('Nie udało się dodać kategorii.');
        },
      });
    }
  }

  protected cancel(): void {
    this.router.navigate(['/app/categories']);
  }

  private loadParents(): void {
    this.api.getPaginated<Category>('/categories/', { page_size: 1000 }).subscribe({
      next: (res) => {
        const currentId = this.categoryId();
        this.parentOptions.set([
          { value: '', label: 'Brak (kategoria główna)' },
          ...res.results
            .filter((c) => c.id !== currentId)
            .map((c) => ({ value: c.id, label: c.name })),
        ]);
      },
    });
  }

  private loadCategory(id: number): void {
    this.loading.set(true);
    this.api.get<Category>(`/categories/${id}/`).subscribe({
      next: (c) => {
        this.form.patchValue({ name: c.name, parent: c.parent ?? null });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać kategorii.');
        this.router.navigate(['/app/categories']);
      },
    });
  }
}
