export interface Permission {
  id: number;
  codename: string;
  name: string;
  app_label: string;
}

export interface Group {
  id: number;
  name: string;
  is_active?: boolean;
  permissions?: Permission[];
  users?: { id: number; username: string }[];
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  department: string | null;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  groups: Group[];
  permissions: Permission[];
  date_joined: string;
  last_login: string | null;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
}
