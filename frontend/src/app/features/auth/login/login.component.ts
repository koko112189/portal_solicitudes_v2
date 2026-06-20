import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ApprovalsApiService } from '../../../core/services/approvals-api.service';
import { extractApiErrorMessage } from '../../../core/utils/extract-api-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApprovalsApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    companyNit: ['', Validators.required],
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      void this.router.navigate(['/requests']);
      return;
    }

    if (this.route.snapshot.queryParamMap.get('sessionExpired') === '1') {
      this.error.set('Tu sesión expiró. Ingresa nuevamente.');
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    this.api.login({
      companyNit: value.companyNit.trim(),
      username: value.username.trim(),
      password: value.password,
    }).subscribe({
      next: response => {
        this.auth.persistSession(response);
        void this.router.navigate(['/requests']);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(extractApiErrorMessage(err, 'No fue posible iniciar sesión.'));
      },
      complete: () => this.loading.set(false),
    });
  }
}
