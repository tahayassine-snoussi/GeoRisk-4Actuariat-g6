import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SectionHeading } from '@shared/ui/section-heading/section-heading';

@Component({
  selector: 'app-features-section',
  imports: [MatIconModule, SectionHeading],
  template: `
    <section id="services" class="section section--alt" aria-labelledby="features-title">
      <div class="gr-container">
        <app-section-heading
          class="center"
          eyebrow="Ce que vous pouvez faire"
          title="Tout votre logement, au même endroit"
          lead="Un seul espace membre pour vos biens, vos contrats, vos sinistres et vos alertes."
          headingId="features-title"
        />
        <ul class="cards">
          @for (f of features; track f.title) {
            <li class="card">
              <span [class]="'card__icon card__icon--' + f.tone">
                <mat-icon>{{ f.icon }}</mat-icon>
              </span>
              <h3>{{ f.title }}</h3>
              <p>{{ f.text }}</p>
            </li>
          }
        </ul>
      </div>
    </section>
  `,
  styleUrl: './landing-sections.scss',
  styles: `
    .cards {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--gr-space-4);
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    }
    .card {
      padding: var(--gr-space-5);
      border-radius: var(--gr-radius-lg);
      background: var(--gr-cream);
      border: 1px solid var(--gr-line);
      transition:
        transform 0.2s ease,
        box-shadow 0.2s ease;
      &:hover {
        transform: translateY(-4px);
        box-shadow: var(--gr-shadow-md);
      }
      h3 {
        font-size: 1.15rem;
        margin: var(--gr-space-4) 0 var(--gr-space-2);
      }
      p {
        margin: 0;
        color: var(--gr-ink-muted);
      }
    }
    .card__icon {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      border-radius: 16px;
    }
    .card__icon--navy {
      background: var(--gr-navy-100);
      color: var(--gr-navy);
    }
    .card__icon--orange {
      background: var(--gr-orange-100);
      color: var(--gr-orange-strong);
    }
    .card__icon--teal {
      background: var(--gr-teal-100);
      color: var(--gr-teal-strong);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturesSection {
  protected readonly features = [
    {
      icon: 'home_work',
      tone: 'navy',
      title: 'Gérer vos propriétés',
      text: 'Enregistrez vos logements (adresse, surface, valeur) et retrouvez leur zone de risque.',
    },
    {
      icon: 'contract',
      tone: 'teal',
      title: 'Devis et contrats',
      text: 'Obtenez un devis calculé selon le score de votre zone, puis souscrivez et gérez vos contrats.',
    },
    {
      icon: 'flood',
      tone: 'orange',
      title: 'Déclarer un sinistre',
      text: "Déclarez un dégât des eaux en ligne et suivez l'expertise jusqu'au paiement.",
    },
    {
      icon: 'notifications_active',
      tone: 'navy',
      title: 'Recevoir des notifications',
      text: 'Alertes inondation sur vos zones, échéances de devis, évolution de vos dossiers.',
    },
  ];
}
