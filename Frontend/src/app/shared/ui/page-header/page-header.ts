import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Title block used at the top of every page of the authenticated area. */
@Component({
  selector: 'app-page-header',
  template: `
    <div class="text">
      @if (eyebrow()) {
        <p class="gr-eyebrow">{{ eyebrow() }}</p>
      }
      <h1 class="gr-display title">{{ title() }}</h1>
      @if (subtitle()) {
        <p class="gr-muted subtitle">{{ subtitle() }}</p>
      }
    </div>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--gr-space-4);
      margin-bottom: var(--gr-space-5);
    }
    .gr-eyebrow {
      margin: 0 0 var(--gr-space-1);
    }
    .title {
      font-size: clamp(1.8rem, 1.4rem + 1.6vw, 2.6rem);
      margin: 0;
    }
    .subtitle {
      margin: var(--gr-space-2) 0 0;
      max-width: 60ch;
    }
    .actions {
      display: flex;
      gap: var(--gr-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly eyebrow = input('');
  readonly subtitle = input('');
}
