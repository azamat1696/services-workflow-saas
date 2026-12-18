"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { isLocale } from "../../../lib/locales";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

type Customer = { id: string; name: string; type: string };

export default function CustomersPage() {
  const params = useParams<{ locale: string }>();
  const locale = typeof params.locale === "string" && isLocale(params.locale) ? params.locale : "tr";
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch(`${api}/customers`, { credentials: "include" });
    if (!response.ok) {
      setMessage("Müşteri listesi için oturum gerekir.");
      return;
    }
    const body = (await response.json()) as { data: Customer[] };
    setCustomers(body.data);
    setMessage("");
  }

  async function create() {
    const token = await csrf();
    const response = await fetch(`${api}/customers`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json", ...(token ? { "x-csrf-token": token } : {}) },
      body: JSON.stringify({ type: "PERSON", name }),
    });
    if (!response.ok) {
      setMessage("Müşteri kaydı tamamlanamadı.");
      return;
    }
    setName("");
    await load();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold text-[var(--navy)]">Müşteriler</h1>
      <button className="min-h-11 text-left underline" type="button" onClick={() => void load()}>
        Listeyi yükle
      </button>
      <form className="flex gap-3" onSubmit={(event) => event.preventDefault()}>
        <input className="min-h-11 flex-1 border px-3" value={name} onChange={(event) => setName(event.target.value)} required />
        <button className="min-h-11 bg-[var(--navy)] px-4 text-white" type="button" onClick={() => void create()}>
          Ekle
        </button>
      </form>
      <ul className="flex flex-col gap-3">
        {customers.map((customer) => (
          <li key={customer.id}>
            <Link className="text-[var(--teal)] underline" href={`/${locale}/customers/${customer.id}`}>
              {customer.name}
            </Link>
          </li>
        ))}
      </ul>
      <p>{message}</p>
    </main>
  );
}

async function csrf(): Promise<string | undefined> {
  const response = await fetch(`${api}/auth/csrf`, { credentials: "include" });
  const body = (await response.json()) as { data?: { csrfToken?: string } };
  return body.data?.csrfToken;
}
