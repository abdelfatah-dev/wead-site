import { useCallback, useEffect, useState } from 'react';

const query = '(max-width: 860px)';
/*
 * شاشة الغرفة: على الموبايل تغطي الشاشة دائمًا، وعلى الكمبيوتر بزر ملء الشاشة.
 * Fullscreen API على المستند كله (لا على الغرفة) حتى تبقى الحوارات والتنبيهات ظاهرة؛
 * والمتصفحات التي لا تدعمه (آيفون) يكفيها أن الغرفة تغطي الصفحة.
 */
export function useRoomScreen(active) {
  const [mobile, setMobile] = useState(() => window.matchMedia(query).matches);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const onChange = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  // الخروج من الغرفة (مغادرة/انتهاء/انتقال) يعيد الشاشة لطبيعتها
  useEffect(() => {
    if (!active) return undefined;
    return () => { setFull(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, [active]);
  const cover = active && (full || mobile);
  useEffect(() => {
    if (!cover) return undefined;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, [cover]);
  const toggle = useCallback(async () => {
    if (full) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      setFull(false);
      return;
    }
    if (document.fullscreenEnabled) await document.documentElement.requestFullscreen().catch(() => {});
    setFull(true);
  }, [full]);
  // على الموبايل الغرفة تغطي الصفحة أصلًا؛ الزر مفيد فقط حيث يمكن إخفاء شريط المتصفح
  return { mobile, full, cover, toggle, canToggle: !mobile || Boolean(document.fullscreenEnabled) };
}
