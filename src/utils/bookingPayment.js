export const PUJA_ADVANCE_AMOUNT = 1100;
export const INSTANT_KUNDALI_FEE = 101;

export function getPoojaAdvanceSplit(price) {
  const numericPrice = Math.max(0, Number(price) || 0);
  const advance = Math.min(numericPrice, PUJA_ADVANCE_AMOUNT);
  return {
    total: numericPrice,
    advance,
    balanceOnPoojaDay: Math.max(numericPrice - advance, 0)
  };
}

export function calculateOrderPaymentBreakdown(items = []) {
  const list = Array.isArray(items) ? items : [];
  let poojaSubtotal = 0;
  let otherSubtotal = 0;

  for (const item of list) {
    const qty = Math.max(1, Number(item?.quantity) || 1);
    const lineTotal = Math.max(0, Number(item?.price) || 0) * qty;
    if (item?.type === 'puja') {
      poojaSubtotal += lineTotal;
    } else {
      otherSubtotal += lineTotal;
    }
  }

  const total = poojaSubtotal + otherSubtotal;
  const hasPuja = poojaSubtotal > 0;
  const hasKundali = list.some(item => item?.type === 'kundali');
  const isKundaliOnly = list.length > 0 && list.every(item => item?.type === 'kundali');
  const isPujaOnly = list.length > 0 && list.every(item => item?.type === 'puja');
  const advanceAmount = hasPuja ? Math.min(poojaSubtotal, PUJA_ADVANCE_AMOUNT) : 0;
  const balanceOnPoojaDay = Math.max(poojaSubtotal - advanceAmount, 0);
  const payableNow = advanceAmount + otherSubtotal;

  return {
    total,
    poojaSubtotal,
    otherSubtotal,
    hasPuja,
    hasKundali,
    isKundaliOnly,
    isPujaOnly,
    advanceAmount,
    balanceOnPoojaDay,
    payableNow
  };
}

export function getBookingPaymentBreakdown(booking) {
  const items = Array.isArray(booking?.items) ? booking.items : [];
  const customer = booking?.customer || {};
  const computed = calculateOrderPaymentBreakdown(items);
  const storedAdvance = Number(customer.advanceAmount);
  const storedBalance = Number(customer.balanceOnPoojaDay);
  const storedPayableNow = Number(customer.payableNow);

  if (
    Number.isFinite(storedAdvance)
    && Number.isFinite(storedBalance)
    && Number.isFinite(storedPayableNow)
  ) {
    return {
      ...computed,
      total: Number(booking?.total ?? computed.total),
      advanceAmount: storedAdvance,
      balanceOnPoojaDay: storedBalance,
      payableNow: storedPayableNow
    };
  }

  return {
    ...computed,
    total: Number(booking?.total ?? computed.total)
  };
}
