import { MapDoor, MapPoint, MapRoom } from '../../../core/models/map.model';

export const GRID = 10;
export const toGrid = (v: number) => Math.round(v / GRID) * GRID;

export function roomPoints(room: MapRoom): MapPoint[] {
  if (room.points?.length) return room.points;
  const { x = 0, y = 0, width = 0, height = 0 } = room;
  return [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }];
}

export function nearestWall(points: MapPoint[], p: MapPoint) {
  let best = { edge: 0, x: 0, y: 0, rotation: 0, distance: Infinity, length: 0 };
  points.forEach((a, edge) => {
    const b = points[(edge + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (length * length)));
    const x = a.x + t * dx;
    const y = a.y + t * dy;
    const distance = Math.hypot(p.x - x, p.y - y);
    if (distance < best.distance) {
      best = { edge, x, y, rotation: (Math.atan2(dy, dx) * 180) / Math.PI, distance, length };
    }
  });
  return best;
}

/** Przykleja drzwi/okno do najbliższej ściany sali tak, żeby nie wystawało za róg. */
export function snapToRoom(opening: MapDoor, room: MapRoom): MapDoor {
  const points = roomPoints(room);
  const wall = nearestWall(points, opening);
  const a = points[wall.edge];
  const b = points[(wall.edge + 1) % points.length];
  const width = Math.min(opening.width, wall.length);
  const half = width / 2 / wall.length;
  const along = Math.hypot(wall.x - a.x, wall.y - a.y) / wall.length;
  const t = Math.max(half, Math.min(1 - half, along));
  return { ...opening, width, rotation: wall.rotation, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
