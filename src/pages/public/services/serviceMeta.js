import { BookHeart, BookOpen, CalendarDays, CircleDotDashed, Clock, Compass, Headphones, ScrollText, Target } from 'lucide-react';
import { SERVICES } from './serviceData.js';

// أيقونة ثابتة لكل خدمة — نفسها في البطاقات والتنقل ورأس الخدمة
export const ICON = { quran: BookOpen, tafsir: ScrollText, listen: Headphones, qibla: Compass, prayer: Clock, adhkar: BookHeart, hijri: CalendarDays, khatma: Target, tasbeeh: CircleDotDashed };
export const META = Object.fromEntries(SERVICES.map((x) => [x[0], x]));
