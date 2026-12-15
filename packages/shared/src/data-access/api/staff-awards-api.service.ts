import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from './api.config';
import { BaseApiService } from './base-api.service';

export type AwardRole = 'waiter' | 'chef';
export type AwardMeasure = 'rating' | 'speed' | 'sales' | 'reliability' | 'on_time' | 'dishes';

export interface AwardSettings {
  waiter: { rating: number; speed: number; sales: number; reliability: number };
  chef: { onTime: number; dishes: number; reliability: number };
  minDays: number;
  callMinutes: number;
  serveMinutes: number;
  shareWithStaff: boolean;
}

export interface AwardMeasureResult {
  measure: AwardMeasure;
  points: number;
  /** 0 when nobody has any records for this yet. */
  outOf: number;
  value: number | null;
  basedOn: number;
}

export interface AwardScore {
  userId: string;
  name: string;
  avatarUrl: string | null;
  score: number;
  days: number;
  qualified: boolean;
  measures: AwardMeasureResult[];
}

export interface AwardWinner {
  month: string;
  role: AwardRole;
  userId: string;
  name: string;
  score: number;
  confirmedAt: string;
}

export interface AwardMonth {
  branchName: string;
  month: string;
  currentMonth: string;
  finished: boolean;
  settings: AwardSettings;
  waiter: AwardScore[];
  chef: AwardScore[];
  winners: AwardWinner[];
}

/** Staff of the month: scores, the points behind them, and confirmed winners. */
@Injectable({ providedIn: 'root' })
export class StaffAwardsApiService extends BaseApiService {
  getMonth(branchId: string, month: string): Observable<AwardMonth> {
    return this.get<AwardMonth>(API_CONFIG.endpoints.staffAwards.month, undefined, {
      ...this.branch(branchId),
      ...(month ? { month } : {}),
    });
  }

  getHistory(branchId: string): Observable<AwardWinner[]> {
    return this.get<AwardWinner[]>(
      API_CONFIG.endpoints.staffAwards.history,
      undefined,
      this.branch(branchId),
    );
  }

  saveSettings(branchId: string, settings: AwardSettings): Observable<AwardSettings> {
    return this.put<AwardSettings>(
      this.scoped(API_CONFIG.endpoints.staffAwards.settings, branchId),
      settings,
    );
  }

  confirm(
    branchId: string,
    award: { month: string; role: AwardRole; userId: string },
  ): Observable<AwardWinner[]> {
    return this.post<AwardWinner[]>(
      this.scoped(API_CONFIG.endpoints.staffAwards.confirm, branchId),
      award,
    );
  }

  private branch(branchId: string): Record<string, string> {
    return branchId ? { branch_id: branchId } : {};
  }

  private scoped(url: string, branchId: string): string {
    return branchId ? `${url}?branch_id=${encodeURIComponent(branchId)}` : url;
  }
}
