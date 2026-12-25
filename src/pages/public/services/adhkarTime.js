// الذكر المناسب لساعة اليوم على جهاز الزائر
export const suggestedGroup = (hour) => (hour >= 3 && hour < 12 ? 'morning' : hour >= 15 && hour < 21 ? 'evening' : hour >= 21 || hour < 3 ? 'sleep' : 'after-prayer');
