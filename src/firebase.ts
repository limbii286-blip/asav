import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

const firebaseConfig = {
  projectId: 'asav-operasyon-54',
  appId: '1:953462388260:web:410afac75deeb41a644ab1',
  storageBucket: 'asav-operasyon-54.firebasestorage.app',
  apiKey: 'AIzaSyDb93TDPcnY4Gkg8o5KBP-nrG9ZAqy2EUY',
  authDomain: 'asav-operasyon-54.firebaseapp.com',
  messagingSenderId: '953462388260',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});
export const ADMIN_EMAIL = 'admin@asav-operasyon.internal';
export const ADMIN_UID = 'NVA8YY6drJhcOi5aO7QoRYkMKIn1';
