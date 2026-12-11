import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => localStorage.clear());

  it('alterna o tema e aplica no documento', () => {
    const service = TestBed.inject(ThemeService);
    const initial = service.theme();
    service.toggle();
    TestBed.tick();
    expect(service.theme()).not.toBe(initial);
    expect(document.documentElement.getAttribute('data-theme')).toBe(service.theme());
    expect(localStorage.getItem('angular-shipment-tracker:theme')).toBe(service.theme());
  });

  it('recupera o tema salvo', () => {
    localStorage.setItem('angular-shipment-tracker:theme', 'dark');
    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
  });
});
