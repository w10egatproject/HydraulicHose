# คลังอะไหล่ BEML — Hydraulic Hose Operations

ระบบเว็บสำหรับงานคลัง Hose / Fitting / Sleeve แทน workflow ใน AppSheet:

- **ภาพรวมหน้างาน** — Bin Map, สถานะคลัง, งานวันนี้, รายการต้องจัดการ
- **รับเข้า** — บันทึกของเข้า ปรับยอด/ราคา และเก็บประวัติผู้บันทึก
- **เบิก / ประกอบสาย** — เลือก Hose + Fitting 2 ตัว + Sleeve + องศา แล้วตัดสต็อกทั้งใบงานพร้อมกัน
- **คลังอะไหล่** — ค้นหา / กรอง / เรียง / เปิดรายละเอียด / เพิ่มรายการ / ส่งออก CSV
- **นับสต็อก / ตรวจพิมพ์** — กรอกยอดนับจริงเทียบยอดระบบ บันทึกผลต่าง และพิมพ์ใบนับ A4

## เริ่มใช้งาน

```bash
cd my-app
npm install
npm run dev
```

เปิด `http://localhost:3000`

ครั้งแรกโปรเจกต์จะเริ่มใน **โหมดตัวอย่าง** โดยดึงภาพรวม Inventory จาก Google Sheet มาเป็นข้อมูลตั้งต้น และเก็บการบันทึกไว้ใน `.data/demo-store.json` บนเครื่องนี้ — ยังไม่เขียนลงชีตจริง

## เชื่อมกับ Google Sheet จริง

อ่านวิธีแบบละเอียดได้ที่ [`google-apps-script/README.md`](./google-apps-script/README.md)

สรุป:

1. วาง [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) ในชีต → Extensions → Apps Script
2. แก้ `SHARED_TOKEN` เป็นรหัสยาว ๆ
3. Deploy เป็น Web app: **Execute as: Me**, **Who has access: Anyone**
4. สร้าง `.env.local` จาก `.env.example`

```env
GOOGLE_APPS_SCRIPT_URL="https://script.google.com/macros/s/.../exec"
GOOGLE_APPS_SCRIPT_TOKEN="รหัสเดียวกับ SHARED_TOKEN"
```

5. รีสตาร์ท `npm run dev` — มุมขวาบนจะแสดง **เชื่อมชีตแล้ว**

เมื่อเชื่อมแล้ว ระบบจะอ่านจากชีตและเขียนผ่าน Apps Script:

| การกระทำ | เขียนลง |
|---|---|
| รับเข้า | `Inventory`, `Input` |
| เบิก / ประกอบ | `Inventory`, `Output` |
| นับสต็อก | `PrintCheckSessions`, `PrintCheck` |
| เพิ่มรายการ | `Inventory` |

## โครงสร้างข้อมูล

- Inventory tab: `IDinv`, `Picture`, `รหัส+Code`, `รหัส`, `รหัส/Code`, `รายการ`, `จำนวนรับเข้า`, `หน่วยนับ`, `ราคาต่อหน่วย`, `จำนวนเบิกออก`, `จำนวนคงเหลือ`, `มูลค่ารวม`, `MAX`, `MIN`, `การดำเนินการ`, `หมายเหตุ`, `Bar_code`
- Output tab: `idOder`, `วันที่ผลิต`, `Code`, `Hose/M`, `จำนวนH`, `FITTING 1`, `จำนวนF1`, `FITTING 2`, `จำนวนF2`, `SleeveNo`, `จำนวนS`, `องศา`, `Picture`, `หมายเหตุ`, `W/O`, `แผนก`, `เบิกใช้งาน`, `วันที่`
- Apps Script จะเพิ่มคอลัมน์ `ผู้บันทึก` และ `createdAt` ใน `Output` ให้อัตโนมัติเมื่อยังไม่มี เพื่อเก็บผู้ทำรายการของแต่ละใบงาน

## หมายเหตุการใช้งาน

- ไม่มีระบบล็อกอิน — ชื่อผู้บันทึกถูกจำในเบราว์เซอร์และติดไปกับทุกรายการ
- ปุ่ม `/` โฟกัสช่องค้นหา, `Esc` ปิดแผง/หน้าต่าง
- ใบงานและใบนับสต็อกพิมพ์ผ่าน `window.print()` และมี CSS สำหรับ A4
- รูปงานถูกย่อในเบราว์เซอร์ก่อนส่ง; โหมดจริงจะอัปโหลดเข้า Google Drive
- ถ้า Apps Script ใช้งานไม่ได้ ระบบจะแสดงข้อมูลชีตแบบอ่านอย่างเดียวเพื่อป้องกันการเขียนผิดที่
- รีเซ็ตข้อมูลตัวอย่าง: หยุด dev server แล้วลบ `my-app/.data/demo-store.json`
- ตรวจสอบ production build ด้วย `npm run build` และ lint ด้วย `npm run lint`
