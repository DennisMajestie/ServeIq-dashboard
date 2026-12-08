import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MotionService } from './motion.service';

describe('MotionService', () => {
  let service: MotionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MotionService);
    document.body.innerHTML =
      '<div id="m-probe" class="m-probe"></div><div class="m-probe"></div>';
  });

  afterEach(() => {
    service.destroy();
    document.body.innerHTML = '';
  });

  it('resolves selector, element and node-list targets', () => {
    expect(service.list('#m-probe').length).toBe(1);
    expect(service.list(document.querySelector('#m-probe')).length).toBe(1);
    expect(service.list(document.querySelectorAll('.m-probe')).length).toBe(2);
    expect(service.list(null)).toEqual([]);
  });

  it('keeps visual effects out of the DOM when motion is unavailable', () => {
    expect(() => service.entrance(document.body)).not.toThrow();
    expect(() => service.intro(document.body)).not.toThrow();
    expect(() => service.titleReveal(document.body)).not.toThrow();
    expect(() => service.toastIn(document.querySelector('#m-probe') as HTMLElement)).not.toThrow();
    expect(document.querySelector('#m-probe')?.getAttribute('style')).toBeFalsy();
  });

  it('applies the visual theme change synchronously without view transitions', () => {
    let applied = 0;
    service.themeReveal(null, () => applied++);
    expect(applied).toBe(1);
  });
});
