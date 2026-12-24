// ما اختار المعلم إرساله لولي الأمر من تقييم اليوم: ملاحظة السلوك و/أو التقرير الكامل من 50
export default function SharedFromTeacher({ shared, className }) {
  if (!shared?.behavior && !shared?.report) return null;
  return (
    <div className={className} style={{ display: 'grid', gap: 6, marginTop: 8 }}>
      {shared.report && (
        <div>
          <strong>تقييم اليوم: {shared.report.total} من {shared.report.max}</strong>
          <ul style={{ margin: '4px 0 0', paddingInlineStart: 18, display: 'grid', gap: 2 }}>
            {shared.report.items.map((item) => (
              <li key={item.key}>{item.label}: {item.points ?? '—'} من {item.max}</li>
            ))}
          </ul>
        </div>
      )}
      {shared.behavior && <p style={{ margin: 0 }}><strong>ملاحظة عن السلوك: </strong>{shared.behavior.note}</p>}
    </div>
  );
}
