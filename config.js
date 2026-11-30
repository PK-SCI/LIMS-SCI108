/* =====================================================================
   SCI108 — ค่าตั้งต้นของระบบ
   ---------------------------------------------------------------------
   ★ สิ่งเดียวที่ต้องแก้ก่อน deploy ขึ้น GitHub Pages
     เอา URL ของ Apps Script Web App (ลงท้ายด้วย /exec) มาใส่ใน API_URL
     ตัวอย่าง: 'https://script.google.com/macros/s/AKfycb.../exec'

   หมายเหตุความปลอดภัย
   - ไม่มี ID ของ Google Sheet / Drive อยู่ในไฟล์นี้ (เก็บใน Script Properties)
   - ถ้า API_URL ว่าง ระบบจะทำงานใน "โหมดสาธิต" (ข้อมูลตัวอย่างในเบราว์เซอร์)
   ===================================================================== */
window.SCI108_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbwp5RhTVCjk-ZII2S7vt_m8byBbpE36cfH_zGSsOwMJYVJH24m3pdb-6_3RKOKJ2MY/exec',
  SCHOOL: 'โรงเรียนภูเขียว สพม.ชัยภูมิ',
  UNIT: 'ศูนย์พัฒนาวิทยาศาสตร์ และเทคโนโลยี (เคมี)',
  SYSTEM: 'ระบบบริหารห้องปฏิบัติการเคมี (กลาง) SCI108',
  LOGO_MAIN: 'https://lh3.googleusercontent.com/d/1MPYjQEq0OZdhgne1j5JVvFe8M6g8nRWt',
  LOGO_ALT: 'https://lh3.googleusercontent.com/d/1rZ370kfSsf2nQhoAFrufKPPzqh-qZhji',
  OWNER_LINK: 'https://www.instagram.com/big_chissanucha_pk?igsh=MWNvZGJydTk1cGJh',
  OWNER_NAME: 'Mr.Chissanucha F',
  VERSION: '1.0.0'
};
