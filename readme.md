# TravelBook Web

Веб-версія TravelBook для Vercel.

## Що реалізовано

- міста/села;
- визначні місця;
- культурні традиції;
- фото та відео в IndexedDB браузера;
- BEST email OTP через чинний TravelBook API;
- JWT/refresh session через HttpOnly cookies;
- маршрути;
- бюджет і витрати;
- імпорт/експорт `.travelbook` разом із локальними медіафайлами;
- завантаження Windows x64 версії `TravelBook_FINAL.zip`.

## Архітектура

Browser → Next.js/Vercel API proxy → `https://travelbook-api-19wb.onrender.com` → Neon.

Міста, маршрути, бюджет і локальні традиції зберігаються у браузері, як desktop-дані на конкретному ПК. BEST OTP/JWT використовується для захисту розділу «Традиції».

## Локальний запуск

```powershell
npm install
npm run dev
```

Відкрити `http://localhost:3000`.

## Vercel

1. Завантажити цей проєкт у GitHub або використати Vercel Drop.
2. Framework: Next.js.
3. Додаткові змінні не обов'язкові. За потреби:

```env
TRAVELBOOK_API_URL=https://travelbook-api-19wb.onrender.com
```

4. Deploy.

## Windows desktop

Кнопка «Windows» у веб-інтерфейсі веде на останній GitHub Release і завантажує `TravelBook_FINAL.zip`, всередині якого є `TravelBook.exe`.
