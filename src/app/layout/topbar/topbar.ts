import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth';
import { LayoutService } from '../../core/services/layout';
import { Icon } from '../../shared/ui/icon/icon';

@Component({
  selector: 'app-topbar',
  imports: [Icon],
  templateUrl: './topbar.html',
  styleUrl: './topbar.css',
})
export class Topbar {
  protected auth = inject(AuthService);
  protected layout = inject(LayoutService);
}
