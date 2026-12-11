import { FormControl } from '@angular/forms';
import {
  cepValidator,
  formatCep,
  isValidCep,
  isValidTrackingCode,
  normalizeCode,
  trackingCodeValidator,
  ufValidator,
  weightValidator,
} from './validators';

describe('validators', () => {
  it('valida códigos de rastreio no padrão Correios', () => {
    expect(isValidTrackingCode('NX123456789BR')).toBe(true);
    expect(isValidTrackingCode('nx 123456789 br')).toBe(true);
    expect(isValidTrackingCode('NX12345678BR')).toBe(false);
    expect(isValidTrackingCode('N1123456789BR')).toBe(false);
    expect(normalizeCode(' nx-123 ')).toBe('NX123');
  });

  it('trackingCodeValidator ignora vazio e rejeita formato inválido', () => {
    expect(trackingCodeValidator(new FormControl(''))).toBeNull();
    expect(trackingCodeValidator(new FormControl('ABC'))).toEqual({ trackingCode: true });
    expect(trackingCodeValidator(new FormControl('NX123456789BR'))).toBeNull();
  });

  it('valida CEP com 8 dígitos e rejeita sequências repetidas', () => {
    expect(isValidCep('01310-100')).toBe(true);
    expect(isValidCep('0131010')).toBe(false);
    expect(isValidCep('00000000')).toBe(false);
    expect(cepValidator(new FormControl('123'))).toEqual({ cep: true });
    expect(cepValidator(new FormControl(''))).toBeNull();
  });

  it('formata CEP', () => {
    expect(formatCep('01310100')).toBe('01310-100');
    expect(formatCep('0131')).toBe('0131');
  });

  it('valida peso e UF', () => {
    expect(weightValidator(new FormControl(0.05))).toEqual({ weight: true });
    expect(weightValidator(new FormControl(31))).toEqual({ weight: true });
    expect(weightValidator(new FormControl(2.5))).toBeNull();
    expect(ufValidator(new FormControl('XX'))).toEqual({ uf: true });
    expect(ufValidator(new FormControl('sp'))).toBeNull();
  });
});
