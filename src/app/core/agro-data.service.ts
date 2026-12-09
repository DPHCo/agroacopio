import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { Subject } from 'rxjs';
import {
  AccountSummary,
  AppData,
  Lot,
  LotStage,
  Payment,
  PriceListItem,
  Producer,
  Product,
  Quality,
} from './models';
import {
  calculateAccountSummary,
  calculateLotValue,
  calculateNetWeight,
  canCancelLot,
  canTransition,
  localDateString,
  qualityFactor,
  validateExpectedDate,
} from './lot-rules';

const DATA_KEY = 'agroacopio.data.v1';
const SESSION_KEY = 'agroacopio.producer';
const THEME_KEY = 'agroacopio.theme';

@Injectable({ providedIn: 'root' })
export class AgroDataService {
  readonly producer = signal<Producer | null>(null);
  readonly ready = signal(false);
  readonly error = signal<string | null>(null);
  readonly darkMode = signal(false);
  readonly lotsChanged$ = new Subject<void>();

  private data: AppData | null = null;

  async initialize(): Promise<void> {
    try {
      const saved = await Preferences.get({ key: DATA_KEY });
      this.data = saved.value ? (JSON.parse(saved.value) as AppData) : await createSeedData();
      this.validateData(this.data);
      if (!saved.value) {
        await this.persist();
      }

      const [session, theme] = await Promise.all([
        Preferences.get({ key: SESSION_KEY }),
        Preferences.get({ key: THEME_KEY }),
      ]);
      if (session.value) {
        this.producer.set(this.data.producers.find((item) => item.code === session.value) ?? null);
      }
      this.darkMode.set(theme.value === 'dark');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudieron cargar los datos locales.');
    } finally {
      this.ready.set(true);
    }
  }

  async login(code: string, pin: string): Promise<'unknown-code' | 'invalid-pin' | null> {
    const producer = this.requireData().producers.find((item) => item.code === code.trim().toUpperCase());
    if (!producer) {
      return 'unknown-code';
    }
    if ((await hashPin(pin)) !== producer.pinHash) {
      return 'invalid-pin';
    }
    await Preferences.set({ key: SESSION_KEY, value: producer.code });
    this.producer.set(producer);
    return null;
  }

  async logout(): Promise<void> {
    await Preferences.remove({ key: SESSION_KEY });
    this.producer.set(null);
  }

  async toggleTheme(): Promise<void> {
    const dark = !this.darkMode();
    await Preferences.set({ key: THEME_KEY, value: dark ? 'dark' : 'light' });
    this.darkMode.set(dark);
  }

  getProducts(): Product[] {
    return this.requireData().products.map((item) => ({ ...item }));
  }

  getPriceList(): PriceListItem[] {
    return this.requireData().products.map((product) => ({
      productId: product.id,
      productName: product.name,
      pricePerKg: product.pricePerKg,
      qualityFactors: {
        A: qualityFactor('A'),
        B: qualityFactor('B'),
        C: qualityFactor('C'),
      },
      qualityPrices: {
        A: product.pricePerKg * qualityFactor('A'),
        B: product.pricePerKg * qualityFactor('B'),
        C: product.pricePerKg * qualityFactor('C'),
      },
    }));
  }

  getMyLots(): Lot[] {
    const producerCode = this.requireProducer().code;
    return this.requireData()
      .lots.filter((lot) => lot.producerCode === producerCode)
      .sort((a, b) => b.timeline[0].at.localeCompare(a.timeline[0].at))
      .map((lot) => ({ ...lot, photos: [...lot.photos], timeline: [...lot.timeline] }));
  }

  getLot(code: string): Lot | undefined {
    const producerCode = this.requireProducer().code;
    const lot = this.requireData().lots.find((item) => item.code === code && item.producerCode === producerCode);
    return lot ? { ...lot, photos: [...lot.photos], timeline: [...lot.timeline] } : undefined;
  }

  getAccountSummary(): AccountSummary {
    const producerCode = this.requireProducer().code;
    const data = this.requireData();
    return calculateAccountSummary(data.lots, data.payments, producerCode);
  }

  getMyPayments(): Payment[] {
    const producerCode = this.requireProducer().code;
    return this.requireData()
      .payments.filter((payment) => payment.producerCode === producerCode)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
      .map((payment) => ({ ...payment }));
  }

  getProductName(productId: string): string {
    return this.requireData().products.find((item) => item.id === productId)?.name ?? 'Producto desconocido';
  }

  getNetWeight(lot: Lot): number | null {
    if (lot.grossWeight === undefined || lot.tareWeight === undefined) {
      return null;
    }
    return calculateNetWeight(lot.grossWeight, lot.tareWeight);
  }

  async announceLot(input: {
    productId: string;
    estimatedKg: number;
    expectedDate: string;
    photos: string[];
  }): Promise<Lot> {
    const data = this.requireData();
    const producer = this.requireProducer();
    if (!data.products.some((product) => product.id === input.productId)) {
      throw new Error('Selecciona un producto válido.');
    }
    if (!Number.isFinite(input.estimatedKg) || input.estimatedKg <= 0) {
      throw new Error('La cantidad estimada debe ser mayor que cero.');
    }
    const dateError = validateExpectedDate(input.expectedDate);
    if (dateError) {
      throw new Error(dateError);
    }
    if (input.photos.length > 3) {
      throw new Error('Puedes adjuntar hasta 3 fotos.');
    }

    const now = new Date().toISOString();
    const lot: Lot = {
      code: `AC-${String(data.nextLotNumber++).padStart(5, '0')}`,
      producerCode: producer.code,
      productId: input.productId,
      estimatedKg: input.estimatedKg,
      expectedDate: input.expectedDate,
      photos: [...input.photos],
      stage: 'anunciado',
      timeline: [{ stage: 'anunciado', at: now }],
    };
    data.lots.push(lot);
    await this.changed();
    return { ...lot, photos: [...lot.photos], timeline: [...lot.timeline] };
  }

  async cancelLot(code: string): Promise<void> {
    const lot = this.getMutableLot(code);
    if (!canCancelLot(lot)) {
      throw new Error('Solo se puede cancelar un lote mientras siga anunciado.');
    }
    await this.transition(lot, 'cancelado');
  }

  async receiveLot(code: string, grossWeight: number, tareWeight: number): Promise<void> {
    const lot = this.getMutableLot(code);
    if (!canTransition(lot.stage, 'recibido')) {
      throw new Error('Este lote no puede pasar a recibido.');
    }
    if (![grossWeight, tareWeight].every(Number.isFinite) || tareWeight < 0 || grossWeight <= tareWeight) {
      throw new Error('El peso bruto debe ser mayor que el recipiente y ambos deben ser válidos.');
    }
    lot.grossWeight = grossWeight;
    lot.tareWeight = tareWeight;
    await this.transition(lot, 'recibido');
  }

  async startControl(code: string): Promise<void> {
    const lot = this.getMutableLot(code);
    if (!canTransition(lot.stage, 'en_control')) {
      throw new Error('Este lote no puede pasar a control.');
    }
    await this.transition(lot, 'en_control');
  }

  async acceptLot(code: string, quality: Quality): Promise<void> {
    const lot = this.getMutableLot(code);
    if (!canTransition(lot.stage, 'aceptado')) {
      throw new Error('Este lote no puede ser aceptado en su etapa actual.');
    }
    if (!['A', 'B', 'C'].includes(quality)) {
      throw new Error('Selecciona una calidad válida.');
    }
    const product = this.requireData().products.find((item) => item.id === lot.productId);
    if (!product || lot.grossWeight === undefined || lot.tareWeight === undefined) {
      throw new Error('Faltan datos de peso o producto para aceptar el lote.');
    }
    const netWeight = calculateNetWeight(lot.grossWeight, lot.tareWeight);
    lot.quality = quality;
    lot.pricePerKg = product.pricePerKg;
    lot.value = calculateLotValue(netWeight, product.pricePerKg, quality);
    await this.transition(lot, 'aceptado');
  }

  async rejectLot(code: string, reason: string): Promise<void> {
    const lot = this.getMutableLot(code);
    if (!canTransition(lot.stage, 'rechazado')) {
      throw new Error('Este lote no puede ser rechazado en su etapa actual.');
    }
    const cleanReason = reason.trim();
    if (!cleanReason) {
      throw new Error('Indica el motivo del rechazo.');
    }
    lot.rejectionReason = cleanReason;
    await this.transition(lot, 'rechazado');
  }

  async registerPayment(amount: number, note: string): Promise<void> {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('El importe del pago debe ser mayor que cero.');
    }
    const data = this.requireData();
    const payment: Payment = {
      id: `PAG-${String(data.nextPaymentNumber++).padStart(4, '0')}`,
      producerCode: this.requireProducer().code,
      amount: Math.round(amount * 100) / 100,
      paidAt: new Date().toISOString(),
      note: note.trim() || 'Pago registrado en el simulador',
    };
    data.payments.push(payment);
    await this.changed();
  }

  getStageLabel(stage: LotStage): string {
    return {
      anunciado: 'Anunciado',
      recibido: 'Recibido',
      en_control: 'En control',
      aceptado: 'Aceptado',
      rechazado: 'Rechazado',
      cancelado: 'Cancelado',
    }[stage];
  }

  private async transition(lot: Lot, next: LotStage): Promise<void> {
    if (!canTransition(lot.stage, next)) {
      throw new Error(`Transición no permitida: ${this.getStageLabel(lot.stage)} → ${this.getStageLabel(next)}.`);
    }
    lot.stage = next;
    lot.timeline.push({ stage: next, at: new Date().toISOString() });
    await this.changed();
  }

  private getMutableLot(code: string): Lot {
    const producerCode = this.requireProducer().code;
    const lot = this.requireData().lots.find((item) => item.code === code && item.producerCode === producerCode);
    if (!lot) {
      throw new Error('No se encontró el lote de este productor.');
    }
    return lot;
  }

  private async changed(): Promise<void> {
    await this.persist();
    this.lotsChanged$.next();
  }

  private async persist(): Promise<void> {
    await Preferences.set({ key: DATA_KEY, value: JSON.stringify(this.requireData()) });
  }

  private requireData(): AppData {
    if (!this.data) {
      throw new Error('Los datos locales aún no están disponibles.');
    }
    return this.data;
  }

  private requireProducer(): Producer {
    const producer = this.producer();
    if (!producer) {
      throw new Error('Inicia sesión para continuar.');
    }
    return producer;
  }

  private validateData(data: AppData): void {
    if (
      !Array.isArray(data.producers) ||
      !Array.isArray(data.products) ||
      !Array.isArray(data.lots) ||
      !Array.isArray(data.payments) ||
      typeof data.nextLotNumber !== 'number' ||
      typeof data.nextPaymentNumber !== 'number'
    ) {
      throw new Error('Los datos guardados no tienen un formato válido. Borra los datos de la app para restaurar la demo.');
    }
  }
}

async function createSeedData(): Promise<AppData> {
  const today = new Date();
  const past = (days: number) => new Date(today.getTime() - days * 86_400_000).toISOString();
  const futureDate = new Date(today.getTime() + 2 * 86_400_000);
  const pinHash = await hashPin('1234');
  const secondPinHash = await hashPin('2468');
  return {
    producers: [
      { code: 'P001', name: 'Camila Torres', pinHash },
      { code: 'P002', name: 'Rafael Mendoza', pinHash: secondPinHash },
    ],
    products: [
      { id: 'tomate', name: 'Tomate', pricePerKg: 480 },
      { id: 'platano', name: 'Plátano', pricePerKg: 320 },
      { id: 'yuca', name: 'Yuca', pricePerKg: 260 },
      { id: 'mango', name: 'Mango', pricePerKg: 450 },
      { id: 'calabaza', name: 'Calabaza', pricePerKg: 280 },
    ],
    lots: [
      {
        code: 'AC-00001',
        producerCode: 'P001',
        productId: 'tomate',
        estimatedKg: 80,
        expectedDate: localDateString(new Date(today.getTime() - 3 * 86_400_000)),
        photos: [],
        stage: 'aceptado',
        timeline: [
          { stage: 'anunciado', at: past(4) },
          { stage: 'recibido', at: past(3) },
          { stage: 'en_control', at: past(3) },
          { stage: 'aceptado', at: past(2) },
        ],
        grossWeight: 92,
        tareWeight: 12,
        quality: 'A',
        pricePerKg: 480,
        value: calculateLotValue(80, 480, 'A'),
      },
      {
        code: 'AC-00002',
        producerCode: 'P001',
        productId: 'platano',
        estimatedKg: 55,
        expectedDate: localDateString(futureDate),
        photos: [],
        stage: 'anunciado',
        timeline: [{ stage: 'anunciado', at: past(0) }],
      },
      {
        code: 'AC-00003',
        producerCode: 'P002',
        productId: 'yuca',
        estimatedKg: 40,
        expectedDate: localDateString(today),
        photos: [],
        stage: 'recibido',
        timeline: [
          { stage: 'anunciado', at: past(1) },
          { stage: 'recibido', at: past(0) },
        ],
        grossWeight: 46,
        tareWeight: 6,
      },
    ],
    payments: [
      {
        id: 'PAG-0001',
        producerCode: 'P001',
        amount: 15000,
        paidAt: past(1),
        note: 'Pago parcial de entrega',
      },
    ],
    nextLotNumber: 4,
    nextPaymentNumber: 2,
  };
}

async function hashPin(pin: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
