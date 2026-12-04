import { Routes } from '@angular/router';
import { Landing } from './features/landing/landing/landing';
import { Login } from './features/auth/login/login';
import { Shell } from './layout/shell/shell';

export const routes: Routes = [
  { path: '', component: Landing },
  { path: 'login', component: Login },
  {
    path: 'app',
    component: Shell,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard/dashboard').then(m => m.Dashboard) },
      { path: 'users', loadComponent: () => import('./features/users/user-list/user-list').then(m => m.UserList) },
      { path: 'users/new', loadComponent: () => import('./features/users/user-form/user-form').then(m => m.UserForm) },
      { path: 'assets', loadComponent: () => import('./features/assets/asset-list/asset-list').then(m => m.AssetList) },
      { path: 'assets/new', loadComponent: () => import('./features/assets/asset-form/asset-form').then(m => m.AssetForm) },
      { path: 'locations', loadComponent: () => import('./features/locations/location-list/location-list').then(m => m.LocationList) },
      { path: 'categories', loadComponent: () => import('./features/categories/category-list/category-list').then(m => m.CategoryList) },
      { path: 'reports', loadComponent: () => import('./features/reports/reports/reports').then(m => m.Reports) },
      { path: 'map', loadComponent: () => import('./features/map/building-map/building-map').then(m => m.BuildingMap) },
    ],
  },
  { path: '**', redirectTo: '' },
];
