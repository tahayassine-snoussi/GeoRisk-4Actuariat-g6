import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { timeout } from 'rxjs';
import { SILENT_ERRORS } from '../interceptors/http.interceptors';
import { COVERED_ZONES, CoveredZone } from './tunisia-zones';

/** Shape returned by MS5 (risk-engine-service) GET /zones : snake_case. */
interface ZoneOutDto {
  id: string;
  name: string;
  center_lat: number;
  center_lon: number;
  altitude_m: number;
}

/** Zones of the map: MS5 first, the static list as backup. */
@Injectable({ providedIn: 'root' })
export class ZonesStore {
  private readonly http = inject(HttpClient);

  /** Starts with the backup list, replaced by MS5's list as soon as it answers. */
  readonly zones = signal<readonly CoveredZone[]>(COVERED_ZONES);
  /** 'ms5' = live list, 'backup' = static list (MS5 unreachable). */
  readonly source = signal<'ms5' | 'backup'>('backup');

  private loaded = false;

  load(): void {
    if (this.loaded) return;
    // Silent: if MS5 is down the map keeps the backup list, no "unavailable" toast needed.
    const context = new HttpContext().set(SILENT_ERRORS, true);
    this.http
      .get<ZoneOutDto[]>('/api/zones', { context })
      .pipe(timeout(3000))
      .subscribe({
        next: (list) => {
          if (!Array.isArray(list) || !list.length) return; // fallback message or empty: keep the backup
          this.zones.set(
            list.map((z) => ({
              id: z.id,
              name: z.name,
              lat: z.center_lat,
              lon: z.center_lon,
              altitudeM: z.altitude_m,
            })),
          );
          this.source.set('ms5');
          this.loaded = true;
        },
        error: () => this.source.set('backup'), // MS5 down, 503 from the gateway, or timeout
      });
  }
}
