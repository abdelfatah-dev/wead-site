import { useSyncExternalStore } from 'react';
import { getSnapshot, subscribe } from './pwa.js';

export const usePwa = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
