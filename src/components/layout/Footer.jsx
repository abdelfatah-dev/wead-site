import styles from '../../pages/LoginPage.module.css';

// روابط سياسة الخصوصية والشروط تُضاف عند وجود صفحات فعلية لها (لا روابط ميتة)
export default function Footer() {
  return (
    <footer className={styles.footer}>
      <span>جميع الحقوق محفوظة لمركز واعد © 2026</span>
    </footer>
  );
}
