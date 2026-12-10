export async function setAppBadge(count) {
  if (!('setAppBadge' in navigator)) return false;
  try {
    if (count > 0) await navigator.setAppBadge(count);
    else if ('clearAppBadge' in navigator) await navigator.clearAppBadge();
    else await navigator.setAppBadge(0);
    return true;
  } catch { return false; }
}

export async function clearAppBadge() {
  if (!('clearAppBadge' in navigator)) return false;
  try { await navigator.clearAppBadge(); return true; } catch { return false; }
}
