import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

type Tone = 'success' | 'error' | 'info';

/** Short in-app messages (snackbar). Use it instead of alert() or ad-hoc banners. */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.open(message, 'success');
  }

  error(message: string): void {
    this.open(message, 'error', 6000);
  }

  info(message: string): void {
    this.open(message, 'info');
  }

  private open(message: string, tone: Tone, duration = 4000): void {
    this.snackBar.open(message, 'OK', {
      duration,
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
      panelClass: ['gr-snack', `gr-snack--${tone}`],
      politeness: tone === 'error' ? 'assertive' : 'polite',
    });
  }
}
