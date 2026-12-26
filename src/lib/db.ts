import 'server-only';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export function db(): Firestore {
  if (!getApps().length) {
    if (process.env.FIRESTORE_EMULATOR_HOST) {
      initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-li-xi' });
    } else {
      const json = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (!json) throw new Error('Thiếu FIREBASE_SERVICE_ACCOUNT. Xem README.md');
      initializeApp({ credential: cert(JSON.parse(json)) });
    }
  }
  return getFirestore();
}
