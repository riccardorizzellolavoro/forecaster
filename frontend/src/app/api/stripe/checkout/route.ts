import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

const PLAN_PRICES: Record<string, { label: string; monthlyCents: number; annualCents: number }> = {
  pro: { label: "Forecaster Pro Quant", monthlyCents: 4900, annualCents: 44400 },
  institutional: { label: "Forecaster Institutional Desk", monthlyCents: 14900, annualCents: 134400 },
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const plan = String(body.plan || "pro").toLowerCase();
  const billing = body.billing === "annual" ? "annual" : "monthly";
  const email = String(body.email || "").trim() || undefined;

  if (plan === "trial") {
    return NextResponse.json({
      mode: "trial_activated",
      redirectUrl: "/terminal",
      message: "7-day no-credit-card trial activated! Opening Forecaster Terminal...",
    });
  }

  const meta = PLAN_PRICES[plan] ?? PLAN_PRICES.pro;
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (stripeKey && stripeKey.startsWith("sk_")) {
    try {
      const stripe = new Stripe(stripeKey);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer_email: email,
        subscription_data: { trial_period_days: 7 },
        line_items: [
          {
            price_data: {
              currency: "usd",
              recurring: { interval: billing === "annual" ? "year" : "month" },
              product_data: { name: `${meta.label} (${billing})` },
              unit_amount: billing === "annual" ? meta.annualCents : meta.monthlyCents,
            },
            quantity: 1,
          },
        ],
        success_url: `${appUrl}/terminal?checkout=success&plan=${plan}`,
        cancel_url: `${appUrl}/#pricing`,
      });
      return NextResponse.json({
        mode: "stripe_live",
        checkoutUrl: session.url,
        sessionId: session.id,
      });
    } catch (err) {
      return NextResponse.json(
        { detail: err instanceof Error ? err.message : "Stripe checkout initialization failed." },
        { status: 500 }
      );
    }
  }

  // Sandbox / Demo mode when STRIPE_SECRET_KEY is not configured
  return NextResponse.json({
    mode: "demo_checkout",
    plan: meta.label,
    billing,
    trialDays: 7,
    redirectUrl: "/terminal?plan=" + encodeURIComponent(plan),
    message: `7-day free trial configured for ${meta.label} (${billing}). Configure STRIPE_SECRET_KEY in .env for live Stripe Checkout.`,
  });
}
