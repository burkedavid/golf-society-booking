import { describe, it, expect } from 'vitest'
import { reconcilePaymentStatus, paymentBalance } from '@/lib/booking'

describe('reconcilePaymentStatus (member changes guests after paying)', () => {
  it('paid booking whose total rises goes back to pending', () => {
    expect(reconcilePaymentStatus('paid', 50, 110)).toBe('pending')
  })
  it('paid booking whose total is unchanged or lower stays paid', () => {
    expect(reconcilePaymentStatus('paid', 110, 110)).toBe('paid')
    expect(reconcilePaymentStatus('paid', 110, 50)).toBe('paid')
  })
  it('part-paid booking that is covered again (guest removed) returns to paid', () => {
    expect(reconcilePaymentStatus('pending', 50, 50)).toBe('paid')
  })
  it('never-paid, comp and refunded bookings are left alone', () => {
    expect(reconcilePaymentStatus('pending', null, 110)).toBe('pending')
    expect(reconcilePaymentStatus('comp', 0, 110)).toBe('comp')
    expect(reconcilePaymentStatus('refunded', 50, 110)).toBe('refunded')
  })
  it('ignores sub-penny float noise', () => {
    expect(reconcilePaymentStatus('paid', 86.5, 86.5000000001)).toBe('paid')
  })
})

describe('paymentBalance', () => {
  it('shows what is still owed or overpaid', () => {
    expect(paymentBalance(50, 110)).toBe(60)
    expect(paymentBalance(110, 50)).toBe(-60)
    expect(paymentBalance(null, 110)).toBe(0)
  })
})
