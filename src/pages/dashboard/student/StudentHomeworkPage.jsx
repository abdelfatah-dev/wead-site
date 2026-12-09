import { getMyHomework } from '../../../services/api.js';
import { HomeworkPanel } from '../family/shared.jsx';
import s from '../family/family.module.css';

export default function StudentHomeworkPage() {
  return (
    <div className={s.page}>
      <div className={s.pageHead}><div><h2>واجباتي</h2><p>المطلوب منك، وما أنجزته سابقًا.</p></div></div>
      <HomeworkPanel load={getMyHomework} asStudent />
    </div>
  );
}
