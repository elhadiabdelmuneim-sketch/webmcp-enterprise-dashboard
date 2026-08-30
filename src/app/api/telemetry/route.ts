import { NextRequest, NextResponse } from 'next/server';

interface ToolInvocationLog {
  id: string;
  tool: string;
  params: unknown;
  result: unknown;
  clientTimestamp: number;
  serverTimestamp: number;
  /**
   * Approximate round-trip-adjacent latency in milliseconds, measured as
   * serverTimestamp - clientTimestamp. This is a coarse proxy (client and
   * server clocks are not synchronized) — for the dissertation's
   * quantitative benchmarking, prefer a client-measured
   * performance.now()-based execute-to-resolve duration, and use this
   * server log primarily for invocation counts, tool-mix, and
   * error-rate analysis.
   */
  approxLatencyMs: number;
}

/**
 * In-memory log, intentionally simple for the prototype/demo stage.
 * Resets on every cold start / redeploy — this is NOT durable storage.
 * For real empirical data collection (comparing WebMCP vs. DOM-scraping
 * vs. vision-based baselines across sessions), replace with a persistent
 * sink: DynamoDB, Postgres, or even an append-only Google Sheet (the
 * pattern already used for Masarat Talent's telemetry).
 */
const invocationLog: ToolInvocationLog[] = [];
const MAX_LOG_SIZE = 500;

/**
 * POST /api/telemetry
 * Called from the client immediately after every WebMCP tool `execute`
 * resolves. Body: { tool, params, result, clientTimestamp }.
 */
export async function POST(request: NextRequest) {
  let body: Partial<Omit<ToolInvocationLog, 'id' | 'serverTimestamp' | 'approxLatencyMs'>>;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  if (!body.tool || typeof body.tool !== 'string') {
    return NextResponse.json({ error: 'tool is required.' }, { status: 400 });
  }
  if (typeof body.clientTimestamp !== 'number') {
    return NextResponse.json({ error: 'clientTimestamp (number, ms epoch) is required.' }, { status: 400 });
  }

  const serverTimestamp = Date.now();
  const entry: ToolInvocationLog = {
    id: crypto.randomUUID(),
    tool: body.tool,
    params: body.params ?? null,
    result: body.result ?? null,
    clientTimestamp: body.clientTimestamp,
    serverTimestamp,
    approxLatencyMs: serverTimestamp - body.clientTimestamp,
  };

  invocationLog.push(entry);
  if (invocationLog.length > MAX_LOG_SIZE) {
    invocationLog.shift();
  }

  return NextResponse.json({ id: entry.id, approxLatencyMs: entry.approxLatencyMs, loggedAt: serverTimestamp });
}

/**
 * GET /api/telemetry
 * Returns the full in-memory invocation log plus a small aggregate
 * summary, so the log can be sanity-checked or exported (e.g. pasted
 * into a spreadsheet) without building a separate analytics view.
 */
export async function GET() {
  const count = invocationLog.length;
  const avgLatencyMs =
    count === 0 ? 0 : Math.round(invocationLog.reduce((sum, e) => sum + e.approxLatencyMs, 0) / count);

  const byTool: Record<string, number> = {};
  for (const entry of invocationLog) {
    byTool[entry.tool] = (byTool[entry.tool] ?? 0) + 1;
  }

  return NextResponse.json({
    summary: { count, avgLatencyMs, byTool },
    entries: invocationLog,
  });
}
