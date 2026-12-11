import { NavLink, Navigate, useParams } from 'react-router-dom';
import Card from '../../../components/dashboard/Card.jsx';
import { useLoader } from '../../../hooks/useLoader.js';
import { getFinanceSettings } from '../../../services/financeApi.js';
import { OverviewSection, ReportsSection } from './ReportSections.jsx';
import StudentsSection from './StudentsSection.jsx';
import { ExpensesSection, JournalSection, TreasurySection } from './LedgerSections.jsx';
import { SettingsSection, StaffSection } from './StaffSettingsSections.jsx';
import { Status } from './shared.jsx';
import s from './finance.module.css';

const SECTIONS = [
  ['', 'نظرة عامة', OverviewSection],
  ['students', 'أرصدة الطلاب', StudentsSection],
  ['payments', 'الدفعات', JournalSection],
  ['expenses', 'المصروفات', ExpensesSection],
  ['staff', 'مستحقات الطاقم', StaffSection],
  ['treasury', 'الخزينة', TreasurySection],
  ['reports', 'التقارير', ReportsSection],
  ['settings', 'الإعدادات', SettingsSection],
];

// الإدارة المالية — للإدارة ومن لديه صلاحية finance (الحماية الفعلية في الـbackend)
export default function FinancePage() {
  const { section = '' } = useParams();
  const settings = useLoader(() => getFinanceSettings(), []);
  const current = SECTIONS.find(([key]) => key === section);
  if (!current) return <Navigate to="/dashboard/finance" replace />;
  const Section = current[2];
  return (
    <div className={s.page}>
      <nav className={s.tabs} aria-label="أقسام الماليات">
        {SECTIONS.map(([key, label]) => (
          <NavLink key={key || 'home'} end to={key ? `/dashboard/finance/${key}` : '/dashboard/finance'} className={s.tab}>{label}</NavLink>
        ))}
      </nav>
      {settings.data
        ? <Section key={section} settings={settings.data} onSaved={settings.setData} />
        : <Card><Status loading={settings.loading} error={settings.error} onRetry={settings.reload} /></Card>}
    </div>
  );
}
