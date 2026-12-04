import { Pipe, PipeTransform } from '@angular/core';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrator',
  technician: 'Technik',
  caretaker: 'Woźny',
  director: 'Dyrektor',
  teacher: 'Nauczyciel',
  auditor: 'Organ kontrolny',
};

@Pipe({
  name: 'roleLabel',
})
export class RoleLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';
    return ROLE_LABELS[value] ?? value;
  }
}
