// تفضيلات الزائر على هذا الجهاز فقط
export const read=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(`waed:guest:${key}`));return v??fallback}catch{return fallback}};
export const write=(key,value)=>localStorage.setItem(`waed:guest:${key}`,JSON.stringify(value));
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
