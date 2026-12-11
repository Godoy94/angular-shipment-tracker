import { ComponentFixture } from '@angular/core/testing';

export const q = <T extends HTMLElement>(fixture: ComponentFixture<unknown>, selector: string) =>
  fixture.nativeElement.querySelector(selector) as T | null;

export const qa = <T extends HTMLElement>(fixture: ComponentFixture<unknown>, selector: string) =>
  Array.from(fixture.nativeElement.querySelectorAll(selector)) as T[];

export function type(fixture: ComponentFixture<unknown>, selector: string, value: string) {
  const el = q<HTMLInputElement>(fixture, selector)!;
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function select(fixture: ComponentFixture<unknown>, selector: string, value: string) {
  const el = q<HTMLSelectElement>(fixture, selector)!;
  el.value = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export const flush = async (fixture: ComponentFixture<unknown>) => {
  await fixture.whenStable();
  fixture.detectChanges();
};

export const text = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).textContent ?? '';
