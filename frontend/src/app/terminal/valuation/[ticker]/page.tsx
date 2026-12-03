import { redirect } from "next/navigation";

export default async function ValuationRedirectPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker } = await params;
  redirect(`/terminal/${encodeURIComponent(ticker.toUpperCase())}`);
}
