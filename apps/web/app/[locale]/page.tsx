import Link from "next/link";
import { notFound } from "next/navigation";

import { isLocale, type Locale } from "../../lib/locales";
import en from "../../messages/en.json";
import tr from "../../messages/tr.json";

const messages: Record<Locale, typeof tr> = { tr, en };

export default async function FoundationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) {
    notFound();
  }
  const copy = messages[localeParam];
  const other = localeParam === "tr" ? "en" : "tr";

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <p className="text-sm font-semibold tracking-wide text-[var(--teal)]">{copy.eyebrow}</p>
      <h1 className="text-4xl font-semibold text-[var(--navy)]">{copy.title}</h1>
      <p className="max-w-xl text-lg leading-8 text-[var(--muted)]">{copy.status}</p>
      <p className="flex gap-6">
        <Link className="text-[var(--teal)] underline" href={`/${localeParam}/login`}>
          {copy.login}
        </Link>
        <Link className="text-[var(--teal)] underline" href={`/${localeParam}/settings`}>
          {copy.settings}
        </Link>
        <Link className="text-[var(--teal)] underline" href={`/${localeParam}/customers`}>
          {copy.customers}
        </Link>
        <Link className="text-[var(--teal)] underline" href="/health/live">
          {copy.health}
        </Link>
      </p>
      <p>
        <Link className="inline-flex min-h-11 items-center text-[var(--navy)] underline" href={`/${other}`}>
          {copy.switchLabel}
        </Link>
      </p>
    </main>
  );
}
