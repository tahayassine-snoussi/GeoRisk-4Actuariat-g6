import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * GeoRisk Habitat mark (shield + water drop + rising risk curve), redrawn from the presentation.
 * TODO(brand): replace with the final SVG exported from Canva if the team wants pixel parity.
 */
@Component({
  selector: 'app-logo',
  template: `
    <svg
      class="mark"
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath [attr.id]="clipId">
          <path d="M32 15C32 15 19.5 29.5 19.5 38.5a12.5 12.5 0 0 0 25 0C44.5 29.5 32 15 32 15Z" />
        </clipPath>
      </defs>
      <path
        d="M32 3 58 14v28L32 61 6 42V14Z"
        fill="var(--gr-navy)"
        [attr.stroke]="inverted() ? 'var(--gr-sand)' : 'var(--gr-navy)'"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <path
        d="M32 8.5 53 17.5v22.5L32 55.5 11 40V17.5Z"
        fill="none"
        stroke="var(--gr-sand)"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      <path
        d="M32 15C32 15 19.5 29.5 19.5 38.5a12.5 12.5 0 0 0 25 0C44.5 29.5 32 15 32 15Z"
        fill="var(--gr-cream)"
      />
      <path
        [attr.clip-path]="'url(#' + clipId + ')'"
        d="M17 41c5-2 9-2.5 14-4.5s8-5 15-6.5V54H17Z"
        fill="var(--gr-teal)"
      />
      <path
        d="M22.5 41.5c4-1 7.5-2 10.5-4.5s4.5-4 7.5-5.2"
        fill="none"
        stroke="var(--gr-orange)"
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <circle cx="40.6" cy="31.6" r="2.1" fill="var(--gr-orange)" />
    </svg>
    @if (withText()) {
      <span class="word" [class.word--inverted]="inverted()">
        <span class="word__geo">GeoRisk</span>
        <span class="word__sub">Habitat</span>
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      line-height: 1;
    }
    .mark {
      flex: none;
    }
    .word {
      display: flex;
      flex-direction: column;
      gap: 2px;
      color: var(--gr-navy);
    }
    .word--inverted {
      color: #fff;
    }
    .word__geo {
      font-family: var(--gr-font-display);
      font-style: italic;
      font-weight: 600;
      font-size: 1.3rem;
    }
    .word__sub {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--gr-orange-strong);
    }
    .word--inverted .word__sub {
      color: var(--gr-sand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logo {
  readonly size = input(40);
  readonly withText = input(true);
  /** Use on dark (navy) backgrounds. */
  readonly inverted = input(false);

  protected readonly clipId = `gr-logo-clip-${nextId++}`;
}
