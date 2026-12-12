import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '@shared/ui/logo/logo';
import { PUBLIC_NAV } from '../nav-items';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, Logo],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  /** `full` on public pages, `compact` inside the authenticated area. */
  readonly variant = input<'full' | 'compact'>('full');

  protected readonly links = PUBLIC_NAV;
  protected readonly year = new Date().getFullYear();
}
