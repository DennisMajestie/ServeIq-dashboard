import { Inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EMPTY, Observable } from 'rxjs';
import { expand, map, reduce } from 'rxjs/operators';
import { BaseApiService } from './base-api.service';
import { API_CONFIG, buildUrl } from './api.config';
import { ENVIRONMENT_CONFIG, EnvironmentConfig } from './environment.token';
import { ShiftTemplate, CreateShiftTemplateRequest } from '../../models';

export interface AdminBusiness {
  id: string;
  name: string;
  slug: string;
  type: string;
  email: string;
  phone?: string;
  address?: string;
  country?: string;
  currency: string;
  // snake_case (from API)
  subscription_plan: string;
  subscription_status?: string;
  subscription_expires_at?: string;
  is_active: boolean;
  created_at: string;
  branches?: { id: string; name: string }[];
  owner?: { id: string; full_name?: string; fullName?: string; email?: string };

  // camelCase aliases (optional) used after client-side conversion
  subscriptionPlan?: string;
  subscriptionStatus?: string;
  subscriptionExpiresAt?: string;
  ownerName?: string | null;
  ownerEmail?: string | null;
  isActive?: boolean;
  createdAt?: string;
}

export interface AdminBusinessPage {
  data: AdminBusiness[];
  total?: number;
  page?: number;
  perPage?: number;
}

/** One person on the platform. Safe fields only. */
export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  businessId?: string | null;
  branchId?: string | null;
  isActive: boolean;
  createdAt: string;
}

/** One message from a payment provider, whatever happened to it. */
export interface AdminWebhookEvent {
  id: string;
  provider: string;
  branchId?: string | null;
  reference?: string | null;
  amountKobo?: number | null;
  signatureStatus: string;
  outcome: string;
  httpStatus: number;
  errorMessage?: string | null;
  payload?: unknown;
  createdAt: string;
}

export interface AdminWebhookHealth {
  provider: string;
  lastEventAt?: string | null;
  lastVerifiedAt?: string | null;
  lastSettledAt?: string | null;
  total: number;
  settled: number;
  invalidSignature: number;
  unverifiable: number;
  amountMismatch: number;
  noBill: number;
  errors: number;
}

export type SubscriptionFilter =
  'all' | 'active' | 'expired' | 'trialing' | 'past_due' | 'canceled';

export interface AdminPaymentProvider {
  id: string;
  name: string;
  label: string;
  type: 'manual' | 'webhook';
  verification_method?: 'hmac-sha512' | 'rsa' | 'none';
  config: Record<string, string>;
  is_active: boolean;
  created_at: string;
  updated_at: string;

  // camelCase aliases (after BaseApiService's snake→camel transform)
  isActive?: boolean;
  verificationMethod?: 'hmac-sha512' | 'rsa' | 'none';
}

export interface CreateAdminPaymentProviderInput {
  name: string;
  label: string;
  type?: 'manual' | 'webhook';
  verification_method?: 'hmac-sha512' | 'rsa' | 'none';
  config?: Record<string, string>;
  is_active?: boolean;
}

export interface AdminSystemHealth {
  status: string;
  timestamp: string;
  uptimeSeconds?: number;
  database: {
    connected?: boolean;
    latencyMs?: number | null;
  };
  environment?: string;
  nodeVersion?: string;
  process?: {
    pid?: number;
    memoryUsedMb?: number;
    memoryHeapUsedMb?: number;
    cpuCores?: number;
    loadAvg?: number[];
  };
  syncQueue?: {
    total?: number;
    pending?: number;
    failed?: number;
  };
}

export interface AdminAuditLog {
  id: string;
  branchId: string;
  branchName?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  businessName?: string;
  businessCurrency?: string;
  action: string;
  entityId?: string;
  entityType?: string;
  payload?: any;
  createdAt: string;
}

export interface AdminAuditLogResponse {
  data: AdminAuditLog[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AdminFeedback {
  id: string;
  business_id: string;
  branch_id?: string | null;
  user_id?: string | null;
  category: string;
  message: string;
  screenshot?: string | null;
  url?: string | null;
  user_agent?: string | null;
  status: string;
  admin_notes?: string | null;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    full_name?: string;
    fullName?: string;
    email?: string;
    role?: string;
  } | null;
}

export interface AdminFeedbackResponse {
  data: AdminFeedback[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AdminRevenueSeries {
  month: string;
  revenueKobo?: number;
  count?: number;
}

export interface AdminRevenue {
  mrr?: Record<string, number>;
  arr?: Record<string, number>;
  recurringSubscribers?: number;
  monthlyRevenue?: AdminRevenueSeries[];
  monthlyNewBusinesses?: AdminRevenueSeries[];
}

export interface AdminSubscriptionBreakdownEntry {
  plan?: string;
  count?: number;
}

export interface AdminSubscriptionStatusEntry {
  status?: string;
  count?: number;
}

export interface AdminRecentBusiness {
  id: string;
  name: string;
  slug: string;
  type: string;
  email: string;
  is_active: boolean;
  subscription_plan: string;
  created_at: string;
}

export interface AdminStats {
  totalBusinesses?: number;
  activeBusinesses?: number;
  inactiveBusinesses?: number;
  subscriptionActive?: number;
  subscriptionExpired?: number;
  subscriptionPastDue?: number;
  subscriptionTrialing?: number;
  subscriptionCanceled?: number;
  totalBranches?: number;
  totalWaiters?: number;
  totalStaff?: number;
  totalManagers?: number;
  totalCashiers?: number;
  totalRevenueKobo?: number;
  newBusinessesThisMonth?: number;
  subscriptionBreakdown?: AdminSubscriptionBreakdownEntry[];
  subscriptionStatusBreakdown?: AdminSubscriptionStatusEntry[];
  recentBusinesses?: AdminRecentBusiness[];
}

@Injectable({ providedIn: 'root' })
export class AdminApiService extends BaseApiService {
  constructor(http: HttpClient, @Inject(ENVIRONMENT_CONFIG) env: EnvironmentConfig) {
    super(http, env);
  }

  listBusinesses(page?: number, perPage?: number): Observable<AdminBusinessPage> {
    const queryParams: Record<string, string> = {};
    if (page) queryParams['page'] = String(page);
    if (perPage) queryParams['per_page'] = String(perPage);
    return this.getPaginated<AdminBusinessPage>(
      API_CONFIG.endpoints.admin.businesses,
      undefined,
      Object.keys(queryParams).length ? queryParams : undefined,
    );
  }

  /** Every business, page by page. The backend allows at most 100 per page. */
  listAllBusinesses(): Observable<AdminBusiness[]> {
    const perPage = 100;
    return this.listBusinesses(1, perPage).pipe(
      expand((res, index) =>
        res.data.length === perPage && (index + 1) * perPage < (res.total ?? 0)
          ? this.listBusinesses(index + 2, perPage)
          : EMPTY,
      ),
      map((res) => res.data),
      reduce((all, page) => [...all, ...page], [] as AdminBusiness[]),
    );
  }

  /** Signs everyone in the business out, on every device. */
  forceLogoutBusiness(id: string): Observable<unknown> {
    return this.post(buildUrl(API_CONFIG.endpoints.admin.businessLogout, { id }), {});
  }

  /** Newest first. The backend returns at most 100 and no total. */
  searchUsers(filters: {
    q?: string;
    business_id?: string;
    role?: string;
    limit?: number;
  }): Observable<AdminUser[]> {
    return this.get<AdminUser[]>(API_CONFIG.endpoints.admin.users, undefined, query(filters));
  }

  setUserActive(id: string, isActive: boolean): Observable<unknown> {
    return this.patch(buildUrl(API_CONFIG.endpoints.admin.userStatus, { id }), { isActive });
  }

  forceLogoutUser(id: string): Observable<unknown> {
    return this.post(buildUrl(API_CONFIG.endpoints.admin.userLogout, { id }), {});
  }

  listWebhookEvents(filters: {
    provider?: string;
    branch_id?: string;
    outcome?: string;
    signature_status?: string;
    limit?: number;
    before?: string;
  }): Observable<AdminWebhookEvent[]> {
    return this.get<AdminWebhookEvent[]>(
      API_CONFIG.endpoints.admin.webhookEvents,
      undefined,
      query(filters),
    );
  }

  getWebhookHealth(windowHours: number): Observable<AdminWebhookHealth[]> {
    return this.get<AdminWebhookHealth[]>(API_CONFIG.endpoints.admin.webhookHealth, undefined, {
      window_hours: String(windowHours),
    });
  }

  /** Puts one branch on a plan until a date, starting now. */
  grantSubscription(
    branchId: string,
    planId: string,
    currentPeriodEnd: string,
  ): Observable<unknown> {
    return this.post(API_CONFIG.endpoints.subscriptions.adminGrant, {
      branchId,
      planId,
      currentPeriodEnd,
    });
  }

  /** The grace period then ends this many days from today. */
  extendGrace(branchId: string, days: number): Observable<unknown> {
    return this.post(API_CONFIG.endpoints.subscriptions.adminExtendGrace, { branchId, days });
  }

  getBusiness(id: string): Observable<AdminBusiness> {
    return this.get<AdminBusiness>(buildUrl(API_CONFIG.endpoints.admin.business, { id }));
  }

  updateBusiness(id: string, data: Partial<AdminBusiness>): Observable<AdminBusiness> {
    return this.patch<AdminBusiness>(buildUrl(API_CONFIG.endpoints.admin.business, { id }), data);
  }

  toggleBusinessActive(id: string, isActive: boolean): Observable<AdminBusiness> {
    return this.updateBusiness(id, { is_active: isActive } as Partial<AdminBusiness>);
  }

  getStats(): Observable<AdminStats> {
    return this.get<AdminStats>(API_CONFIG.endpoints.admin.stats);
  }

  getSystemHealth(): Observable<AdminSystemHealth> {
    return this.get<AdminSystemHealth>(API_CONFIG.endpoints.admin.systemHealth);
  }

  getRevenue(months?: number): Observable<AdminRevenue> {
    const params: Record<string, string> | undefined = months
      ? { months: String(months) }
      : undefined;
    return this.get<AdminRevenue>(API_CONFIG.endpoints.admin.revenue, undefined, params);
  }

  getAdminAuditLogs(params?: Record<string, string | number>): Observable<AdminAuditLogResponse> {
    const queryParams: Record<string, string> = {};
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        queryParams[key] = String(value);
      }
    }
    return this.getPaginated<AdminAuditLogResponse>(
      API_CONFIG.endpoints.admin.auditLogs,
      undefined,
      Object.keys(queryParams).length ? queryParams : undefined,
    );
  }

  getAdminFeedback(params?: Record<string, string | number>): Observable<AdminFeedbackResponse> {
    const queryParams: Record<string, string> = {};
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        queryParams[key] = String(value);
      }
    }
    return this.getPaginated<AdminFeedbackResponse>(
      API_CONFIG.endpoints.admin.feedback,
      undefined,
      Object.keys(queryParams).length ? queryParams : undefined,
    );
  }

  updateFeedbackStatus(id: string, status: string, adminNotes?: string): Observable<AdminFeedback> {
    return this.patch<AdminFeedback>(buildUrl(API_CONFIG.endpoints.admin.feedbackStatus, { id }), {
      status,
      admin_notes: adminNotes,
    });
  }

  /** Ends the subscription this many days from today. It does not add to the time left. */
  extendSubscription(businessId: string, days = 30): Observable<any> {
    return this.post<any>(API_CONFIG.endpoints.admin.extend, { business_id: businessId, days });
  }

  listPaymentProviders(includeInactive = true): Observable<AdminPaymentProvider[]> {
    return this.get<AdminPaymentProvider[]>(
      API_CONFIG.endpoints.admin.paymentProviders,
      undefined,
      { include_inactive: String(includeInactive) },
    );
  }

  createPaymentProvider(data: CreateAdminPaymentProviderInput): Observable<AdminPaymentProvider> {
    return this.post<AdminPaymentProvider>(API_CONFIG.endpoints.admin.paymentProviders, data);
  }

  updatePaymentProvider(
    id: string,
    data: Partial<CreateAdminPaymentProviderInput>,
  ): Observable<AdminPaymentProvider> {
    return this.patch<AdminPaymentProvider>(
      buildUrl(API_CONFIG.endpoints.admin.paymentProvider, { id }),
      data,
    );
  }

  deletePaymentProvider(id: string): Observable<{ id: string }> {
    return this.delete<{ id: string }>(
      buildUrl(API_CONFIG.endpoints.admin.paymentProvider, { id }),
    );
  }

  listBusinessShiftTemplates(businessId: string): Observable<ShiftTemplate[]> {
    return this.get<ShiftTemplate[]>(
      buildUrl(API_CONFIG.endpoints.admin.shiftTemplates, { businessId }),
    );
  }

  createBusinessShiftTemplate(
    businessId: string,
    data: CreateShiftTemplateRequest,
  ): Observable<ShiftTemplate> {
    return this.post<ShiftTemplate>(
      buildUrl(API_CONFIG.endpoints.admin.shiftTemplates, { businessId }),
      data,
    );
  }

  updateBusinessShiftTemplate(
    businessId: string,
    templateId: string,
    data: Partial<CreateShiftTemplateRequest>,
  ): Observable<ShiftTemplate> {
    return this.patch<ShiftTemplate>(
      buildUrl(API_CONFIG.endpoints.admin.shiftTemplate, { businessId, templateId }),
      data,
    );
  }

  deleteBusinessShiftTemplate(
    businessId: string,
    templateId: string,
  ): Observable<{ success: boolean }> {
    return this.delete<{ success: boolean }>(
      buildUrl(API_CONFIG.endpoints.admin.shiftTemplate, { businessId, templateId }),
    );
  }
}

/** Leaves out filters that are not set. */
function query(filters: Record<string, string | number | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => [key, String(value)]),
  );
}
