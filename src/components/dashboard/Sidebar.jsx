import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChevronsLeft, ChevronsRight, ListOrdered, LogOut, X } from "lucide-react";
import { navItemsFor, orderNavItems } from "../../config/navigation.js";
import logo from "../../assets/logo.png";
import logoWord from "../../assets/logo-word.png";
import styles from "./Sidebar.module.css";
import { getStoredUser, getUserRole, logout, saveNavOrder } from "../../services/api.js";
import { useDialogs } from "./DialogProvider.jsx";
import NavReorder from "./NavReorder.jsx";
import { useChat } from "../../context/ChatContext.jsx";
import { InstallAppButton } from "../pwa/PwaUi.jsx";
import { useLiveEnabled } from '../../services/liveStatus.js';

export default function Sidebar({
  collapsed: collapsedProp,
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
  const { toast } = useDialogs();
  const [draft, setDraft] = useState(null); // ترتيب تحت التعديل (null = الوضع العادي)
  const [saving, setSaving] = useState(false);
  const editing = Boolean(draft);
  const collapsed = collapsedProp && !editing;
  const defaults = navItemsFor(role, undefined, { live });
  const items = orderNavItems(defaults, draft || getStoredUser()?.navOrder);

  const saveOrder = async () => {
    setSaving(true);
    try {
      const keys = items.map((item) => item.key);
      const isDefault = keys.every((key, i) => key === defaults[i].key);
      await saveNavOrder(isDefault ? [] : keys);
      setDraft(null);
      toast("تم حفظ ترتيب القائمة");
    } catch (error) {
      toast(error.message || "تعذر حفظ الترتيب، حاول مرة أخرى", "error");
    } finally {
      setSaving(false);
    }
  };

  // اسم العنصر عند المرور أو التركيز والقائمة مطوية
  const [tip, setTip] = useState(null);
  const showTip = (event) => {
    const target = collapsed ? event.target.closest('[data-tooltip]') : null;
    const rect = target?.getBoundingClientRect();
    setTip(rect ? { label: target.dataset.tooltip, top: rect.top + rect.height / 2 } : null);
  };
  const hideTip = () => setTip(null);

  const CollapseIcon = collapsed ? ChevronsLeft : ChevronsRight;

  const classes = [
    styles.sidebar,
    collapsed && styles.collapsed,
    mobileOpen && styles.open,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className={classes} aria-label="القائمة الرئيسية" onMouseOver={showTip} onMouseLeave={hideTip} onFocus={showTip} onBlur={hideTip} onScrollCapture={hideTip} onClick={hideTip}>
      {collapsed && tip && <span className={styles.tip} style={{ top: tip.top }} aria-hidden="true">{tip.label}</span>}
      <div className={styles.brand}>
        <Link to="/" className={styles.home} aria-label="مركز واعد — الصفحة الرئيسية للموقع" title="الصفحة الرئيسية للموقع">
          {/* الموبايل: كلمة «واعد» بس عشان تتقري. الشاشة الكبيرة: الشعار كامل */}
          <span className={styles.logo}><img src={logo} alt="" className={styles.logoFull} /><img src={logoWord} alt="" className={styles.logoWord} /></span>
          <span className={styles.brandText}>
            <strong>مركز واعد</strong>
            <small>{brandSubtitle}</small>
          </span>
        </Link>

        <button
          type="button"
          className={`${styles.iconBtn} ${styles.desktopOnly}`}
          hidden={editing}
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

      {editing && <p className={styles.hint}>اسحب من علامة النقاط لتغيير المكان، ثم اضغط «حفظ».</p>}
      <nav aria-label="التنقل" className={styles.nav}>
        {editing ? <NavReorder items={items} onChange={(next) => setDraft(next.map((item) => item.key))} /> : <ul className={styles.list}>
          {items.map(
            ({ key, label, to, icon: Icon, end, badge }) => (
              <li key={key}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onCloseMobile}
                  data-tooltip={label}
                  aria-label={collapsed ? label : undefined}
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
        </ul>}
      </nav>

      {editing ? (
        <div className={`${styles.footer} ${styles.editBar}`}>
          <button type="button" className={styles.save} onClick={saveOrder} disabled={saving} aria-busy={saving}>{saving ? "جاري الحفظ..." : "حفظ"}</button>
          <button type="button" onClick={() => setDraft(null)} disabled={saving}>إلغاء</button>
          <button type="button" className={styles.reset} onClick={() => setDraft(defaults.map((item) => item.key))} disabled={saving}>الرجوع للترتيب الأساسي</button>
        </div>
      ) : <div className={styles.footer}>
        {!collapsed && <InstallAppButton />}
        <button
          type="button"
          className={styles.link}
          data-tooltip="تعديل الترتيب"
          aria-label={collapsed ? "تعديل الترتيب" : undefined}
          onClick={() => setDraft(items.map((item) => item.key))}
        >
          <ListOrdered size={20} className={styles.icon} aria-hidden="true" />
          <span className={styles.label}>تعديل الترتيب</span>
        </button>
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
      </div>}
    </aside>
  );
}
