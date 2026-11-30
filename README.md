# SCI108 LIMS – คู่มือติดตั้ง

## 1) Backend (Apps Script)
1. เปิด Google Sheet ฐานข้อมูล > ส่วนขยาย > Apps Script แล้ววางไฟล์ `apps-script/Code.gs`
2. Project Settings > Script properties เพิ่ม 3 ค่า (ค่าลับ ไม่อยู่ในโค้ดและไม่อยู่บน GitHub)
   - `SS_ID` = ID ของ Google Sheet
   - `FOLDER_ID` = ID โฟลเดอร์ไดรฟ์
   - `TOKEN_SECRET` = ข้อความสุ่มยาว 32 ตัวอักษรขึ้นไป
3. Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone > อนุญาตสิทธิ์ Sheets และ Drive
4. คัดลอก URL (ลงท้าย /exec)

## 2) Frontend (GitHub Pages)
1. แก้ `config.js` ใส่ URL ข้างต้นที่ `API_URL`
2. อัปโหลดโฟลเดอร์ (index.html, config.js, assets/) ขึ้น GitHub > Settings > Pages
3. เมนูใช้ hash เช่น `/#/login`, `/#/inventory`, `/#/transaction`, `/#/broken`, `/#/oven`, `/#/schedules`

## โครงสร้างแผ่นงาน (แถวที่ 1 เป็นหัวตาราง)
admin: A user, B password, C ตำแหน่ง (admin/Lab Boy/Teacher), D ชื่อ-สกุลที่แสดง (เพิ่มใหม่), G ห้อง, H ประเภท, I หน่วย
inventory A–G | transaction A–W | broken A–K (+L วันที่แจ้ง, M ลำดับ inventory) | oven A–L (+M วันที่บันทึก) | schedules A–L | dataroom A–F
