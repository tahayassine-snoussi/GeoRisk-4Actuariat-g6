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
  untracked,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { RiskZone } from '@core/models';
import { scoreLevel } from '../quotes/quote.helpers';
import { isWarning } from './risk-zone.helpers';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const MARKER_SIZE = 38;

/**
 * Display map of the MS5 zones (Leaflet): one marker per zone, with its score.
 * Colour = score level; ring = orange / red warning; house = the user has a property there.
 * Keyboard users have the same choice in the list next to the map.
 */
@Component({
  selector: 'app-zone-map',
  template: `<div
    #map
    class="gr-zmap"
    role="application"
    aria-label="Carte des zones à risque"
  ></div>`,
  styleUrl: './zone-map.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneMap implements AfterViewInit, OnDestroy {
  readonly zones = input.required<readonly RiskZone[]>();
  readonly selectedId = input<string | null>(null);
  /** Zones where the user has at least one property. */
  readonly ownedIds = input<ReadonlySet<string>>(new Set<string>());

  readonly picked = output<string>();

  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private readonly ready = signal(false);
  private map?: L.Map;
  private layer?: L.LayerGroup;
  private resizeObserver?: ResizeObserver;

  constructor() {
    effect(() => {
      if (this.ready()) this.draw(this.zones(), this.selectedId(), this.ownedIds());
    });
    // First view: every zone. Later, move only if the chosen zone is out of sight.
    effect(() => {
      const id = this.selectedId();
      if (!this.ready() || !id) return;
      const zone = untracked(this.zones).find((z) => z.id === id);
      if (zone) this.map?.panInside([zone.center_lat, zone.center_lon], { padding: [60, 60] });
    });
  }

  ngAfterViewInit(): void {
    const map = L.map(this.mapEl().nativeElement, {
      zoomSnap: 0.25,
      minZoom: 5.5,
      maxZoom: 14,
      scrollWheelZoom: false,
    });
    this.map = map;
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
    this.layer = L.layerGroup().addTo(map);
    this.fitAll();

    this.resizeObserver = new ResizeObserver(() => map.invalidateSize());
    this.resizeObserver.observe(this.mapEl().nativeElement);
    this.ready.set(true);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  /** Shows every zone. */
  fitAll(): void {
    this.fit(this.zones());
  }

  /** Zooms on the given zones (close ones, such as Tunis and Ariana, become easy to tell apart). */
  focus(ids: ReadonlySet<string>): void {
    this.fit(this.zones().filter((z) => ids.has(z.id)));
  }

  private fit(zones: readonly RiskZone[]): void {
    if (!zones.length) return;
    const points = zones.map((z) => [z.center_lat, z.center_lon] as [number, number]);
    this.map?.fitBounds(L.latLngBounds(points), { padding: [44, 44], maxZoom: 10.5 });
  }

  private draw(
    zones: readonly RiskZone[],
    selectedId: string | null,
    ownedIds: ReadonlySet<string>,
  ): void {
    const layer = this.layer;
    if (!layer) return;
    layer.clearLayers();
    for (const zone of zones) {
      const selected = zone.id === selectedId;
      const classes = ['gr-zmark', `gr-zmark--${scoreLevel(zone.zone_score)}`];
      if (selected) classes.push('gr-zmark--selected');
      if (isWarning(zone.last_level)) classes.push(`gr-zmark--${zone.last_level.toLowerCase()}`);

      // Built with DOM nodes, not an HTML string: nothing from the API is parsed as HTML.
      const body = document.createElement('span');
      body.className = 'gr-zmark__score';
      body.textContent = String(zone.zone_score);
      if (ownedIds.has(zone.id)) {
        const house = document.createElement('i');
        house.className = 'gr-zmark__house material-symbols-rounded';
        house.textContent = 'home';
        body.append(house);
      }
      const label = document.createElement('span');
      label.textContent = `${zone.name} · ${zone.zone_score}/100`;

      L.marker([zone.center_lat, zone.center_lon], {
        icon: L.divIcon({
          className: classes.join(' '),
          html: body,
          iconSize: [MARKER_SIZE, MARKER_SIZE],
          iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2],
        }),
        keyboard: false,
        zIndexOffset: selected ? 1000 : ownedIds.has(zone.id) ? 500 : 0,
      })
        .bindTooltip(label, { direction: 'top', offset: [0, -18] })
        .on('click', () => this.picked.emit(zone.id))
        .addTo(layer);
    }
  }
}
