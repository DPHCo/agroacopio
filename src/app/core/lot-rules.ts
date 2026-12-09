import { Lot, LotStage, Quality } from './models';

const qualityFactors: Record<Quality, number> = {
  A: 1,
  B: 0.7,
  C: 0.4,
};

const transitions: Partial<Record<LotStage, LotStage[]>> = {
  anunciado: ['recibido', 'cancelado'],
  recibido: ['en_control'],
  en_control: ['aceptado', 'rechazado'],
};

export function canTransition(from: LotStage, to: LotStage): boolean {
  return transitions[from]?.includes(to) ?? false;
}

export function canCancelLot(lot: Lot): boolean {
  return lot.stage === 'anunciado';
}

export function validateExpectedDate(date: string, today = localDateString()): string | null {
  if (!date) {
    return 'Selecciona la fecha prevista.';
  }
  if (date < today) {
    return 'La fecha prevista no puede ser anterior a hoy.';
  }
  return null;
}

export function calculateNetWeight(grossWeight: number, tareWeight: number): number {
  return Math.max(0, grossWeight - tareWeight);
}

export function calculateLotValue(netWeight: number, pricePerKg: number, quality: Quality): number {
  return roundMoney(netWeight * pricePerKg * qualityFactors[quality]);
}

export function calculateAccountSummary(
  lots: Lot[],
  payments: { producerCode: string; amount: number }[],
  producerCode: string,
) {
  const credited = roundMoney(
    lots
      .filter((lot) => lot.producerCode === producerCode && lot.stage === 'aceptado')
      .reduce((sum, lot) => sum + (lot.value ?? 0), 0),
  );
  const paid = roundMoney(
    payments
      .filter((payment) => payment.producerCode === producerCode)
      .reduce((sum, payment) => sum + payment.amount, 0),
  );
  return { credited, paid, balance: roundMoney(credited - paid) };
}

export function qualityFactor(quality: Quality): number {
  return qualityFactors[quality];
}

export function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
