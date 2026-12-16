import { describe, expect, it } from 'vitest';
import { applyPercent, formatBaht, parseBaht } from './money';
import { calculateSettlement } from './settlement';
import { budgetStatuses, compare, summarizeMonth } from './reports';
import { validateTransaction } from './validation';
import { defaultCategories } from './defaults';
import type { Role, SettlementPayment, Transaction } from './types';

const M = '2026-12';
let seq = 0;
function tx(p: Partial<Transaction> & { amount: number; paidBy: Role }): Transaction {
  seq++;
  return {
    id: `t${seq}`,
    date: '2026-12-10',
    type: 'expense',
    categoryId: 'exp-food',
    description: 'x',
    recordedBy: p.paidBy,
    scope: 'shared',
    allocation: 'ratio',
    paymentMethod: 'cash',
    createdAt: '',
    updatedAt: '',
    ...p,
  };
}
function pay(from: Role, amount: number, id = `p${++seq}`, month = M): SettlementPayment {
  return { id, month, from, to: from === 'husband' ? 'wife' : 'husband', amount, date: '2026-12-20', recordedBy: from, createdAt: '' };
}
const baht = (n: number) => Math.round(n * 100);

// ตัวอย่างจากโจทย์ ธ.ค.: สามี 11,000 / ภรรยา 9,000
const exampleDec = () => [
  tx({ amount: baht(5000), paidBy: 'husband' }),
  tx({ amount: baht(3000), paidBy: 'wife' }),
  tx({ amount: baht(2000), paidBy: 'husband', categoryId: 'exp-household' }),
  tx({ amount: baht(4000), paidBy: 'wife', categoryId: 'exp-household' }),
  tx({ amount: baht(3000), paidBy: 'husband', categoryId: 'exp-utility' }),
  tx({ amount: baht(1000), paidBy: 'husband', categoryId: 'exp-travel' }),
  tx({ amount: baht(2000), paidBy: 'wife', categoryId: 'exp-travel' }),
];

describe('money', () => {
  it('parses baht strings into satang', () => {
    expect(parseBaht('1,234.5')).toBe(123450);
    expect(parseBaht('0.01')).toBe(1);
    expect(parseBaht('100')).toBe(10000);
    expect(parseBaht('1.234')).toBeNull();
    expect(parseBaht('-5')).toBeNull();
    expect(parseBaht('abc')).toBeNull();
  });
  it('rounds half up at satang level', () => {
    expect(applyPercent(1, 50)).toBe(1); // 0.5 สต. → 1
    expect(applyPercent(3, 50)).toBe(2); // 1.5 → 2
    expect(applyPercent(10001, 50)).toBe(5001);
    expect(applyPercent(333, 60)).toBe(200); // 199.8 → 200
  });
  it('formats baht', () => {
    expect(formatBaht(123450)).toBe('1,234.50');
    expect(formatBaht(100000, { compact: true })).toBe('1,000');
  });
});

describe('calculateSettlement', () => {
  it('50:50 — matches the December example (wife owes husband 1,000)', () => {
    const r = calculateSettlement(M, exampleDec(), [], 50);
    expect(r.sharedTotal).toBe(baht(20000));
    expect(r.paid).toEqual({ husband: baht(11000), wife: baht(9000) });
    expect(r.responsible).toEqual({ husband: baht(10000), wife: baht(10000) });
    expect(r.debtor).toBe('wife');
    expect(r.creditor).toBe('husband');
    expect(r.amountDue).toBe(baht(1000));
    expect(r.status).toBe('pending');
  });

  it('60:40 — husband responsible for 60%', () => {
    const r = calculateSettlement(M, exampleDec(), [], 60);
    expect(r.responsible).toEqual({ husband: baht(12000), wife: baht(8000) });
    // สามีจ่าย 11,000 แต่ต้องรับผิดชอบ 12,000 → สามีต้องคืนภรรยา 1,000
    expect(r.debtor).toBe('husband');
    expect(r.amountDue).toBe(baht(1000));
  });

  it('70:30', () => {
    const r = calculateSettlement(M, exampleDec(), [], 70);
    expect(r.responsible.husband).toBe(baht(14000));
    expect(r.debtor).toBe('husband');
    expect(r.amountDue).toBe(baht(3000));
  });

  it('no expenses → nothing owed', () => {
    const r = calculateSettlement(M, [], [], 50);
    expect(r.sharedTotal).toBe(0);
    expect(r.debtor).toBeNull();
    expect(r.amountDue).toBe(0);
    expect(r.status).toBe('none');
  });

  it('both paid exactly their share → no outstanding balance', () => {
    const r = calculateSettlement(M, [tx({ amount: baht(600), paidBy: 'husband' }), tx({ amount: baht(400), paidBy: 'wife' })], [], 60);
    expect(r.amountDue).toBe(0);
    expect(r.status).toBe('none');
  });

  it('partial transfer then full transfer', () => {
    const txs = exampleDec();
    const p1 = pay('wife', baht(400));
    const r1 = calculateSettlement(M, txs, [p1], 50);
    expect(r1.amountPaid).toBe(baht(400));
    expect(r1.remaining).toBe(baht(600));
    expect(r1.status).toBe('partial');
    const r2 = calculateSettlement(M, txs, [p1, pay('wife', baht(600))], 50);
    expect(r2.remaining).toBe(0);
    expect(r2.status).toBe('paid');
  });

  it('overpayment is flagged', () => {
    const r = calculateSettlement(M, exampleDec(), [pay('wife', baht(1500))], 50);
    expect(r.status).toBe('overpaid');
    expect(r.remainingSigned).toBe(baht(-500));
  });

  it('transfers in the wrong direction increase the balance', () => {
    const r = calculateSettlement(M, exampleDec(), [pay('husband', baht(200))], 50);
    expect(r.remaining).toBe(baht(1200));
    expect(r.status).toBe('pending');
  });

  it('transfers for another month are ignored; duplicate payment ids counted once', () => {
    const p = pay('wife', baht(300), 'same');
    const r = calculateSettlement(M, exampleDec(), [p, p, pay('wife', baht(999), 'other', '2026-11')], 50);
    expect(r.amountPaid).toBe(baht(300));
  });

  it('rounding: odd satang split stays exact and consistent', () => {
    // 100.01 บาท จ่ายโดยภรรยา, 50:50 → สามีรับผิดชอบ 50.01 (ปัดครึ่งขึ้น), ภรรยา 50.00
    const r = calculateSettlement(M, [tx({ amount: 10001, paidBy: 'wife' })], [], 50);
    expect(r.responsible.husband).toBe(5001);
    expect(r.responsible.wife).toBe(5000);
    expect(r.responsible.husband + r.responsible.wife).toBe(r.sharedTotal);
    expect(r.debtor).toBe('husband');
    expect(r.amountDue).toBe(5001);
  });

  it('rounding: many small items at 60:40 never lose a satang', () => {
    const txs = Array.from({ length: 7 }, (_, i) => tx({ amount: 333 + i, paidBy: i % 2 ? 'wife' : 'husband' }));
    const r = calculateSettlement(M, txs, [], 60);
    expect(r.responsible.husband + r.responsible.wife).toBe(r.sharedTotal);
    expect(r.paid.husband + r.paid.wife).toBe(r.sharedTotal);
  });

  it('excludes personal expenses, income, deleted items and other months', () => {
    const r = calculateSettlement(
      M,
      [
        tx({ amount: baht(1000), paidBy: 'husband' }),
        tx({ amount: baht(150), paidBy: 'husband', scope: 'personal' }),
        tx({ amount: baht(50000), paidBy: 'wife', type: 'income', categoryId: 'inc-salary' }),
        tx({ amount: baht(800), paidBy: 'wife', deletedAt: '2026-12-11' }),
        tx({ amount: baht(700), paidBy: 'wife', date: '2026-11-30' }),
      ],
      [],
      50,
    );
    expect(r.sharedTotal).toBe(baht(1000));
    expect(r.amountDue).toBe(baht(500));
  });

  it('100% allocation to one person', () => {
    // ภรรยาจ่ายค่าเรียนลูก 3,000 แต่ตกลงให้สามีรับผิดชอบ 100%
    const r = calculateSettlement(M, [tx({ amount: baht(3000), paidBy: 'wife', allocation: 'husband' })], [], 50);
    expect(r.responsible).toEqual({ husband: baht(3000), wife: 0 });
    expect(r.debtor).toBe('husband');
    expect(r.amountDue).toBe(baht(3000));
  });

  it('uses the actual payer, not the recorder', () => {
    const r = calculateSettlement(M, [tx({ amount: baht(1000), paidBy: 'wife', recordedBy: 'husband' })], [], 50);
    expect(r.paid.wife).toBe(baht(1000));
    expect(r.debtor).toBe('husband');
  });

  it('prevents double counting of the same transaction id', () => {
    const t = tx({ amount: baht(1000), paidBy: 'husband' });
    const r = calculateSettlement(M, [t, t], [], 50);
    expect(r.sharedTotal).toBe(baht(1000));
    expect(r.skippedDuplicates).toBe(1);
  });

  it('rejects invalid input', () => {
    expect(() => calculateSettlement('2026-1', [], [])).toThrow();
    expect(() => calculateSettlement(M, [], [], 101)).toThrow();
    expect(() => calculateSettlement(M, [], [], 55.5)).toThrow();
  });
});

describe('reports & budgets', () => {
  it('summarizes a month', () => {
    const s = summarizeMonth([...exampleDec(), tx({ amount: baht(150), paidBy: 'husband', scope: 'personal' })], M);
    expect(s.shared).toBe(baht(20000));
    expect(s.expense).toBe(baht(20150));
    expect(s.personal.husband).toBe(baht(150));
  });
  it('compares months', () => {
    expect(compare(110, 100)).toEqual({ current: 110, previous: 100, diff: 10, percent: 10 });
    expect(compare(5, 0).percent).toBeNull();
  });
  it('flags budgets at 80% and 100%', () => {
    const cats = defaultCategories();
    const s = budgetStatuses(exampleDec(), cats, [
      { categoryId: 'exp-food', amount: baht(10000) }, // 8,000 → 80%
      { categoryId: 'exp-household', amount: baht(5000) }, // 6,000 → 120%
      { categoryId: 'exp-travel', amount: baht(10000) }, // 3,000 → 30%
    ], M);
    expect(s.map((x) => x.level)).toEqual(['warn', 'over', 'ok']);
  });
});

describe('validation', () => {
  const base = { date: '2026-12-16', type: 'expense' as const, categoryId: 'exp-food', description: 'ข้าว', amountText: '120', paidBy: 'wife' as const, scope: 'shared' as const, allocation: 'ratio' as const, paymentMethod: 'cash' as const, note: '' };
  it('accepts valid input', () => {
    expect(validateTransaction(base, defaultCategories())).toEqual({ errors: {}, amount: 12000 });
  });
  it('rejects bad amount, empty description, mismatched category', () => {
    const { errors } = validateTransaction({ ...base, amountText: '0', description: ' ', categoryId: 'inc-salary' }, defaultCategories());
    expect(Object.keys(errors).sort()).toEqual(['amountText', 'categoryId', 'description']);
  });
});
