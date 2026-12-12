import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LayoutService } from '../../core/services/layout';
import { AuthService } from '../../core/auth/auth';
import { Icon, IconName } from '../../shared/ui/icon/icon';

interface NavItem {
  label: string;
  icon: IconName;
  route: string;
  permission?: string;
}

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  protected layout = inject(LayoutService);
  protected auth = inject(AuthService);

  private items: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', route: '/app/dashboard' },
    { label: 'Zasoby', icon: 'box', route: '/app/assets', permission: 'can_view_assets' },
    { label: 'Lokalizacje', icon: 'pin', route: '/app/locations', permission: 'can_manage_locations' },
    { label: 'Kategorie', icon: 'tag', route: '/app/categories', permission: 'can_manage_categories' },
    { label: 'Użytkownicy / Grupy', icon: 'users', route: '/app/users', permission: 'can_view_users' },
    { label: 'Raporty', icon: 'chart', route: '/app/reports' },
    { label: 'Mapa', icon: 'map', route: '/app/map' },
  ];

  protected visibleItems = computed(() =>
    this.items.filter((i) => !i.permission || this.auth.hasPermission(i.permission)),
  );
}
