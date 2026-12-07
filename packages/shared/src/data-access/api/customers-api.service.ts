import { Inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { BaseApiService } from './base-api.service';
import { API_CONFIG, buildUrl } from './api.config';
import { handleApiError } from './api-error';
import { ENVIRONMENT_CONFIG, EnvironmentConfig } from './environment.token';
import {
  CustomerListResponse,
  CustomerProfile,
  CustomerQuery,
  RegisterCustomerRequest,
  snakeToCamel,
  UpdateConsentRequest,
  UpdateCustomerRequest,
} from '../../models';

@Injectable({ providedIn: 'root' })
export class CustomersApiService extends BaseApiService {
  constructor(
    http: HttpClient,
    @Inject(ENVIRONMENT_CONFIG) env: EnvironmentConfig
  ) {
    super(http, env);
  }

  list(query: CustomerQuery = {}): Observable<CustomerListResponse> {
    const params: Record<string, string> = {};
    if (query.page) params['page'] = String(query.page);
    if (query.limit) params['limit'] = String(query.limit);
    if (query.search) params['search'] = query.search;
    if (query.status) params['status'] = query.status;
    if (query.source) params['source'] = query.source;
    if (query.branchId) params['branch_id'] = query.branchId;
    return this.getPaginated<CustomerListResponse>(
      API_CONFIG.endpoints.customers.list,
      undefined,
      params
    );
  }

  getProfile(id: string): Observable<CustomerProfile> {
    return this.get<CustomerProfile>(
      buildUrl(API_CONFIG.endpoints.customers.get, { id })
    );
  }

  create(data: RegisterCustomerRequest): Observable<CustomerProfile> {
    return this.post<CustomerProfile>(API_CONFIG.endpoints.customers.create, data);
  }

  register(data: RegisterCustomerRequest): Observable<CustomerProfile & { accessToken: string }> {
    return this.post<CustomerProfile & { accessToken: string }>(
      API_CONFIG.endpoints.customers.publicRegister,
      data
    );
  }

  me(token: string): Observable<CustomerProfile> {
    return this.http
      .get<any>(`${this.apiUrl}${API_CONFIG.endpoints.customers.me}`, {
        headers: { 'x-customer-token': token },
      })
      .pipe(
        map(res => {
          const data = res && typeof res === 'object' && 'data' in res ? res.data : res;
          return snakeToCamel<CustomerProfile>(data);
        }),
        catchError(handleApiError)
      );
  }

  update(id: string, data: UpdateCustomerRequest): Observable<CustomerProfile> {
    return this.patch<CustomerProfile>(
      buildUrl(API_CONFIG.endpoints.customers.update, { id }),
      data
    );
  }

  setConsent(id: string, data: UpdateConsentRequest): Observable<CustomerProfile> {
    return this.patch<CustomerProfile>(
      buildUrl(API_CONFIG.endpoints.customers.consent, { id }),
      data
    );
  }
}
