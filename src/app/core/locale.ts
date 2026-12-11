import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID, Provider } from '@angular/core';

/** Registra e ativa o locale pt-BR (números e datas). */
export function provideLocalePtBr(): Provider {
  registerLocaleData(localePt);
  return { provide: LOCALE_ID, useValue: 'pt-BR' };
}
