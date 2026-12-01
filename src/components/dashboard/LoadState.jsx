import { RefreshCw, WifiOff } from 'lucide-react';
import Card from './Card.jsx';
import EmptyState from './EmptyState.jsx';
import styles from './LoadState.module.css';

// حالة التحميل أو الخطأ لصفحات ولي الأمر، مع زر إعادة المحاولة
export default function LoadState({ title, loading, error, onRetry }) {
  if (loading) {
    return <Card title={title}><EmptyState>جاري تحميل بيانات الأبناء...</EmptyState></Card>;
  }
  return (
    <Card title={title}>
      <div className={styles.wrap} role="alert">
        <EmptyState icon={WifiOff}>{error}</EmptyState>
        {onRetry && (
          <button type="button" className={styles.retry} onClick={onRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            إعادة المحاولة
          </button>
        )}
      </div>
    </Card>
  );
}
