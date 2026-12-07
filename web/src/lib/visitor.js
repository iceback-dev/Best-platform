const KEY = 'iceback:visitor';

/** A random, non-identifying token so unique reach counts real browsers only. */
export function visitorId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = `v-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return 'anonymous';
  }
}
