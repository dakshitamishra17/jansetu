export interface BillComparisonResult {
  previousAmount: number;
  currentAmount: number;
  amountDifference: number;
  amountPercentChange: number | null;
  zeroPreviousAmountHandled: boolean;
  previousConsumption: number | null;
  currentConsumption: number | null;
  consumptionDifference: number | null;
  consumptionPercentChange: number | null;
}

/**
 * Deterministic bill comparison math performed in code (never AI).
 * Formula: (current - previous) / previous * 100, handling previous === 0 safely.
 */
export function compareBillsDeterministic(input: {
  previousAmount: number;
  currentAmount: number;
  previousConsumption?: number | null;
  currentConsumption?: number | null;
}): BillComparisonResult {
  const prevAmt = Number.isFinite(input.previousAmount) ? input.previousAmount : 0;
  const currAmt = Number.isFinite(input.currentAmount) ? input.currentAmount : 0;
  const amountDifference = Number((currAmt - prevAmt).toFixed(2));
  const zeroPreviousAmountHandled = prevAmt === 0;
  const amountPercentChange = zeroPreviousAmountHandled
    ? null
    : Number((((currAmt - prevAmt) / prevAmt) * 100).toFixed(2));

  const hasPrevCons =
    typeof input.previousConsumption === 'number' &&
    Number.isFinite(input.previousConsumption) &&
    input.previousConsumption >= 0;
  const hasCurrCons =
    typeof input.currentConsumption === 'number' &&
    Number.isFinite(input.currentConsumption) &&
    input.currentConsumption >= 0;

  let consumptionDifference: number | null = null;
  let consumptionPercentChange: number | null = null;
  if (hasPrevCons && hasCurrCons) {
    const p = input.previousConsumption as number;
    const c = input.currentConsumption as number;
    consumptionDifference = Number((c - p).toFixed(2));
    consumptionPercentChange = p === 0 ? null : Number((((c - p) / p) * 100).toFixed(2));
  }

  return {
    previousAmount: prevAmt,
    currentAmount: currAmt,
    amountDifference,
    amountPercentChange,
    zeroPreviousAmountHandled,
    previousConsumption: hasPrevCons ? (input.previousConsumption as number) : null,
    currentConsumption: hasCurrCons ? (input.currentConsumption as number) : null,
    consumptionDifference,
    consumptionPercentChange,
  };
}
