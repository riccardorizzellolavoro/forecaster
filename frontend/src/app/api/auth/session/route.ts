import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "forecaster_session";

export async function GET() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) {
    return NextResponse.json({ authenticated: false });
  }
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    return NextResponse.json({ authenticated: true, ...parsed });
  } catch {
    return NextResponse.json({ authenticated: false });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const name = String(body.name || email.split("@")[0] || "Quant Trader").trim();
  const tier = String(body.tier || "7-Day Free Trial (No CC)").trim();

  if (!email || !email.includes("@")) {
    return NextResponse.json({ detail: "Please provide a valid email address." }, { status: 400 });
  }

  const sessionPayload = {
    email,
    name,
    tier,
    trialDaysLeft: 7,
    startedAt: new Date().toISOString(),
  };

  const encoded = Buffer.from(JSON.stringify(sessionPayload), "utf8").toString("base64url");
  const res = NextResponse.json({ authenticated: true, ...sessionPayload });
  res.cookies.set(COOKIE_NAME, encoded, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
}
