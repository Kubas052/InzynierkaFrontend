import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth';
import { Card } from '../../../shared/ui/card/card';
import { Input } from '../../../shared/ui/input/input';
import { Button } from '../../../shared/ui/button/button';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Card, Input, Button],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected error = signal<string | null>(null);

  protected form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  protected get usernameError(): string {
    const c = this.form.controls.username;
    return c.touched && c.hasError('required') ? 'Pole jest wymagane' : '';
  }

  protected get passwordError(): string {
    const c = this.form.controls.password;
    return c.touched && c.hasError('required') ? 'Pole jest wymagane' : '';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/app/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: () => this.error.set('Nieprawidłowa nazwa użytkownika lub hasło.'),
    });
  }
}
