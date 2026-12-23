import { NavLink, useNavigate } from "react-router-dom";
import { ChevronsLeft, ChevronsRight, LogOut, X } from "lucide-react";
import { navItemsFor } from "../../config/navigation.js";
import styles from "./Sidebar.module.css";
import { getUserRole, logout } from "../../services/api.js";
import { useChat } from "../../context/ChatContext.jsx";
import { InstallAppButton } from "../pwa/PwaUi.jsx";
import { useLiveEnabled } from '../../services/liveStatus.js';

export default function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}) {
  const live = useLiveEnabled();
  const navigate = useNavigate();
  const { unread: chatUnread } = useChat();
  // الدور من حساب المستخدم المسجّل، والصلاحيات الفعلية بيتحقق منها الـbackend
  const role = getUserRole();
  const brandSubtitle = { admin: "إدارة المركز", teacher: "بوابة المعلم", supervisor: "بوابة المشرف" }[role] ?? "بوابة وليّ الأمر";
  const CollapseIcon = collapsed ? ChevronsLeft : ChevronsRight;

  const classes = [
    styles.sidebar,
    collapsed && styles.collapsed,
    mobileOpen && styles.open,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className={classes} aria-label="القائمة الرئيسية">
      <div className={styles.brand}>
        {/* TODO: استبدال النص بالشعار الحقيقي بعد الاتفاق على نسخته للخلفية الداكنة */}
        <div className={styles.brandText}>
          <strong>مركز واعد</strong>
          <small>{brandSubtitle}</small>
        </div>

        <button
          type="button"
          className={`${styles.iconBtn} ${styles.desktopOnly}`}
          onClick={onToggleCollapse}
          aria-label={collapsed ? "توسيع القائمة" : "طي القائمة"}
          aria-expanded={!collapsed}
        >
          <CollapseIcon size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.mobileOnly}`}
          onClick={onCloseMobile}
          aria-label="إغلاق القائمة"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="التنقل">
        <ul className={styles.list}>
          {navItemsFor(role, undefined, { live }).map(
            ({ key, label, to, icon: Icon, end, badge }) => (
              <li key={key}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onCloseMobile}
                  data-tooltip={label}
                  aria-label={collapsed ? label : undefined}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `${styles.link} ${isActive ? styles.active : ""}`
                  }
                >
                  <Icon size={20} className={styles.icon} aria-hidden="true" />
                  <span className={styles.label}>{label}</span>
                  {badge === "chat" && chatUnread > 0 && (
                    <span className={styles.badge} aria-label={`${chatUnread} رسالة غير مقروءة`}>{chatUnread > 99 ? "99+" : chatUnread}</span>
                  )}
                </NavLink>
              </li>
            ),
          )}
        </ul>
      </nav>

      <div className={styles.footer}>
        {!collapsed && <InstallAppButton />}
        <button
          type="button"
          className={`${styles.link} ${styles.logout}`}
          data-tooltip="تسجيل الخروج"
          aria-label={collapsed ? "تسجيل الخروج" : undefined}
          onClick={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
        >
          <LogOut size={20} className={styles.icon} aria-hidden="true" />
          <span className={styles.label}>تسجيل الخروج</span>
        </button>
      </div>
    </aside>
  );
}
