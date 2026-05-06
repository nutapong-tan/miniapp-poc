# Architecture

เอกสารนี้สรุปโครงสร้างของ `miniapp-poc` ตามพฤติกรรมจริงของโค้ดใน repo ตอนนี้

## Monorepo layout

- `apps/miniprogram`
  SolidStart mini app ที่มีหน้า landing/list `/` และหน้า detail `/program/:id`
- `apps/backend`
  NestJS API สำหรับ health check, search/filter, และ detail ของ program
- `packages/shared`
  shared package กลางที่รวม types, API paths, default values, และ helper functions สำหรับทั้ง frontend และ backend

## Request flow

1. ผู้ใช้เปิดหน้า `http://localhost:3000/`
2. SolidStart route เรียก server function ใน `src/services/program.service.ts`
3. server function ยิง request ไปที่ backend ผ่าน `API_BASE_URL`
4. NestJS ตอบกลับข้อมูลจาก Firestore emulator หรือ seed data ตาม environment ปัจจุบัน
5. frontend render list หรือ detail จาก response ที่ได้

## Data ownership

- seed หลักอยู่ที่ `apps/backend/src/seed/seed.mjs`
- frontend ไม่ได้ filter เอง
- การค้นหาเกิดที่ backend โดย match กับ:
  - `name`
  - `short_description`
  - `overview`
  - `highlights`
  - `tags[].name`

## Environment variables

### `/.env`

- `PORT`
  พอร์ตของ NestJS backend
  default: `3001`

- `API_BASE_URL`
  backend origin ที่ frontend จะใช้ยิง request
  default: `http://localhost:3001`
  หมายเหตุ: ต้องเป็น origin ของ backend เท่านั้น และไม่ควรใส่ `/api` ต่อท้าย

## Runtime defaults

- mini app dev server: `http://localhost:3000`
- backend dev server: `http://localhost:3001`
- health endpoint: `/health`
- programs list endpoint: `/api/programs`
- program detail endpoint: `/api/programs/:id`

## Where to edit next

- เพิ่มหรือแก้ seed data: `apps/backend/src/seed/seed.mjs`
- เปลี่ยน query validation: `apps/backend/src/programs/dto.ts`
- ปรับ search behavior: `apps/backend/src/programs/programs.service.ts`
- ปรับ UI list/detail: `apps/miniprogram/src/routes`
