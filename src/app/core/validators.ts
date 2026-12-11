import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const onlyDigits = (value: unknown) => String(value ?? '').replace(/\D/g, '');

export const normalizeCode = (value: unknown) => String(value ?? '').replace(/[\s-]/g, '').toUpperCase();

/** Código de rastreio no padrão Correios: 2 letras + 9 dígitos + 2 letras (ex.: NX123456789BR). */
export const TRACKING_CODE_PATTERN = /^[A-Z]{2}\d{9}[A-Z]{2}$/;

export function isValidTrackingCode(value: unknown): boolean {
  return TRACKING_CODE_PATTERN.test(normalizeCode(value));
}

export function isValidCep(value: unknown): boolean {
  const digits = onlyDigits(value);
  return /^\d{8}$/.test(digits) && !/^(\d)\1{7}$/.test(digits);
}

export const trackingCodeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = normalizeCode(control.value);
  if (!value) return null;
  return isValidTrackingCode(value) ? null : { trackingCode: true };
};

export const cepValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = onlyDigits(control.value);
  if (!value) return null;
  return isValidCep(value) ? null : { cep: true };
};

/** Peso entre 0,1 kg e 30 kg. */
export const weightValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  if (control.value === null || control.value === '') return null;
  const n = Number(control.value);
  return Number.isFinite(n) && n >= 0.1 && n <= 30 ? null : { weight: true };
};

export const UF_LIST = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI',
  'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
];

export const ufValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim().toUpperCase();
  if (!value) return null;
  return UF_LIST.includes(value) ? null : { uf: true };
};

export function formatCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
