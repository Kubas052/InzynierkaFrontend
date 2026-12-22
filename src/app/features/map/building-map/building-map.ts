import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { EMPTY, concatMap, expand, forkJoin, from, reduce, toArray } from 'rxjs';
import { AuthService } from '../../../core/auth/auth';
import { ApiService } from '../../../core/api/api';
import { NotificationService } from '../../../core/services/notification';
import { MapsService } from '../../../core/services/maps.service';
import { FloorMap, MapAsset, MapDoor, MapRoom, MapStair } from '../../../core/models/map.model';
import { Asset, Location } from '../../../core/models/asset.model';
import { PageHeader } from '../../../layout/page-header/page-header';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Badge } from '../../../shared/ui/badge/badge';
import { Input } from '../../../shared/ui/input/input';
import { Select, SelectOption } from '../../../shared/ui/select/select';
import { Loader } from '../../../shared/ui/loader/loader';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { StatusLabelPipe } from '../../../shared/pipes/status-label-pipe';
import { HasPermission } from '../../../shared/directives/has-permission';
import {
  EditorTool,
  MapCanvas,
  RoomClickEvent,
  RoomCreateEvent,
  AssetPlaceEvent,
  BlocksChangeEvent,
  OpeningsChangeEvent,
} from '../../../shared/ui/map-canvas/map-canvas';
import { roomPoints, snapToRoom } from '../../../shared/ui/map-canvas/map-geometry';
import { SiteEditor } from '../site-editor/site-editor';
import { MapToolbar } from '../../../shared/ui/map-toolbar/map-toolbar';

@Component({
  selector: 'app-building-map',
  imports: [
    FormsModule, PageHeader, Card, Button, Badge, Input, Select, Loader,
    EmptyState, StatusLabelPipe, HasPermission, MapCanvas, MapToolbar, SiteEditor,
  ],
  templateUrl: './building-map.html',
  styleUrl: './building-map.css',
})
export class BuildingMap implements OnInit {
  private api = inject(ApiService);
  private mapsService = inject(MapsService);
  private notify = inject(NotificationService);
  private router = inject(Router);
  private auth = inject(AuthService);

  protected readonly canMove = computed(() => this.auth.hasPermission('can_edit_map_objects'));
  protected activeRoom = signal<MapRoom | null>(null);
  protected activeLocationId = signal<number | null>(null);

  protected loading = signal(false);
  protected maps = signal<FloorMap[]>([]);
  protected selectedMapId = signal<number | null>(null);
  protected selectedMap = signal<FloorMap | null>(null);
  protected placements = signal<MapAsset[]>([]);
  protected mode = signal<'site' | 'building' | 'floor'>('site');
  protected readonly canManage = computed(() => this.auth.hasPermission('can_manage_maps'));
  protected readonly unplaced = computed(() => this.placements().filter((a) => a.x === null));
  protected readonly buildingOptions = computed<SelectOption[]>(() =>
    [...new Set(this.maps().map((m) => m.building))].map((b) => ({ value: b, label: b || '(bez nazwy)' })),
  );
  protected readonly floorOptions = computed<SelectOption[]>(() =>
    this.maps()
      .filter((m) => m.building === this.selectedMap()?.building)
      .sort((a, b) => Number(a.floor) - Number(b.floor))
      .map((m) => ({ value: m.id, label: `Piętro ${m.floor}` })),
  );

  protected editMode = signal(false);
  protected editorTool = signal<EditorTool>('select');
  protected saving = signal(false);
  protected dirty = signal(false);
  protected editableDesign = signal<MapRoom[]>([]);
  protected editableDoors = signal<MapDoor[]>([]);
  protected editableWindows = signal<MapDoor[]>([]);
  protected editableStairs = signal<MapStair[]>([]);
  protected editableElevators = signal<MapStair[]>([]);
  protected selectedAssetId = signal<number | null>(null);
  protected readonly selectedAsset = computed(() => this.placements().find((a) => a.asset === this.selectedAssetId()) ?? null);
  protected readonly contents = computed(() => this.placements().filter((a) => a.container === this.selectedAssetId()));
  protected selectedRoomId = signal<string | null>(null);
  protected selectedRoomLabel = signal<string>('');
  protected roomLinks = signal<{ svg_element_id: string; location: number; location_name: string }[]>([]);
  protected locationOptions = signal<SelectOption[]>([]);

  protected roomAssets = signal<Asset[]>([]);
  protected assetsLoading = signal(false);

  protected searchQuery = signal('');
  protected searchResults = signal<Asset[]>([]);
  protected searchLoading = signal(false);

  protected readonly designWithEditableRooms = computed(() => {
    const map = this.selectedMap();
    if (!map) return null;
    return {
      ...map.design_data,
      ...(this.editMode()
        ? { rooms: this.editableDesign(), doors: this.editableDoors(), windows: this.editableWindows(), stairs: this.editableStairs(), elevators: this.editableElevators() }
        : {}),
    };
  });

  protected readonly selectedRoom = computed<MapRoom | null>(() => {
    const id = this.selectedRoomId();
    if (!id) return null;
    return this.editableDesign().find((r) => r.id === id) ?? null;
  });

  ngOnInit(): void {
    this.loadMaps();
    this.loadLocations();
  }

  protected loadLocations(): void {
    this.getAll<Location>('/locations/').subscribe({
      next: (locations) => {
        this.locationOptions.set(
          locations.map((l) => ({
            value: l.id,
            label: [l.name, l.building && `bud. ${l.building}`, l.floor && `piętro ${l.floor}`]
              .filter(Boolean)
              .join(', '),
          })),
        );
      },
      error: () => this.notify.error('Nie udało się pobrać lokalizacji.'),
    });
  }

  private getAll<T>(path: string, params: Record<string, unknown> = {}) {
    return this.api.getPaginated<T>(path, params).pipe(
      expand((res, i) => (res.next ? this.api.getPaginated<T>(path, { ...params, page: i + 2 }) : EMPTY)),
      reduce((all, res) => all.concat(res.results), [] as T[]),
    );
  }

  protected loadMaps(): void {
    this.loading.set(true);
    this.mapsService.getMaps().subscribe({
      next: (maps) => {
        this.maps.set(maps);
        if (maps.length) {
          this.selectMap(maps[0].id);
        } else {
          this.loading.set(false);
        }
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać map.');
      },
    });
  }

  protected onMapChange(value: string | number): void {
    const id = Number(value);
    if (!isNaN(id)) this.selectMap(id);
  }

  protected selectMap(id: number): void {
    this.selectedMapId.set(id);
    this.loading.set(true);
    this.selectedRoomId.set(null);
    this.selectedRoomLabel.set('');
    this.roomAssets.set([]);
    this.placements.set([]);
    this.selectedAssetId.set(null);
    this.activeRoom.set(null);
    this.editMode.set(false);
    this.dirty.set(false);

    forkJoin({
      map: this.mapsService.getMap(id),
      assets: this.api.get<MapAsset[]>(`/maps/${id}/assets/`),
    }).subscribe({
      next: ({ map, assets }) => {
        this.setMap(map);
        this.placements.set(assets);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notify.error('Nie udało się pobrać mapy.');
      },
    });
  }

  private setMap(map: FloorMap): void {
    this.selectedMap.set(map);
    this.roomLinks.set(map.room_links ?? []);
  }

  protected onRoomClick(event: RoomClickEvent): void {
    const room = event.room;
    const link = this.roomLinks().find((l) => l.svg_element_id === room.id);
    const locationId = room.location_id ?? link?.location ?? null;

    this.selectedRoomId.set(room.id);
    this.selectedRoomLabel.set(room.label);
    this.activeRoom.set(room);
    this.activeLocationId.set(locationId);
    this.roomAssets.set([]);
    if (locationId == null) return;

    this.assetsLoading.set(true);
    this.getAll<Asset>('/assets/', { current_location: locationId }).subscribe({
      next: (assets) => {
        if (this.activeLocationId() !== locationId) return;
        this.roomAssets.set(assets);
        this.assetsLoading.set(false);
      },
      error: () => {
        this.assetsLoading.set(false);
        this.notify.error('Nie udało się pobrać zasobów sali.');
      },
    });
  }

  protected onDragStart(event: DragEvent, assetId: number): void {
    event.dataTransfer?.setData('text/plain', String(assetId));
  }

  protected placeAsset(event: AssetPlaceEvent): void {
    const map = this.selectedMap();
    if (!map || !this.canMove()) return;
    const box = this.placements().find(
      (a) => a.is_container && a.asset !== event.assetId && a.x !== null && a.y !== null &&
        Math.abs(a.x - event.x) <= 10 && Math.abs(a.y - event.y) <= 10,
    );
    this.api.post(`/maps/${map.id}/place-asset/`, {
      asset_id: event.assetId, x: event.x, y: event.y, container_id: box?.asset ?? null,
    }).subscribe({
      next: () => {
        this.reloadAssets(map.id);
        this.onSearchChange(this.searchQuery());
        const room = this.activeRoom();
        if (room) this.onRoomClick({ roomId: room.id, room });
      },
      error: (err) => this.notify.error(err?.error?.error ?? 'Nie udało się przenieść zasobu.'),
    });
  }

  protected onBlocksChange({ kind, list }: BlocksChangeEvent): void {
    (kind === 'stairs' ? this.editableStairs : this.editableElevators).set(list);
    this.dirty.set(true);
  }

  protected toggleContainer(asset: MapAsset): void {
    const map = this.selectedMap();
    if (!map) return;
    this.api.post(`/maps/${map.id}/set-container/`, { asset_id: asset.asset, is_container: !asset.is_container }).subscribe({
      next: () => this.reloadAssets(map.id),
      error: (err) => this.notify.error(err?.error?.error ?? 'Nie udało się zmienić ustawienia.'),
    });
  }

  protected moveTo(asset: MapAsset, value: string | number): void {
    const map = this.selectedMap();
    const locationId = Number(value);
    if (!map || !locationId) return;
    this.api.post(`/move-asset/${asset.asset}/move/`, { target_location_id: locationId }).subscribe({
      next: () => {
        this.selectedAssetId.set(null);
        this.reloadAssets(map.id);
        this.notify.success('Zasób został przeniesiony.');
      },
      error: () => this.notify.error('Nie udało się przenieść zasobu.'),
    });
  }

  private reloadAssets(mapId: number): void {
    this.api.get<MapAsset[]>(`/maps/${mapId}/assets/`).subscribe({
      next: (assets) => {
        if (this.selectedMapId() === mapId) this.placements.set(assets);
      },
    });
  }

  protected onBuildingChange(building: string | number): void {
    const floors = this.maps()
      .filter((m) => m.building === String(building))
      .sort((a, b) => Number(a.floor) - Number(b.floor));
    if (floors.length) this.selectMap(floors[0].id);
  }

  protected setMode(mode: 'site' | 'building' | 'floor'): void {
    this.mode.set(mode);
    const id = this.selectedMapId() ?? this.maps()[0]?.id;
    if (mode === 'floor' && id) this.selectMap(id);
  }

  protected showFloor(id: number): void {
    this.mode.set('floor');
    this.selectMap(id);
  }

  protected onSearchChange(value: string): void {
    this.searchQuery.set(value);
    if (value.length < 2) {
      this.searchResults.set([]);
      return;
    }
    this.searchLoading.set(true);
    this.api.getPaginated<Asset>('/assets/', { search: value, page_size: 20 }).subscribe({
      next: (res) => {
        this.searchResults.set(res.results);
        this.searchLoading.set(false);
      },
      error: () => {
        this.searchLoading.set(false);
      },
    });
  }

  protected goToAsset(asset: Asset): void {
    this.router.navigate(['/app/assets', asset.id]);
  }

  protected locateAsset(asset: Asset): void {
    if (!asset.current_location) {
      this.notify.warning('Zasób nie ma przypisanej lokalizacji.');
      return;
    }
    const link = this.roomLinks().find((l) => l.location === asset.current_location!.id);
    const room = this.selectedMap()?.design_data?.rooms?.find((r) => r.id === link?.svg_element_id);
    if (room) {
      this.onRoomClick({ roomId: room.id, room });
    } else {
      this.notify.info('Tej sali nie ma na wybranej mapie.');
    }
  }

  protected startEdit(): void {
    const map = this.selectedMap();
    if (!map) return;
    this.editableDesign.set(
      structuredClone(map.design_data?.rooms ?? []).map((r) => ({
        ...r,
        shape: 'polygon' as const,
        points: roomPoints(r),
        location_id: r.location_id ?? this.roomLinks().find((l) => l.svg_element_id === r.id)?.location,
      })),
    );
    this.editableDoors.set(map.design_data?.doors ?? []);
    this.editableWindows.set(map.design_data?.windows ?? []);
    this.editableStairs.set(map.design_data?.stairs ?? []);
    this.editableElevators.set(map.design_data?.elevators ?? []);
    this.editMode.set(true);
    this.editorTool.set('select');
    this.dirty.set(false);
  }

  protected cancelEdit(): void {
    this.editMode.set(false);
    this.editableDesign.set([]);
    this.selectedRoomId.set(null);
    this.dirty.set(false);
  }

  protected onToolChange(tool: EditorTool): void {
    this.editorTool.set(tool);
  }

  protected onRoomCreated(event: RoomCreateEvent): void {
    const id = `room-${Date.now()}`;
    this.editableDesign.update((rooms) => [
      ...rooms,
      {
        id,
        label: `Sala ${rooms.length + 1}`,
        shape: 'polygon',
        points: roomPoints({ id, label: '', ...event }),
      },
    ]);
    this.selectedRoomId.set(id);
    this.editorTool.set('select');
    this.dirty.set(true);
  }

  protected onRoomChanged(room: MapRoom): void {
    const previous = this.editableDesign().find((r) => r.id === room.id);
    if (!previous) return;
    const before = roomPoints(previous);
    const after = roomPoints(room);
    const dx = after[0].x - before[0].x;
    const dy = after[0].y - before[0].y;
    // przy przesunięciu całej sali drzwi i okna jadą razem z nią
    const moved =
      before.length === after.length &&
      after.every((p, i) => p.x - before[i].x === dx && p.y - before[i].y === dy);
    const follow = (list: MapDoor[]) =>
      list.map((o) =>
        o.room_id === room.id
          ? snapToRoom(moved ? { ...o, x: o.x + dx, y: o.y + dy } : o, room)
          : o,
      );

    this.editableDoors.update(follow);
    this.editableWindows.update(follow);
    this.editableDesign.update((rooms) => rooms.map((r) => (r.id === room.id ? room : r)));
    this.dirty.set(true);
  }

  protected onOpeningsChange({ kind, list }: OpeningsChangeEvent): void {
    (kind === 'doors' ? this.editableDoors : this.editableWindows).set(list);
    this.dirty.set(true);
  }

  protected onRoomDeleted(id: string): void {
    this.editableDesign.update((rooms) => rooms.filter((r) => r.id !== id));
    this.editableDoors.update((list) => list.filter((o) => o.room_id !== id));
    this.editableWindows.update((list) => list.filter((o) => o.room_id !== id));
    if (this.selectedRoomId() === id) {
      this.selectedRoomId.set(null);
    }
    this.dirty.set(true);
  }

  protected onRoomLabelChange(label: string): void {
    const id = this.selectedRoomId();
    if (!id) return;
    this.editableDesign.update((rooms) => rooms.map((r) => (r.id === id ? { ...r, label } : r)));
    this.dirty.set(true);
  }

  protected onRoomLocationChange(value: number | string | null): void {
    const locationId = value === '' || value == null ? null : Number(value);
    const id = this.selectedRoomId();
    if (!id) return;
    this.editableDesign.update((rooms) =>
      rooms.map((r) => (r.id === id ? { ...r, location_id: locationId } : r)),
    );
    this.dirty.set(true);
  }

  protected saveDesign(): void {
    const map = this.selectedMap();
    if (!map) return;
    this.saving.set(true);

    const rooms = this.editableDesign();

    this.api.put<FloorMap>(`/maps/${map.id}/design/`, {
      design_data: { ...map.design_data, rooms, doors: this.editableDoors(), windows: this.editableWindows(), stairs: this.editableStairs(), elevators: this.editableElevators() },
      width: map.width,
      height: map.height,
    }).pipe(
      concatMap(() =>
        from(rooms.filter((r) => r.location_id)).pipe(
          concatMap((r) =>
            this.api.post(`/maps/${map.id}/assign-location/`, {
              location_id: r.location_id,
              svg_element_id: r.id,
            }),
          ),
          toArray(),
        ),
      ),
      concatMap(() => this.mapsService.getMap(map.id)),
    ).subscribe({
      next: (updated) => {
        this.setMap(updated);
        this.selectedRoomId.set(null);
        this.activeRoom.set(null);
        this.maps.update((maps) => maps.map((m) => (m.id === updated.id ? updated : m)));
        this.reloadAssets(updated.id);
        this.loadLocations();
        this.saving.set(false);
        this.dirty.set(false);
        this.editMode.set(false);
        this.notify.success('Mapa została zapisana.');
      },
      error: (err) => {
        this.saving.set(false);
        if (err?.status === 403) {
          this.notify.error('Brak uprawnień do edycji mapy.');
        } else {
          this.notify.error(err?.error?.error ?? 'Nie udało się zapisać mapy.');
        }
      },
    });
  }
}
