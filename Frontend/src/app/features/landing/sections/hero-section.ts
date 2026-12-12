import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TndPipe } from '@shared/pipes/tnd.pipe';

@Component({
  selector: 'app-hero-section',
  imports: [RouterLink, MatButtonModule, MatIconModule, TndPipe],
  templateUrl: './hero-section.html',
  styleUrl: './hero-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroSection {
  /** Illustrative figures only (same order of magnitude as the MS3 demo data). */
  protected readonly example = { zoneScore: 35, premium: 653.4, insured: 250000 };
}
