import { Children } from 'react';
import { Inbox } from 'lucide-react';
import Loader from '../ui/Loader.jsx';
import styles from './EmptyState.module.css';

export default function EmptyState({ icon: Icon = Inbox, children }) {
  // نفس المكان يُستخدم أثناء التحميل: تظهر علامة التحميل بدل أيقونة «لا يوجد»
  const text = Children.toArray(children).filter((x) => typeof x === 'string').join('');
  if (/^\s*(جاري|جارٍ|جار)\s/.test(text)) return <Loader text={text} />;
  return (
    <div className={styles.empty}>
      <Icon size={24} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
