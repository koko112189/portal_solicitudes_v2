import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TenantService } from '../services/tenant.service';

export const tenantInterceptor: HttpInterceptorFn = (req, next) => {
  const tenant = inject(TenantService);
  const tenantCode = tenant.getTenantCode();

  if (!tenantCode) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        'X-Tenant-Id': tenantCode,
      },
    }),
  );
};
