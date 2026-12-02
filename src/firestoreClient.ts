import { initializeFirestore } from 'firebase/firestore';
import { firebaseApp } from './firebase';

export const db = initializeFirestore(firebaseApp, {
  experimentalAutoDetectLongPolling: true,
});
