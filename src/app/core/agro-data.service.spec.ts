import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgroDataService } from './agro-data.service';
import { localDateString } from './lot-rules';
import { AppData } from './models';

const preferences = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    values,
    get: vi.fn(async ({ key }: { key: string }) => ({ value: values.get(key) ?? null })),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      values.set(key, value);
    }),
    remove: vi.fn(async ({ key }: { key: string }) => {
      values.delete(key);
    }),
  };
});

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: preferences.get,
    set: preferences.set,
    remove: preferences.remove,
  },
}));

describe('AgroDataService', () => {
  beforeEach(() => {
    preferences.values.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('seeds local data, hashes PINs, and validates local credentials', async () => {
    const data = new AgroDataService();
    await data.initialize();

    expect(data.ready()).toBe(true);
    expect(await data.login('NO-EXISTE', '1234')).toBe('unknown-code');
    expect(await data.login('P001', '0000')).toBe('invalid-pin');
    expect(await data.login('P001', '1234')).toBeNull();
    expect(data.producer()?.name).toBe('Camila Torres');

    const saved = JSON.parse(preferences.values.get('agroacopio.data.v1') ?? '{}') as AppData;
    expect(saved.producers[0].pinHash).toMatch(/^[a-f0-9]{64}$/);
    expect(saved.producers[0].pinHash).not.toBe('1234');
  });

  it('persists and completes the documented lot flow and account calculations', async () => {
    const data = new AgroDataService();
    await data.initialize();
    await data.login('P001', '1234');

    const announced = await data.announceLot({
      productId: 'tomate',
      estimatedKg: 40,
      expectedDate: localDateString(new Date(Date.now() + 86_400_000)),
      photos: [],
    });
    expect(announced.stage).toBe('anunciado');

    await data.receiveLot(announced.code, 45, 5);
    await data.startControl(announced.code);
    await data.acceptLot(announced.code, 'B');

    const accepted = data.getLot(announced.code);
    expect(accepted?.stage).toBe('aceptado');
    expect(data.getNetWeight(accepted!)).toBe(40);
    expect(accepted?.pricePerKg).toBe(480);
    expect(accepted?.value).toBe(13_440);

    await data.registerPayment(5_000, 'Pago parcial');
    expect(data.getAccountSummary()).toEqual({
      credited: 51_840,
      paid: 20_000,
      balance: 31_840,
    });
    expect(data.getMyPayments()).toHaveLength(2);
    expect(data.getLot(announced.code)?.timeline.map((event) => event.stage)).toEqual([
      'anunciado',
      'recibido',
      'en_control',
      'aceptado',
    ]);

    const pending = data.getLot('AC-00002');
    expect(pending).toBeDefined();
    await data.cancelLot('AC-00002');
    await expect(data.startControl('AC-00002')).rejects.toThrow('no puede pasar a control');
  });
});
