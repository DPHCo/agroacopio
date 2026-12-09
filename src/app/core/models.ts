export type LotStage =
  | 'anunciado'
  | 'recibido'
  | 'en_control'
  | 'aceptado'
  | 'rechazado'
  | 'cancelado';

export type Quality = 'A' | 'B' | 'C';

export interface Producer {
  code: string;
  name: string;
  pinHash: string;
}

export interface Product {
  id: string;
  name: string;
  pricePerKg: number;
}

export interface LotEvent {
  stage: LotStage;
  at: string;
}

export interface Lot {
  code: string;
  producerCode: string;
  productId: string;
  estimatedKg: number;
  expectedDate: string;
  photos: string[];
  stage: LotStage;
  timeline: LotEvent[];
  grossWeight?: number;
  tareWeight?: number;
  quality?: Quality;
  pricePerKg?: number;
  value?: number;
  rejectionReason?: string;
}

export interface Payment {
  id: string;
  producerCode: string;
  amount: number;
  paidAt: string;
  note: string;
}

export interface AccountSummary {
  credited: number;
  paid: number;
  balance: number;
}

export interface AppData {
  producers: Producer[];
  products: Product[];
  lots: Lot[];
  payments: Payment[];
  nextLotNumber: number;
  nextPaymentNumber: number;
}

export interface PriceListItem {
  productId: string;
  productName: string;
  pricePerKg: number;
  qualityFactors: Record<Quality, number>;
  qualityPrices: Record<Quality, number>;
}
