import { Injectable } from '@angular/core';

const TENANT_KEY = 'approvals_tenant';

@Injectable({ providedIn: 'root' })
export class TenantService {
  getTenantCode(): string {
    return localStorage.getItem(TENANT_KEY) ?? '';
  }

  setTenantCode(code: string): void {
    localStorage.setItem(TENANT_KEY, code.trim());
  }

  clearTenantCode(): void {
    localStorage.removeItem(TENANT_KEY);
  }
}
