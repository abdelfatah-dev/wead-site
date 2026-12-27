import { Moon, Sun } from 'lucide-react';
import { toggleTheme, useDark } from '../../utils/theme.js';

// زر الوضع الداكن/الفاتح: نفسه في الموقع والدخول ولوحة المتابعة
export default function ThemeButton({ className }) {
  const dark = useDark();
  const label = dark ? 'الوضع الفاتح' : 'الوضع الداكن';
  const Icon = dark ? Sun : Moon;
  return <button type="button" className={className} aria-label={label} title={label} onClick={toggleTheme}><Icon size={20} aria-hidden="true" /></button>;
}
