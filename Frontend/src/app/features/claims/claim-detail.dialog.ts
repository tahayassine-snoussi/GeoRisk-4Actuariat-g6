import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { ClaimsApi } from '@core/api/claims.api';
import { Claim } from '@core/models';
import { CAUSE_LABEL, ORIGIN_META, STATUS_META, STEPS, stepOf } from './claim.helpers';

export interface ClaimDetailData {
  claim: Claim;
}

/** Detail of a claim: life cycle, amounts and expertise report. Read only. */
@Component({
  selector: 'app-claim-detail-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, DatePipe, DecimalPipe],
  templateUrl: './claim-detail.dialog.html',
  // Title, alert, info boxes and actions come from the property form, the rest from this file.
  styleUrls: ['../properties/property-form.dialog.scss', './claim-detail.dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClaimDetailDialog {
  private readonly api = inject(ClaimsApi);
  private readonly data = inject<ClaimDetailData>(MAT_DIALOG_DATA);

  protected readonly statusMeta = STATUS_META;
  protected readonly originMeta = ORIGIN_META;
  protected readonly causeLabel = CAUSE_LABEL;
  protected readonly steps = STEPS;

  /** Starts with the claim of the list, then the latest version from the API. */
  protected readonly claim = signal<Claim>(this.data.claim);
  protected readonly step = computed(() => stepOf(this.claim().status));

  constructor() {
    this.api.get(this.data.claim.id).subscribe({
      next: (fresh) => this.claim.set(fresh),
      error: () => undefined, // keep the version of the list
    });
  }
}
