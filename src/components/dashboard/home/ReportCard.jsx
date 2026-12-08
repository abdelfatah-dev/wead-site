import { FileText } from 'lucide-react';
import Card from '../Card.jsx';
import EmptyState from '../EmptyState.jsx';
import ReportDetails from '../ReportDetails.jsx';

// آخر حصة مكتملة للابن بالبيانات التي سجلها المعلم فعلًا
export default function ReportCard({ report, className }) {
  return (
    <Card title="آخر متابعة من الحلقة" className={className}>
      {report ? (
        <ReportDetails report={report} />
      ) : (
        <EmptyState icon={FileText}>لم تُسجل متابعة لهذا الابن بعد.</EmptyState>
      )}
    </Card>
  );
}
