import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Heading of a landing-page section: eyebrow + serif title + orange bar (as in the presentation). */
@Component({
  selector: 'app-section-heading',
  template: `
    <p class="gr-eyebrow">{{ eyebrow() }}</p>
    <h2 class="gr-display title" [id]="headingId()">{{ title() }}</h2>
    <span class="bar" aria-hidden="true"></span>
    @if (lead()) {
      <p class="lead">{{ lead() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 720px;
      margin-bottom: var(--gr-space-6);
    }
    :host(.center) {
      margin-inline: auto;
      text-align: center;
    }
    .gr-eyebrow {
      margin: 0 0 var(--gr-space-2);
    }
    .title {
      font-size: clamp(2rem, 1.5rem + 2vw, 3rem);
      margin: 0;
    }
    .bar {
      display: block;
      width: 72px;
      height: 4px;
      margin: var(--gr-space-4) 0;
      border-radius: 2px;
      background: var(--gr-orange);
    }
    :host(.center) .bar {
      margin-inline: auto;
    }
    .lead {
      font-size: 1.1rem;
      color: var(--gr-ink-muted);
      margin: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionHeading {
  readonly eyebrow = input.required<string>();
  readonly title = input.required<string>();
  readonly lead = input('');
  /** id used by the parent <section aria-labelledby>. */
  readonly headingId = input<string | null>(null);
}
