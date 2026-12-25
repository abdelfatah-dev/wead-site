import { read, write } from './storage.js';

// الترتيب ثابت: رقم المدينة محفوظ على أجهزة المستخدمين، فأي إضافة تكون في آخر القائمة.
export const CITIES = [
  { name: 'القاهرة', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo' },
  { name: 'الإسكندرية', lat: 31.2001, lng: 29.9187, tz: 'Africa/Cairo' },
  { name: 'مكة المكرمة', lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh' },
  { name: 'المدينة المنورة', lat: 24.4672, lng: 39.6111, tz: 'Asia/Riyadh' },
  { name: 'القدس', lat: 31.7683, lng: 35.2137, tz: 'Asia/Jerusalem' },
  { name: 'الجيزة', lat: 30.0131, lng: 31.2089, tz: 'Africa/Cairo' },
  { name: 'القليوبية (بنها)', lat: 30.4660, lng: 31.1848, tz: 'Africa/Cairo' },
  { name: 'الدقهلية (المنصورة)', lat: 31.0409, lng: 31.3785, tz: 'Africa/Cairo' },
  { name: 'الشرقية (الزقازيق)', lat: 30.5877, lng: 31.5020, tz: 'Africa/Cairo' },
  { name: 'الغربية (طنطا)', lat: 30.7865, lng: 31.0004, tz: 'Africa/Cairo' },
  { name: 'المنوفية (شبين الكوم)', lat: 30.5545, lng: 31.0124, tz: 'Africa/Cairo' },
  { name: 'البحيرة (دمنهور)', lat: 31.0341, lng: 30.4682, tz: 'Africa/Cairo' },
  { name: 'كفر الشيخ', lat: 31.1107, lng: 30.9388, tz: 'Africa/Cairo' },
  { name: 'دمياط', lat: 31.4165, lng: 31.8133, tz: 'Africa/Cairo' },
  { name: 'بورسعيد', lat: 31.2653, lng: 32.3019, tz: 'Africa/Cairo' },
  { name: 'الإسماعيلية', lat: 30.5965, lng: 32.2715, tz: 'Africa/Cairo' },
  { name: 'السويس', lat: 29.9668, lng: 32.5498, tz: 'Africa/Cairo' },
  { name: 'شمال سيناء (العريش)', lat: 31.1313, lng: 33.7984, tz: 'Africa/Cairo' },
  { name: 'جنوب سيناء (الطور)', lat: 28.2417, lng: 33.6222, tz: 'Africa/Cairo' },
  { name: 'الفيوم', lat: 29.3084, lng: 30.8428, tz: 'Africa/Cairo' },
  { name: 'بني سويف', lat: 29.0661, lng: 31.0994, tz: 'Africa/Cairo' },
  { name: 'المنيا', lat: 28.1099, lng: 30.7503, tz: 'Africa/Cairo' },
  { name: 'أسيوط', lat: 27.1809, lng: 31.1837, tz: 'Africa/Cairo' },
  { name: 'سوهاج', lat: 26.5591, lng: 31.6957, tz: 'Africa/Cairo' },
  { name: 'قنا', lat: 26.1551, lng: 32.7160, tz: 'Africa/Cairo' },
  { name: 'الأقصر', lat: 25.6872, lng: 32.6396, tz: 'Africa/Cairo' },
  { name: 'أسوان', lat: 24.0889, lng: 32.8998, tz: 'Africa/Cairo' },
  { name: 'البحر الأحمر (الغردقة)', lat: 27.2579, lng: 33.8116, tz: 'Africa/Cairo' },
  { name: 'مطروح (مرسى مطروح)', lat: 31.3543, lng: 27.2373, tz: 'Africa/Cairo' },
  { name: 'الوادي الجديد (الخارجة)', lat: 25.4514, lng: 30.5464, tz: 'Africa/Cairo' },
  { name: 'الرياض', lat: 24.7136, lng: 46.6753, tz: 'Asia/Riyadh' },
  { name: 'جدة', lat: 21.4858, lng: 39.1925, tz: 'Asia/Riyadh' },
  { name: 'الدمام', lat: 26.4207, lng: 50.0888, tz: 'Asia/Riyadh' },
  { name: 'الكويت', lat: 29.3759, lng: 47.9774, tz: 'Asia/Kuwait' },
  { name: 'دبي', lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai' },
  { name: 'أبوظبي', lat: 24.4539, lng: 54.3773, tz: 'Asia/Dubai' },
  { name: 'الدوحة', lat: 25.2854, lng: 51.5310, tz: 'Asia/Qatar' },
  { name: 'المنامة', lat: 26.2285, lng: 50.5860, tz: 'Asia/Bahrain' },
  { name: 'مسقط', lat: 23.5880, lng: 58.3829, tz: 'Asia/Muscat' },
  { name: 'صنعاء', lat: 15.3694, lng: 44.1910, tz: 'Asia/Aden' },
  { name: 'عمّان', lat: 31.9454, lng: 35.9284, tz: 'Asia/Amman' },
  { name: 'غزة', lat: 31.5017, lng: 34.4668, tz: 'Asia/Gaza' },
  { name: 'بيروت', lat: 33.8938, lng: 35.5018, tz: 'Asia/Beirut' },
  { name: 'دمشق', lat: 33.5138, lng: 36.2765, tz: 'Asia/Damascus' },
  { name: 'بغداد', lat: 33.3152, lng: 44.3661, tz: 'Asia/Baghdad' },
  { name: 'الخرطوم', lat: 15.5007, lng: 32.5599, tz: 'Africa/Khartoum' },
  { name: 'طرابلس', lat: 32.8872, lng: 13.1913, tz: 'Africa/Tripoli' },
  { name: 'تونس', lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis' },
  { name: 'الجزائر', lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers' },
  { name: 'الرباط', lat: 34.0209, lng: -6.8416, tz: 'Africa/Casablanca' },
];
export const MY_PLACE = -1; // موقع الجهاز المحفوظ في prayer-place

// قائمة العرض: محافظات مصر ثم باقي المدن
const egypt = (c) => c.tz === 'Africa/Cairo';
export const CITY_GROUPS = [CITIES.map((c, i) => [c, i]).filter(([c]) => egypt(c)), CITIES.map((c, i) => [c, i]).filter(([c]) => !egypt(c))];

export const placeOf = (index) => (index === MY_PLACE && read('prayer-place', null)) || CITIES[index] || CITIES[0];
export const savePlace = (coords) => {
  const place = { name: 'موقعي الحالي', lat: Number(coords.latitude.toFixed(3)), lng: Number(coords.longitude.toFixed(3)), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
  write('prayer-place', place);
  return place;
};
// طريقة الحساب المعتمدة في بلد المكان
export const methodFor = (place) => (place.tz === 'Africa/Cairo' ? 'Egypt' : place.tz === 'Asia/Riyadh' ? 'Makkah' : 'MWL');
export const locate = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) { reject(new Error('unsupported')); return; }
  navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), reject, { timeout: 10000 });
});
