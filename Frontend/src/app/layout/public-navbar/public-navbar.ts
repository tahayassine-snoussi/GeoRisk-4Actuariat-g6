import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Logo } from '@shared/ui/logo/logo';
import { PUBLIC_NAV } from '../nav-items';

@Component({
  selector: 'app-public-navbar',
  imports: [RouterLink, MatButtonModule, MatIconModule, Logo],
  templateUrl: './public-navbar.html',
  styleUrl: './public-navbar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
})
export class PublicNavbar {
  protected readonly links = PUBLIC_NAV;
  protected readonly menuOpen = signal(false);

  protected toggle(): void {
    this.menuOpen.update((v) => !v);
  }
}
