export interface MapPoint {
  x: number;
  y: number;
}

export interface MapRoom {
  id: string;
  label: string;
  location_id?: number | null;
  shape?: 'rect' | 'polygon';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  points?: MapPoint[];
}

export interface MapWall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
}

export interface MapDoor {
  id?: string;
  room_id?: string;
  x: number;
  y: number;
  width: number;
  rotation?: number;
}

export interface MapWindow {
  id?: string;
  room_id?: string;
  x: number;
  y: number;
  width: number;
  rotation?: number;
}

export interface MapStair {
  x: number;
  y: number;
  width: number;
  height: number;
  direction?: string;
}

export interface MapElevator {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Building {
  id: number;
  name: string;
  points: MapPoint[];
}

export interface DesignData {
  outline?: MapPoint[];
  rooms?: MapRoom[];
  walls?: MapWall[];
  doors?: MapDoor[];
  windows?: MapWindow[];
  stairs?: MapStair[];
  elevators?: MapElevator[];
}

export interface FloorMapLocation {
  id: number;
  floor_map: number;
  location: number;
  location_name: string;
  floor: string | null;
  building: string | null;
  svg_element_id: string;
}

export interface FloorMap {
  id: number;
  name: string;
  building: string;
  floor: string;
  width: number;
  height: number;
  design_data: DesignData;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: number | null;
  room_links?: FloorMapLocation[];
}

export interface FloorMapSummary {
  id: number;
  name: string;
  building: string;
  floor: string;
  width: number;
  height: number;
  is_active: boolean;
  updated_at: string;
}

export interface MapObjectAsset {
  id: number;
  map_object: number;
  asset: number;
  asset_name: string;
  asset_inventory: string;
  asset_status: string;
  assigned_at: string;
}

export interface MapObject {
  id: number;
  floor_map: number;
  location: number;
  location_name: string;
  svg_element_id: string | null;
  type: 'cabinet' | 'desk' | 'table' | 'shelf' | 'other';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  assets: MapObjectAsset[];
  created_at: string;
  updated_at: string;
}

export interface MapAsset {
  asset: number;
  name: string;
  inventory_number: string;
  status: string;
  location: number;
  x: number | null;
  y: number | null;
  is_container: boolean;
  container: number | null;
}
