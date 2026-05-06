# miniapp-poc

PoC monorepo สำหรับ mini app programs directory โดยแยก frontend, backend, และ shared types ออกจากกันชัดเจน

## ใน repo นี้มีอะไรบ้าง

- `apps/miniprogram`
  SolidStart app สำหรับหน้า landing, list, และ detail ของ program
- `apps/backend`
  NestJS API สำหรับ health check, search/filter, และ program detail
- `packages/shared`
  shared package สำหรับ types, API constants, และ runtime helpers ที่ทั้ง frontend/backend ใช้ร่วมกัน

## Requirements

- Node.js `>=22`
- pnpm `>=10`

## Setup

ติดตั้ง dependencies:

```bash
pnpm install
```

ถ้าต้องการใช้ค่า env แบบ explicit ให้ copy root example file:

```bash
cp .env.example .env
```

หมายเหตุ:

- ถ้าใช้ค่าปริยายทั้งหมด สามารถไม่สร้าง `.env` ได้
- ทั้ง backend และ miniprogram จะอ่านค่าจาก root `.env` ไฟล์เดียว

## Run

ถ้าจะใช้ Firestore emulator เป็น local DB ให้เปิด emulator ก่อน:

```bash
pnpm dev:db
```

แล้ว seed ข้อมูล:

```bash
pnpm seed
```

คำสั่งนี้จะ reset collections หลักใน Firestore emulator แล้ว seed ข้อมูล catalog ใหม่แบบ deterministic
- ถ้า `DEMO_VID` ว่าง จะได้ mock playback + mock subtitles สำหรับ local frontend
- ถ้าใส่ `DEMO_VID` ไว้ จะพยายามใช้ BytePlus playback ก่อน และ fallback กลับมาใช้ mock playback ถ้าเรียก upstream ไม่สำเร็จ

รันทั้ง frontend และ backend พร้อมกัน:

```bash
pnpm dev
```

หรือรันแยก:

```bash
pnpm dev:backend
pnpm dev:miniprogram
```

## Local URLs

- landing page: `http://localhost:3000/`
- program detail example: `http://localhost:3000/program/mad-for-her`
- backend health: `http://localhost:3001/health`
- backend list API: `http://localhost:3001/api/programs`

## Environment variables

### `/.env`

- `PORT`
  พอร์ตของ NestJS backend
  default: `3001`

- `VITE_API_BASE_URL`
- `VITE_API_BASE_URL_LOCAL`
  backend origin สำหรับ local web development เช่น `http://localhost:3001`
- `VITE_API_BASE_URL_PUBLIC`
  backend origin สำหรับ TikTok/public runtime เช่น ngrok หรือ production host
- `API_BASE_URL_LOCAL`
  optional server-side fallback สำหรับ local SSR/runtime
- `API_BASE_URL_PUBLIC`
  optional server-side fallback สำหรับ public SSR/runtime
- `TT_MOCK`
  เปิด mock TikTok OpenAPI ฝั่ง backend
- `FIRESTORE_EMULATOR_HOST`
  emulator host สำหรับ local Firestore
- `TIKTOK_MINIS_TITLE`
  optional title ของหน้า `index.html` ในแพ็ก TikTok Minis
- `TIKTOK_MINIS_DESCRIPTION`
  optional meta description ของแพ็ก TikTok Minis
- `TIKTOK_MINIS_BASE_PATH`
  optional base path สำหรับ asset URLs
- `TIKTOK_MINIS_ZIP_NAME`
  optional ชื่อไฟล์ zip ที่จะถูกสร้างใน `apps/miniprogram/`

## Scripts

- `pnpm dev`
  รัน backend และ miniprogram พร้อมกัน
- `pnpm dev:db`
  เปิด Firestore emulator ผ่าน Docker
- `pnpm dev:db:stop`
  หยุด Firestore emulator
- `pnpm seed`
  reset และ seed series/episodes ลง Firestore emulator พร้อม mock playback สำหรับ local dev
- `pnpm dev:backend`
  รันเฉพาะ NestJS backend
- `pnpm dev:miniprogram`
  รันเฉพาะ SolidStart app
- `pnpm typecheck`
  ตรวจ TypeScript ทั้ง repo
- `pnpm build`
  build ทุก workspace package
- `pnpm build:tiktok-minis`
  build Solid app และแพ็ก client artifact ออกเป็น `apps/miniprogram/dist` สำหรับ TikTok Minis แบบทดลอง

## TikTok Minis

ตามเอกสารทางการของ TikTok Minis ตัวแอปต้องเป็น web app ที่ build ออกมาเป็น static resource directory เช่น `dist` แล้วค่อยผ่านขั้น post-build ของ Minis CLI ภายหลังได้

ใน repo นี้มีสคริปต์:

```bash
pnpm build:tiktok-minis
```

ผลลัพธ์จะอยู่ที่:

```text
apps/miniprogram/dist
apps/miniprogram/tiktok-minis-code-asset.zip
```

โดยสคริปต์จะ:

- build Solid client
- copy static assets จาก `.output/public`
- generate `index.html` และ `404.html`
- copy `apps/miniprogram/minis.config.json`
- generate `minis.manifest.json`
- zip ทุกไฟล์ใน `dist` ออกเป็น code asset พร้อมอัปโหลด โดยไม่พึ่ง `zip` command ของเครื่อง

ก่อนใช้จริงควรเช็ก 2 จุดนี้ก่อน:

- `apps/miniprogram/minis.config.json` โดยเฉพาะ `domain.allowList`
- root `.env` ให้ `VITE_API_BASE_URL_PUBLIC` ชี้ไป backend แบบ `https` ที่ TikTok เข้าถึงได้จริง

ตอนนี้ `clientKey`, `appId`, `version`, `htmlEntry`, `outputDir`, `navbar`, และ `domain.allowList` ต้องเก็บไว้ใน `apps/miniprogram/minis.config.json` โดยตรง และ `clientKey` จะไม่ถูก override ผ่าน env แล้ว

## ข้อมูลปัจจุบันของ PoC

- catalog ถูกอ่านจาก Firestore emulator แทน in-memory mock
- playback รองรับทั้ง BytePlus `DEMO_VID` และ mock playback/subtitles จาก seed สำหรับ local dev
- search ทำที่ backend เหมือนเดิม โดย match กับชื่อ, description, overview, highlights, และ tag

## Docs

- [Architecture](docs/architecture.md)
- [API](docs/api.md)
