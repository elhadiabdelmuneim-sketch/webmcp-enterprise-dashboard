import { NextRequest, NextResponse } from 'next/server';
import { getEquipmentById } from '@/lib/equipment';

const BUSINESS_HOURS_PER_DAY = 8;

interface QuoteRequestBody {
  equipmentId: string;
  days: number;
}

/**
 * POST /api/tools/quote
 *
 * Server-side counterpart to the `request_quote` WebMCP tool. Deliberately
 * kept framework-agnostic and dependency-free (no DB) so it doubles as a
 * minimal reference implementation for the "Agent-Ready WebMCP
 * Transformation" pitch: this is the smallest possible backend hook that
 * turns a client-side tool call into a real, server-authoritative price.
 *
 * Swap `getEquipmentById` for a DynamoDB/Postgres lookup for production use.
 */
export async function POST(request: NextRequest) {
  let body: Partial<QuoteRequestBody>;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const { equipmentId, days } = body;

  if (!equipmentId || typeof equipmentId !== 'string') {
    return NextResponse.json({ error: 'equipmentId is required.' }, { status: 400 });
  }
  if (typeof days !== 'number' || !Number.isFinite(days) || days <= 0) {
    return NextResponse.json({ error: 'days must be a positive number.' }, { status: 400 });
  }

  const equipment = getEquipmentById(equipmentId);
  if (!equipment) {
    return NextResponse.json({ error: `No equipment found for id "${equipmentId}".` }, { status: 404 });
  }
  if (equipment.status !== 'Available') {
    return NextResponse.json(
      { error: `${equipment.name} is currently "${equipment.status}" and cannot be quoted.` },
      { status: 409 }
    );
  }

  const dailyRate = equipment.hourlyRate * BUSINESS_HOURS_PER_DAY;
  const total = dailyRate * days;

  return NextResponse.json({
    equipmentId: equipment.id,
    name: equipment.name,
    days,
    dailyRate,
    total,
    currency: 'USD',
    quotedAt: new Date().toISOString(),
  });
}
