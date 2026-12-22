import { Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, signal } from '@angular/core';
import { GRID, nearestWall, roomPoints, snapToRoom, toGrid } from './map-geometry';
import { DesignData, MapDoor, MapAsset, MapElevator, MapPoint, MapRoom, MapStair, MapWall, MapWindow } from '../../../core/models/map.model';

export type EditorTool = 'select' | 'add-room' | 'add-door' | 'add-window' | 'add-stair' | 'add-elevator' | 'delete';
export type BlockKind = 'stairs' | 'elevators';
export type OpeningKind = 'doors' | 'windows';

export interface OpeningsChangeEvent {
  kind: OpeningKind;
  list: MapDoor[];
}

export interface RoomClickEvent {
  roomId: string;
  room: MapRoom;
}

export interface RoomCreateEvent {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BlocksChangeEvent {
  kind: BlockKind;
  list: MapStair[];
}

export interface AssetPlaceEvent {
  assetId: number;
  x: number;
  y: number;
}

interface DragState {
  mode: 'move' | 'vertex' | 'opening';
  room: MapRoom;
  start: MapPoint;
  index: number;
  kind: OpeningKind;
}

@Component({
  selector: 'app-map-canvas',
  imports: [],
  templateUrl: './map-canvas.html',
  styleUrl: './map-canvas.css',
})
export class MapCanvas implements OnInit, OnDestroy {
  @ViewChild('svg', { static: true }) private svgRef!: ElementRef<SVGSVGElement>;

  @Input() width = 1000;
  @Input() height = 700;
  @Input() outline: MapPoint[] = [];
  @Input() designData: DesignData | null = null;
  @Input() assets: MapAsset[] = [];
  @Input() selectedRoomId: string | null = null;
  @Input() highlightRoomIds: string[] = [];
  @Input() editMode = false;
  @Input() canMove = false;
  @Input() tool: EditorTool = 'select';

  @Output() roomClick = new EventEmitter<RoomClickEvent>();
  @Output() roomSelected = new EventEmitter<string | null>();
  @Output() roomCreated = new EventEmitter<RoomCreateEvent>();
  @Output() roomChanged = new EventEmitter<MapRoom>();
  @Output() roomDeleted = new EventEmitter<string>();
  @Output() openingsChange = new EventEmitter<OpeningsChangeEvent>();
  @Output() blocksChange = new EventEmitter<BlocksChangeEvent>();
  @Output() assetSelected = new EventEmitter<number>();
  @Output() assetPlaced = new EventEmitter<AssetPlaceEvent>();

  protected hoveredRoomId = signal<string | null>(null);
  protected drawing = signal<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  protected readonly Math = Math;
  private drag: DragState | null = null;
  private block: { kind: BlockKind; index: number; dx: number; dy: number } | null = null;
  protected assetDrag = signal<{ id: number; x: number; y: number; moved: boolean } | null>(null);

  // gettery, nie computed(): @Input nie jest sygnałem
  protected get rooms(): MapRoom[] { return this.designData?.rooms ?? []; }
  protected get walls(): MapWall[] { return this.designData?.walls ?? []; }
  protected get doors(): MapDoor[] { return this.designData?.doors ?? []; }
  protected get windows(): MapWindow[] { return this.designData?.windows ?? []; }
  protected get openings(): { kind: OpeningKind; index: number; item: MapDoor }[] {
    return (['doors', 'windows'] as const).flatMap((kind) =>
      this[kind].map((item, index) => ({ kind, index, item })),
    );
  }
  protected get stairs(): MapStair[] { return this.designData?.stairs ?? []; }
  protected get elevators(): MapElevator[] { return this.designData?.elevators ?? []; }
  protected get selectedRoom(): MapRoom | null {
    return this.rooms.find((r) => r.id === this.selectedRoomId) ?? null;
  }

  ngOnInit(): void {
    // zawsze; editMode sprawdzany w handlerach
    document.addEventListener('mousemove', this.onDocumentMouseMove);
    document.addEventListener('mouseup', this.onDocumentMouseUp);
  }

  ngOnDestroy(): void {
    document.removeEventListener('mousemove', this.onDocumentMouseMove);
    document.removeEventListener('mouseup', this.onDocumentMouseUp);
  }

  protected isPolygon(room: MapRoom): boolean {
    return room.shape === 'polygon' && !!room.points?.length;
  }

  protected pointsToString(points: MapPoint[]): string {
    return points.map((p) => `${p.x},${p.y}`).join(' ');
  }

  protected points(room: MapRoom): MapPoint[] {
    return roomPoints(room);
  }

  protected getRoomCenter(room: MapRoom): MapPoint {
    const points = roomPoints(room);
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  }

  protected isSelected(room: MapRoom): boolean {
    return this.selectedRoomId === room.id;
  }

  protected isHighlighted(room: MapRoom): boolean {
    return this.highlightRoomIds.includes(room.id);
  }

  protected onRoomClick(event: MouseEvent, room: MapRoom): void {
    event.stopPropagation();
    if (!this.editMode) {
      this.roomClick.emit({ roomId: room.id, room });
    } else if (this.tool === 'delete') {
      this.roomDeleted.emit(room.id);
    } else if (this.tool === 'select') {
      this.roomSelected.emit(room.id);
    }
  }

  protected onRoomMouseDown(event: MouseEvent, room: MapRoom): void {
    if (!this.editMode || this.tool !== 'select') return;
    this.roomSelected.emit(room.id);
    this.startDrag(event, 'move', room);
  }

  protected startDrag(event: MouseEvent, mode: DragState['mode'], room: MapRoom, index = -1, kind: OpeningKind = 'doors'): void {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.drag = { mode, room: structuredClone(room), start: this.getSvgPoint(event), index, kind };
  }

  protected onOpeningMouseDown(event: MouseEvent, kind: OpeningKind, index: number): void {
    if (!this.editMode || event.button !== 0) return;
    event.stopPropagation();
    if (this.tool === 'delete') {
      this.openingsChange.emit({ kind, list: this[kind].filter((_, i) => i !== index) });
      return;
    }
    const room = this.rooms.find((r) => r.id === this[kind][index].room_id);
    if (this.tool === 'select' && room) this.startDrag(event, 'opening', room, index, kind);
  }

  protected onSvgMouseDown(event: MouseEvent): void {
    if (!this.editMode || event.button !== 0) return;
    const p = this.getSvgPoint(event);
    if (this.tool === 'add-room') {
      event.preventDefault();
      const x = toGrid(p.x);
      const y = toGrid(p.y);
      this.drawing.set({ x1: x, y1: y, x2: x, y2: y });
    } else if (this.tool === 'add-door' || this.tool === 'add-window') {
      this.addOpening(this.tool === 'add-door' ? 'doors' : 'windows', p);
    } else if (this.tool === 'add-stair' || this.tool === 'add-elevator') {
      const kind: BlockKind = this.tool === 'add-stair' ? 'stairs' : 'elevators';
      const item = { x: toGrid(p.x), y: toGrid(p.y), width: 60, height: kind === 'stairs' ? 40 : 60 };
      this.blocksChange.emit({ kind, list: [...this[kind], item] });
    } else if (this.tool === 'select' && !(event.target as Element).closest('.map-canvas__room')) {
      this.roomSelected.emit(null);
    }
  }

  /** Prawy klik na ścianie zaznaczonej sali dodaje róg. */
  protected onContextMenu(event: MouseEvent): void {
    if (!this.editMode) return;
    event.preventDefault();
    const room = this.selectedRoom;
    if (!room || this.tool !== 'select') return;
    const points = roomPoints(room);
    const wall = nearestWall(points, this.getSvgPoint(event));
    if (wall.distance > 15) return;
    const next = [...points];
    next.splice(wall.edge + 1, 0, { x: Math.round(wall.x), y: Math.round(wall.y) });
    this.roomChanged.emit({ ...room, shape: 'polygon', points: next });
  }

  /** Prawy klik na rogu usuwa go (zostają minimum 3). */
  protected removeCorner(event: MouseEvent, room: MapRoom, index: number): void {
    event.preventDefault();
    event.stopPropagation();
    const points = roomPoints(room);
    if (points.length <= 3) return;
    this.roomChanged.emit({ ...room, shape: 'polygon', points: points.filter((_, i) => i !== index) });
  }

  private addOpening(kind: OpeningKind, p: MapPoint): void {
    let target: MapRoom | null = null;
    let distance = 20;
    for (const room of this.rooms) {
      const wall = nearestWall(roomPoints(room), p);
      if (wall.distance < distance) {
        target = room;
        distance = wall.distance;
      }
    }
    if (!target) return;
    const opening = { id: `${kind}-${Date.now()}`, room_id: target.id, x: p.x, y: p.y, width: kind === 'doors' ? 40 : 60 };
    this.openingsChange.emit({ kind, list: [...this[kind], snapToRoom(opening, target)] });
  }

  protected onBlockMouseDown(event: MouseEvent, kind: BlockKind, index: number): void {
    if (!this.editMode || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    if (this.tool === 'delete') {
      this.blocksChange.emit({ kind, list: this[kind].filter((_, i) => i !== index) });
    } else if (this.tool === 'select') {
      const p = this.getSvgPoint(event);
      this.block = { kind, index, dx: p.x - this[kind][index].x, dy: p.y - this[kind][index].y };
    }
  }

  protected onAssetMenu(event: MouseEvent, asset: MapAsset): void {
    event.preventDefault();
    event.stopPropagation();
    this.assetSelected.emit(asset.asset);
  }

  protected contentCount(asset: MapAsset): number {
    return this.assets.filter((a) => a.container === asset.asset).length;
  }

  protected roomInfo(room: MapRoom): string {
    const names = this.assets.filter((a) => a.location === room.location_id).map((a) => {
      const box = this.assets.find((b) => b.asset === a.container);
      return box ? `${a.name} (w: ${box.name})` : a.name;
    });
    return `${room.label}: ${names.join(', ') || 'brak zasobów'}`;
  }

  protected onAssetMouseDown(event: MouseEvent, asset: MapAsset): void {
    if (this.editMode || !this.canMove || event.button !== 0) return;
    event.preventDefault();
    this.assetDrag.set({ id: asset.asset, x: asset.x!, y: asset.y!, moved: false });
  }

  protected onDragOver(event: DragEvent): void {
    if (!this.editMode && this.canMove) event.preventDefault();
  }

  protected onDrop(event: DragEvent): void {
    if (this.editMode || !this.canMove) return;
    event.preventDefault();
    const assetId = Number(event.dataTransfer?.getData('text/plain'));
    if (assetId) this.assetPlaced.emit({ assetId, ...this.clamp(this.getSvgPoint(event)) });
  }

  private onDocumentMouseMove = (event: MouseEvent): void => {
    const asset = this.assetDrag();
    if (asset) {
      this.assetDrag.set({ ...asset, ...this.clamp(this.getSvgPoint(event)), moved: true });
      return;
    }
    if (!this.editMode) return;
    const draw = this.drawing();
    if (draw) {
      const p = this.getSvgPoint(event);
      this.drawing.set({ ...draw, x2: p.x, y2: p.y });
      return;
    }
    if (this.block) {
      const { kind, index, dx, dy } = this.block;
      const p = this.getSvgPoint(event);
      const list = this[kind].map((b, i) => (i === index ? { ...b, ...this.clamp({ x: toGrid(p.x - dx), y: toGrid(p.y - dy) }) } : b));
      this.blocksChange.emit({ kind, list });
      return;
    }
    if (!this.drag) return;

    const { mode, room, start, index, kind } = this.drag;
    const p = this.getSvgPoint(event);

    if (mode === 'opening') {
      const list = this[kind].map((o, i) => (i === index ? snapToRoom({ ...o, x: p.x, y: p.y }, room) : o));
      this.openingsChange.emit({ kind, list });
    } else if (mode === 'vertex') {
      const points = roomPoints(room).map((pt, i) => (i === index ? this.snapCorner(p, room.id) : pt));
      this.roomChanged.emit({ ...room, shape: 'polygon', points });
    } else {
      const points = roomPoints(room);
      const xs = points.map((pt) => pt.x);
      const ys = points.map((pt) => pt.y);
      const dx = Math.max(-Math.min(...xs), Math.min(toGrid(p.x - start.x), this.width - Math.max(...xs)));
      const dy = Math.max(-Math.min(...ys), Math.min(toGrid(p.y - start.y), this.height - Math.max(...ys)));
      this.roomChanged.emit({ ...room, shape: 'polygon', points: points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) });
    }
  };

  /** Najpierw przyciąga do rogów sąsiednich sal, potem do siatki. */
  private snapCorner(p: MapPoint, roomId: string): MapPoint {
    const near = this.rooms
      .filter((r) => r.id !== roomId)
      .flatMap((r) => roomPoints(r))
      .find((c) => Math.hypot(c.x - p.x, c.y - p.y) <= GRID + 2);
    return near ? { ...near } : this.clamp({ x: toGrid(p.x), y: toGrid(p.y) });
  }

  private onDocumentMouseUp = (): void => {
    const asset = this.assetDrag();
    if (asset) {
      this.assetDrag.set(null);
      if (asset.moved) this.assetPlaced.emit({ assetId: asset.id, x: asset.x, y: asset.y });
    }
    this.drag = null;
    this.block = null;
    const draw = this.drawing();
    if (!draw) return;
    this.drawing.set(null);
    if (!this.editMode) return;
    const a = this.clamp({ x: draw.x1, y: draw.y1 });
    const b = this.clamp({ x: toGrid(draw.x2), y: toGrid(draw.y2) });
    const width = Math.abs(b.x - a.x);
    const height = Math.abs(b.y - a.y);
    if (width > 20 && height > 20) {
      this.roomCreated.emit({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width, height });
    }
  };

  private clamp(p: MapPoint): MapPoint {
    return {
      x: Math.round(Math.max(0, Math.min(p.x, this.width))),
      y: Math.round(Math.max(0, Math.min(p.y, this.height))),
    };
  }

  private getSvgPoint(event: MouseEvent): MapPoint {
    const matrix = this.svgRef.nativeElement.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: p.x, y: p.y };
  }
}
