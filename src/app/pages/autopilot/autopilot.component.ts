import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiApiService, showApiErrorToast } from '@ombria/shared';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';

export interface AutopilotChatMessage {
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly timestamp: Date;
}

@Component({
  selector: 'app-autopilot',
  imports: [DatePipe, FormsModule, UiBadgeComponent, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="autopilot">
      <header class="ap-head">
        <div>
          <h1>Autopilot AI</h1>
          <p class="muted">AI reasoning console, runtime core status, and API analysis.</p>
        </div>
      </header>

      <section class="hero-stats">
        <article class="card stat-card">
          <span class="stat-label">AI Analyses</span>
          <span class="stat-value num">{{ stats().analyses }}</span>
        </article>
        <article class="card stat-card">
          <span class="stat-label">Chat Sessions</span>
          <span class="stat-value num">{{ stats().chats }}</span>
        </article>
        <article class="card stat-card">
          <span class="stat-label">Success Rate</span>
          <span class="stat-value num">{{ stats().successRate }}%</span>
        </article>
      </section>

      <div class="bento-grid">
        <section class="card bento-card reasoning-stream">
          <div class="bento-header">
            <h2>AI Reasoning</h2>
            <app-ui-badge [tone]="aiLoading() ? 'info' : 'good'">
              {{ aiLoading() ? 'THINKING' : 'LIVE' }}
            </app-ui-badge>
          </div>

          <div class="chat-stream">
            @for (msg of messages(); track $index) {
              <div
                class="message"
                [class.message--user]="msg.role === 'user'"
                [class.message--assistant]="msg.role === 'assistant'"
              >
                <div class="msg-avatar" aria-hidden="true">
                  {{ msg.role === 'user' ? 'U' : 'AI' }}
                </div>
                <div class="msg-content">
                  <p>{{ msg.content }}</p>
                  <span class="msg-time num">{{ msg.timestamp | date: 'HH:mm:ss' }}</span>
                </div>
              </div>
            } @empty {
              <div class="empty-chat">
                <p>Ask the AI to generate business logic, analyze operations, or suggest improvements.</p>
              </div>
            }
          </div>

          <form class="chat-input" (submit)="onPromptSubmit($event)">
            <label class="sr" for="autopilot-prompt">AI Prompt</label>
            <input
              id="autopilot-prompt"
              type="text"
              [ngModel]="prompt()"
              (ngModelChange)="prompt.set($event)"
              name="prompt"
              placeholder="Ask the AI to generate logic or analyze..."
              [disabled]="aiLoading()"
            />
            <app-ui-button
              type="submit"
              [disabled]="aiLoading() || !prompt().trim()"
              [loading]="aiLoading()"
              (click)="sendPrompt()"
            >
              Send
            </app-ui-button>
          </form>
        </section>

        <section class="card bento-card status-core">
          <div class="core-ring" [class.is-active]="!aiLoading()">
            <div class="core-dot"></div>
          </div>
          <div class="core-info">
            <h3>Nemotron v1.0</h3>
            <p class="core-status" [class.is-online]="!aiLoading()" [class.is-thinking]="aiLoading()">
              {{ aiLoading() ? 'Processing...' : 'Online & Ready' }}
            </p>
          </div>
          <div class="core-metrics">
            <div class="metric">
              <span class="metric-value num">{{ responseTime() }}ms</span>
              <span class="metric-label">Avg Response</span>
            </div>
            <div class="metric">
              <span class="metric-value num">{{ messages().length }}</span>
              <span class="metric-label">Messages</span>
            </div>
          </div>
        </section>

        <section class="card bento-card plan-manifest">
          <div class="bento-header">
            <h2>API Analysis</h2>
            <app-ui-button
              variant="secondary"
              size="sm"
              [disabled]="aiLoading()"
              [loading]="aiLoading()"
              (click)="analyzeApi()"
            >
              {{ aiLoading() ? 'Analyzing...' : 'Run Analysis' }}
            </app-ui-button>
          </div>

          <div class="analysis-content">
            @if (!analysisResult() && !aiLoading()) {
              <div class="analysis-placeholder">
                <p>Click Run Analysis to analyze the ServeIQ API architecture.</p>
              </div>
            } @else if (aiLoading() && !analysisResult()) {
              <div class="analysis-placeholder" role="status">
                <p>Analyzing API structure...</p>
              </div>
            } @else if (analysisResult()) {
              <div class="analysis-result">
                <div class="result-text">{{ analysisResult() }}</div>
                <app-ui-button variant="ghost" size="sm" (click)="analysisResult.set(null)">
                  Clear
                </app-ui-button>
              </div>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    .autopilot {
      display: grid;
      gap: 20px;
    }
    .ap-head h1,
    .ap-head p,
    .bento-header h2,
    .core-info h3,
    .core-info p {
      margin: 0;
    }
    .hero-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
    }
    .stat-card {
      display: grid;
      gap: 6px;
    }
    .stat-label {
      font-size: var(--fs-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }
    .stat-value {
      font-size: var(--fs-2xl);
      font-weight: 700;
    }
    .bento-grid {
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 20px;
    }
    @media (max-width: 900px) {
      .bento-grid {
        grid-template-columns: 1fr;
      }
    }
    .bento-card {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .reasoning-stream,
    .plan-manifest {
      grid-column: 1 / -1;
    }
    .bento-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--line);
    }
    .chat-stream {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-height: 360px;
      overflow-y: auto;
      padding: 4px 0;
    }
    .message {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .message--user {
      flex-direction: row-reverse;
    }
    .msg-avatar {
      width: 32px;
      height: 32px;
      border-radius: var(--r-full);
      display: grid;
      place-items: center;
      font-size: var(--fs-xs);
      font-weight: 700;
      flex-shrink: 0;
      background: var(--accent-soft);
      color: var(--accent);
    }
    .message--user .msg-avatar {
      background: var(--well);
      color: var(--ink);
    }
    .msg-content {
      max-width: 72%;
      padding: 10px 14px;
      border-radius: var(--r-md);
      background: var(--well);
    }
    .message--user .msg-content {
      background: var(--accent-soft);
    }
    .msg-content p {
      margin: 0;
      white-space: pre-wrap;
      line-height: 1.5;
    }
    .msg-time {
      display: block;
      margin-top: 4px;
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    .empty-chat,
    .analysis-placeholder {
      padding: 28px 16px;
      text-align: center;
      color: var(--muted);
    }
    .empty-chat p,
    .analysis-placeholder p {
      margin: 0;
    }
    .chat-input {
      display: flex;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .chat-input input {
      flex: 1;
      height: 40px;
      padding: 0 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-sm);
      background: var(--well);
      color: var(--ink);
      font: inherit;
    }
    .chat-input input:disabled {
      opacity: 0.6;
    }
    .status-core {
      align-items: center;
      text-align: center;
      padding: 24px 20px;
    }
    .core-ring {
      width: 96px;
      height: 96px;
      border-radius: var(--r-full);
      border: 3px solid var(--line);
      display: grid;
      place-items: center;
    }
    .core-ring.is-active {
      border-color: var(--good);
    }
    .core-dot {
      width: 20px;
      height: 20px;
      border-radius: var(--r-full);
      background: var(--muted);
    }
    .core-ring.is-active .core-dot {
      background: var(--good);
    }
    .core-status {
      font-weight: 600;
      font-size: var(--fs-sm);
    }
    .core-status.is-online {
      color: var(--good);
    }
    .core-status.is-thinking {
      color: var(--accent);
    }
    .core-metrics {
      display: flex;
      gap: 28px;
    }
    .metric {
      display: grid;
      gap: 2px;
      text-align: center;
    }
    .metric-value {
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .metric-label {
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    .analysis-content {
      max-height: 360px;
      overflow-y: auto;
    }
    .analysis-result {
      display: grid;
      gap: 12px;
      justify-items: start;
    }
    .result-text {
      white-space: pre-wrap;
      line-height: 1.6;
    }
  `,
})
export class AutopilotComponent {
  private readonly aiApi = inject(AiApiService);

  readonly prompt = signal('');
  readonly messages = signal<AutopilotChatMessage[]>([]);
  readonly aiLoading = signal(false);
  readonly analysisResult = signal<string | null>(null);
  readonly responseTime = signal(0);

  readonly stats = computed(() => ({
    analyses: this.analysisResult() ? 1 : 0,
    chats: this.messages().length,
    successRate: 100,
  }));

  onPromptSubmit(event: Event): void {
    event.preventDefault();
    this.sendPrompt();
  }

  sendPrompt(): void {
    const text = this.prompt().trim();
    if (!text || this.aiLoading()) return;

    const userMsg: AutopilotChatMessage = {
      role: 'user',
      content: text,
      timestamp: new Date(),
    };
    this.messages.update((m) => [...m, userMsg]);
    this.prompt.set('');
    this.aiLoading.set(true);

    const start = performance.now();
    this.aiApi.generateLogic(text).subscribe({
      next: (res) => {
        const elapsed = Math.round(performance.now() - start);
        this.responseTime.set(elapsed);
        const assistantMsg: AutopilotChatMessage = {
          role: 'assistant',
          content: res.data || 'No response generated.',
          timestamp: new Date(),
        };
        this.messages.update((m) => [...m, assistantMsg]);
        this.aiLoading.set(false);
      },
      error: (err: unknown) => {
        const elapsed = Math.round(performance.now() - start);
        this.responseTime.set(elapsed);
        this.messages.update((m) => [
          ...m,
          {
            role: 'assistant',
            content: `Error: ${showApiErrorToast(err, 'Could not reach the AI service.')}`,
            timestamp: new Date(),
          },
        ]);
        this.aiLoading.set(false);
      },
    });
  }

  analyzeApi(): void {
    if (this.aiLoading()) return;
    this.aiLoading.set(true);
    this.analysisResult.set(null);

    const start = performance.now();
    this.aiApi.analyzeApi().subscribe({
      next: (res) => {
        const elapsed = Math.round(performance.now() - start);
        this.responseTime.set(elapsed);
        this.analysisResult.set(res.data || 'No analysis data returned.');
        this.aiLoading.set(false);
      },
      error: (err: unknown) => {
        const elapsed = Math.round(performance.now() - start);
        this.responseTime.set(elapsed);
        this.analysisResult.set(`Error: ${showApiErrorToast(err, 'Could not analyze the API.')}`);
        this.aiLoading.set(false);
      },
    });
  }
}
