import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApprovalsApiService } from '../../../core/services/approvals-api.service';
import { extractApiErrorMessage } from '../../../core/utils/extract-api-error';

@Component({
  selector: 'app-recover-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './recover-password.component.html',
  styleUrl: './recover-password.component.scss',
})
export class RecoverPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApprovalsApiService);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    companyNit: ['', Validators.required],
    identification: ['', Validators.required],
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

    this.api.recoverPassword({
      companyNit: value.companyNit.trim(),
      identification: value.identification.trim(),
    }).subscribe({
      next: response => this.success.set(response.message),
      error: err => {
        this.loading.set(false);
        this.error.set(extractApiErrorMessage(err, 'No fue posible recuperar la contraseña.'));
      },
      complete: () => this.loading.set(false),
    });
  }
}
