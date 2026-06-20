import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApprovalsApiService } from '../../../core/services/approvals-api.service';
import { ApprovalRequestListItem } from '../../../core/models/api.models';
import { extractApiErrorMessage } from '../../../core/utils/extract-api-error';

type RequestTab = 'pendiente' | 'procesados';

@Component({
  selector: 'app-request-list',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './request-list.component.html',
  styleUrl: './request-list.component.scss',
})
export class RequestListComponent implements OnInit {
  private readonly api = inject(ApprovalsApiService);

  readonly activeTab = signal<RequestTab>('pendiente');
  readonly items = signal<ApprovalRequestListItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load(this.activeTab());
  }

  setTab(tab: RequestTab): void {
    if (this.activeTab() === tab) {
      return;
    }

    this.activeTab.set(tab);
    this.load(tab);
  }

  private load(status: RequestTab): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.listRequests(status).subscribe({
      next: response => this.items.set(response.items),
      error: err => {
        this.items.set([]);
        this.error.set(extractApiErrorMessage(err, 'No fue posible cargar las solicitudes.'));
      },
      complete: () => this.loading.set(false),
    });
  }
}
