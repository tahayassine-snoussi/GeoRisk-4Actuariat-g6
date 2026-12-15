import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { NotifyService } from '@core/notifications/notify.service';
import { errorMessage } from '@shared/forms/form-validation';

@Component({
  selector: 'app-contact-section',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './contact-section.html',
  styleUrls: ['./landing-sections.scss', './contact-section.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactSection {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly notify = inject(NotifyService);

  protected readonly err = errorMessage;
  protected readonly sending = signal(false);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1000)]],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // TODO(backend): no contact endpoint exists; the message is not sent anywhere.
    this.sending.set(true);
    setTimeout(() => {
      this.sending.set(false);
      this.form.reset();
      this.notify.success('Merci ! Votre message a bien été pris en compte (démo).');
    }, 500);
  }
}
