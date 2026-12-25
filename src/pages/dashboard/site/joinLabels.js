export const JOIN_STATUS = {
  new: ['جديد', 'warning'], contacted: ['تم التواصل', 'info'], under_review: ['قيد المراجعة', 'info'],
  accepted: ['مقبول', 'success'], rejected: ['مرفوض', 'danger'], archived: ['مؤرشف', 'neutral'],
};
export const dateTime = (value) => new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
