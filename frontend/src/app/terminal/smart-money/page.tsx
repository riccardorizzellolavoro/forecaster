import { redirect } from "next/navigation";

export default function SmartMoneyRedirectPage() {
  redirect("/terminal/AAPL?tab=smart-money");
}
