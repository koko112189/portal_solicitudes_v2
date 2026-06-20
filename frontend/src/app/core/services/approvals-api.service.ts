import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AbsenceTypeListResponse,
  ApprovalDecisionRequest,
  ApprovalDecisionResponse,
  ApprovalRequestDetail,
  ApprovalRequestListResponse,
  ApproverAuthResponse,
  MessageResponse,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApprovalsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/approvals`;

  login(payload: { companyNit: string; username: string; password: string }): Observable<ApproverAuthResponse> {
    return this.http.post<ApproverAuthResponse>(`${this.baseUrl}/auth/login`, payload);
  }

  register(payload: {
    companyNit: string;
    identification: string;
    username: string;
    password: string;
    confirmPassword: string;
  }): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/auth/register`, payload);
  }

  recoverPassword(payload: { companyNit: string; identification: string }): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/auth/recover-password`, payload);
  }

  changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/auth/change-password`, payload);
  }

  listRequests(status: 'pendiente' | 'procesados'): Observable<ApprovalRequestListResponse> {
    return this.http.get<ApprovalRequestListResponse>(`${this.baseUrl}/requests`, { params: { status } });
  }

  getRequest(id: number): Observable<ApprovalRequestDetail> {
    return this.http.get<ApprovalRequestDetail>(`${this.baseUrl}/requests/${id}`);
  }

  decide(id: number, payload: ApprovalDecisionRequest): Observable<ApprovalDecisionResponse> {
    return this.http.put<ApprovalDecisionResponse>(`${this.baseUrl}/requests/${id}/decision`, payload);
  }

  getAbsenceTypes(): Observable<AbsenceTypeListResponse> {
    return this.http.get<AbsenceTypeListResponse>(`${this.baseUrl}/catalogs/absence-types`);
  }
}
