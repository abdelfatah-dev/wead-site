export const SERVICES = [
  ['quran','المصحف الإلكتروني','صفحات مصحف المدينة الأصلية مع البحث والعلامات.'],['tafsir','تفسير القرآن','سبعة كتب، من التفسير الميسر حتى ابن كثير والقرطبي.'],['listen','الاستماع للقرآن','استماع مرن للآيات بصوت القارئ المختار.'],['qibla','اتجاه القبلة','حساب اتجاه القبلة محليًا من موقعك.'],['prayer','مواقيت الصلاة','مواقيت محسوبة محليًا مع الصلاة القادمة.'],['adhkar','الأذكار','أذكار مختارة موثقة مع عداد الجلسة.'],['hijri','التقويم الهجري','التاريخ الهجري والميلادي والتحويل بينهما.'],['khatma','خطة ختم القرآن','وزّع صفحات الختمة وتابع إنجازك محليًا.'],['tasbeeh','المسبحة الإلكترونية','عداد مريح وأهداف اختيارية وسجل محلي.'],
];
export const CITIES = [{name:'القاهرة',lat:30.0444,lng:31.2357,tz:'Africa/Cairo'},{name:'الإسكندرية',lat:31.2001,lng:29.9187,tz:'Africa/Cairo'},{name:'مكة المكرمة',lat:21.4225,lng:39.8262,tz:'Asia/Riyadh'},{name:'المدينة المنورة',lat:24.4672,lng:39.6111,tz:'Asia/Riyadh'},{name:'القدس',lat:31.7683,lng:35.2137,tz:'Asia/Jerusalem'}];
const rad=(x)=>x*Math.PI/180;
export function qiblaBearing(lat,lng){const kLat=rad(21.4225),d=rad(39.8262-lng),p=rad(lat);return(Math.atan2(Math.sin(d),Math.cos(p)*Math.tan(kLat)-Math.sin(p)*Math.cos(d))*180/Math.PI+360)%360;}
export function hijriText(date=new Date(),offset=0){const d=new Date(date);d.setDate(d.getDate()+offset);return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);}
export function khatmaPlan(days,start=1,sessions=1){const pages=Math.max(0,605-start),daily=Math.ceil(pages/days);return{daily,sessions:Array.from({length:sessions},(_,i)=>Math.floor(daily/sessions)+(i<daily%sessions?1:0)),end:604};}
export const ADHKAR=[
 {cat:'الصباح',text:'سُبْحَانَ اللهِ وَبِحَمْدِهِ',target:100,ref:'صحيح البخاري 6405، وصحيح مسلم 2691'},
 {cat:'الصباح',text:'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',target:1,ref:'سنن ابن ماجه 925'},
 {cat:'عام',text:'أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْهِ',target:100,ref:'صحيح البخاري 6307، وصحيح مسلم 2702'},
 {cat:'بعد الصلاة',text:'سُبْحَانَ اللهِ، وَالْحَمْدُ للهِ، وَاللهُ أَكْبَرُ',target:33,ref:'صحيح مسلم 597'},
];
export const read=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(`waed:guest:${key}`));return v??fallback}catch{return fallback}};
export const write=(key,value)=>localStorage.setItem(`waed:guest:${key}`,JSON.stringify(value));
