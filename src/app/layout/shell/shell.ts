import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LayoutService } from '../../core/services/layout';
import { Sidebar } from '../sidebar/sidebar';
import { Topbar } from '../topbar/topbar';
import { Footer } from '../footer/footer';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, Sidebar, Topbar, Footer],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected layout = inject(LayoutService);
}
