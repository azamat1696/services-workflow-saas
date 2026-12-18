"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { isLocale } from "../../../lib/locales";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function LoginPage() {
  const router = useRouter();
  const params = useParams<{ locale: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const csrf = await fetch(`${api}/auth/csrf`, { credentials: "include" });
    const csrfBody = (await csrf.json()) as { data?: { csrfToken?: string } };
    const token = csrfBody.data?.csrfToken;
    const response = await fetch(`${api}/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: {
        "content-type": "application/json",
        origin: window.location.origin,
        ...(token ? { "x-csrf-token": token } : {}),
      },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) {
      setMessage("Giriş tamamlanamadı.");
      return;
    }
    const localeParam = params.locale;
    const locale = typeof localeParam === "string" && isLocale(localeParam) ? localeParam : "tr";
    router.push(`/${locale}/settings`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6">
      <h1 className="text-3xl font-semibold text-[var(--navy)]">Giriş</h1>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <input className="min-h-11 border px-3" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <input className="min-h-11 border px-3" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button className="min-h-11 bg-[var(--navy)] text-white" type="button" onClick={(event) => void submit(event)}>
          Giriş
        </button>
      </form>
      <p>{message}</p>
    </main>
  );
}
