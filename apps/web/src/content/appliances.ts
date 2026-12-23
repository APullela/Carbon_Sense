export type Appliance = { id: string; name: string; kwh: number; hours: number; awake: boolean; source: string; url: string; note?: string };
/** Typical energy for one use. People can change every number. `awake`: only offered in the daytime, because it isn't safe to leave running. */
export const APPLIANCES: Appliance[] = [
  { id: 'dishwasher', name: 'Dishwasher', kwh: 1.2, hours: 2, awake: false, source: 'A round number for one load with heated water', url: 'https://www.energystar.gov/products/dishwashers' },
  { id: 'washer', name: 'Washing machine', kwh: 0.5, hours: 1, awake: false, source: 'A round number for one warm load, without the water heater', url: 'https://www.energystar.gov/products/clothes_washers' },
  { id: 'dryer', name: 'Dryer', kwh: 2.5, hours: 1, awake: true, source: 'A round number for one load in an electric dryer', url: 'https://www.energystar.gov/products/clothes_dryers', note: 'Dryers can start fires, so only run one while you’re home and awake.' },
  { id: 'car', name: 'Electric car', kwh: 11, hours: 3, awake: false, source: 'A round number for about 35 miles of driving', url: 'https://www.fueleconomy.gov/feg/evtech.shtml', note: 'Use the car’s own cable and a circuit made for it.' },
  { id: 'dehumidifier', name: 'Dehumidifier', kwh: 2, hours: 4, awake: true, source: 'A round number for four hours at 500 watts', url: 'https://www.energystar.gov/products/dehumidifiers', note: 'Run it while someone is home.' },
  { id: 'console', name: 'Game console', kwh: 0.4, hours: 2, awake: true, source: 'A round number for two hours at 200 watts', url: 'https://www.energystar.gov/products/game_consoles' },
];
