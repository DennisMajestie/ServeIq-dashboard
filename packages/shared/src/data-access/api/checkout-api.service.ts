import { Inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApiService } from './base-api.service';
import { API_CONFIG, buildUrl } from './api.config';
import { ENVIRONMENT_CONFIG, EnvironmentConfig } from './environment.token';

export type CheckoutMode = 'test' | 'live';

/** A merchant account guests can pay into from their phones. */
export interface CheckoutProvider {
  id: string;
  label: string;
  enabled: boolean;
  mode: CheckoutMode;
  /** Why guests cannot see it although it is switched on. */
  hiddenReason: string | null;
  /** The webhook address to paste into the provider's own dashboard. */
  notifyUrl: string | null;
  /** Secrets arrive masked. Sending the mask back keeps the saved value. */
  fields: { key: string; label: string; secret: boolean; value: string }[];
}

/** Money that arrived online but could not be matched to its bill. */
export interface PaymentAttention {
  id: string;
  place: string | null;
  payerName: string | null;
  providerLabel: string;
  reference: string;
  providerReference: string | null;
  paidAmountKobo: number | null;
  expectedAmountKobo: number;
  billPaid: boolean;
  advice: string;
  at: string;
}

/** Online guest payments: merchant accounts, and payments that need a person. */
@Injectable({ providedIn: 'root' })
export class CheckoutApiService extends BaseApiService {
  constructor(http: HttpClient, @Inject(ENVIRONMENT_CONFIG) env: EnvironmentConfig) {
    super(http, env);
  }

  providers(branchId: string): Observable<CheckoutProvider[]> {
    return this.get<CheckoutProvider[]>(API_CONFIG.endpoints.checkout.providers, undefined, {
      branch_id: branchId,
    });
  }

  saveProvider(
    branchId: string,
    id: string,
    data: { enabled: boolean; mode: CheckoutMode; keys: Record<string, string> },
  ): Observable<CheckoutProvider> {
    const url = buildUrl(API_CONFIG.endpoints.checkout.provider, { id });
    return this.put<CheckoutProvider>(`${url}?branch_id=${encodeURIComponent(branchId)}`, data);
  }

  attention(branchId: string): Observable<PaymentAttention[]> {
    return this.get<PaymentAttention[]>(API_CONFIG.endpoints.checkout.attention, undefined, {
      branch_id: branchId,
    });
  }

  resolve(branchId: string, id: string, note: string): Observable<{ resolved: boolean }> {
    const url = buildUrl(API_CONFIG.endpoints.checkout.resolve, { id });
    return this.post<{ resolved: boolean }>(`${url}?branch_id=${encodeURIComponent(branchId)}`, {
      note,
    });
  }
}
