import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** Rejects after `ms` milliseconds — used to fail-fast when DB is unreachable */
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`DB timeout after ${ms}ms`)), ms)
    ),
  ]);

// POST /api/visit - Record one site visit per browser ID per UTC day.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const browserId = typeof body?.browserId === "string" ? body.browserId : "";
    if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(browserId)) {
      return NextResponse.json({ error: "A valid browser ID is required." }, { status: 400 });
    }

    const userAgent = req.headers.get("user-agent") || "";
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const dateKey = today.toISOString().slice(0, 10);

    const existing = await withTimeout(
      prisma.visit.findFirst({
        where: { browserId, createdAt: { gte: today } },
        select: { id: true },
      }),
      5000
    );

    if (!existing) {
      // Deterministic ObjectId makes parallel requests for the same browser/day converge.
      const dailyVisitId = createHash("sha256")
        .update(`${browserId}:${dateKey}`)
        .digest("hex")
        .slice(0, 24);
      await withTimeout(
        prisma.$runCommandRaw({
          update: "Visit",
          updates: [
            {
              q: { _id: { $oid: dailyVisitId } },
              u: {
                $setOnInsert: {
                  path: "/",
                  userAgent,
                  ip,
                  browserId,
                  createdAt: { $date: now.toISOString() },
                },
              },
              upsert: true,
              multi: false,
            },
          ],
        }),
        5000
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("Visit tracking error:", err);
    return NextResponse.json({ error: "Failed to record visit." }, { status: 500 });
  }
}


// GET /api/visit - Returns daily visit counts for the analytics dashboard
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const fromStr = searchParams.get("from");
    const toStr = searchParams.get("to");
    const from = fromStr ? new Date(fromStr) : new Date(Date.now() - 30 * 86400000);
    const to = toStr ? new Date(toStr) : new Date();

    const visitsRaw = await prisma.visit.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: { createdAt: true, browserId: true },
    });

    const browsersByDay = new Map<string, Set<string>>();
    visitsRaw.forEach((visit) => {
      if (!visit.browserId || visit.browserId === "unknown") return;
      const day = visit.createdAt.toISOString().slice(0, 10);
      const browserIds = browsersByDay.get(day) || new Set<string>();
      browserIds.add(visit.browserId);
      browsersByDay.set(day, browserIds);
    });

    const dailyVisits = Array.from(browsersByDay.entries())
      .map(([date, browserIds]) => ({ date, count: browserIds.size }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const total = dailyVisits.reduce((sum, day) => sum + day.count, 0);
    return NextResponse.json({ dailyVisits, total });
  } catch (err) {
    console.error("Visit GET error:", err);
    return NextResponse.json({ error: "Failed to fetch visits" }, { status: 500 });
  }
}
