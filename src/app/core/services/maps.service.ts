import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../api/api';
import { FloorMap, FloorMapSummary, MapObject } from '../models/map.model';

@Injectable({ providedIn: 'root' })
export class MapsService {
  private api = inject(ApiService);

  getMaps(): Observable<FloorMap[]> {
    return this.api.getPaginated<FloorMap>('/maps/').pipe(map((res) => res.results));
  }

  getMap(id: number): Observable<FloorMap> {
    return this.api.get<FloorMap>(`/maps/${id}/`);
  }

  getSummary(id: number): Observable<FloorMapSummary> {
    return this.api.get<FloorMapSummary>(`/maps/${id}/summary/`);
  }

  getObjects(id: number): Observable<MapObject[]> {
    return this.api.get<MapObject[]>(`/maps/${id}/objects/`);
  }
}
