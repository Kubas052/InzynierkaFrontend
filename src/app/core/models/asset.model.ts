export type AssetStatus = 'operational' | 'damaged' | 'under_repair' | 'disposed';

export interface Location {
  id: number;
  name: string;
  floor: string | null;
  building: string | null;
  svg_element_id: string | null;
}

export interface Category {
  id: number;
  name: string;
  parent: number | null;
  children?: Category[];
}

export interface Asset {
  id: number;
  inventory_number: string;
  name: string;
  description: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  production_year: number | null;
  purchase_date: string | null;
  initial_value: string | null;
  depreciation_value: string;
  status: AssetStatus;
  category: Category | null;
  current_location: Location | null;
  responsible_person: string | null;
  qr_code_hash: string;
  created_at: string;
  updated_at: string;
}

export interface AssetHistory {
  id: number;
  asset: number;
  asset_name: string;
  change_type: 'location' | 'status' | 'responsible' | 'note';
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  timestamp: string;
}

export interface AssetListFilters {
  status?: AssetStatus | '';
  category?: number | '';
  current_location?: number | '';
  responsible_person?: number | '';
  search?: string;
  page?: number;
}

export interface AssetPayload {
  name: string;
  description?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  serial_number?: string | null;
  production_year?: number | null;
  purchase_date?: string | null;
  initial_value?: string | null;
  depreciation_value?: string | null;
  status?: AssetStatus;
  category_id?: number | null;
  current_location_id?: number | null;
  responsible_person_id?: number | null;
}
