import {
  addBusinessDays,
  businessDaysBetween,
  deadlineInfo,
  estimateDeliveryDate,
  estimateDeliveryDays,
  isLate,
} from './deadline';

const d = (iso: string) => new Date(iso);

describe('deadline', () => {
  describe('addBusinessDays', () => {
    it('pula o fim de semana', () => {
      // sexta 11/12/2026 + 1 dia útil = segunda 14/12/2026
      expect(addBusinessDays(d('2026-12-11T10:00:00'), 1).getDate()).toBe(14);
    });

    it('soma vários dias úteis', () => {
      const result = addBusinessDays(d('2026-12-07T10:00:00'), 5); // segunda
      expect(result.getDate()).toBe(14);
    });
  });

  describe('businessDaysBetween', () => {
    it('conta dias úteis positivos e negativos', () => {
      expect(businessDaysBetween(d('2026-12-11T00:00:00'), d('2026-12-16T00:00:00'))).toBe(3);
      expect(businessDaysBetween(d('2026-12-16T00:00:00'), d('2026-12-11T00:00:00'))).toBe(-3);
      expect(businessDaysBetween(d('2026-12-11T08:00:00'), d('2026-12-11T20:00:00'))).toBe(0);
    });
  });

  describe('estimateDeliveryDays', () => {
    it('usa o prazo base da modalidade para a mesma região', () => {
      expect(estimateDeliveryDays('expresso', '01310100', '13010111')).toBe(2);
      expect(estimateDeliveryDays('padrao', '01310100', '20040020')).toBe(6);
    });

    it('adiciona dias para destinos de regiões distantes', () => {
      expect(estimateDeliveryDays('economico', '01310100', '69005040')).toBe(11);
      expect(estimateDeliveryDays('padrao', '01310100', '40020000')).toBe(8);
      expect(estimateDeliveryDays('padrao', '01310100', '80010000')).toBe(8);
    });

    it('calcula a data estimada no fim do dia', () => {
      const date = estimateDeliveryDate(d('2026-12-07T09:00:00'), 'expresso', '01310100', '13010111');
      expect(date.getDate()).toBe(9);
      expect(date.getHours()).toBe(23);
    });
  });

  describe('deadlineInfo', () => {
    const base = { estimatedDelivery: '2026-12-15T23:59:59', deliveredAt: null };

    it('indica remessa dentro do prazo', () => {
      const info = deadlineInfo({ ...base, status: 'em_transito' }, d('2026-12-10T10:00:00'));
      expect(info.state).toBe('no_prazo');
      expect(info.remainingDays).toBe(3);
    });

    it('indica atenção quando o prazo está próximo', () => {
      expect(deadlineInfo({ ...base, status: 'em_transito' }, d('2026-12-15T10:00:00')).state).toBe('atencao');
    });

    it('indica remessa atrasada com dias úteis de atraso', () => {
      const info = deadlineInfo({ ...base, status: 'em_transito' }, d('2026-12-17T10:00:00'));
      expect(info.state).toBe('atrasada');
      expect(info.delayDays).toBe(2);
      expect(info.label).toBe('Atrasada há 2 dias úteis');
      expect(isLate(info)).toBe(true);
    });

    it('indica entrega no prazo', () => {
      const info = deadlineInfo(
        { ...base, status: 'entregue', deliveredAt: '2026-12-15T18:00:00' },
        d('2026-12-20T10:00:00'),
      );
      expect(info.state).toBe('entregue_no_prazo');
      expect(isLate(info)).toBe(false);
    });

    it('indica entrega com atraso', () => {
      const info = deadlineInfo(
        { ...base, status: 'entregue', deliveredAt: '2026-12-16T09:00:00' },
        d('2026-12-20T10:00:00'),
      );
      expect(info.state).toBe('entregue_com_atraso');
      expect(info.delayDays).toBe(1);
    });
  });
});
