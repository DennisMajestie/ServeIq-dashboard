import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ENVIRONMENT_CONFIG, EnvironmentConfig } from '@ombria/shared';
import { Observable } from 'rxjs';

export interface FeedbackPayload {
  category: 'bug' | 'feature' | 'ux' | 'performance' | 'other';
  message: string;
  screenshot?: string;
  url?: string;
  userAgent?: string;
}

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly http = inject(HttpClient);
  private readonly env = inject<EnvironmentConfig>(ENVIRONMENT_CONFIG);

  submit(payload: FeedbackPayload): Observable<unknown> {
    return this.http.post(`${this.env.apiUrl}/api/v1/feedback`, payload);
  }
}
