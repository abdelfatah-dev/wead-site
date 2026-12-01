import { useMemo } from "react";
import { BadgeCheck, Users } from "lucide-react";
import { useSelectedChild } from "../../context/ChildContext.jsx";
import Card from "../../components/dashboard/Card.jsx";
import EmptyState from "../../components/dashboard/EmptyState.jsx";
import LoadState from "../../components/dashboard/LoadState.jsx";
import ChildCard from "../../components/dashboard/children/ChildCard.jsx";
import s from "../../components/dashboard/children/children.module.css";

export default function ChildrenPage() {
  const { kids, loading, error, reload } = useSelectedChild();

  const overviews = useMemo(
    () =>
      kids.map((k) => ({
        child: k,
        ...(k.overview ?? {}),
      })),
    [kids],
  );
  const activeCount = overviews.filter(
    (o) => o.payments?.status === "active",
  ).length;

  if (loading || error) {
    return <LoadState title="أبنائي" loading={loading} error={error} onRetry={reload} />;
  }

  return (
    <div className={s.page}>
      <header className={s.pageHead}>
        <div>
          <h2 className={s.pageTitle}>أبنائي</h2>
          <p className={s.pageSub}>تابع أبناءك ومستوى تقدمهم داخل مركز واعد</p>
        </div>

        <div className={s.summary}>
          <div className={s.summaryItem}>
            <span className={s.summaryIcon}>
              <Users size={20} aria-hidden="true" />
            </span>
            <span>
              <small>إجمالي الأبناء</small>
              <strong>{overviews.length}</strong>
            </span>
          </div>
          <div className={s.summaryItem}>
            <span className={s.summaryIcon}>
              <BadgeCheck size={20} aria-hidden="true" />
            </span>
            <span>
              <small>اشتراكات نشطة</small>
              <strong>{activeCount}</strong>
            </span>
          </div>
        </div>
      </header>

      {overviews.length === 0 ? (
        <Card>
          <EmptyState icon={Users}>
            لا يوجد أبناء مسجلون على هذا الحساب.
          </EmptyState>
        </Card>
      ) : (
        <div className={s.grid}>
          {overviews.map((o) => (
            <ChildCard key={o.child.id} overview={o} />
          ))}
        </div>
      )}
    </div>
  );
}
