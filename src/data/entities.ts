export interface PaymentCompanyEntity {
  paymentCompanyId: string;
  name: string;
  shortName: string;
  supportDomain: string;
}

export interface BankEntity {
  bankId: string;
  name: string;
  shortName: string;
  routingLabel: string;
}

export interface PaymentCompanyBankLink {
  paymentCompanyId: string;
  bankId: string;
}

export const PAYMENT_COMPANIES: PaymentCompanyEntity[] = [
  {
    paymentCompanyId: 'PC-PAYSORTER-01',
    name: 'PaySorter Payments Pvt Ltd',
    shortName: 'PaySorter Payments',
    supportDomain: 'paysorter.test',
  },
  {
    paymentCompanyId: 'PC-NEXAPAY-02',
    name: 'NexaPay Processing Ltd',
    shortName: 'NexaPay Processing',
    supportDomain: 'nexapay.test',
  },
];

export const BANK_DIRECTORY: BankEntity[] = [
  {
    bankId: 'BNK-AXIS-01',
    name: 'Axis Settlement Bank (Test)',
    shortName: 'Axis Settlement',
    routingLabel: 'AXIS-TEST-IN',
  },
  {
    bankId: 'BNK-HDFC-02',
    name: 'HDFC Merchant Bank (Test)',
    shortName: 'HDFC Merchant',
    routingLabel: 'HDFC-TEST-IN',
  },
  {
    bankId: 'BNK-ICICI-03',
    name: 'ICICI Clearing Bank (Test)',
    shortName: 'ICICI Clearing',
    routingLabel: 'ICICI-TEST-IN',
  },
];

/**
 * Many-to-many junction linking Payment Companies and partner Banks.
 * - PC-PAYSORTER-01 works with BNK-AXIS-01, BNK-HDFC-02, BNK-ICICI-03.
 * - PC-NEXAPAY-02 works with BNK-HDFC-02, BNK-ICICI-03.
 * Therefore BNK-HDFC-02 and BNK-ICICI-03 serve multiple Payment Companies.
 */
export const PAYMENT_COMPANY_BANKS: PaymentCompanyBankLink[] = [
  { paymentCompanyId: 'PC-PAYSORTER-01', bankId: 'BNK-AXIS-01' },
  { paymentCompanyId: 'PC-PAYSORTER-01', bankId: 'BNK-HDFC-02' },
  { paymentCompanyId: 'PC-PAYSORTER-01', bankId: 'BNK-ICICI-03' },
  { paymentCompanyId: 'PC-NEXAPAY-02', bankId: 'BNK-HDFC-02' },
  { paymentCompanyId: 'PC-NEXAPAY-02', bankId: 'BNK-ICICI-03' },
];

export function getPaymentCompanyById(id: string | undefined): PaymentCompanyEntity | undefined {
  if (!id) return undefined;
  return PAYMENT_COMPANIES.find((c) => c.paymentCompanyId === id);
}

export function getBankById(id: string | undefined): BankEntity | undefined {
  if (!id) return undefined;
  return BANK_DIRECTORY.find((b) => b.bankId === id);
}

export function isBankLinkedToCompany(paymentCompanyId: string, bankId: string): boolean {
  return PAYMENT_COMPANY_BANKS.some(
    (link) => link.paymentCompanyId === paymentCompanyId && link.bankId === bankId
  );
}

export function getBanksForCompany(paymentCompanyId: string | undefined): BankEntity[] {
  if (!paymentCompanyId) return [];
  const linkedIds = new Set(
    PAYMENT_COMPANY_BANKS.filter((l) => l.paymentCompanyId === paymentCompanyId).map(
      (l) => l.bankId
    )
  );
  return BANK_DIRECTORY.filter((b) => linkedIds.has(b.bankId));
}

export function getCompaniesForBank(bankId: string | undefined): PaymentCompanyEntity[] {
  if (!bankId) return [];
  const linkedIds = new Set(
    PAYMENT_COMPANY_BANKS.filter((l) => l.bankId === bankId).map((l) => l.paymentCompanyId)
  );
  return PAYMENT_COMPANIES.filter((c) => linkedIds.has(c.paymentCompanyId));
}
