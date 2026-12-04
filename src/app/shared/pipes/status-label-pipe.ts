import { Pipe, PipeTransform } from '@angular/core';

const STATUS_LABELS: Record<string, string> = {
  operational: 'Sprawny',
  damaged: 'Uszkodzony',
  under_repair: 'W naprawie',
  disposed: 'Zlikwidowany',
};

@Pipe({
  name: 'statusLabel',
})
export class StatusLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';
    return STATUS_LABELS[value] ?? value;
  }
}
