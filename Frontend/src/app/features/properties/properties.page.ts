import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { PropertyApi } from '@core/api/property.api';
import { isDegraded } from '@core/interceptors/http.interceptors';
import { Propriete, StatutPropriete, TypeLogement } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { DeletePropertyData, DeletePropertyDialog } from './delete-property.dialog';
import { PropertyFormData, PropertyFormDialog } from './property-form.dialog';
import { STATUT_META, TYPE_META, TYPE_OPTIONS, normalize, zoneLabel,httpMessage } from './property.helpers';

type StatutFilter = StatutPropriete | 'ALL';
type TypeFilter = TypeLogement | 'ALL';
type SortKey = 'recent' | 'valeur-desc' | 'valeur-asc' | 'surface-desc' | 'ville';
type Layout = 'grid' | 'list';

/** MS1 — "Mes propriétés": list, search / filters, create, edit and delete. */
@Component({
  selector: 'app-properties-page',
  imports: [DecimalPipe, MatButtonModule, MatIconModule, MatTooltipModule, PageHeader, RouterLink],
  templateUrl: './properties.page.html',
  styleUrl: './properties.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertiesPage {
  private readonly api = inject(PropertyApi);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotifyService);

  protected readonly zoneLabel = zoneLabel;
  protected readonly typeMeta = TYPE_META;
  protected readonly statutMeta = STATUT_META;
  protected readonly typeOptions = TYPE_OPTIONS;
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];
  protected readonly statutFilters: { value: StatutFilter; label: string }[] = [
    { value: 'ALL', label: 'Tous' },
    { value: 'ENREGISTREE', label: 'Enregistrées' },
    { value: 'TARIFEE', label: 'Tarifées' },
    { value: 'ASSUREE', label: 'Assurées' },
  ];
  protected readonly sortOptions: { value: SortKey; label: string }[] = [
    { value: 'recent', label: 'Plus récentes' },
    { value: 'valeur-desc', label: 'Valeur : décroissante' },
    { value: 'valeur-asc', label: 'Valeur : croissante' },
    { value: 'surface-desc', label: 'Surface : décroissante' },
    { value: 'ville', label: 'Ville (A → Z)' },
  ];

  protected readonly items = signal<Propriete[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly quoting = signal<number | null>(null);

  protected readonly query = signal('');
  protected readonly statut = signal<StatutFilter>('ALL');
  protected readonly type = signal<TypeFilter>('ALL');
  protected readonly sort = signal<SortKey>('recent');
  protected readonly layout = signal<Layout>('grid');


  protected readonly stats = computed(() => {
    const list = this.items();
    return {
      count: list.length,
      value: list.reduce((sum, p) => sum + (p.valeur ?? 0), 0),
      surface: list.reduce((sum, p) => sum + (p.surfaceM2 ?? 0), 0),
      insured: list.filter((p) => p.statut === 'ASSUREE').length,
    };
  });

  protected readonly counts = computed<Record<StatutFilter, number>>(() => {
    const list = this.items();
    return {
      ALL: list.length,
      ENREGISTREE: list.filter((p) => p.statut === 'ENREGISTREE').length,
      TARIFEE: list.filter((p) => p.statut === 'TARIFEE').length,
      ASSUREE: list.filter((p) => p.statut === 'ASSUREE').length,
    };
  });

  protected readonly hasFilters = computed(
    () => this.query().trim() !== '' || this.statut() !== 'ALL' || this.type() !== 'ALL',
  );

  protected readonly visible = computed(() => {
    const q = normalize(this.query());
    const statut = this.statut();
    const type = this.type();
    const filtered = this.items().filter((p) => {
      if (statut !== 'ALL' && p.statut !== statut) return false;
      if (type !== 'ALL' && p.type !== type) return false;
      if (!q) return true;
      const haystack = normalize(
        [p.adresse, p.ville, p.zoneId ?? '', zoneLabel(p.zoneId), TYPE_META[p.type].label].join(' '),
      );
      return haystack.includes(q);
    });
    return [...filtered].sort(this.comparator(this.sort()));
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.api.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onType(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as TypeFilter);
  }

  protected onSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortKey);
  }

  protected resetFilters(): void {
    this.query.set('');
    this.statut.set('ALL');
    this.type.set('ALL');
  }

  protected add(): void {
    this.openForm(null);
  }

  protected edit(propriete: Propriete): void {
    this.openForm(propriete);
  }

  protected remove(propriete: Propriete): void {
    this.dialog
      .open<DeletePropertyDialog, DeletePropertyData, boolean>(DeletePropertyDialog, {
        data: { propriete },
        width: '440px',
        maxWidth: '94vw',
      })
      .afterClosed()
      .subscribe((deleted) => {
        if (!deleted) return;
        this.items.update((list) => list.filter((p) => p.idPropriete !== propriete.idPropriete));
        this.notify.success('Logement supprimé.');
      });
  }
  protected requestQuote(propriete: Propriete): void {
    this.quoting.set(propriete.idPropriete);
    this.api.requestQuote(propriete.idPropriete).subscribe({
      next: (updated) => {
        this.quoting.set(null);
        this.items.update((list) =>
          list.map((p) => (p.idPropriete === updated.idPropriete ? updated : p)),
        );
        if (updated.statut === 'TARIFEE') {
          this.notify.success(`Devis n° ${updated.quoteId} obtenu : le logement est tarifé.`);
        } else {
          this.notify.error('Le service de tarification est indisponible. Réessayez plus tard.');
        }
      },
      error: (e) => {
        this.quoting.set(null);
        this.notify.error(httpMessage(e, 'Impossible de demander le devis pour le moment.'));
        // The gateway cut the call but MS1 may still have obtained the quote: show the real state.
        if (isDegraded(e)) this.refresh();
      },
    });
  }

  /** Reloads the list without the loading skeletons (keeps the current cards on failure). */
  private refresh(): void {
    this.api.list().subscribe({ next: (list) => this.items.set(list) });
  }

  private openForm(propriete: Propriete | null): void {
    this.dialog
      .open<PropertyFormDialog, PropertyFormData, Propriete>(PropertyFormDialog, {
        data: { propriete },
        width: '1020px',
        maxWidth: '96vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((saved) => {
        if (!saved) return;
        if (propriete) {
          this.items.update((list) =>
            list.map((p) => (p.idPropriete === saved.idPropriete ? saved : p)),
          );
          this.notify.success('Logement mis à jour.');
        } else {
          this.items.update((list) => [saved, ...list]);
          this.notify.success('Logement ajouté.');
        }
      });
  }

  private comparator(key: SortKey): (a: Propriete, b: Propriete) => number {
    switch (key) {
      case 'valeur-desc':
        return (a, b) => b.valeur - a.valeur;
      case 'valeur-asc':
        return (a, b) => a.valeur - b.valeur;
      case 'surface-desc':
        return (a, b) => b.surfaceM2 - a.surfaceM2;
      case 'ville':
        return (a, b) => a.ville.localeCompare(b.ville, 'fr');
      default:
        return (a, b) => b.idPropriete - a.idPropriete;
    }
  }
}
