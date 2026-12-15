import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { AwardSettings } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiInputComponent } from '../../ui/input.component';
import { UiSwitchComponent } from '../../ui/switch.component';

type Draft = Record<string, string>;

interface Field {
  readonly key: string;
  readonly label: string;
  readonly hint: string;
}

const WAITER: readonly Field[] = [
  { key: 'waiter.rating', label: 'Guest ratings', hint: 'Stars guests gave their tables' },
  { key: 'waiter.speed', label: 'Quick service', hint: 'Calls answered and food served in time' },
  { key: 'waiter.sales', label: 'Sales per day', hint: 'Food and drink sold per day worked' },
  { key: 'waiter.reliability', label: 'Few cancellations', hint: 'Dishes that were not cancelled' },
];

const CHEF: readonly Field[] = [
  { key: 'chef.onTime', label: 'Food ready on time', hint: 'Done before the dish timer ran out' },
  { key: 'chef.dishes', label: 'Dishes per day', hint: 'Plates cooked per day worked' },
  { key: 'chef.reliability', label: 'Few cancellations', hint: 'Dishes that were not cancelled' },
];

const RULES: readonly Field[] = [
  { key: 'minDays', label: 'Days worked to qualify', hint: 'Fewer than this cannot win' },
  { key: 'callMinutes', label: 'Answer a call within (minutes)', hint: 'Counts as quick service' },
  {
    key: 'serveMinutes',
    label: 'Serve ready food within (minutes)',
    hint: 'Counts as quick service',
  },
];

const LIMITS: Record<string, readonly [number, number]> = {
  minDays: [1, 31],
  callMinutes: [1, 60],
  serveMinutes: [1, 60],
};

function toDraft(s: AwardSettings): Draft {
  const draft: Draft = {
    minDays: String(s.minDays),
    callMinutes: String(s.callMinutes),
    serveMinutes: String(s.serveMinutes),
  };
  for (const [key, value] of Object.entries(s.waiter)) draft['waiter.' + key] = String(value);
  for (const [key, value] of Object.entries(s.chef)) draft['chef.' + key] = String(value);
  return draft;
}

/** The owner decides what earns points. Each role shares out 100. */
@Component({
  selector: 'app-award-points',
  imports: [UiButtonComponent, UiInputComponent, UiSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <div class="chead">
        <div class="chead__text">
          <h2>How points are earned</h2>
          <p>Share out 100 points for each role. Use 0 to leave something out.</p>
        </div>
      </div>
      <div class="groups">
        @for (group of groups; track group.title) {
          <fieldset>
            <legend>
              {{ group.title }}
              @if (group.role) {
                <span [class.wrong]="total(group.role) !== 100"
                  >{{ total(group.role) }} of 100 points</span
                >
              }
            </legend>
            @for (field of group.fields; track field.key) {
              <div class="point-field">
                <label [for]="field.key"
                  >{{ field.label }}<small>{{ field.hint }}</small></label
                >
                <app-ui-input
                  type="number"
                  [id]="field.key"
                  [value]="draft()[field.key]"
                  [disabled]="!canEdit()"
                  (valueChange)="set(field.key, $event)"
                />
              </div>
            }
          </fieldset>
        }
      </div>
      <p class="muted note">
        A few records count less than many, so one lucky rating or one slow table does not decide
        the month. That is why a perfect figure can score a little under full points.
      </p>
      <div class="share">
        <app-ui-switch
          id="share-scores"
          label="Let staff see their own score"
          [checked]="share()"
          [disabled]="!canEdit()"
          (checkedChange)="share.set($event)"
        />
        <span>
          <strong>Let staff see their own score</strong>
          <small>It shows on their profile in the staff app. They never see anyone else's.</small>
        </span>
      </div>
      @if (canEdit()) {
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <app-ui-button [disabled]="!!problem() || saving()" [loading]="saving()" (click)="submit()"
          >Save points</app-ui-button
        >
      } @else {
        <p class="muted">Only the owner can change these.</p>
      }
    </section>
  `,
  styles: `
    .groups {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
      gap: 24px;
    }
    fieldset {
      border: 0;
      margin: 0;
      padding: 0;
      min-width: 0;
      display: grid;
      align-content: start;
      gap: 12px;
    }
    legend {
      display: flex;
      justify-content: space-between;
      width: 100%;
      padding: 0 0 8px;
      margin-bottom: 4px;
      border-bottom: 1px solid var(--line);
      font-weight: 700;
      color: var(--ink);
    }
    legend span {
      font-weight: 500;
      color: var(--muted);
    }
    legend span.wrong,
    .problem {
      color: var(--bad);
    }
    .point-field {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 84px;
      align-items: center;
      gap: 12px;
    }
    label,
    .share strong {
      color: var(--ink);
      font-weight: 500;
    }
    small {
      display: block;
      color: var(--muted);
      font-weight: 400;
    }
    .note {
      margin: 20px 0 0;
      max-width: 70ch;
    }
    .share {
      display: flex;
      gap: 14px;
      align-items: center;
      margin: 24px 0 18px;
      padding-top: 18px;
      border-top: 1px solid var(--line);
    }
    .problem {
      margin: 0 0 12px;
    }
  `,
})
export class AwardPointsComponent {
  readonly settings = input.required<AwardSettings>();
  readonly canEdit = input(false);
  readonly saving = input(false);
  readonly save = output<AwardSettings>();

  readonly groups = [
    { title: 'Waiters', role: 'waiter', fields: WAITER },
    { title: 'Chefs', role: 'chef', fields: CHEF },
    { title: 'Rules', role: '', fields: RULES },
  ];
  readonly draft = linkedSignal(() => toDraft(this.settings()));
  readonly share = linkedSignal(() => this.settings().shareWithStaff);

  readonly problem = computed(() => {
    const draft = this.draft();
    for (const [key, value] of Object.entries(draft)) {
      const [min, max] = LIMITS[key] ?? [0, 100];
      const n = Number(value);
      if (value.trim() === '' || !Number.isInteger(n) || n < min || n > max) {
        const field = [...WAITER, ...CHEF, ...RULES].find((f) => f.key === key);
        return `${field?.label}: enter a whole number from ${min} to ${max}.`;
      }
    }
    for (const [role, name] of [
      ['waiter', 'Waiter'],
      ['chef', 'Chef'],
    ]) {
      const total = this.total(role);
      if (total !== 100)
        return `${name} points add up to ${total}. ${total > 100 ? 'Remove' : 'Add'} ${Math.abs(100 - total)} to make 100.`;
    }
    return '';
  });

  total(role: string): number {
    return Object.entries(this.draft())
      .filter(([key]) => key.startsWith(role + '.'))
      .reduce((sum, [, value]) => sum + (Number(value) || 0), 0);
  }

  set(key: string, value: string): void {
    this.draft.update((draft) => ({ ...draft, [key]: value }));
  }

  submit(): void {
    if (this.problem() || this.saving()) return;
    const n = (key: string) => Number(this.draft()[key]);
    this.save.emit({
      waiter: {
        rating: n('waiter.rating'),
        speed: n('waiter.speed'),
        sales: n('waiter.sales'),
        reliability: n('waiter.reliability'),
      },
      chef: {
        onTime: n('chef.onTime'),
        dishes: n('chef.dishes'),
        reliability: n('chef.reliability'),
      },
      minDays: n('minDays'),
      callMinutes: n('callMinutes'),
      serveMinutes: n('serveMinutes'),
      shareWithStaff: this.share(),
    });
  }
}
