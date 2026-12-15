import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationsStore } from '@core/notifications/notifications.store';
import { NotifyService } from '@core/notifications/notify.service';
import { Avatar } from '@shared/ui/avatar/avatar';

@Component({
  selector: 'app-user-menu',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, RouterLink, Avatar],
  template: `
    <button
      type="button"
      class="avatar"
      [matMenuTriggerFor]="menu"
      [attr.aria-label]="'Menu du compte de ' + (auth.user()?.prenom ?? '')"
    >
      <app-avatar [photo]="auth.user()?.photo" [prenom]="auth.user()?.prenom ?? ''" [nom]="auth.user()?.nom ?? ''" />
    </button>

    <mat-menu #menu="matMenu" xPosition="before">
      @if (auth.user(); as user) {
        <div class="who" role="presentation">
          <app-avatar class="who__avatar" [photo]="user.photo" [prenom]="user.prenom" [nom]="user.nom" />
          <strong>{{ user.prenom }} {{ user.nom }}</strong>
          <span>{{ user.email }}</span>
        </div>
      }
      <mat-divider />
      <a mat-menu-item routerLink="/espace/profil">
        <mat-icon>person</mat-icon>
        <span>Mon profil</span>
      </a>
      <a mat-menu-item routerLink="/espace/notifications">
        <mat-icon>notifications</mat-icon>
        <span>Mes notifications</span>
      </a>
      <mat-divider />
      <button mat-menu-item type="button" (click)="logout()">
        <mat-icon>logout</mat-icon>
        <span>Se déconnecter</span>
      </button>
    </mat-menu>
  `,
  styles: `
    .avatar {
      display: grid;
      place-items: center;
      padding: 0;
      margin-left: var(--gr-space-1);
      border: 2px solid var(--gr-sand);
      border-radius: 50%;
      background: none;
      cursor: pointer;
      transition:
        transform 0.2s ease,
        border-color 0.2s ease;
      --avatar-size: 36px;

      &:hover {
        transform: scale(1.07);
        border-color: var(--gr-orange);
      }
    }
    .who {
      display: grid;
      justify-items: center;
      gap: 2px;
      padding: 14px 20px 12px;
      line-height: 1.4;
      text-align: center;
      --avatar-size: 56px;
      span {
        font-size: 0.85rem;
        color: var(--gr-ink-muted);
      }
    }
    .who__avatar {
      margin-bottom: 6px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserMenu {
  protected readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationsStore);
  private readonly notify = inject(NotifyService);

  protected logout(): void {
    this.notifications.reset();
    this.auth.logout('/');
    this.notify.info('Vous êtes déconnecté(e).');
  }
}
