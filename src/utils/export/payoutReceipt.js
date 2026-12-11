export const payoutReceiptModel = (receipt) => ({
  title: 'سند صرف راتب',
  subtitle: `رقم السند ${receipt.receiptNo}`,
  fileName: `سند-صرف-${receipt.receiptNo}`,
  info: [
    ['المستفيد', receipt.beneficiary.name],
    ['الصفة', receipt.beneficiary.role === 'teacher' ? 'معلم' : 'مشرف'],
    ['الفترة', receipt.periodKey || '—'],
    ['تاريخ الصرف', receipt.day],
    ['طريقة الدفع', receipt.method || '—'],
    ['الخزينة', receipt.treasury || '—'],
    ['سجّلها', receipt.recordedBy || '—'],
  ],
  stats: [['المبلغ المصروف', `${receipt.amount} ج.م`]],
  tables: [],
  footer: `مركز واعد — صدر في ${new Intl.DateTimeFormat('ar-EG', { dateStyle: 'long' }).format(new Date())}`,
});
