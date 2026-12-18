"use client";

import { useParams } from "next/navigation";
import { useState } from "react";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";

type Customer = { id: string; name: string };
type Address = { id: string; label: string; addressLine: string; city: string };
type ServiceType = { id: string; name: string; code: string };
type Job = { id: string; number: string; status: string };

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params.id;
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [serviceCode, setServiceCode] = useState("");
  const [description, setDescription] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [message, setMessage] = useState("");

  async function load() {
    const [customerResponse, addressResponse, typeResponse] = await Promise.all([
      fetch(`${api}/customers/${customerId}`, { credentials: "include" }),
      fetch(`${api}/customers/${customerId}/addresses`, { credentials: "include" }),
      fetch(`${api}/service-types`, { credentials: "include" }),
    ]);
    if (!customerResponse.ok) {
      setMessage("Müşteri için oturum gerekir.");
      return;
    }
    setCustomer(((await customerResponse.json()) as { data: Customer }).data);
    setAddresses(addressResponse.ok ? ((await addressResponse.json()) as { data: Address[] }).data : []);
    setServiceTypes(typeResponse.ok ? ((await typeResponse.json()) as { data: ServiceType[] }).data : []);
    setMessage("");
  }

  async function addAddress() {
    const token = await csrf();
    const response = await fetch(`${api}/customers/${customerId}/addresses`, {
      method: "POST",
      credentials: "include",
      headers: jsonHeaders(token),
      body: JSON.stringify({ label: "Ev", addressLine, city, countryCode: "TR" }),
    });
    if (!response.ok) {
      setMessage("Adres kaydı tamamlanamadı.");
      return;
    }
    setAddressLine("");
    setCity("");
    await load();
  }

  async function addServiceType() {
    const token = await csrf();
    const response = await fetch(`${api}/service-types`, {
      method: "POST",
      credentials: "include",
      headers: jsonHeaders(token),
      body: JSON.stringify({ name: serviceName, code: serviceCode, defaultDurationMinutes: 60 }),
    });
    if (!response.ok) {
      setMessage("Servis türü kaydı tamamlanamadı.");
      return;
    }
    setServiceName("");
    setServiceCode("");
    await load();
  }

  async function createDraft() {
    const address = addresses[0];
    const serviceType = serviceTypes[0];
    if (!address || !serviceType) {
      setMessage("Adres ve servis türü gerekir.");
      return;
    }
    const token = await csrf();
    const created = await fetch(`${api}/requests`, {
      method: "POST",
      credentials: "include",
      headers: jsonHeaders(token),
      body: JSON.stringify({
        customerId,
        addressId: address.id,
        serviceTypeId: serviceType.id,
        source: "PHONE",
        description,
        state: "READY",
      }),
    });
    if (!created.ok) {
      setMessage("Talep kaydı tamamlanamadı.");
      return;
    }
    const requestBody = (await created.json()) as { data: { id: string } };
    const tokenAfter = await csrf();
    const converted = await fetch(`${api}/requests/${requestBody.data.id}/convert`, {
      method: "POST",
      credentials: "include",
      headers: jsonHeaders(tokenAfter),
      body: JSON.stringify({}),
    });
    if (!converted.ok) {
      setMessage("İş taslağı oluşturulamadı.");
      return;
    }
    setJob(((await converted.json()) as { data: Job }).data);
    setDescription("");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold text-[var(--navy)]">{customer?.name ?? "Müşteri"}</h1>
      <button className="min-h-11 text-left underline" type="button" onClick={() => void load()}>
        Müşteriyi yükle
      </button>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Adres</h2>
        <input className="min-h-11 border px-3" value={addressLine} onChange={(event) => setAddressLine(event.target.value)} placeholder="Adres" />
        <input className="min-h-11 border px-3" value={city} onChange={(event) => setCity(event.target.value)} placeholder="Şehir" />
        <button className="min-h-11 bg-[var(--navy)] text-white" type="button" onClick={() => void addAddress()}>
          Adres ekle
        </button>
        <ul>
          {addresses.map((address) => (
            <li key={address.id}>
              {address.label}: {address.addressLine}, {address.city}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Servis türü</h2>
        <input className="min-h-11 border px-3" value={serviceName} onChange={(event) => setServiceName(event.target.value)} placeholder="Servis adı" />
        <input className="min-h-11 border px-3" value={serviceCode} onChange={(event) => setServiceCode(event.target.value)} placeholder="kod" />
        <button className="min-h-11 bg-[var(--navy)] text-white" type="button" onClick={() => void addServiceType()}>
          Servis türü ekle
        </button>
        <ul>
          {serviceTypes.map((serviceType) => (
            <li key={serviceType.id}>
              {serviceType.name} ({serviceType.code})
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Talep</h2>
        <input className="min-h-11 border px-3" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Arıza" />
        <button className="min-h-11 bg-[var(--navy)] text-white" type="button" onClick={() => void createDraft()}>
          Taslak iş oluştur
        </button>
        {job ? (
          <p>
            İş taslağı {job.number} ({job.status})
          </p>
        ) : null}
      </section>
      <p>{message}</p>
    </main>
  );
}

function jsonHeaders(token: string | undefined): HeadersInit {
  return { "content-type": "application/json", ...(token ? { "x-csrf-token": token } : {}) };
}

async function csrf(): Promise<string | undefined> {
  const response = await fetch(`${api}/auth/csrf`, { credentials: "include" });
  const body = (await response.json()) as { data?: { csrfToken?: string } };
  return body.data?.csrfToken;
}
