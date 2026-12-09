import { Directive, Input, TemplateRef, ViewContainerRef, effect, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth';

@Directive({
  selector: '[hasPermission]',
})
export class HasPermission {
  private auth = inject(AuthService);
  private tpl = inject(TemplateRef<unknown>);
  private vcr = inject(ViewContainerRef);

  private required = signal<string | string[] | null>(null);
  private rendered = false;

  @Input() set hasPermission(value: string | string[]) {
    this.required.set(value);
  }

  constructor() {
    effect(() => {
      const req = this.required();
      this.auth.currentUser();
      if (!req) return;

      const list = Array.isArray(req) ? req : [req];
      const ok = list.every((c) => this.auth.hasPermission(c));

      if (ok && !this.rendered) {
        this.vcr.createEmbeddedView(this.tpl);
        this.rendered = true;
      } else if (!ok && this.rendered) {
        this.vcr.clear();
        this.rendered = false;
      }
    });
  }
}
