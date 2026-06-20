import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApprovalsApiService } from '../../../core/services/approvals-api.service';
import { extractApiErrorMessage } from '../../../core/utils/extract-api-error';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApprovalsApiService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    companyNit: ['', Validators.required],
    identification: ['', Validators.required],
    username: ['', Validators.required],
    password: ['', Validators.required],
    confirmPassword: ['', Validators.required],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);

    this.api.register({
      companyNit: value.companyNit.trim(),
      identification: value.identification.trim(),
      username: value.username.trim(),
      password: value.password,
      confirmPassword: value.confirmPassword,
    }).subscribe({
      next: response => {
        this.success.set(response.message);
        setTimeout(() => void this.router.navigate(['/login']), 2000);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(extractApiErrorMessage(err, 'No fue posible registrarse.'));
      },
      complete: () => this.loading.set(false),
    });
  }
}
