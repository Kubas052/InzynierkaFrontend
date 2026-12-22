import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Button } from '../button/button';
import { EditorTool } from '../map-canvas/map-canvas';

@Component({
  selector: 'app-map-toolbar',
  imports: [Button],
  templateUrl: './map-toolbar.html',
  styleUrl: './map-toolbar.css',
})
export class MapToolbar {
  @Input() tool: EditorTool = 'select';
  @Input() canSave = true;
  @Input() saving = false;

  @Output() toolChange = new EventEmitter<EditorTool>();
  @Output() save = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  protected setTool(tool: EditorTool): void {
    this.toolChange.emit(tool);
  }

  protected onSave(): void {
    this.save.emit();
  }

  protected onCancel(): void {
    this.cancel.emit();
  }
}
