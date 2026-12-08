import { ElementRef, Injectable } from '@angular/core';

type Gsap = typeof import('gsap').gsap;
type GsapContext = ReturnType<Gsap['context']>;

export type MotionTarget =
  | Element
  | ElementRef<Element>
  | NodeListOf<Element>
  | string
  | null
  | undefined;

interface MotionOptions {
  readonly x?: number;
  readonly y?: number;
  readonly stagger?: number;
  readonly delay?: number;
  readonly from?: number;
}

@Injectable({ providedIn: 'root' })
export class MotionService {
  private readonly reducedQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  private readonly fineQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover) and (pointer: fine)')
      : null;
  private readonly enabled =
    typeof navigator === 'undefined' || !/jsdom/i.test(navigator.userAgent);
  private readonly split = new WeakSet<HTMLElement>();
  private gsap: Gsap | null = null;
  private loading = false;
  private queue: ((gsap: Gsap) => void)[] = [];
  private liftAbort: AbortController | null = null;
  private magneticAbort: AbortController | null = null;
  private entranceContext: GsapContext | null = null;
  private introContext: GsapContext | null = null;

  get reducedMotion(): boolean {
    return this.reducedQuery?.matches ?? true;
  }

  private d(value: number): number {
    return this.reducedMotion ? 0 : value;
  }

  private withGsap(callback: (gsap: Gsap) => void): void {
    if (this.gsap) {
      callback(this.gsap);
      return;
    }
    this.queue.push(callback);
    if (this.loading) return;
    this.loading = true;
    void import('gsap').then(({ gsap }) => {
      this.gsap = gsap;
      const queued = this.queue;
      this.queue = [];
      for (const item of queued) item(gsap);
    });
  }

  list(target: MotionTarget): Element[] {
    if (!target) return [];
    if (typeof target === 'string') return [...document.querySelectorAll(target)];
    if (target instanceof NodeList) return Array.from(target);
    if (target instanceof Element) return [target];
    const ref = target as ElementRef<Element>;
    return ref.nativeElement ? [ref.nativeElement] : [];
  }

  rise(target: MotionTarget, options: MotionOptions = {}): void {
    const els = this.list(target);
    if (!els.length || !this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        els,
        { opacity: 0, y: options.y ?? 26, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: this.d(0.8),
          ease: 'expo.out',
          stagger: this.d(options.stagger ?? 0.06),
          delay: this.d(options.delay ?? 0),
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      ),
    );
  }

  slide(target: MotionTarget, options: MotionOptions = {}): void {
    const els = this.list(target);
    if (!els.length || !this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        els,
        { opacity: 0, x: options.x ?? 0, y: options.y ?? 12 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: this.d(0.55),
          ease: 'power3.out',
          stagger: this.d(options.stagger ?? 0.04),
          delay: this.d(options.delay ?? 0),
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      ),
    );
  }

  cards(target: MotionTarget, options: MotionOptions = {}): void {
    const els = this.list(target);
    if (!els.length || !this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        els,
        { opacity: 0, y: 40, rotation: (i: number) => (i % 2 ? 2.5 : -2.5), scale: 0.95 },
        {
          opacity: 1,
          y: 0,
          rotation: 0,
          scale: 1,
          duration: this.d(0.85),
          ease: 'back.out(1.4)',
          stagger: this.d(options.stagger ?? 0.07),
          delay: this.d(options.delay ?? 0),
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      ),
    );
  }

  pop(target: MotionTarget, options: MotionOptions = {}): void {
    const els = this.list(target);
    if (!els.length || !this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        els,
        { scale: options.from ?? 0.6, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: this.d(0.6),
          ease: 'back.out(3)',
          stagger: this.d(options.stagger ?? 0.05),
          delay: this.d(options.delay ?? 0),
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      ),
    );
  }

  iconPop(target: MotionTarget): void {
    const els = this.list(target);
    if (!els.length || !this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        els,
        { scale: 0.7 },
        {
          scale: 1,
          duration: 0.45,
          ease: 'back.out(2.4)',
          overwrite: 'auto',
          clearProps: 'transform',
        },
      ),
    );
  }

  shake(target: MotionTarget): void {
    const els = this.list(target);
    if (!els.length || !this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        els,
        { x: 0 },
        { keyframes: { x: [0, -8, 7, -5, 3, 0] }, duration: 0.45, clearProps: 'transform' },
      ),
    );
  }

  titleReveal(root: Element): void {
    if (!this.enabled || this.reducedMotion) return;
    root.querySelectorAll<HTMLElement>('.phead h1').forEach((heading) => {
      if (this.split.has(heading)) return;
      const text = heading.textContent?.trim();
      if (!text) return;
      const fragment = document.createDocumentFragment();
      for (const part of text.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          fragment.appendChild(document.createTextNode(part));
          continue;
        }
        const word = document.createElement('span');
        word.className = 'word';
        word.setAttribute('aria-hidden', 'true');
        for (const ch of part) {
          const inner = document.createElement('span');
          inner.className = 'ch';
          inner.textContent = ch;
          word.appendChild(inner);
        }
        fragment.appendChild(word);
      }
      heading.setAttribute('aria-label', text);
      heading.replaceChildren(fragment);
      this.split.add(heading);
    });
    const chars = root.querySelectorAll('.phead h1 .ch');
    if (!chars.length) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        chars,
        { yPercent: 115, rotation: 6 },
        {
          yPercent: 0,
          rotation: 0,
          duration: this.d(0.85),
          ease: 'power4.out',
          stagger: this.d(0.022),
          clearProps: 'transform',
        },
      ),
    );
  }

  intro(root: Element): void {
    if (!this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) => {
      this.introContext?.revert();
      const mobile = window.innerWidth <= 760;
      this.introContext = gsap.context(() => {
        const timeline = gsap.timeline();
        if (mobile) {
          const tabbar = root.querySelector('.tabbar');
          if (tabbar) {
            timeline.fromTo(
              tabbar,
              { y: 90 },
              { y: 0, duration: this.d(0.7), ease: 'expo.out', clearProps: 'transform' },
              this.d(0.2),
            );
          }
        } else {
          const side = root.querySelector('.side');
          if (side) {
            timeline.fromTo(
              side,
              { x: -60, opacity: 0 },
              {
                x: 0,
                opacity: 1,
                duration: this.d(0.9),
                ease: 'expo.out',
                clearProps: 'transform,opacity',
              },
              0,
            );
          }
          timeline.fromTo(
            root.querySelectorAll('.side__head > *, .side__item, .side__label, .who'),
            { opacity: 0, x: -12 },
            {
              opacity: 1,
              x: 0,
              duration: this.d(0.5),
              ease: 'power3.out',
              stagger: this.d(0.03),
              delay: this.d(0.15),
              clearProps: 'transform,opacity',
            },
          );
        }
        const bar = root.querySelector('.top__bar');
        if (bar) {
          timeline.fromTo(
            bar,
            { y: -24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: this.d(0.8),
              ease: 'expo.out',
              clearProps: 'transform,opacity',
            },
            this.d(0.08),
          );
        }
        timeline.fromTo(
          root.querySelectorAll('.tools > *'),
          { opacity: 0, y: -8 },
          {
            opacity: 1,
            y: 0,
            duration: this.d(0.45),
            ease: 'power3.out',
            stagger: this.d(0.03),
            delay: this.d(0.2),
            clearProps: 'transform,opacity',
          },
        );
        const main = root.querySelector('.main');
        if (main) {
          timeline.fromTo(
            main,
            { y: 40 },
            { y: 0, duration: this.d(1), ease: 'expo.out', clearProps: 'transform' },
            this.d(0.05),
          );
        }
      }, root);
    });
  }

  entrance(root: Element): void {
    if (!this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) => {
      this.entranceContext?.revert();
      this.liftAbort?.abort();
      this.magneticAbort?.abort();
      this.entranceContext = gsap.context(() => {
        this.rise(root.querySelectorAll('.card, .stat, .kpi'), { stagger: 0.05, delay: 0.05 });
        this.slide(root.querySelectorAll('.phead__text > *, .section-head'), {
          y: 12,
          stagger: 0.04,
        });
        this.titleReveal(root);
        this.slide(root.querySelectorAll('table tbody tr'), { y: 8, stagger: 0.02, delay: 0.15 });
        this.pop(root.querySelectorAll('.stat__value, .kpi__value'), {
          stagger: 0.04,
          delay: 0.2,
        });
        this.slide(
          root.querySelectorAll(
            '.menu-grid > .card, .rp-card, .sup-card, .rev-card, .rider-card, .table-card',
          ),
          { y: 18, stagger: 0.05, delay: 0.1 },
        );
      }, root);
    });
    this.lift(root);
    this.magnetic(root);
  }

  lift(root: Element): void {
    if (!this.enabled || this.reducedMotion || !this.fineQuery?.matches) return;
    const controller = new AbortController();
    this.liftAbort = controller;
    root.querySelectorAll<HTMLElement>('.card, .kpi, [data-lift]').forEach((el) => {
      el.addEventListener(
        'pointerenter',
        () => this.withGsap((gsap) => gsap.to(el, { y: -4, duration: 0.45, ease: 'power3.out', overwrite: 'auto' })),
        { signal: controller.signal },
      );
      el.addEventListener(
        'pointerleave',
        () =>
          this.withGsap((gsap) =>
            gsap.to(el, {
              y: 0,
              duration: 0.5,
              ease: 'power3.out',
              overwrite: 'auto',
              clearProps: 'transform',
            }),
          ),
        { signal: controller.signal },
      );
    });
  }

  magnetic(root: Element): void {
    if (!this.enabled || this.reducedMotion || !this.fineQuery?.matches) return;
    const controller = new AbortController();
    this.magneticAbort = controller;
    root.querySelectorAll<HTMLElement>('.ui-btn, .btn').forEach((el) => {
      this.withGsap((gsap) => {
        const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
        const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
        el.addEventListener(
          'pointermove',
          (event) => {
            const rect = el.getBoundingClientRect();
            x((event.clientX - rect.left - rect.width / 2) * 0.2);
            y((event.clientY - rect.top - rect.height / 2) * 0.28);
          },
          { signal: controller.signal },
        );
        el.addEventListener(
          'pointerleave',
          () => {
            x(0);
            y(0);
          },
          { signal: controller.signal },
        );
      });
    });
  }

  spotlight(thumb: HTMLElement, active: HTMLElement): void {
    if (!this.enabled) return;
    this.withGsap((gsap) =>
      gsap.to(thumb, {
        y: active.offsetTop,
        height: active.offsetHeight,
        opacity: 1,
        duration: this.d(0.45),
        ease: 'power3.out',
        overwrite: 'auto',
      }),
    );
  }

  toastIn(el: HTMLElement): void {
    if (!this.enabled || this.reducedMotion) return;
    this.withGsap((gsap) =>
      gsap.fromTo(
        el,
        { opacity: 0, y: 18, scale: 0.92 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: this.d(0.5),
          ease: 'back.out(1.8)',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        },
      ),
    );
  }

  toastOut(el: HTMLElement, done: () => void): void {
    if (!this.enabled || this.reducedMotion) {
      done();
      return;
    }
    this.withGsap((gsap) =>
      gsap.to(el, { opacity: 0, y: 10, duration: 0.25, ease: 'power2.in', onComplete: done }),
    );
  }

  themeReveal(origin: Element | null, apply: () => void): void {
    const startViewTransition = (document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    }).startViewTransition;
    if (!startViewTransition || !this.enabled || this.reducedMotion) {
      apply();
      return;
    }
    const rect = origin?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 40;
    const y = rect ? rect.top + rect.height / 2 : 40;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    let applied = false;
    const run = () => {
      if (applied) return;
      applied = true;
      apply();
    };
    const transition = startViewTransition.call(document, run);
    window.setTimeout(run, 80);
    transition.ready
      .then(() =>
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 450,
            easing: 'cubic-bezier(.65,0,.35,1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      .catch(() => undefined);
  }

  destroy(): void {
    this.liftAbort?.abort();
    this.magneticAbort?.abort();
    if (!this.gsap) return;
    this.entranceContext?.revert();
    this.introContext?.revert();
  }
}
