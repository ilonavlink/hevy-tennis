import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, isLoggedIn } from "@/lib/session";
import { LogForm } from "./log-form";

export default function LogPage() {
  return (
    <main className="mx-auto w-full max-w-md space-y-6 p-6">
      <Link href="/" className="text-sm text-blue-600 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">🎾 Log tennis</h1>
      <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
        <RequireLogin>
          <LogForm />
        </RequireLogin>
      </Suspense>
    </main>
  );
}

async function RequireLogin({ children }: { children: React.ReactNode }) {
  if (!isLoggedIn(await getSession())) redirect("/");
  return children;
}
