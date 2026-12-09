import { describe, expect, it } from 'vitest';
import { calculateAccountSummary, calculateLotValue, calculateNetWeight, canTransition, validateExpectedDate } from './lot-rules';
import { Lot } from './models';

describe('lot rules', () => {
  it('allows only the documented stage transitions', () => {
    expect(canTransition('anunciado', 'recibido')).toBe(true);
    expect(canTransition('anunciado', 'cancelado')).toBe(true);
    expect(canTransition('en_control', 'aceptado')).toBe(true);
    expect(canTransition('en_control', 'rechazado')).toBe(true);
    expect(canTransition('aceptado', 'recibido')).toBe(false);
    expect(canTransition('rechazado', 'aceptado')).toBe(false);
  });

  it('calculates net weight and applies the quality factor to accepted value', () => {
    expect(calculateNetWeight(92, 12)).toBe(80);
    expect(calculateLotValue(10, 100, 'A')).toBe(1000);
    expect(calculateLotValue(10, 100, 'B')).toBe(700);
    expect(calculateLotValue(10, 100, 'C')).toBe(400);
  });

  it('validates arrival dates and calculates account totals from accepted lots and payments', () => {
    const lots: Lot[] = [
      { code: 'AC-1', producerCode: 'P001', productId: 'tomate', estimatedKg: 10, expectedDate: '2026-12-05', photos: [], stage: 'aceptado', timeline: [], value: 100 },
      { code: 'AC-2', producerCode: 'P001', productId: 'yuca', estimatedKg: 10, expectedDate: '2026-12-05', photos: [], stage: 'rechazado', timeline: [], value: 50 },
      { code: 'AC-3', producerCode: 'P002', productId: 'mango', estimatedKg: 10, expectedDate: '2026-12-05', photos: [], stage: 'aceptado', timeline: [], value: 900 },
    ];
    expect(validateExpectedDate('2026-12-05', '2026-12-05')).toBeNull();
    expect(validateExpectedDate('2026-12-04', '2026-12-05')).toContain('anterior');
    expect(calculateAccountSummary(lots, [{ producerCode: 'P001', amount: 25 }], 'P001')).toEqual({
      credited: 100,
      paid: 25,
      balance: 75,
    });
  });
});
