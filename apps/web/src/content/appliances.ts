export type Appliance = {
  id: string;
  name: string;
  kwh: number;
  hours: number;
  awake: boolean;
  source: string;
  url: string;
  note?: string;
};
/** Typical energy for one use, checked December 23, 2026. People can change every number. `awake`: only offered in the daytime, because it isn't safe to leave running. */
export const APPLIANCES: Appliance[] = [
  {
    id: 'dishwasher',
    name: 'Dishwasher',
    kwh: 1.2,
    hours: 2,
    awake: false,
    source:
      'ENERGY STAR allows 240 kWh a year for 215 loads, which is 1.1 kWh each. We use 1.2, because many machines are older.',
    url: 'https://www.energystar.gov/products/dishwashers/key_product_criteria',
  },
  {
    id: 'washer',
    name: 'Washing machine',
    kwh: 0.5,
    hours: 1,
    awake: false,
    source:
      'Our own guess for one warm load, without heating the water elsewhere. For yours, divide the yearly kWh on its yellow EnergyGuide label by the loads you wash.',
    url: 'https://www.energystar.gov/products/clothes_washers',
  },
  {
    id: 'dryer',
    name: 'Dryer',
    kwh: 2.2,
    hours: 1,
    awake: true,
    source:
      'ENERGY STAR’s test load is 8.45 pounds, and a good electric dryer dries 3.93 pounds for each kWh. That’s 2.2 kWh.',
    url: 'https://www.energystar.gov/products/clothes_dryers/key_product_criteria',
    note: 'Dryers can start fires. Only run one while you’re home and awake, so we only offer 8 AM to 10 PM.',
  },
  {
    id: 'car',
    name: 'Electric car',
    kwh: 11,
    hours: 3,
    awake: false,
    source:
      'Enough for about 30 miles. Electric cars from 2023 used 37.5 kWh for 100 miles on average, from U.S. Department of Energy data.',
    url: 'https://klrd.gov/2025/03/11/taxes-on-electric-vehicle-charging/',
    note: 'Use the car’s own charger on a circuit made for it, never an extension cord. Most cars let you set a start time.',
  },
  {
    id: 'dehumidifier',
    name: 'Dehumidifier',
    kwh: 2,
    hours: 4,
    awake: true,
    source: 'Our own guess: four hours at 500 watts. The watts are on the label on the back of yours.',
    url: 'https://www.energystar.gov/products/dehumidifiers',
    note: 'Run it while someone is home and awake, so we only offer 8 AM to 10 PM.',
  },
  {
    id: 'console',
    name: 'Game console',
    kwh: 0.43,
    hours: 2,
    awake: true,
    source: 'Sony measured about 216 watts for a PlayStation 5 while playing. Two hours is 0.43 kWh.',
    url: 'https://www.playstation.com/en-ie/legal/ecodesign/',
  },
];
/** Which photo in public/things shows each one. */
export const PHOTO: Record<string, string> = {
  dishwasher: 'dishwasher',
  washer: 'washing-machine',
  dryer: 'dryer',
  car: 'car-charging',
  dehumidifier: 'dehumidifier',
  console: 'console',
};
