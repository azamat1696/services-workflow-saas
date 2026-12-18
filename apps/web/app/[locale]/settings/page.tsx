"use client";

import { useState, type FormEvent } from "react";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch(`${api}/tenant/settings`, { credentials: "include" });
    if (!response.ok) {
      setMessage("Ayarlar için oturum gerekir.");
      return;
    }
    const body = (await response.json()) as { data: { name: string; version: number } };
    setName(body.data.name);
    setVersion(body.data.version);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const csrf = await fetch(`${api}/auth/csrf`, { credentials: "include" });
    const csrfBody = (await csrf.json()) as { data?: { csrfToken?: string } };
    const token = csrfBody.data?.csrfToken;
    const response = await fetch(`${api}/tenant/settings`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "content-type": "application/json",
        ...(token ? { "x-csrf-token": token } : {}),
      },
      body: JSON.stringify({ name, expectedVersion: version }),
    });
    setMessage(response.ok ? "Kaydedildi." : "Kayıt tamamlanamadı.");
    if (response.ok) {
      await load();
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6">
      <h1 className="text-3xl font-semibold text-[var(--navy)]">Firma ayarları</h1>
      <button className="min-h-11 underline text-left" type="button" onClick={() => void load()}>
        Ayarları yükle
      </button>
      <form className="flex flex-col gap-4" onSubmit={save}>
        <input className="min-h-11 border px-3" value={name} onChange={(event) => setName(event.target.value)} />
        <button className="min-h-11 bg-[var(--navy)] text-white" type="button" onClick={(event) => void save(event)}>
          Kaydet
        </button>
      </form>
      <p>{message}</p>
    </main>
  );
}
