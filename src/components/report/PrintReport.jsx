import { useEffect } from 'react';
import s from './report.module.css';

// نسخة الطباعة (A4، RTL): تظهر وحدها أثناء الطباعة، والجداول لا تقطع الصف بين الصفحات ويتكرر رأسها.
export default function PrintReport({ model, onDone }) {
  useEffect(() => {
    document.body.classList.add('waed-printing');
    const finish = () => { document.body.classList.remove('waed-printing'); onDone(); };
    window.addEventListener('afterprint', finish, { once: true });
    const timer = setTimeout(() => window.print(), 300);
    return () => { clearTimeout(timer); window.removeEventListener('afterprint', finish); document.body.classList.remove('waed-printing'); };
  }, [onDone]);
  return (
    <div className={`waed-print-root ${s.print}`} dir="rtl">
      <header className={s.printHead}>
        <h1>{model.title}</h1>
        <p>{model.subtitle}</p>
      </header>
      <dl className={s.printInfo}>{model.info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className={s.printStats}>{model.stats.map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
      {model.tables.map((table) => (
        <section key={table.title} className={s.printSection}>
          <h2>{table.title}</h2>
          {table.rows.length ? (
            <table>
              <thead><tr>{table.columns.map(([h, w]) => <th key={h} style={{ width: `${w * 100}%` }}>{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
            </table>
          ) : <p>{table.empty}</p>}
        </section>
      ))}
      <footer className={s.printFoot}>{model.footer}</footer>
    </div>
  );
}
