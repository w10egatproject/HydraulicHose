# เชื่อมเว็บ BEML กับ Google Sheet

ระบบอ่านข้อมูลจากชีตด้วย Google Visualization CSV และเขียนข้อมูลผ่าน Apps Script Web App โดยใช้รหัสลับร่วมกัน

## สิ่งที่ระบบเขียนลงชีต

| การกระทำในเว็บ | แท็บที่เขียน | สิ่งที่เปลี่ยน |
|---|---|---|
| รับเข้า | `Inventory` + `Input` | เพิ่มยอดรับเข้า/คงเหลือ/ราคา และเพิ่มประวัติใบรับ |
| เบิก/ประกอบ | `Inventory` + `Output` | ตัด Hose, Fitting 1, Fitting 2, Sleeve และเพิ่มใบงาน |
| นับสต็อก | `PrintCheckSessions` + `PrintCheck` | เก็บผลนับทุกรอบ และอัปเดตคอลัมน์ “นับจริง” |
| เพิ่มรายการใหม่ | `Inventory` | เพิ่มแถวอะไหล่ใหม่ด้วยยอดคงเหลือ 0 |

แท็บ `PrintCheckSessions` จะถูกสร้างอัตโนมัติเมื่อบันทึกผลนับครั้งแรก และสคริปต์จะเพิ่มคอลัมน์ `ผู้บันทึก` / `createdAt` ในแท็บ `Output` กับ `ที่ตั้ง/จัดเก็บ` ในแท็บ `Inventory` ให้อัตโนมัติเมื่อยังไม่มี (เพื่อเก็บผู้ทำรายการและตำแหน่งวางของ)

## ขั้นตอนติดตั้ง (ครั้งเดียว)

1. เปิด Google Sheet หลัก แล้วไปที่ **Extensions → Apps Script**
2. ลบโค้ดเดิม แล้ววางเนื้อหาไฟล์ [`Code.gs`](./Code.gs)
3. แก้ค่าด้านบนของสคริปต์
   - `SHEET_ID` — ค่าเริ่มต้นคือชีต Hydraulic Hose อยู่แล้ว
   - `SHARED_TOKEN` — ใส่รหัสยาว ๆ ที่เดายาก (ต้องตรงกับ `.env.local`)
   - `PHOTO_FOLDER_ID` — ไม่บังคับ ถ้าต้องการเก็บรูปงานในโฟลเดอร์ Drive ที่กำหนด
4. กด **Deploy → New deployment → Web app**
   - **Execute as:** Me
   - **Who has access:** Anyone
5. คัดลอก **Web app URL** ที่ลงท้ายด้วย `/exec`
6. สร้างไฟล์ `my-app/.env.local` แล้วใส่ค่า

```env
GOOGLE_APPS_SCRIPT_URL="https://script.google.com/macros/s/xxxxxxxx/exec"
GOOGLE_APPS_SCRIPT_TOKEN="รหัสเดียวกับ SHARED_TOKEN"
```

7. รีสตาร์ท `npm run dev` — ป้ายมุมขวาบนจะเปลี่ยนเป็น **เชื่อมชีตแล้ว**

## ตรวจสอบว่าเชื่อมได้

เปิด URL ของ Apps Script ในเบราว์เซอร์ จะเห็น JSON ประมาณนี้

```json
{ "ok": true, "service": "BEML Hydraulic Hose bridge" }
```

ถ้าเห็นหน้า HTML ให้ตรวจว่า Deploy เป็น Web app และตั้งสิทธิ์เป็น Anyone

## หมายเหตุ

- ระบบอ่านชีตแบบสาธารณะ (Anyone with the link) ถ้าชีตเป็นส่วนตัว ให้เปลี่ยนไปใช้ service account แทน
- การเขียนทุกครั้งใช้ `LockService` เพื่อกันการตัดสต็อกพร้อมกันแล้วยอดเพี้ยน
- รูปงานจะถูกย่อในเบราว์เซอร์ก่อนส่ง แล้วอัปโหลดเข้า Google Drive โดยเปิดสิทธิ์ดูผ่านลิงก์ — ครั้งแรกที่ใช้ฟีเจอร์รูป ต้องกดอนุญาตสิทธิ์ Drive ให้สคริปต์
- ถ้า Apps Script ใช้งานไม่ได้ ระบบจะแสดงข้อมูลจากชีตแบบอ่านอย่างเดียวและปิดการบันทึก เพื่อไม่ให้เขียนข้อมูลผิดที่
- เมื่อแก้ `Code.gs` ต้อง Deploy เวอร์ชันใหม่ (Manage deployments → Edit → New version)
