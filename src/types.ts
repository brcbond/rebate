export interface Product {
  segment: string;
  name: string;
  size: string;
  unitsPerCase: number;
  mrp: number;
  rebatePerCase: number;
}

export const segments = [
  'Country Spirits',
  'Cheap Brand',
  'Regular Brand',
  'General Brand',
  'Ready to Drinks',
  'Luxury Brand',
  'Premium Brand',
  'Elegant Brand',
  'Classic Premium',
  'Wine',
  'Strong Beer',
  'Lager Beer'
];

export const sizes = [
  '50 ml', '90 ml', '180 ml', '375 ml', '750 ml', '1000 ml'
];