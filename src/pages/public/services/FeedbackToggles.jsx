import { Vibrate, VibrateOff, Volume2, VolumeX } from 'lucide-react';
import { canVibrate } from './feedback.js';
import t from './tools/tools.module.css';

// مفتاحان مستقلان: الاهتزاز والصوت (لا يؤثر أحدهما في الآخر)
export default function FeedbackToggles({ prefs }) {
  const vibrates = canVibrate();
  return (
    <div className={t.feedbackBar} role="group" aria-label="ردود فعل العداد">
      <button
        type="button"
        className={t.feedbackToggle}
        aria-pressed={vibrates && prefs.haptics}
        disabled={!vibrates}
        title={vibrates ? undefined : 'الاهتزاز غير مدعوم في هذا المتصفح أو الجهاز'}
        onClick={() => prefs.setHaptics(!prefs.haptics)}
      >
        {vibrates && prefs.haptics ? <Vibrate size={17} aria-hidden="true" /> : <VibrateOff size={17} aria-hidden="true" />}
        الاهتزاز
        <span className={t.feedbackState}>{!vibrates ? 'غير مدعوم' : prefs.haptics ? 'يعمل' : 'متوقف'}</span>
      </button>
      <button type="button" className={t.feedbackToggle} aria-pressed={prefs.sound} onClick={() => prefs.setSound(!prefs.sound)}>
        {prefs.sound ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
        الصوت
        <span className={t.feedbackState}>{prefs.sound ? 'يعمل' : 'متوقف'}</span>
      </button>
    </div>
  );
}
