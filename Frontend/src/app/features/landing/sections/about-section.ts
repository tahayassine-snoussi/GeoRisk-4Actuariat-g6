import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SectionHeading } from '@shared/ui/section-heading/section-heading';

@Component({
  selector: 'app-about-section',
  imports: [MatIconModule, SectionHeading],
  template: `
    <section id="a-propos" class="section" aria-labelledby="about-title">
      <div class="gr-container grid">
        <div>
          <app-section-heading
            eyebrow="Qui sommes-nous"
            title="Une assurance qui regarde le ciel"
            headingId="about-title"
          />
          <p class="text">
            GeoRisk Habitat est une plateforme d'assurance habitation dédiée aux logements exposés
            aux inondations. Nous croisons la géographie de chaque quartier (altitude, distance aux
            oueds, historique des crues) avec les relevés météo pour estimer un risque concret.
          </p>
          <div class="mission">
            <span class="mission__label">Notre mission</span>
            <p>
              Rendre l'assurance habitation plus juste et plus préventive : une prime qui reflète le
              risque réel de votre zone, et une alerte avant l'événement plutôt qu'un dossier après.
            </p>
          </div>
        </div>

        <ul class="values" aria-label="Nos valeurs">
          @for (v of values; track v.title) {
            <li class="value">
              <span class="value__icon"
                ><mat-icon>{{ v.icon }}</mat-icon></span
              >
              <div>
                <h3>{{ v.title }}</h3>
                <p>{{ v.text }}</p>
              </div>
            </li>
          }
        </ul>
      </div>
    </section>
  `,
  styleUrl: './landing-sections.scss',
  styles: `
    .grid {
      display: grid;
      gap: var(--gr-space-7);
      align-items: start;
    }
    @media (min-width: 900px) {
      .grid {
        grid-template-columns: 1.1fr 0.9fr;
      }
    }
    .text {
      font-size: 1.05rem;
    }
    .mission {
      margin-top: var(--gr-space-5);
      padding: var(--gr-space-4) var(--gr-space-5);
      border-left: 4px solid var(--gr-teal);
      background: var(--gr-surface);
      border-radius: 0 var(--gr-radius-md) var(--gr-radius-md) 0;
      p {
        margin: 0;
      }
    }
    .mission__label {
      display: block;
      font-weight: 700;
      color: var(--gr-teal-strong);
      margin-bottom: var(--gr-space-1);
    }
    .values {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--gr-space-4);
    }
    .value {
      display: flex;
      gap: var(--gr-space-4);
      padding: var(--gr-space-5);
      background: var(--gr-surface);
      border: 1px solid var(--gr-line);
      border-radius: var(--gr-radius-lg);
      box-shadow: var(--gr-shadow-sm);
      h3 {
        font-size: 1.1rem;
        margin-bottom: var(--gr-space-1);
      }
      p {
        margin: 0;
        color: var(--gr-ink-muted);
      }
    }
    .value__icon {
      flex: none;
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: var(--gr-radius-md);
      background: var(--gr-navy);
      color: var(--gr-sand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutSection {
  protected readonly values = [
    {
      icon: 'visibility',
      title: 'Transparence',
      text: 'Vous voyez le score de risque de votre zone et comment il influence votre prime.',
    },
    {
      icon: 'shield',
      title: 'Prévention',
      text: 'Des alertes inondation ciblées pour protéger vos biens avant les intempéries.',
    },
    {
      icon: 'handshake',
      title: 'Réactivité',
      text: 'Déclaration en ligne, expertise suivie pas à pas, indemnisation rapide.',
    },
  ];
}
