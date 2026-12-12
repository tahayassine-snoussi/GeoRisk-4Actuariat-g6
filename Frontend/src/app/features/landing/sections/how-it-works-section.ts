import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { SectionHeading } from '@shared/ui/section-heading/section-heading';

@Component({
  selector: 'app-how-it-works-section',
  imports: [SectionHeading, MatButtonModule, RouterLink],
  template: `
    <section id="comment-ca-marche" class="section" aria-labelledby="how-title">
      <div class="gr-container">
        <app-section-heading
          eyebrow="Comment ça marche"
          title="Quatre étapes, aucune paperasse"
          headingId="how-title"
        />
        <ol class="steps">
          @for (s of steps; track s.title; let i = $index) {
            <li class="step">
              <span class="step__num">{{ (i + 1).toString().padStart(2, '0') }}</span>
              <h3>{{ s.title }}</h3>
              <p>{{ s.text }}</p>
            </li>
          }
        </ol>
        <div class="cta">
          <a mat-flat-button class="gr-btn-accent" routerLink="/inscription"
            >Commencer maintenant</a
          >
        </div>
      </div>
    </section>
  `,
  styleUrl: './landing-sections.scss',
  styles: `
    .steps {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--gr-space-5);
      counter-reset: step;
    }
    @media (min-width: 900px) {
      .steps {
        grid-template-columns: repeat(4, 1fr);
      }
    }
    .step {
      position: relative;
      padding-top: var(--gr-space-4);
      border-top: 2px solid var(--gr-teal);
      h3 {
        font-size: 1.1rem;
        margin: var(--gr-space-2) 0;
      }
      p {
        margin: 0;
        color: var(--gr-ink-muted);
      }
    }
    .step__num {
      font-family: var(--gr-font-display);
      font-style: italic;
      font-weight: 600;
      font-size: 2.4rem;
      line-height: 1;
      color: var(--gr-orange);
    }
    .cta {
      margin-top: var(--gr-space-6);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HowItWorksSection {
  protected readonly steps = [
    {
      title: 'Créez votre compte',
      text: 'Quelques informations suffisent pour devenir membre.',
    },
    {
      title: 'Déclarez votre logement',
      text: 'Adresse, type, surface et valeur : nous situons le bien dans sa zone de risque.',
    },
    {
      title: 'Recevez votre devis',
      text: 'La prime est calculée à partir du score de risque de la zone, valable 30 jours.',
    },
    {
      title: 'Souscrivez, restez alerté',
      text: 'Votre contrat est actif et vous recevez les alertes inondation de votre zone.',
    },
  ];
}
