import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  effect,
  inject,
  input,
} from '@angular/core';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  ChartDataset,
  ChartOptions,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js';
import { ThemeService } from '../core/theme.service';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  PieController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

export type UiChartType = 'bar' | 'line' | 'doughnut' | 'pie';

export interface UiChartDataset {
  readonly label: string;
  readonly data: readonly number[];
  readonly colorToken?: '--c1' | '--c2' | '--c3' | '--c4' | '--c5' | '--c6' | '--accent';
  readonly fill?: boolean;
  readonly tension?: number;
}

export interface ChartThemeTokens {
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly panel: string;
  readonly font: string;
  readonly palette: readonly string[];
}

export function readChartThemeTokens(): ChartThemeTokens {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  return {
    ink: read('--ink', '#191919'),
    muted: read('--muted', '#383838'),
    line: read('--line', 'rgba(0, 0, 0, 0.1)'),
    panel: read('--panel', '#f7f7f7'),
    font: read('--font', 'system-ui, sans-serif'),
    palette: [
      read('--c1', '#2b2b2b'),
      read('--c2', '#4f7fa8'),
      read('--c3', '#b07a2c'),
      read('--c4', '#3f8a5e'),
      read('--c5', '#b45a45'),
      read('--c6', '#8a8a8a'),
    ],
  };
}

@Component({
  selector: 'app-ui-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-chart" [style.height]="height()">
      <canvas #canvas role="img" [attr.aria-label]="ariaLabel()"></canvas>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .ui-chart {
      position: relative;
      width: 100%;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class UiChartComponent {
  /** Chart.js visualization type. */
  readonly type = input<UiChartType>('bar');
  /** Category labels along the x-axis or slices. */
  readonly labels = input<readonly string[]>([]);
  /** Data series rendered on the chart. */
  readonly datasets = input<readonly UiChartDataset[]>([]);
  /** CSS height of the chart container. */
  readonly height = input('240px');
  /** Accessible label for the chart canvas. */
  readonly ariaLabel = input('Chart');
  /** Shows or hides the legend. */
  readonly showLegend = input(false);
  /** Shows or hides x/y axes (false for sparkline mode). */
  readonly showAxes = input(true);
  /** Optional Chart.js options merged on top of theme defaults. */
  readonly options = input<ChartOptions>({});

  private readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('canvas', { static: true }) private canvasRef!: ElementRef<HTMLCanvasElement>;
  private chart: Chart | null = null;
  private activeType: UiChartType | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyChart();
    });

    effect(() => {
      this.theme.mode();
      const type = this.type();
      const labels = this.labels();
      const datasets = this.datasets();
      const showLegend = this.showLegend();
      const showAxes = this.showAxes();
      const extraOptions = this.options();

      this.renderChart(type, labels, datasets, showLegend, showAxes, extraOptions);
    });
  }

  private renderChart(
    type: UiChartType,
    labels: readonly string[],
    datasets: readonly UiChartDataset[],
    showLegend: boolean,
    showAxes: boolean,
    extraOptions: ChartOptions,
  ): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const tokens = readChartThemeTokens();
    const css = getComputedStyle(document.documentElement);
    const mappedDatasets: ChartDataset[] = datasets.map((ds, index) => {
      const color = ds.colorToken
        ? css.getPropertyValue(ds.colorToken).trim() ||
          tokens.palette[index % tokens.palette.length]
        : tokens.palette[index % tokens.palette.length];
      if (type === 'doughnut' || type === 'pie') {
        return {
          label: ds.label,
          data: [...ds.data],
          backgroundColor: ds.data.map((_, i) => tokens.palette[i % tokens.palette.length]),
          borderColor: tokens.panel,
          borderWidth: 2,
        };
      }
      if (type === 'line') {
        return {
          label: ds.label,
          data: [...ds.data],
          borderColor: color,
          backgroundColor: `${color}26`,
          fill: ds.fill ?? true,
          tension: ds.tension ?? 0.35,
          pointRadius: showAxes ? 3 : 0,
          borderWidth: 2,
        };
      }
      return {
        label: ds.label,
        data: [...ds.data],
        backgroundColor: color,
        borderRadius: 6,
        borderSkipped: false,
      };
    });

    const isRadial = type === 'doughnut' || type === 'pie';
    const themedOptions: ChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          display: showLegend,
          labels: {
            color: tokens.ink,
            font: { family: tokens.font },
          },
        },
        tooltip: {
          backgroundColor: tokens.panel,
          titleColor: tokens.ink,
          bodyColor: tokens.muted,
          borderColor: tokens.line,
          borderWidth: 1,
        },
      },
      scales: isRadial
        ? undefined
        : {
            x: {
              display: showAxes,
              grid: { display: false },
              ticks: { color: tokens.muted, font: { family: tokens.font, size: 11 } },
            },
            y: {
              display: showAxes,
              beginAtZero: true,
              grid: { color: tokens.line },
              ticks: { color: tokens.muted, font: { family: tokens.font, size: 11 } },
            },
          },
      ...extraOptions,
    };

    if (this.chart && this.activeType === type) {
      this.chart.data.labels = [...labels];
      this.chart.data.datasets = mappedDatasets;
      this.chart.options = themedOptions;
      this.chart.update();
      return;
    }

    this.destroyChart();
    const config: ChartConfiguration = {
      type,
      data: {
        labels: [...labels],
        datasets: mappedDatasets,
      },
      options: themedOptions,
    };
    this.chart = new Chart(ctx, config);
    this.activeType = type;
  }

  private destroyChart(): void {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
      this.activeType = null;
    }
  }
}
