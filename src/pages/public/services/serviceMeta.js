import { BookHeart, BookOpen, CalendarDays, CircleDotDashed, Clock, Coins, Compass, GraduationCap, Headphones, ScrollText, Search, Target } from 'lucide-react';
import { SERVICES } from './serviceData.js';

// أيقونة ثابتة لكل خدمة — نفسها في البطاقات والتنقل ورأس الخدمة
export const ICON = { quran: BookOpen, tafsir: ScrollText, listen: Headphones, qibla: Compass, prayer: Clock, adhkar: BookHeart, hijri: CalendarDays, khatma: Target, tasbeeh: CircleDotDashed, search: Search, quiz: GraduationCap, zakat: Coins };
export const META = Object.fromEntries(SERVICES.map((x) => [x[0], x]));
// الأكثر استخدامًا يوميًا: الشريط السريع في الرئيسية وشريط التنقل
export const TOP = ['quran', 'prayer', 'adhkar', 'tafsir', 'listen', 'khatma', 'quiz'];
