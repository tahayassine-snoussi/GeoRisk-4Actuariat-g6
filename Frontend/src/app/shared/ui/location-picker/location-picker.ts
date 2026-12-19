import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import * as L from 'leaflet';
import {
  COVERAGE_RADIUS_KM,
  COVERED_ZONES,
  CoveredZone,
  TUNISIA_BOUNDS,
  isInTunisia,
} from '@core/data/tunisia-zones';

export interface MapPoint {
  lat: number;
  lon: number;
}

export interface MapPin extends MapPoint {
  label: string;
}

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const BOUNDS = L.latLngBounds(
  [TUNISIA_BOUNDS.south, TUNISIA_BOUNDS.west],
  [TUNISIA_BOUNDS.north, TUNISIA_BOUNDS.east],
);
const TUNISIA_VIEW = L.latLngBounds([30.4, 7.6], [37.5, 11.6]);

/**
 * Interactive map of Tunisia (Leaflet + OpenStreetMap: free, no API key).
 *  - shows the zones covered by GeoRisk with their coverage radius,
 *  - lets the user click (or drag the pin) to choose a location,
 *  - `readonly` turns it into a display map (dashboard) that can show the user's properties.
 *
 * The zones come from the `zones` input (live list from MS5); without it, the static backup list is used.
 */
@Component({
  selector: 'app-location-picker',
  imports: [MatIconModule],
  template: `
    <div class="gr-map" [style.--map-h]="height()">
      <div #map class="gr-map__canvas" role="application" [attr.aria-label]="ariaLabel()"></div>

      @if (!readonly()) {
        <button type="button" class="gr-map__locate" (click)="locate()" [disabled]="locating()">
          <mat-icon>{{ locating() ? 'hourglass_top' : 'my_location' }}</mat-icon>
          Ma position
        </button>
      }
      @if (hint(); as text) {
        <p class="gr-map__hint" role="status">{{ text }}</p>
      }
    </div>

    @if (showChips()) {
      <div class="gr-map__chips" role="group" aria-label="Aller à une zone couverte">
        @for (z of zones(); track z.id) {
          <button type="button" class="gr-map__chip" (click)="flyTo(z)">
            <b>{{ z.id }}</b> {{ z.name }}
          </button>
        }
      </div>
    }
  `,
  styleUrl: './location-picker.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPicker implements AfterViewInit, OnDestroy {
  readonly lat = input<number | null>(null);
  readonly lon = input<number | null>(null);
  readonly readonly = input(false);
  readonly pins = input<MapPin[]>([]);
  readonly showChips = input(true);
  readonly height = input('340px');
  readonly ariaLabel = input('Carte de la Tunisie');
  /** Zones to draw: live list from MS5, or the static backup by default. */
  readonly zones = input<readonly CoveredZone[]>(COVERED_ZONES);

  readonly picked = output<MapPoint>();

  protected readonly locating = signal(false);
  protected readonly hint = signal('');

  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private readonly ready = signal(false);
  private map?: L.Map;
  private marker?: L.Marker;
  private pinLayer?: L.LayerGroup;
  private zoneLayer?: L.LayerGroup;
  private resizeObserver?: ResizeObserver;
  private placed = false;

  constructor() {
    // Keep the pin in sync with the lat / lon inputs (typed values, edit mode, reset…).
    effect(() => {
      if (!this.ready()) return;
      this.syncMarker(this.lat(), this.lon());
    });
    // Property pins (display mode).
    effect(() => {
      if (!this.ready()) return;
      this.drawPins(this.pins());
    });
    // Zones (circles + dots): redrawn whenever the list changes (backup -> MS5).
    effect(() => {
      if (!this.ready()) return;
      this.drawZones(this.zones());
    });
  }

  ngAfterViewInit(): void {
    const readonly = this.readonly();
    const map = L.map(this.mapEl().nativeElement, {
      zoomSnap: 0.25,
      minZoom: 5.5,
      maxZoom: 17,
      maxBounds: BOUNDS.pad(0.15),
      maxBoundsViscosity: 0.85,
      scrollWheelZoom: !readonly,
      attributionControl: true,
    });
    this.map = map;
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
    map.fitBounds(TUNISIA_VIEW, { padding: [8, 8] });

    this.zoneLayer = L.layerGroup().addTo(map);
    this.pinLayer = L.layerGroup().addTo(map);

    if (!readonly) {
      map.on('click', (e: L.LeafletMouseEvent) => this.choose(e.latlng.lat, e.latlng.lng));
    }

    // The map often lives in a dialog that is still animating: keep Leaflet's size up to date.
    this.resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
      if (!this.placed && this.pins().length === 0) map.fitBounds(TUNISIA_VIEW, { padding: [8, 8] });
    });
    this.resizeObserver.observe(this.mapEl().nativeElement);

    this.ready.set(true);
    const lat = this.lat();
    const lon = this.lon();
    if (lat !== null && lon !== null) map.setView([lat, lon], 13, { animate: false });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  protected flyTo(zone: CoveredZone): void {
    this.map?.flyTo([zone.lat, zone.lon], 11, { duration: 0.9 });
  }

  protected locate(): void {
    if (!('geolocation' in navigator)) {
      this.flash('La géolocalisation n’est pas disponible sur cet appareil.');
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        const { latitude, longitude } = pos.coords;
        if (!isInTunisia(latitude, longitude)) {
          this.flash('Votre position se trouve hors de Tunisie : placez le repère à la main.');
          return;
        }
        this.choose(latitude, longitude);
        this.map?.flyTo([latitude, longitude], 14, { duration: 0.9 });
      },
      () => {
        this.locating.set(false);
        this.flash('Position refusée ou indisponible : cliquez sur la carte pour placer le repère.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  // ---- internals --------------------------------------------------------------------

  private choose(lat: number, lon: number): void {
    if (!isInTunisia(lat, lon)) {
      this.flash('Choisissez un emplacement situé en Tunisie.');
      return;
    }
    this.picked.emit({ lat: round(lat), lon: round(lon) });
  }

  private syncMarker(lat: number | null, lon: number | null): void {
    const map = this.map;
    if (!map) return;
    if (lat === null || lon === null || (lat === 0 && lon === 0)) {
      this.marker?.remove();
      this.marker = undefined;
      this.placed = false;
      return;
    }
    const latlng = L.latLng(lat, lon);
    if (!this.marker) {
      this.marker = L.marker(latlng, {
        icon: pinIcon(),
        draggable: !this.readonly(),
        keyboard: false,
        zIndexOffset: 1000,
      }).addTo(map);
      this.marker.on('dragend', () => {
        const p = this.marker!.getLatLng();
        this.choose(p.lat, p.lng);
      });
      if (!this.placed) map.setView(latlng, Math.max(map.getZoom(), 12), { animate: true });
    } else {
      this.marker.setLatLng(latlng);
    }
    this.placed = true;
  }

  private drawZones(zones: readonly CoveredZone[]): void {
    const layer = this.zoneLayer;
    if (!layer) return;
    layer.clearLayers();
    for (const z of zones) {
      L.circle([z.lat, z.lon], {
        radius: COVERAGE_RADIUS_KM * 1000,
        color: '#2bb3b1',
        weight: 1,
        opacity: 0.55,
        fillColor: '#2bb3b1',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(layer);
      L.marker([z.lat, z.lon], {
        icon: L.divIcon({
          className: 'gr-zone',
          html: `<span class="gr-zone__dot"></span><span class="gr-zone__id">${escapeHtml(z.id)}</span>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        }),
        keyboard: false,
        interactive: !this.readonly(),
      })
        .bindTooltip(escapeHtml(`${z.id} · ${z.name}`), { direction: 'top', offset: [0, -8] })
        .on('click', () => this.choose(z.lat, z.lon))
        .addTo(layer);
    }
  }

  private drawPins(pins: MapPin[]): void {
    const layer = this.pinLayer;
    if (!layer) return;
    layer.clearLayers();
    for (const p of pins) {
      L.marker([p.lat, p.lon], {
        icon: L.divIcon({
          className: 'gr-house',
          html: '<span></span>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
        keyboard: false,
      })
        .bindTooltip(escapeHtml(p.label), { direction: 'top', offset: [0, -6] })
        .addTo(layer);
    }
    if (pins.length && this.map) {
      const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lon] as [number, number]));
      this.map.fitBounds(bounds.pad(0.6), { maxZoom: 11, animate: true });
    }
  }

  private flash(message: string): void {
    this.hint.set(message);
    setTimeout(() => this.hint.set(''), 4500);
  }
}

function pinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'gr-pin',
    html: '<span class="gr-pin__shape"><i></i></span>',
    iconSize: [30, 36],
    iconAnchor: [15, 36],
  });
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
