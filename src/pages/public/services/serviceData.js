// [المفتاح، الاسم، الوصف، الاسم المختصر]
export const SERVICES = [
  ['quran', 'المصحف الإلكتروني', 'صفحات مصحف المدينة الأصلية مع التلاوة والعلامات.', 'المصحف'],
  ['tafsir', 'تفسير القرآن', 'سبعة كتب، من التفسير الميسر حتى ابن كثير والقرطبي.', 'التفسير'],
  ['search', 'البحث في القرآن', 'اكتب كلمة أو جزءًا من آية، وافتحها في المصحف أو التفسير.', 'بحث القرآن'],
  ['listen', 'الاستماع للقرآن', 'عشرات القراء والروايات، مع تتبع الآية.', 'الاستماع'],
  ['quiz', 'اختبر حفظك', 'أسئلة على الجزء أو السورة التي تحفظها، وتسميع ذاتي.', 'اختبر حفظك'],
  ['qibla', 'اتجاه القبلة', 'بوصلة وزاوية القبلة من موقعك أو مدينتك.', 'القبلة'],
  ['prayer', 'مواقيت الصلاة', 'كل محافظات مصر ومدن عربية، مع قيام الليل والجدول الشهري.', 'المواقيت'],
  ['adhkar', 'الأذكار والأدعية', 'أكثر من ٣٠٠ ذكر ودعاء بمصادرها، مع عداد يومي.', 'الأذكار'],
  ['hijri', 'التقويم الهجري', 'التاريخان معًا، ومناسبات العام، والتحويل بينهما.', 'التقويم'],
  ['khatma', 'خطة ختم القرآن', 'ورد يومي مربوط بالمصحف، وموعد متوقع للختمة.', 'الختمة'],
  ['tasbeeh', 'المسبحة الإلكترونية', 'عداد مريح بأهداف وسجل يومي.', 'المسبحة'],
  ['zakat', 'حاسبة الزكاة', 'زكاة المال والذهب والفضة والتجارة.', 'الزكاة'],
];
export { CITIES } from './places.js';
const rad=(x)=>x*Math.PI/180;
export function qiblaBearing(lat,lng){const kLat=rad(21.4225),d=rad(39.8262-lng),p=rad(lat);return(Math.atan2(Math.sin(d),Math.cos(p)*Math.tan(kLat)-Math.sin(p)*Math.cos(d))*180/Math.PI+360)%360;}
export function hijriText(date=new Date(),offset=0){const d=new Date(date);d.setDate(d.getDate()+offset);return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);}
export function khatmaPlan(days,start=1,sessions=1){const pages=Math.max(0,605-start),daily=Math.ceil(pages/days);return{daily,sessions:Array.from({length:sessions},(_,i)=>Math.floor(daily/sessions)+(i<daily%sessions?1:0)),end:604};}
export { read, write } from './storage.js';
