# Розгортання на Vercel

## Варіант 1 — Vercel Drop без GitHub

1. Відкрийте Vercel Drop.
2. Перетягніть ZIP/папку цього проєкту.
3. Vercel визначить Next.js автоматично.
4. Натисніть Deploy.

API вже має default URL:

`https://travelbook-api-19wb.onrender.com`

Тому Environment Variable не обов'язкова.

## Варіант 2 — через GitHub

Після ручного завантаження файлів у власний репозиторій:

1. Vercel → New Project.
2. Import Git Repository.
3. Framework Preset: Next.js.
4. Root Directory: `./`.
5. Deploy.

## Перевірка після деплою

- «Міста та села» відкривається без входу.
- «Традиції» запитує BEST email OTP.
- `@best-eu.org` отримує код через чинний Render API.
- «Windows» завантажує `TravelBook_FINAL.zip` останнього релізу.
- «Експорт» створює `.travelbook`.
- «Імпорт» відновлює дані й локальні медіа.
