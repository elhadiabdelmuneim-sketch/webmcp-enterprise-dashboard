export interface Equipment {
  id: string;
  name: string;
  category: string;
  status: string;
  location: string;
  rate: string;
  /** Hourly rate as a number (USD), used for server-side quote calculation. */
  hourlyRate: number;
}

/**
 * Single source of truth for equipment data. Previously this array was
 * defined inline in page.tsx only, which meant the client UI and any
 * server-side logic (e.g. quote calculation) could drift out of sync.
 * In a production build this would be replaced by a database query
 * (DynamoDB / Postgres) — see api/tools/quote/route.ts for the seam.
 */
export const EQUIPMENT: Equipment[] = [
  { id: '1', name: 'CAT 320 Excavator', category: 'Earth Moving', status: 'Available', location: 'Site A', rate: '$150/hr', hourlyRate: 150 },
  { id: '2', name: 'Liebherr LTM 1100 Crane', category: 'Lifting', status: 'In Use', location: 'Site B', rate: '$280/hr', hourlyRate: 280 },
  { id: '3', name: 'JLG 800AJ Boom Lift', category: 'Lifting', status: 'Available', location: 'Site A', rate: '$110/hr', hourlyRate: 110 },
  { id: '4', name: 'CAT DG125 Generator', category: 'Power', status: 'Available', location: 'Site C', rate: '$95/hr', hourlyRate: 95 },
];

export function getEquipmentById(id: string): Equipment | undefined {
  return EQUIPMENT.find((item) => item.id === id);
}
