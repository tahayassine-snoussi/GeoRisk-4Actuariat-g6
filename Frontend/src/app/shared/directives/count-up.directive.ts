import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/**
 * Animates a number from 0 to its value: `<span [appCountUp]="42"></span>`.
 * Respects "reduced motion" (shows the final value at once).
 */
@Directive({ selector: '[appCountUp]' })
export class CountUp {
  readonly appCountUp = input.required<number>();
  readonly duration = input(900);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private frame = 0;
  private shown = 0;

  constructor() {
    effect((onCleanup) => {
      const target = this.appCountUp() ?? 0;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      cancelAnimationFrame(this.frame);
      if (reduced || this.duration() <= 0) {
        this.render(target);
        return;
      }
      const from = this.shown;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / this.duration());
        const eased = 1 - Math.pow(1 - t, 3);
        this.render(from + (target - from) * eased);
        if (t < 1) this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
      onCleanup(() => cancelAnimationFrame(this.frame));
    });
  }

  private render(value: number): void {
    this.shown = value;
    this.el.textContent = Math.round(value).toLocaleString('fr-FR');
  }
}
