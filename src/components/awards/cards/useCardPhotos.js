import { useEffect, useState } from 'react';
import { studentPhotoDataUrl } from './render.js';

// صور الطلاب للكارت: [[id, photoVersion]] → { id: dataUrl } (null لحد ما تخلص)
export function useCardPhotos(targets) {
  const key = targets.map(([id, v]) => `${id}:${v || ''}`).join(',');
  const [state, setState] = useState({ key: '', photos: {} });
  useEffect(() => {
    let active = true;
    const list = key ? key.split(',').map((x) => x.split(':')) : [];
    Promise.all(list.map(async ([id, v]) => [id, await studentPhotoDataUrl(id, v || null)]))
      .then((pairs) => { if (active) setState({ key, photos: Object.fromEntries(pairs) }); });
    return () => { active = false; };
  }, [key]);
  return state.key === key ? state.photos : (key ? null : {});
}
