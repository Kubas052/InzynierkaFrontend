import { Component } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { Badge } from '../../../shared/ui/badge/badge';

interface Stat {
  label: string;
  value: number;
  hint: string;
  variant: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

@Component({
  selector: 'app-dashboard',
  imports: [Card, Badge],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  protected stats: Stat[] = [
    { label: 'Zasoby', value: 248, hint: 'wszystkich', variant: 'info' },
    { label: 'Uszkodzone', value: 7, hint: 'wymagają uwagi', variant: 'danger' },
    { label: 'W naprawie', value: 12, hint: 'w serwisie', variant: 'warning' },
    { label: 'Użytkownicy', value: 34, hint: 'aktywnych', variant: 'success' },
  ];

  protected recent = [
    { id: 1, text: 'Laptop Dell przeniesiony do sali 204', time: '5 min temu', variant: 'info' as const },
    { id: 2, text: 'Projektor Epson zgłoszony jako uszkodzony', time: '32 min temu', variant: 'danger' as const },
    { id: 3, text: 'Dodano nowy zasób: Krzesło biurowe', time: '1 godz. temu', variant: 'success' as const },
  ];
}
