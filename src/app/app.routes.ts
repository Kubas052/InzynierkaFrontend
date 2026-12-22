import { Routes } from '@angular/router';
import { Landing } from './features/landing/landing/landing';
import { Login } from './features/auth/login/login';
import { Shell } from './layout/shell/shell';
import { authGuard } from './core/auth/auth-guard';
import { permissionGuard } from './core/auth/permission-guard';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'login', component: Login },
  {
    path: 'app',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard/dashboard').then(m => m.Dashboard) },
      {
        path: 'users',
        canActivate: [permissionGuard('can_view_users')],
        loadComponent: () => import('./features/users/user-list/user-list').then(m => m.UserList),
      },
      {
        path: 'users/new',
        canActivate: [permissionGuard('can_manage_users')],
        loadComponent: () => import('./features/users/user-form/user-form').then(m => m.UserForm),
      },
      {
        path: 'users/:id/edit',
        canActivate: [permissionGuard('can_manage_users')],
        loadComponent: () => import('./features/users/user-form/user-form').then(m => m.UserForm),
      },
      {
        path: 'groups',
        canActivate: [permissionGuard('can_manage_users')],
        loadComponent: () => import('./features/users/group-list/group-list').then(m => m.GroupList),
      },
      {
        path: 'groups/new',
        canActivate: [permissionGuard('can_manage_users')],
        loadComponent: () => import('./features/users/group-form/group-form').then(m => m.GroupForm),
      },
      {
        path: 'groups/:id/edit',
        canActivate: [permissionGuard('can_manage_users')],
        loadComponent: () => import('./features/users/group-form/group-form').then(m => m.GroupForm),
      },
      {
        path: 'assets',
        canActivate: [permissionGuard('can_view_assets')],
        loadComponent: () => import('./features/assets/asset-list/asset-list').then(m => m.AssetList),
      },
      {
        path: 'assets/new',
        canActivate: [permissionGuard('can_create_assets')],
        loadComponent: () => import('./features/assets/asset-form/asset-form').then(m => m.AssetForm),
      },
      {
        path: 'assets/:id',
        canActivate: [permissionGuard('can_view_assets')],
        loadComponent: () => import('./features/assets/asset-detail/asset-detail').then(m => m.AssetDetail),
      },
      {
        path: 'assets/:id/edit',
        canActivate: [permissionGuard('can_edit_assets')],
        loadComponent: () => import('./features/assets/asset-form/asset-form').then(m => m.AssetForm),
      },
      {
        path: 'assets/:id/history',
        canActivate: [permissionGuard('can_view_assets')],
        loadComponent: () => import('./features/assets/asset-history/asset-history').then(m => m.AssetHistoryView),
      },
      {
        path: 'categories',
        canActivate: [permissionGuard('can_manage_categories')],
        loadComponent: () => import('./features/categories/category-list/category-list').then(m => m.CategoryList),
      },
      {
        path: 'categories/new',
        canActivate: [permissionGuard('can_manage_categories')],
        loadComponent: () => import('./features/categories/category-form/category-form').then(m => m.CategoryForm),
      },
      {
        path: 'categories/:id/edit',
        canActivate: [permissionGuard('can_manage_categories')],
        loadComponent: () => import('./features/categories/category-form/category-form').then(m => m.CategoryForm),
      },
      {
        path: 'locations',
        canActivate: [permissionGuard('can_manage_locations')],
        loadComponent: () => import('./features/locations/location-list/location-list').then(m => m.LocationList),
      },
      { path: 'reports', loadComponent: () => import('./features/reports/reports/reports').then(m => m.Reports) },
      {
        path: 'map',
        canActivate: [permissionGuard('can_view_maps')],
        loadComponent: () => import('./features/map/building-map/building-map').then(m => m.BuildingMap),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
