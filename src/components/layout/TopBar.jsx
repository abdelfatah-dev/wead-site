import ThemeButton from '../ui/ThemeButton.jsx';
import s from './TopBar.module.css';

export default function TopBar() {
  return (
    <div className={s.bar}>
      <p>بوابة مركز واعد للتعليم القرآني والتربوي</p>
      <ThemeButton className={s.theme} />
    </div>
  );
}
