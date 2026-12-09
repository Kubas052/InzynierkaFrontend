import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, Card, Button],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  protected year = new Date().getFullYear();

  protected features = [
    { title: 'Kody QR', description: 'Każdy zasób ma unikalny kod QR ułatwiający identyfikację i skanowanie.' },
    { title: 'Historia zmian', description: 'Pełna ścieżka zmian lokalizacji, statusu i osoby odpowiedzialnej.' },
    { title: 'Raporty', description: 'Inwentaryzacja, stan techniczny i wartości – gotowe do eksportu.' },
    { title: 'Mapa budynku', description: 'Interaktywna mapa SVG z lokalizacją zasobów w pomieszczeniach.' },
  ];
}
