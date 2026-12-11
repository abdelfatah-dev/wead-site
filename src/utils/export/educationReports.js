const issued = () => `مركز واعد — صدر في ${new Intl.DateTimeFormat('ar-EG', { dateStyle: 'long' }).format(new Date())}`;
const safeName = (value) => String(value || 'تقرير').replace(/[\\/:*?"<>|\s]+/g, '-');
const attendance = (value) => ({ present: 'حاضر', late: 'متأخر', absent: 'غائب', excused: 'غائب بعذر' }[value] || '—');

export function halaqaPdfModel(data) {
  const period = `${data.period.from} — ${data.period.to}`;
  return {
    title: `تقرير الحلقة: ${data.halaqa.name}`,
    subtitle: period,
    fileName: `تقرير-حلقة-${safeName(data.halaqa.name)}-${data.period.from}-${data.period.to}`,
    info: [['الحلقة', data.halaqa.name], ['الفترة', period], ['عدد الطلاب', String(data.students.length)], ['عدد الجلسات', String(data.sessionsCount.total)]],
    stats: [
      ['الحضور', data.summary.attendance.recorded ? `${data.summary.attendance.percent ?? 0}%` : '—'],
      ['الغياب', String(data.summary.attendance.absent || 0)],
      ['الحفظ الجديد', `${data.summary.memorization.ayahs || 0} آية`],
      ['المراجعة', `${data.summary.review.ayahs || 0} آية`],
      ['الجلسات المكتملة', String(data.sessionsCount.completed || 0)],
      ['الواجبات', data.homework.checked ? `${data.homework.completionPercent ?? 0}%` : '—'],
    ],
    tables: [{
      title: 'ملخص الطلاب',
      columns: [['الطالب', 0.28], ['الحضور', 0.16], ['الحفظ', 0.16], ['المراجعة', 0.16], ['التقييم', 0.12], ['الواجبات', 0.12]],
      rows: data.students.map((row) => [row.student.fullName, row.summary.attendance.recorded ? `${row.summary.attendance.percent ?? 0}%` : '—', `${row.summary.memorization.ayahs || 0} آية`, `${row.summary.review.ayahs || 0} آية`, row.summary.averageGrade == null ? '—' : String(row.summary.averageGrade), row.homework.checked ? `${row.homework.completionPercent ?? 0}%` : '—']),
      empty: 'لا يوجد طلاب في الفترة.',
    }],
    footer: issued(),
  };
}

export function sessionPdfModel(data) {
  const { session, students } = data;
  return {
    title: `تقرير جلسة: ${session.halaqa.name}`,
    subtitle: session.day,
    fileName: `تقرير-جلسة-${safeName(session.halaqa.name)}-${session.day}`,
    info: [['الحلقة', session.halaqa.name], ['التاريخ', session.day], ['الموضوع', session.generalTopic || '—'], ['الحالة', session.status === 'completed' ? 'مكتملة' : 'جارية']],
    stats: [['الطلاب', String(session.rosterSize)], ['الحضور المسجل', String(session.counts.recorded)], ['حاضر', String((session.counts.present || 0) + (session.counts.late || 0))], ['غائب', String((session.counts.absent || 0) + (session.counts.excused || 0))]],
    tables: [{
      title: 'متابعة الطلاب',
      columns: [['الطالب', 0.25], ['الحضور', 0.15], ['الحفظ', 0.22], ['المراجعة', 0.22], ['التقييم', 0.16]],
      rows: students.map((row) => [row.student.fullName, attendance(row.record?.attendance), row.record?.memorization?.text || '—', row.record?.review?.text || '—', row.record?.overallGrade || '—']),
      empty: 'لا توجد متابعة مسجلة.',
    }],
    footer: issued(),
  };
}
