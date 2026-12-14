import { Inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApiService } from './base-api.service';
import { API_CONFIG } from './api.config';
import { ENVIRONMENT_CONFIG, EnvironmentConfig } from './environment.token';

export interface RewardsSummary {
  active: number;
  used: number;
  expired: number;
  discountGivenKobo: number;
}

/** Guest rewards across the business. */
@Injectable({ providedIn: 'root' })
export class RewardsApiService extends BaseApiService {
  constructor(http: HttpClient, @Inject(ENVIRONMENT_CONFIG) env: EnvironmentConfig) {
    super(http, env);
  }

  summary(): Observable<RewardsSummary> {
    return this.get<RewardsSummary>(API_CONFIG.endpoints.rewards.summary);
  }
}
