// الواجب العملي: منفصل عن المطلوب من الحفظ والمراجعة، وممكن يبقى أكتر من واحد للطالب
export const MAX_PRACTICAL = 8;

export const newPracticalItem = (dueDay) => ({
  key: `hw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, description: '', dueDay, points: 0,
});

// من واجبات الطالب المسجلة في الجلسة. key = null لواجب اتسجل قبل دعم أكتر من واجب
export const practicalItems = (homework) => homework.filter((item) => item.type === 'other' && item.status === 'pending')
  .map((item) => ({ key: item.key ?? null, description: item.description || '', dueDay: item.dueDay, points: item.points || 0 }))
  // الـkey بيبدأ بوقت الإضافة: نفس ترتيب كتابة المعلم
  .sort((a, b) => (a.key || '').localeCompare(b.key || '', 'en'));

// الواجبات المشتركة للحلقة كلها، من صفوف الطلاب
export const sharedPractical = (rows) => [...new Map(rows.flatMap((row) => practicalItems(row.assignedHomework.filter((item) => item.shared)))
  .map((item) => [item.key, item])).values()];

// يرجع القائمة جاهزة للإرسال أو يرمي رسالة واضحة
export function checkedPractical(items) {
  if (items.some((item) => !item.description.trim())) throw new Error('اكتب نص الواجب العملي أو احذفه.');
  return items.map((item) => ({ ...item, description: item.description.trim() }));
}
