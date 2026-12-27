
import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { PAGE_TITLES, ROLE_LABELS, navItemsFor } from '../../config/navigation.js';
import { getStoredUser } from '../../services/api.js';
import { useSelectedChild } from '../../context/ChildContext.jsx';
import { useLiveEnabled } from '../../services/liveStatus.js';
import Avatar from './Avatar.jsx';
import ThemeButton from '../ui/ThemeButton.jsx';
import NotificationsMenu from './NotificationsMenu.jsx';
import styles from './Header.module.css';

export default function Header({ onOpenMenu }) {
  const { pathname } = useLocation();
  const { parent } = useSelectedChild();

  const live = useLiveEnabled(); // العنوان يتحدث عند وصول حالة البث
  const user = getStoredUser();
  const displayName = user?.name || parent?.name || 'ولي الأمر';
  const displayRole = ROLE_LABELS[user?.role] ?? 'ولي أمر';

  // الصفحات التفصيلية لها عنوان خاص، وإلا عنوان عنصر القائمة الحالي (حسب الدور)
  const detail = PAGE_TITLES.find(([prefix]) => pathname.startsWith(prefix));
  const current = detail
    ? { label: detail[1] }
    : navItemsFor(user?.role, undefined, { live }).find((i) => pathname === i.to || (!i.end && pathname.startsWith(`${i.to}/`)));

  return (
    <header className={styles.header}>
      <button
        type="button"
        className={styles.menuBtn}
        onClick={onOpenMenu}
        aria-label="فتح القائمة"
      >
        <Menu size={22} aria-hidden="true" />
      </button>

      <h1 className={styles.title}>{current?.label ?? 'الرئيسية'}</h1>

      <div className={styles.actions}>
        <ThemeButton className={styles.themeBtn} />
        <NotificationsMenu />
        <Link
          to="/dashboard/account"
          className={styles.account}
          aria-label="حسابي"
          title="حسابي"
        >
          <Avatar name={displayName} size={38} />

          <span className={styles.accountText}>
            <strong>{displayName}</strong>
            <small>{displayRole}</small>
          </span>
        </Link>
      </div>
    </header>
  );
}
