// الصقي هذا الكود في Google Sheet: Extensions (الإضافات) ← Apps Script
const HEADERS = ['التاريخ','رقم الطلب','الاسم','الهاتف','المحافظة','المنطقة','العنوان','المنتجات','المجموع','الخصم','الشحن','الإجمالي','طريقة الدفع','ملاحظات','الحالة'];

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  sh.appendRow([
    Utilities.formatDate(new Date(d.created_at), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'),
    d.order_number, d.name, "'" + d.phone, d.governorate, d.area, d.address, d.items,
    d.subtotal, d.discount, d.shipping, d.total, d.payment, d.notes, d.status
  ]);
  return ContentService.createTextOutput('ok');
}
