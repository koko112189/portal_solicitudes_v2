import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApprovalsApiService } from '../../../core/services/approvals-api.service';
import { extractApiErrorMessage } from '../../../core/utils/extract-api-error';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './change-password.component.html',
  styleUrl: './change-password.component.scss',
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApprovalsApiService);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', Validators.required],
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

    this.api.changePassword({
      currentPassword: value.currentPassword,
      newPassword: value.newPassword,
      confirmPassword: value.confirmPassword,
    }).subscribe({
      next: response => {
        this.success.set(response.message);
        this.form.reset();
      },
      error: err => {
        this.loading.set(false);
        this.error.set(extractApiErrorMessage(err, 'No fue posible cambiar la contraseña.'));
      },
      complete: () => this.loading.set(false),
    });
  }
}
