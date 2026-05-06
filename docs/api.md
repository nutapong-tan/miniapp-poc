# API

Backend ตัวนี้ expose endpoint อยู่บน NestJS app ใน `apps/backend`

Base URL ตอน local development:

```text
http://localhost:3001
```

## `GET /health`

ใช้เช็กว่า backend ตอบสนองอยู่หรือไม่

ตัวอย่าง response:

```json
{
  "status": "ok",
  "timestamp": "2026-05-05T07:00:00.000Z"
}
```

## `GET /api/programs`

ดึงรายการ program summary เพื่อใช้ในหน้า `/`

Query parameters:

- `q`
  optional string
  ใช้ค้นหาจากชื่อ, คำอธิบาย, overview, highlights, และชื่อ tag
- `limit`
  optional integer
  default: `24`
  min: `1`
  max: `48`

ตัวอย่าง:

```text
GET /api/programs?q=romance&limit=12
```

response shape:

```json
{
  "items": [
    {
      "id": "mad-for-her",
      "name": "Mad for Her",
      "short_description": "A ruthless campus rival discovers that every move he makes leads him back to the same girl.",
      "images": {
        "small": "https://example.com/small.jpg",
        "large": "https://example.com/large.jpg"
      },
      "tags": [
        {
          "id": "drama",
          "name": "drama",
          "category": "genre"
        }
      ],
      "content_count": 2,
      "created_at": "2026-05-04T14:12:00.000Z",
      "accent": "#ff3147"
    }
  ],
  "total": 1,
  "query": "romance"
}
```

หมายเหตุ:

- `items` เป็น summary object และจะไม่มี `overview` กับ `highlights`
- ถ้าไม่ส่ง `q` จะคืนรายการทั้งหมดตามจำนวน `limit`

## `GET /api/programs/:id`

ดึงรายละเอียดของ program เดี่ยวเพื่อใช้ในหน้า `/program/:id`

ตัวอย่าง:

```text
GET /api/programs/mad-for-her
```

response shape:

```json
{
  "id": "mad-for-her",
  "name": "Mad for Her",
  "short_description": "A ruthless campus rival discovers that every move he makes leads him back to the same girl.",
  "overview": "When a prodigy law student is pushed into a public rivalry with the woman who sees through him, ambition turns into obsession and every debate becomes dangerously personal.",
  "highlights": [
    "Slow-burn enemies-to-lovers setup with a glossy university backdrop.",
    "Search-friendly tags for romance, drama, and trending content.",
    "Built for thumbnail-heavy discovery in a compact mini app feed."
  ],
  "images": {
    "small": "https://example.com/small.jpg",
    "large": "https://example.com/large.jpg"
  },
  "tags": [
    {
      "id": "drama",
      "name": "drama",
      "category": "genre"
    }
  ],
  "content_count": 2,
  "created_at": "2026-05-04T14:12:00.000Z",
  "accent": "#ff3147"
}
```

กรณีไม่พบ `id` จะได้ `404 Not Found`
