import { TypeLogement } from '../models';

/**
 * DEMO MODE ONLY (mock APIs, no backend): same premium formula as MS3 PremiumCalculatorImpl,
 * so mock quotes look like real ones instead of hard-coded amounts.
 * The real premium is always computed by MS3: these values mirror pricing.* in
 * pricing-service application.properties and must be kept in step with it.
 *
 * PP = V x t x C_zone x C_type x C_etage x C_age x C_franchise, PA = PP x 1.15 x 1.10 x 1.10
 */
const BASE_RATE = 0.001;
const FEES = 0.15;
const MARGIN = 0.1;
const TAX = 0.1;
const ZONE_MIN = 0.8;
const ZONE_RANGE = 1.7;
const TYPE_COEF: Record<TypeLogement, number> = { APPARTEMENT: 0.9, MAISON: 1.0, VILLA: 1.2 };
const DEDUCTIBLE_COEF: Record<number, number> = { 500: 1.1, 1000: 1.0, 2000: 0.92, 5000: 0.85 };

export const STANDARD_DEDUCTIBLE = 1000;
export const MAX_DEDUCTIBLE_RATE = 0.05;

export interface MockPremiumInput {
  insuredValue: number;
  zoneScore: number;
  type: TypeLogement;
  etage: number | null;
  anneeConstruction: number | null;
  deductible: number;
}

/** Same checks as MS3 (400): known deductible step, and deductible <= 5 % of the insured value. */
export function mockDeductibleError(insuredValue: number, deductible: number): string | null {
  if (!(deductible in DEDUCTIBLE_COEF)) {
    return `Franchise ${deductible} TND non proposée (paliers : [${Object.keys(DEDUCTIBLE_COEF).join(', ')}])`;
  }
  if (deductible > insuredValue * MAX_DEDUCTIBLE_RATE) {
    return `La franchise dépasse 5 % de la valeur assurée (${insuredValue * MAX_DEDUCTIBLE_RATE} TND)`;
  }
  return null;
}

export function mockPremium(input: MockPremiumInput): {
  purePremium: number;
  annualPremium: number;
} {
  const zone = ZONE_MIN + (ZONE_RANGE * input.zoneScore) / 100;
  const floor = input.etage === null || input.etage === 0 ? 1.2 : 0.7;
  const year = input.anneeConstruction;
  const age = year === null ? 1.0 : year < 1980 ? 1.15 : year >= 2010 ? 0.9 : 1.0;
  const pure = round2(
    input.insuredValue *
      BASE_RATE *
      zone *
      TYPE_COEF[input.type] *
      floor *
      age *
      (DEDUCTIBLE_COEF[input.deductible] ?? 1),
  );
  const annual = round2(pure * (1 + FEES) * (1 + MARGIN) * (1 + TAX));
  return { purePremium: pure, annualPremium: annual };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
