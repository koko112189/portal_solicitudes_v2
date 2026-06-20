import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApprovalsApiService } from '../../../core/services/approvals-api.service';
import { AbsenceType, ApprovalRequestDetail } from '../../../core/models/api.models';
import { extractApiErrorMessage } from '../../../core/utils/extract-api-error';

@Component({
  selector: 'app-request-detail',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DatePipe],
  templateUrl: './request-detail.component.html',
  styleUrl: './request-detail.component.scss',
})
export class RequestDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApprovalsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly detail = signal<ApprovalRequestDetail | null>(null);
  readonly absenceTypes = signal<AbsenceType[]>([]);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly isPending = computed(() => this.detail()?.status?.toLowerCase() === 'pendiente');
  readonly requestType = computed(() => this.detail()?.requestType?.trim().toLowerCase() ?? '');

  readonly form = this.fb.nonNullable.group({
    decision: ['aprobado', Validators.required],
    comment: [''],
    payrollConceptId: [null as number | null],
    startDate: [''],
    capital: [null as number | null],
    term: [null as number | null],
    rate: [null as number | null],
    installment: [null as number | null],
    days: [null as number | null],
    hours: [null as number | null],
    severanceValue: [null as number | null],
    absenceTypeId: [null as number | null],
    severanceType: [null as number | null],
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      void this.router.navigate(['/requests']);
      return;
    }

    this.api.getRequest(id).subscribe({
      next: detail => {
        this.detail.set(detail);
        this.loading.set(false);
        if (detail.requestType.trim().toLowerCase() === 'permisos') {
          this.loadAbsenceTypes();
        }
      },
      error: err => {
        this.loading.set(false);
        this.error.set(extractApiErrorMessage(err, 'No fue posible cargar la solicitud.'));
      },
    });
  }

  submit(): void {
    const detail = this.detail();
    if (!detail || !this.isPending()) {
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);
    this.success.set(null);

    this.api.decide(detail.id, {
      decision: value.decision,
      comment: value.comment.trim() || null,
      payrollConceptId: value.payrollConceptId,
      startDate: value.startDate || null,
      capital: value.capital,
      term: value.term,
      rate: value.rate,
      installment: value.installment,
      days: value.days,
      hours: value.hours,
      severanceValue: value.severanceValue,
      absenceTypeId: value.absenceTypeId,
      severanceType: value.severanceType,
    }).subscribe({
      next: response => {
        this.success.set(response.message);
        this.detail.set({ ...detail, status: value.decision });
      },
      error: err => {
        this.submitting.set(false);
        this.error.set(extractApiErrorMessage(err, 'No fue posible registrar la decisión.'));
      },
      complete: () => this.submitting.set(false),
    });
  }

  private loadAbsenceTypes(): void {
    this.api.getAbsenceTypes().subscribe({
      next: response => this.absenceTypes.set(response.items),
      error: () => undefined,
    });
  }
}
