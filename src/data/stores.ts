import type { StoreProfile, SupportOfficer } from '../types/refund';

export const STORE_DIRECTORY: StoreProfile[] = [
  {
    storeId: 'STR-MUM-01',
    storeName: 'Bandra West Flagship (#01)',
    city: 'Mumbai',
    defaultStaffName: 'Ananya Sharma',
  },
  {
    storeId: 'STR-BLR-02',
    storeName: 'Indiranagar Store (#02)',
    city: 'Bengaluru',
    defaultStaffName: 'Rohan Nair',
  },
  {
    storeId: 'STR-DEL-03',
    storeName: 'Connaught Place (#03)',
    city: 'New Delhi',
    defaultStaffName: 'Priya Kapoor',
  },
];

export const SUPPORT_OFFICERS: SupportOfficer[] = [
  { id: 'SUP-01', name: 'Kavya Menon', desk: 'Verification Desk A' },
  { id: 'SUP-02', name: 'Arjun Kulkarni', desk: 'Bank Liaison Desk' },
  { id: 'SUP-03', name: 'Meghna Rao', desk: 'Evidence Review Desk' },
  { id: 'SUP-04', name: 'Siddharth Verma', desk: 'Escalations Desk' },
];

export function getStoreById(storeId: string | null | undefined): StoreProfile {
  return (
    STORE_DIRECTORY.find((store) => store.storeId === storeId) ??
    STORE_DIRECTORY[0]
  );
}
