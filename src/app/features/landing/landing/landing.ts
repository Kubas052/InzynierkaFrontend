import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, Button, Card],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {}
