import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth';
import { NotificationService } from '../../../core/services/notification';
import { Building, FloorMap, MapPoint, MapRoom } from '../../../core/models/map.model';
import { Button } from '../../../shared/ui/button/button';
import { Input as TextInput } from '../../../shared/ui/input/input';
import { EditorTool, MapCanvas, RoomCreateEvent } from '../../../shared/ui/map-canvas/map-canvas';
import { roomPoints } from '../../../shared/ui/map-canvas/map-geometry';

const DEFAULT_OUTLINE: MapPoint[] = [{ x: 200, y: 200 }, { x: 1200, y: 200 }, { x: 1200, y: 800 }, { x: 200, y: 800 }];

@Component({
  selector: 'app-site-editor',
  imports: [FormsModule, Button, TextInput, MapCanvas],
  templateUrl: './site-editor.html',
  styleUrl: './site-editor.css',
})
export class SiteEditor implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);

  @Input() mode: 'site' | 'building' = 'site';
  @Input() maps: FloorMap[] = [];
  @Output() mapsChange = new EventEmitter<FloorMap[]>();
  @Output() openFloor = new EventEmitter<number>();

  protected buildings = signal<Building[]>([]);
  protected tool = signal<EditorTool>('select');
  protected selectedId = signal<string | null>(null);
  protected building = signal<string | null>(null);
  protected floorId = signal<number | null>(null);
  protected outline = signal<MapPoint[]>([]);
  protected newName = signal('');
  protected dirty = signal(false);
  private changed = new Set<number>();

  protected get canManage(): boolean {
    return this.auth.hasPermission('can_manage_maps');
  }

  protected get siteDesign() {
    return {
      rooms: this.buildings().map((b): MapRoom => ({ id: String(b.id), label: b.name, shape: 'polygon', points: b.points })),
    };
  }

  protected get outlineDesign() {
    const room: MapRoom = { id: 'outline', label: 'Granice piętra', shape: 'polygon', points: this.outline() };
    return { rooms: this.floorId() ? [room] : [] };
  }

  protected get buildingNames(): string[] {
    return [...new Set([...this.buildings().map((b) => b.name), ...this.maps.map((m) => m.building)])].filter(Boolean);
  }

  protected get floors(): FloorMap[] {
    return this.maps.filter((m) => m.building === this.building()).sort((a, b) => Number(a.floor) - Number(b.floor));
  }

  ngOnInit(): void {
    this.api.get<Building[]>('/buildings/').subscribe({
      next: (list) => this.buildings.set(list),
      error: () => this.notify.error('Nie udało się pobrać budynków.'),
    });
  }

  protected onBuildingCreated(rect: RoomCreateEvent): void {
    const name = this.newName().trim() || `Budynek ${this.buildings().length + 1}`;
    const points = roomPoints({ id: '', label: '', ...rect });
    this.api.post<Building>('/buildings/', { name, points }).subscribe({
      next: (b) => {
        this.buildings.update((list) => [...list, b]);
        this.selectedId.set(String(b.id));
        this.newName.set('');
        this.tool.set('select');
      },
      error: () => this.notify.error('Nie udało się dodać budynku (nazwa musi być unikalna).'),
    });
  }

  protected onBuildingChanged(room: MapRoom): void {
    const id = Number(room.id);
    this.buildings.update((list) => list.map((b) => (b.id === id ? { ...b, points: room.points! } : b)));
    this.changed.add(id);
    this.dirty.set(true);
  }

  protected deleteBuilding(roomId: string): void {
    const id = Number(roomId);
    this.api.delete(`/buildings/${id}/`).subscribe({
      next: () => {
        this.changed.delete(id);
        this.buildings.update((list) => list.filter((b) => b.id !== id));
      },
      error: () => this.notify.error('Nie udało się usunąć budynku.'),
    });
  }

  protected saveSite(): void {
    for (const b of this.buildings().filter((item) => this.changed.has(item.id))) {
      this.api.patch(`/buildings/${b.id}/`, { points: b.points }).subscribe({
        next: () => {
          this.changed.delete(b.id);
          this.dirty.set(this.changed.size > 0);
          this.notify.success(`Zapisano: ${b.name}`);
        },
        error: () => this.notify.error(`Nie udało się zapisać: ${b.name}`),
      });
    }
  }

  /** Otwiera najniższe piętro, a gdy budynek nie ma pięter, przechodzi do ich dodawania. */
  protected openBuilding(roomId: string | null): void {
    const name = this.buildings().find((b) => String(b.id) === roomId)?.name;
    const floor = this.maps.filter((m) => m.building === name).sort((a, b) => Number(a.floor) - Number(b.floor))[0];
    if (floor) this.openFloor.emit(floor.id);
    else this.notify.info('Ten budynek nie ma pięter. Dodaj je w trybie „Budynek”.');
  }

  protected selectBuilding(name: string): void {
    this.building.set(name);
    this.floorId.set(null);
    const first = this.floors[0];
    if (first) this.selectFloor(first);
  }

  protected selectFloor(map: FloorMap): void {
    this.floorId.set(map.id);
    this.outline.set(map.design_data?.outline ?? this.footprint());
    this.dirty.set(!map.design_data?.outline);
  }

  private footprint(): MapPoint[] {
    return this.buildings().find((b) => b.name === this.building())?.points ?? DEFAULT_OUTLINE;
  }

  protected onOutlineChanged(room: MapRoom): void {
    this.outline.set(room.points!);
    this.dirty.set(true);
  }

  /** Nowe piętro dostaje tylko granice najwyższego piętra, bez sal. */
  protected addFloor(): void {
    const building = this.building();
    const floor = this.newName().trim();
    if (!building || !floor) return;
    const top = this.floors.at(-1);
    this.api.post<FloorMap>('/maps/', {
      name: `${building} - piętro ${floor}`,
      building,
      floor,
      width: 2000,
      height: 1400,
      design_data: { outline: top?.design_data?.outline ?? this.footprint() },
      is_active: true,
    }).subscribe({
      next: (map) => {
        this.maps = [...this.maps, map];
        this.mapsChange.emit(this.maps);
        this.newName.set('');
        this.selectFloor(map);
      },
      error: () => this.notify.error('Nie udało się dodać piętra. Sprawdź, czy już nie istnieje.'),
    });
  }

  protected saveOutline(): void {
    const map = this.maps.find((m) => m.id === this.floorId());
    if (!map) return;
    this.api.put<FloorMap>(`/maps/${map.id}/design/`, {
      design_data: { ...map.design_data, outline: this.outline() },
    }).subscribe({
      next: (updated) => {
        this.maps = this.maps.map((m) => (m.id === updated.id ? updated : m));
        this.mapsChange.emit(this.maps);
        this.dirty.set(false);
        this.notify.success('Zapisano granice piętra.');
      },
      error: (err) => this.notify.error(err?.error?.error ?? 'Nie udało się zapisać granic.'),
    });
  }
}
