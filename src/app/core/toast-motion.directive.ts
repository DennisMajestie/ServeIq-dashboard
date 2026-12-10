import { AfterViewInit, Directive, ElementRef, inject } from '@angular/core';
import { MotionService } from './motion.service';

@Directive({
  selector: '[appToastMotion]',
})
export class ToastMotionDirective implements AfterViewInit {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly motion = inject(MotionService);

  ngAfterViewInit(): void {
    this.motion.toastIn(this.el.nativeElement);
  }
}
