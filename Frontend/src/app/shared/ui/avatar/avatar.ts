import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Round profile picture. Falls back to the initials when the user has no photo. */
@Component({
  selector: 'app-avatar',
  template: `
    @if (photo()) {
      <img [src]="photo()" [alt]="alt()" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      width: var(--avatar-size, 40px);
      height: var(--avatar-size, 40px);
      flex: none;
      overflow: hidden;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--gr-navy), var(--gr-teal-strong));
      color: #fff;
      font: 700 calc(var(--avatar-size, 40px) * 0.38) var(--gr-font-sans);
      letter-spacing: 0.02em;
      user-select: none;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Avatar {
  readonly photo = input<string | null | undefined>(null);
  readonly prenom = input('');
  readonly nom = input('');
  protected readonly alt = computed(() => `Photo de ${this.prenom()} ${this.nom()}`.trim());
  protected readonly initials = computed(
    () => `${this.prenom().charAt(0)}${this.nom().charAt(0)}`.toUpperCase() || '?',
  );
}
