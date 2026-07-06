# Dashboard ติดตามงาน (Next.js)

Dashboard สำหรับติดตามงานจาก Google Sheet รันในเครื่องตัวเอง อ่าน/แก้ไข/เพิ่มข้อมูลได้จริงผ่าน Google Sheets API

## ขั้นตอนตั้งค่า (ทำครั้งเดียว)

### 1. สร้าง Service Account บน Google Cloud

1. ไปที่ https://console.cloud.google.com/ แล้วสร้างโปรเจกต์ใหม่ (หรือใช้โปรเจกต์เดิม)
2. เปิดใช้งาน **Google Sheets API**: เมนู "APIs & Services" > "Library" > ค้นหา "Google Sheets API" > กด Enable
3. ไปที่ "APIs & Services" > "Credentials" > "Create Credentials" > "Service account"
4. ตั้งชื่อ service account อะไรก็ได้ แล้วกด "Done"
5. คลิก service account ที่สร้าง > แท็บ "Keys" > "Add Key" > "Create new key" > เลือก JSON > ดาวน์โหลดไฟล์
6. เปลี่ยนชื่อไฟล์ที่ดาวน์โหลดเป็น `service-account.json` แล้ววางไว้ในโฟลเดอร์นี้ (โฟลเดอร์เดียวกับ `package.json`)

### 2. แชร์สิทธิ์แก้ไขให้ Service Account

1. เปิดไฟล์ `service-account.json` หาค่า `client_email` (อีเมลจะคล้าย `xxx@xxx.iam.gserviceaccount.com`)
2. เปิด Google Sheet ของคุณ > กด "แชร์" (Share) > เพิ่มอีเมลนั้นเป็นสิทธิ์ **ผู้แก้ไข (Editor)**

### 3. ตั้งค่าไฟล์ .env.local

คัดลอก `.env.local.example` เป็น `.env.local` (ค่าเริ่มต้นตั้ง SPREADSHEET_ID ไว้ให้แล้วตาม Sheet ที่ให้มา ปรับได้ถ้าต้องการใช้ชีตอื่น)

### 4. รันเว็บ

```
npm install
npm run dev
```

แล้วเปิดเบราว์เซอร์ไปที่ http://localhost:3000

## Deploy ขึ้น Netlify (หรือ hosting อื่นที่เป็น serverless)

ไฟล์ `.env.local` และ `service-account.json` ถูก gitignore ไว้ ไม่ถูก push ขึ้น git repo และไม่ถูก deploy ไปกับเว็บ — ต้องตั้งค่าที่ฝั่ง hosting เองแยกต่างหาก:

1. ไปที่ Netlify > Site settings > Environment variables แล้วเพิ่ม:
   - `SPREADSHEET_ID` — ใส่ค่าเดียวกับใน `.env.local`
   - `GOOGLE_SERVICE_ACCOUNT_KEY` — เปิดไฟล์ `service-account.json` ทั้งไฟล์ แล้ว copy เนื้อหา JSON ทั้งหมดมาวางเป็นค่าตัวแปรนี้ (ตัวแปรเดียว ไม่ต้องแยกเป็น client_email/private_key)
2. Deploy ใหม่อีกครั้ง

โค้ดจะเช็คตัวแปร `GOOGLE_SERVICE_ACCOUNT_KEY` ก่อน ถ้ามีค่าจะใช้ authenticate แบบนี้แทนการอ่านไฟล์ `service-account.json` จากดิสก์ (ซึ่งใช้ได้เฉพาะตอนรันในเครื่องตัวเองเท่านั้น)

## โครงสร้างโปรเจกต์

- `app/page.tsx` — หน้า Dashboard หลัก (client component)
- `app/api/tasks/route.ts` — GET (ดึงรายการทั้งหมด) / POST (เพิ่มงาน)
- `app/api/tasks/[row]/route.ts` — PUT (แก้ไขแถว) / DELETE (ล้างข้อมูลแถว)
- `lib/types.ts` — ชนิดข้อมูล/คอลัมน์ที่ใช้ร่วมกันระหว่าง client และ server
- `lib/sheets.ts` — ฟังก์ชันเชื่อมต่อ Google Sheets API (server-only)

## หมายเหตุ

- ปุ่ม "ลบ" จะล้างข้อมูลในแถวนั้น (ไม่ลบแถวออกจากชีตจริง) เพื่อไม่ให้แถวอื่นเลื่อนเลขผิดพลาด
- คอลัมน์ "ผู้รับผิดชอบ" ถ้ามีหลายคนให้คั่นด้วยจุลภาค (,) เหมือนในชีตต้นฉบับ
