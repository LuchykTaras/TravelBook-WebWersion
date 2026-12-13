"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  Attraction,
  AttractionCategory,
  City,
  EMPTY_STATE,
  Expense,
  ExpenseCategory,
  MediaRef,
  Tradition,
  TravelRoute,
  attractionCategoryLabels,
  expenseCategoryLabels,
} from "@/lib/types";
import { loadState, saveState } from "@/lib/storage";
import { deleteMedia, getMediaBlob, putMedia } from "@/lib/media-db";
import { exportTravelBook, importTravelBook } from "@/lib/exchange";

type Section = "cities" | "traditions" | "routes" | "budget";
type AuthState = { loading: boolean; authenticated: boolean; email?: string; temporary?: boolean };

const uid = () => crypto.randomUUID();
const money = (value: number) => new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH", maximumFractionDigits: 2 }).format(value || 0);

function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true">
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Закрити">×</button></div>
        {children}
      </div>
    </div>
  );
}

function MediaPreview({ media, kind, className = "" }: { media?: MediaRef | null; kind: "image" | "video"; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    let objectUrl: string | null = null;
    (async () => {
      if (!media) return;
      try {
        const blob = await getMediaBlob(media.id);
        if (!blob || !live) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch {
        if (live) setUrl(null);
      }
    })();
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [media?.id]);

  if (!media || !url) return null;
  return kind === "image"
    ? <img className={className} src={url} alt={media.name} />
    : <video className={className} src={url} controls preload="metadata" />;
}

function LoginModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: (email: string) => void }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function requestCode(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth/request-code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.message || "Не вдалося надіслати код.");
      setStep("code");
    } catch (err) { setError(err instanceof Error ? err.message : "Помилка."); }
    finally { setBusy(false); }
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth/verify-code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.message || "Код не прийнято.");
      onSuccess(data.email || email);
    } catch (err) { setError(err instanceof Error ? err.message : "Помилка."); }
    finally { setBusy(false); }
  }

  return (
    <Modal title="TRAVELBOOK — BEST AUTHENTICATION" onClose={onClose}>
      {step === "email" ? (
        <form onSubmit={requestCode} className="form-stack">
          <div className="auth-brand">TRAVELBOOK<small>BEST AUTHENTICATION</small></div>
          <h3>Вхід до розділу «Традиції»</h3>
          <p className="muted">Введіть корпоративну адресу @best-eu.org. Ми надішлемо одноразовий 6-значний код.</p>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@best-eu.org" required autoFocus /></label>
          {error && <div className="error-box">{error}</div>}
          <button className="primary" disabled={busy}>{busy ? "Надсилання…" : "Надіслати код"}</button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="form-stack">
          <div className="auth-brand">TRAVELBOOK<small>BEST AUTHENTICATION</small></div>
          <h3>Підтвердження email</h3>
          <p className="muted">Код надіслано на <b>{email}</b>.</p>
          <label>6-значний код<input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" pattern="\d{6}" required autoFocus className="otp-input" /></label>
          {error && <div className="error-box">{error}</div>}
          <button className="primary" disabled={busy || code.length !== 6}>{busy ? "Перевірка…" : "Підтвердити код"}</button>
          <button type="button" className="secondary" onClick={() => setStep("email")}>Змінити email</button>
        </form>
      )}
    </Modal>
  );
}

export default function TravelBookApp() {
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [section, setSection] = useState<Section>("cities");
  const [auth, setAuth] = useState<AuthState>({ loading: true, authenticated: false });
  const [loginOpen, setLoginOpen] = useState(false);
  const [message, setMessage] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setState(loadState()); setReady(true); void refreshSession(); }, []);
  useEffect(() => { if (ready) saveState(state); }, [state, ready]);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(""), 3500); return () => clearTimeout(t); }, [message]);

  async function refreshSession(): Promise<AuthState> {
    try {
      const r = await fetch("/api/auth/session", { cache: "no-store" });
      const data = await r.json();
      const next: AuthState = { loading: false, authenticated: !!data.authenticated, email: data.email, temporary: data.temporary };
      setAuth(next);
      return next;
    } catch {
      const next: AuthState = { loading: false, authenticated: false, temporary: true };
      setAuth(next);
      return next;
    }
  }

  async function openTraditions() {
    if (auth.authenticated) {
      try {
        const check = await fetch("/api/traditions/check", { cache: "no-store" });
        if (check.ok) { setSection("traditions"); return; }
      } catch { /* handled below */ }

      const current = await refreshSession();
      if (current.authenticated) { setSection("traditions"); return; }
    }

    setLoginOpen(true);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setAuth({ loading: false, authenticated: false });
    setSection("cities");
    setMessage("Сесію завершено.");
  }

  async function handleImport(file?: File) {
    if (!file) return;
    try {
      if (!confirm("Імпорт замінить поточні локальні дані TravelBook у цьому браузері. Продовжити?")) return;
      const imported = await importTravelBook(file);
      setState(imported);
      setMessage("Дані .travelbook імпортовано.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Помилка імпорту.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  function selectSection(next: Section) {
    if (next === "traditions") void openTraditions(); else setSection(next);
  }

  if (!ready) return <div className="boot">TRAVELBOOK</div>;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="logo">TRAVELBOOK<span>YOUR JOURNEY • YOUR STORY</span></div>
        <nav>
          <button className={section === "cities" ? "active" : ""} onClick={() => selectSection("cities")}><i>◇</i> Міста та села</button>
          <button className={section === "traditions" ? "active" : ""} onClick={() => selectSection("traditions")}><i>✦</i> Традиції</button>
          <button className={section === "routes" ? "active" : ""} onClick={() => selectSection("routes")}><i>↝</i> Маршрути</button>
          <button className={section === "budget" ? "active" : ""} onClick={() => selectSection("budget")}><i>◇</i> Бюджет</button>
        </nav>
        <div className="sidebar-bottom">
          {auth.authenticated ? <button className="logout" onClick={logout}>↻ Вийти</button> : <button className="logout" onClick={() => setLoginOpen(true)}>◉ BEST вхід</button>}
          <div className="journal">TRAVEL JOURNAL<small>EXPLORE • REMEMBER • DISCOVER</small></div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div><h1>TRAVELBOOK</h1><p>YOUR JOURNEY. YOUR STORY. YOUR LEGEND.</p></div>
          <div className="top-actions">
            <input ref={importRef} type="file" accept=".travelbook,.json" hidden onChange={(e) => void handleImport(e.target.files?.[0])} />
            <button className="ghost" onClick={() => importRef.current?.click()}>⇩ Імпорт</button>
            <button className="ghost" onClick={() => void exportTravelBook(state)}>⇧ Експорт</button>
            <a className="download" href="/api/desktop-download">▣ Windows</a>
          </div>
        </header>

        {message && <div className="toast">{message}</div>}
        {section === "cities" && <CitiesSection state={state} setState={setState} />}
        {section === "traditions" && <TraditionsSection state={state} setState={setState} auth={auth} onLogin={() => setLoginOpen(true)} />}
        {section === "routes" && <RoutesSection state={state} setState={setState} />}
        {section === "budget" && <BudgetSection state={state} setState={setState} />}
      </section>

      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onSuccess={(email) => { setAuth({ loading: false, authenticated: true, email }); setLoginOpen(false); setSection("traditions"); setMessage("BEST email підтверджено."); }} />}
    </main>
  );
}

function SectionTitle({ icon, title, subtitle, action }: { icon: string; title: string; subtitle: string; action?: ReactNode }) {
  return <div className="section-title"><div className="title-icon">{icon}</div><div><h2>{title}</h2><p>{subtitle}</p></div>{action && <div className="section-action">{action}</div>}</div>;
}

function Empty({ children }: { children: ReactNode }) { return <div className="empty"><div>◇</div><p>{children}</p></div>; }

function CitiesSection({ state, setState }: { state: AppState; setState: (updater: AppState | ((s: AppState) => AppState)) => void }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<City | "new" | null>(null);
  const [attractionCity, setAttractionCity] = useState<City | null>(null);
  const filtered = useMemo(() => state.cities.filter(c => `${c.name} ${c.country} ${c.description}`.toLowerCase().includes(search.toLowerCase())), [state.cities, search]);

  async function removeCity(city: City) {
    if (!confirm(`Видалити ${city.name}?`)) return;
    await deleteMedia(city.image?.id);
    setState(s => ({ ...s, cities: s.cities.filter(c => c.id !== city.id), routes: s.routes.map(r => ({ ...r, cityIds: r.cityIds.filter(id => id !== city.id) })) }));
  }

  return <div className="content-panel">
    <SectionTitle icon="◇" title="Міста та села" subtitle={`${state.cities.length} місць у вашому TravelBook`} action={<button className="primary small" onClick={() => setEditing("new")}>+ Додати місто/село</button>} />
    <div className="search-row"><input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="⌕  Пошук за країною, містом або описом…" /></div>
    <div className="cards">
      {filtered.map(city => <article className="card" key={city.id}>
        <div className="card-top"><div><h3>{city.name}</h3><span className="tag">{city.country}</span></div><div className="card-actions"><button onClick={() => setEditing(city)}>✎</button><button className="danger" onClick={() => void removeCity(city)}>⌫</button></div></div>
        <p>{city.description || "Опис не додано."}</p>
        <MediaPreview media={city.image} kind="image" className="hero-media" />
        <div className="subhead"><b>Визначні місця</b><button onClick={() => setAttractionCity(city)}>+ Додати</button></div>
        {city.attractions.length === 0 ? <div className="mini-empty">Пам’яток ще немає.</div> : <div className="attractions">{city.attractions.map(a => <div className="attraction" key={a.id}><div><b>{a.name}</b><span>{attractionCategoryLabels[a.category]} · {"★".repeat(Math.max(1, Math.min(5, a.rating)))}</span><small>{a.address} {a.entryPrice ? `· ${money(a.entryPrice)}` : ""}</small></div><button className="danger-text" onClick={() => setState(s => ({ ...s, cities: s.cities.map(c => c.id === city.id ? { ...c, attractions: c.attractions.filter(x => x.id !== a.id) } : c) }))}>Видалити</button></div>)}</div>}
      </article>)}
      {filtered.length === 0 && <Empty>Додайте перше місто або село.</Empty>}
    </div>
    {editing && <CityForm value={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSave={(city) => { setState(s => ({ ...s, cities: editing === "new" ? [city, ...s.cities] : s.cities.map(c => c.id === city.id ? city : c) })); setEditing(null); }} />}
    {attractionCity && <AttractionForm city={attractionCity} onClose={() => setAttractionCity(null)} onSave={(a) => { setState(s => ({ ...s, cities: s.cities.map(c => c.id === attractionCity.id ? { ...c, attractions: [...c.attractions, a] } : c) })); setAttractionCity(null); }} />}
  </div>;
}

function CityForm({ value, onClose, onSave }: { value: City | null; onClose: () => void; onSave: (city: City) => void }) {
  const [name, setName] = useState(value?.name || ""); const [country, setCountry] = useState(value?.country || "Україна"); const [description, setDescription] = useState(value?.description || ""); const [image, setImage] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); try { let imageRef = value?.image || null; if (image) { if (image.size > 50 * 1024 * 1024) throw new Error("Фото більше 50 MB."); if (imageRef) await deleteMedia(imageRef.id); imageRef = await putMedia(image); } onSave({ id: value?.id || uid(), name: name.trim(), country: country.trim(), description: description.trim(), image: imageRef, attractions: value?.attractions || [] }); } catch (err) { alert(err instanceof Error ? err.message : "Помилка."); } finally { setBusy(false); } }
  return <Modal title={value ? "Редагувати місто/село" : "Додати місто/село"} onClose={onClose}><form className="form-stack" onSubmit={submit}><label>Назва<input value={name} onChange={e => setName(e.target.value)} required autoFocus /></label><label>Країна<input value={country} onChange={e => setCountry(e.target.value)} required /></label><label>Опис<textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} /></label><label>Фото<input type="file" accept="image/*" onChange={e => setImage(e.target.files?.[0] || null)} /></label><button className="primary" disabled={busy}>{busy ? "Збереження…" : "Зберегти"}</button></form></Modal>;
}

function AttractionForm({ city, onClose, onSave }: { city: City; onClose: () => void; onSave: (a: Attraction) => void }) {
  const [name, setName] = useState(""); const [category, setCategory] = useState<AttractionCategory>("Museum"); const [address, setAddress] = useState(""); const [price, setPrice] = useState(0); const [rating, setRating] = useState(5);
  return <Modal title={`Нова пам’ятка — ${city.name}`} onClose={onClose}><form className="form-stack" onSubmit={e => { e.preventDefault(); onSave({ id: uid(), name: name.trim(), category, address: address.trim(), entryPrice: Math.max(0, price), rating: Math.max(1, Math.min(5, rating)) }); }}><label>Назва<input value={name} onChange={e => setName(e.target.value)} required autoFocus /></label><label>Категорія<select value={category} onChange={e => setCategory(e.target.value as AttractionCategory)}>{Object.entries(attractionCategoryLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label>Адреса<input value={address} onChange={e => setAddress(e.target.value)} /></label><div className="two-col"><label>Вхід, грн<input type="number" min="0" step="0.01" value={price} onChange={e => setPrice(Number(e.target.value))} /></label><label>Рейтинг<input type="number" min="1" max="5" value={rating} onChange={e => setRating(Number(e.target.value))} /></label></div><button className="primary">Додати</button></form></Modal>;
}

function TraditionsSection({ state, setState, auth, onLogin }: { state: AppState; setState: (updater: AppState | ((s: AppState) => AppState)) => void; auth: AuthState; onLogin: () => void }) {
  const [search, setSearch] = useState(""); const [editing, setEditing] = useState<Tradition | "new" | null>(null);
  const filtered = useMemo(() => state.traditions.filter(t => `${t.title} ${t.country} ${t.cityOrVillage} ${t.description}`.toLowerCase().includes(search.toLowerCase())), [state.traditions, search]);
  if (!auth.authenticated) return <div className="content-panel"><SectionTitle icon="✦" title="Культурні традиції" subtitle="Захищений розділ BEST" /><div className="locked"><div>✦</div><h3>Потрібна BEST-авторизація</h3><p>Як і в desktop-версії, доступ до «Традицій» відкривається після email OTP.</p><button className="primary" onClick={onLogin}>Увійти через @best-eu.org</button></div></div>;

  async function remove(t: Tradition) { if (!confirm(`Видалити традицію «${t.title}»?`)) return; await Promise.all([deleteMedia(t.image?.id), deleteMedia(t.video?.id)]); setState(s => ({ ...s, traditions: s.traditions.filter(x => x.id !== t.id) })); }
  return <div className="content-panel"><SectionTitle icon="✦" title="Культурні традиції" subtitle={`${state.traditions.length} традицій у локальній базі · ${auth.email || "BEST session"}`} action={<button className="primary small" onClick={() => setEditing("new")}>+ Додати традицію</button>} /><div className="search-row"><input className="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="⌕  Пошук за країною, містом або назвою…" /></div><div className="cards">{filtered.map(t => <article className="card" key={t.id}><div className="card-top"><div><h3>{t.title}</h3><div className="tag-row"><span className="tag">{t.country}</span>{t.cityOrVillage && <span className="tag">{t.cityOrVillage}</span>}<span className="tag">{t.category}</span></div></div><div className="card-actions"><button onClick={() => setEditing(t)}>✎</button><button className="danger" onClick={() => void remove(t)}>⌫</button></div></div><p>{t.description}</p><MediaPreview media={t.image} kind="image" className="hero-media" /><MediaPreview media={t.video} kind="video" className="hero-media" /></article>)}{filtered.length === 0 && <Empty>Додайте першу культурну традицію.</Empty>}</div>{editing && <TraditionForm value={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSave={(t) => { setState(s => ({ ...s, traditions: editing === "new" ? [t, ...s.traditions] : s.traditions.map(x => x.id === t.id ? t : x) })); setEditing(null); }} />}</div>;
}

function TraditionForm({ value, onClose, onSave }: { value: Tradition | null; onClose: () => void; onSave: (t: Tradition) => void }) {
  const [title, setTitle] = useState(value?.title || ""); const [description, setDescription] = useState(value?.description || ""); const [country, setCountry] = useState(value?.country || "Україна"); const [city, setCity] = useState(value?.cityOrVillage || ""); const [category, setCategory] = useState(value?.category || "Загальна"); const [image, setImage] = useState<File | null>(null); const [video, setVideo] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); try { let imageRef = value?.image || null; let videoRef = value?.video || null; if (image) { if (image.size > 50 * 1024 * 1024) throw new Error("Фото більше 50 MB."); if (imageRef) await deleteMedia(imageRef.id); imageRef = await putMedia(image); } if (video) { if (video.size > 500 * 1024 * 1024) throw new Error("Відео більше 500 MB."); if (videoRef) await deleteMedia(videoRef.id); videoRef = await putMedia(video); } onSave({ id: value?.id || uid(), title: title.trim(), description: description.trim(), country: country.trim(), cityOrVillage: city.trim(), category: category.trim() || "Загальна", image: imageRef, video: videoRef }); } catch (err) { alert(err instanceof Error ? err.message : "Помилка медіа."); } finally { setBusy(false); } }
  return <Modal title={value ? "Редагувати традицію" : "Додати традицію"} onClose={onClose} wide><form className="form-stack" onSubmit={submit}><div className="two-col"><label>Назва<input value={title} onChange={e => setTitle(e.target.value)} required autoFocus /></label><label>Категорія<input value={category} onChange={e => setCategory(e.target.value)} /></label></div><div className="two-col"><label>Країна<input value={country} onChange={e => setCountry(e.target.value)} required /></label><label>Місто/село<input value={city} onChange={e => setCity(e.target.value)} /></label></div><label>Опис<textarea value={description} onChange={e => setDescription(e.target.value)} rows={5} required /></label><div className="two-col"><label>Фото (до 50 MB)<input type="file" accept="image/*" onChange={e => setImage(e.target.files?.[0] || null)} /></label><label>Відео (до 500 MB)<input type="file" accept="video/*" onChange={e => setVideo(e.target.files?.[0] || null)} /></label></div><button className="primary" disabled={busy}>{busy ? "Збереження…" : "Зберегти"}</button></form></Modal>;
}

function RoutesSection({ state, setState }: { state: AppState; setState: (updater: AppState | ((s: AppState) => AppState)) => void }) {
  const [editing, setEditing] = useState<TravelRoute | "new" | null>(null);
  function cityName(id: string) { const c = state.cities.find(x => x.id === id); return c ? `${c.name}, ${c.country}` : "Видалене місце"; }
  return <div className="content-panel"><SectionTitle icon="↝" title="Маршрути" subtitle={`${state.routes.length} маршрутів`} action={<button className="primary small" onClick={() => setEditing("new")}>+ Новий маршрут</button>} /><div className="cards">{state.routes.map(route => <article className="card route-card" key={route.id}><div className="card-top"><div><h3>{route.name}</h3><small className="muted">Створено {new Date(route.createdDate).toLocaleDateString("uk-UA")}</small></div><div className="card-actions"><button onClick={() => setEditing(route)}>✎</button><button className="danger" onClick={() => confirm(`Видалити маршрут «${route.name}»?`) && setState(s => ({ ...s, routes: s.routes.filter(r => r.id !== route.id) }))}>⌫</button></div></div><ol className="route-list">{route.cityIds.map(id => <li key={id}>{cityName(id)}</li>)}</ol></article>)}{state.routes.length === 0 && <Empty>Створіть маршрут із доданих міст і сіл.</Empty>}</div>{editing && <RouteForm cities={state.cities} value={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSave={(route) => { setState(s => ({ ...s, routes: editing === "new" ? [route, ...s.routes] : s.routes.map(r => r.id === route.id ? route : r) })); setEditing(null); }} />}</div>;
}

function RouteForm({ cities, value, onClose, onSave }: { cities: City[]; value: TravelRoute | null; onClose: () => void; onSave: (route: TravelRoute) => void }) {
  const [name, setName] = useState(value?.name || ""); const [selected, setSelected] = useState<string[]>(value?.cityIds || []);
  function toggle(id: string) { setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]); }
  function move(index: number, delta: number) { setSelected(s => { const n = index + delta; if (n < 0 || n >= s.length) return s; const copy = [...s]; [copy[index], copy[n]] = [copy[n], copy[index]]; return copy; }); }
  return <Modal title={value ? "Редагувати маршрут" : "Новий маршрут"} onClose={onClose} wide><form className="form-stack" onSubmit={e => { e.preventDefault(); onSave({ id: value?.id || uid(), name: name.trim(), createdDate: value?.createdDate || new Date().toISOString(), cityIds: selected }); }}><label>Назва маршруту<input value={name} onChange={e => setName(e.target.value)} required autoFocus /></label><div><b>Міста і села</b><div className="choice-grid">{cities.map(c => <label className="choice" key={c.id}><input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />{c.name}, {c.country}</label>)}{cities.length === 0 && <p className="muted">Спочатку додайте міста або села.</p>}</div></div>{selected.length > 0 && <div><b>Порядок маршруту</b><ol className="reorder">{selected.map((id, i) => { const c = cities.find(x => x.id === id); return <li key={id}><span>{c?.name || id}</span><div><button type="button" disabled={i === 0} onClick={() => move(i, -1)}>↑</button><button type="button" disabled={i === selected.length - 1} onClick={() => move(i, 1)}>↓</button></div></li>; })}</ol></div>}<button className="primary" disabled={!selected.length}>Зберегти маршрут</button></form></Modal>;
}

function BudgetSection({ state, setState }: { state: AppState; setState: (updater: AppState | ((s: AppState) => AppState)) => void }) {
  const [expenseOpen, setExpenseOpen] = useState(false);
  const spent = state.budget.expenses.reduce((sum, e) => sum + e.amount, 0); const remaining = state.budget.totalAmount - spent;
  const byCategory = Object.entries(expenseCategoryLabels).map(([key, label]) => ({ key: key as ExpenseCategory, label, amount: state.budget.expenses.filter(e => e.category === key).reduce((s, e) => s + e.amount, 0) }));
  return <div className="content-panel"><SectionTitle icon="◇" title="Бюджет" subtitle="Плануйте витрати подорожі" action={<button className="primary small" onClick={() => setExpenseOpen(true)}>+ Додати витрату</button>} /><div className="budget-grid"><div className="metric"><span>Загальний бюджет</span><strong>{money(state.budget.totalAmount)}</strong><label className="inline-edit">Змінити<input type="number" min="0" step="100" value={state.budget.totalAmount} onChange={e => setState(s => ({ ...s, budget: { ...s.budget, totalAmount: Math.max(0, Number(e.target.value)) } }))} /></label></div><div className="metric"><span>Витрачено</span><strong>{money(spent)}</strong></div><div className={`metric ${remaining < 0 ? "metric-danger" : ""}`}><span>Залишок</span><strong>{money(remaining)}</strong></div></div><div className="category-bars">{byCategory.map(x => <div key={x.key}><span>{x.label}<b>{money(x.amount)}</b></span><div><i style={{ width: `${spent ? Math.min(100, x.amount / spent * 100) : 0}%` }} /></div></div>)}</div><div className="expense-table"><div className="table-head"><span>Витрата</span><span>Категорія</span><span>Дата</span><span>Сума</span><span /></div>{state.budget.expenses.map(e => <div className="table-row" key={e.id}><span>{e.title}</span><span>{expenseCategoryLabels[e.category]}</span><span>{new Date(e.date).toLocaleDateString("uk-UA")}</span><span>{money(e.amount)}</span><button className="danger-text" onClick={() => setState(s => ({ ...s, budget: { ...s.budget, expenses: s.budget.expenses.filter(x => x.id !== e.id) } }))}>Видалити</button></div>)}{state.budget.expenses.length === 0 && <div className="mini-empty">Витрат ще немає.</div>}</div>{expenseOpen && <ExpenseForm onClose={() => setExpenseOpen(false)} onSave={e => { setState(s => ({ ...s, budget: { ...s.budget, expenses: [e, ...s.budget.expenses] } })); setExpenseOpen(false); }} />}</div>;
}

function ExpenseForm({ onClose, onSave }: { onClose: () => void; onSave: (e: Expense) => void }) {
  const [title, setTitle] = useState(""); const [category, setCategory] = useState<ExpenseCategory>("Food"); const [amount, setAmount] = useState(0); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return <Modal title="Додати витрату" onClose={onClose}><form className="form-stack" onSubmit={e => { e.preventDefault(); onSave({ id: uid(), title: title.trim(), category, amount: Math.max(0, amount), date: new Date(`${date}T12:00:00`).toISOString() }); }}><label>Назва<input value={title} onChange={e => setTitle(e.target.value)} required autoFocus /></label><label>Категорія<select value={category} onChange={e => setCategory(e.target.value as ExpenseCategory)}>{Object.entries(expenseCategoryLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><div className="two-col"><label>Сума, грн<input type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(Number(e.target.value))} required /></label><label>Дата<input type="date" value={date} onChange={e => setDate(e.target.value)} required /></label></div><button className="primary">Додати</button></form></Modal>;
}
