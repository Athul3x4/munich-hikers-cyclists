import * as fb from './vendor/firebase.js';

const rows = snap => snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
  .map(r => ({ ...r, createdAt: r.createdAt?.toMillis?.() ?? 0, requestedAt: r.requestedAt?.toMillis?.() ?? 0 }));

export function createStore(config) {
  const app = fb.initializeApp(config);
  const auth = fb.getAuth(app);
  const db = fb.initializeFirestore(app, {
    localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }),
  });
  const col = name => fb.collection(db, name);
  const ref = (name, id) => fb.doc(db, name, id);
  const find = async (name, ...conds) =>
    rows(await fb.getDocs(fb.query(col(name), ...conds.map(([k, v]) => fb.where(k, '==', v)))));
  let notify = () => {};

  async function describe(u) {
    if (!u) return null;
    let admin = false;
    try { admin = (await fb.getDoc(ref('admins', u.uid))).exists(); } catch { /* offline: treat as non-admin */ }
    return { uid: u.uid, name: u.displayName || u.email.split('@')[0], email: u.email, admin };
  }

  return {
    demo: false,
    watchUser(cb) {
      notify = async () => { const u = auth.currentUser; const d = await describe(u); if (u === auth.currentUser) cb(d); };
      fb.onAuthStateChanged(auth, notify);
    },
    signInGoogle: () => fb.signInWithPopup(auth, new fb.GoogleAuthProvider()),
    signIn: (email, password) => fb.signInWithEmailAndPassword(auth, email, password),
    async signUp(name, email, password) {
      const { user } = await fb.createUserWithEmailAndPassword(auth, email, password);
      await fb.updateProfile(user, { displayName: name });
      await fb.sendEmailVerification(user).catch(() => {});
      await notify();
    },
    resetPassword: email => fb.sendPasswordResetEmail(auth, email),
    signOut: () => fb.signOut(auth),

    trips: () => find('trips'),
    async comments(tripId, uid) {
      const [open, own] = await Promise.all([
        find('comments', ['tripId', tripId], ['status', 'approved']),
        uid ? find('comments', ['tripId', tripId], ['uid', uid]) : [],
      ]);
      return [...new Map([...open, ...own].map(c => [c.id, c])).values()];
    },
    addComment: c => fb.addDoc(col('comments'), { ...c, status: 'pending', createdAt: fb.serverTimestamp() }),
    deleteComment: id => fb.deleteDoc(ref('comments', id)),

    myMemberships: uid => find('memberships', ['uid', uid]),
    async requestMembership(groups, data) {
      const user = auth.currentUser;
      await user.reload();
      const { claims } = await user.getIdTokenResult(true);
      const batch = fb.writeBatch(db);
      for (const group of groups) {
        batch.set(ref('memberships', `${user.uid}_${group}`), {
          ...data, group, uid: user.uid, email: claims.email, emailVerified: claims.email_verified,
          status: 'pending', reply: '', requestedAt: fb.serverTimestamp(),
        });
      }
      await batch.commit();
    },
    deleteMembership: id => fb.deleteDoc(ref('memberships', id)),

    allMemberships: async () => rows(await fb.getDocs(col('memberships'))),
    pendingComments: () => find('comments', ['status', 'pending']),
    setMembership: (id, status, reply) => fb.updateDoc(ref('memberships', id), { status, reply }),
    setComment: (id, status) => fb.updateDoc(ref('comments', id), { status }),
    async people(id) {
      const d = await fb.getDoc(ref('tripPeople', id));
      return d.exists() ? d.data().names : '';
    },
    pendingParts: () => find('participations', ['status', 'pending']),
    async parts(tripId, uid) {
      const [ok, own] = await Promise.all([find('participations', ['tripId', tripId], ['status', 'approved']), find('participations', ['tripId', tripId], ['uid', uid])]);
      return { going: ok, own: own[0] };
    },
    askTrip: p => fb.setDoc(ref('participations', `${p.tripId}_${p.uid}`), { ...p, status: 'pending', requestedAt: fb.serverTimestamp() }),
    setPart: (id, status) => fb.updateDoc(ref('participations', id), { status }),
    deletePart: id => fb.deleteDoc(ref('participations', id)),
    admins: () => find('admins'),
    addAdmin: (uid, { name, email }) => fb.setDoc(ref('admins', uid), { name, email }),
    removeAdmin: uid => fb.deleteDoc(ref('admins', uid)),
    photos: tripId => find('photos', ['tripId', tripId]),
    async photoFile(id) { const d = await fb.getDoc(ref('photoFiles', id)); return d.exists() ? d.data().data : ''; },
    async addPhoto({ data, ...p }) {
      const batch = fb.writeBatch(db), id = fb.doc(col('photos')).id;
      batch.set(ref('photos', id), { ...p, createdAt: fb.serverTimestamp() });
      batch.set(ref('photoFiles', id), { uid: p.uid, data });
      await batch.commit();
    },
    async deletePhoto(id) {
      const batch = fb.writeBatch(db);
      batch.delete(ref('photos', id)); batch.delete(ref('photoFiles', id));
      await batch.commit();
    },
    // Names live in their own document, because trips are public and names are not.
    async saveTrip(id, trip, people) {
      const batch = fb.writeBatch(db), key = id || fb.doc(col('trips')).id;
      batch.set(ref('trips', key), trip);
      if (people !== undefined) batch.set(ref('tripPeople', key), { names: people });
      await batch.commit();
    },
    async importTrips(list) {
      for (let i = 0; i < list.length; i += 200) {
        const batch = fb.writeBatch(db);
        for (const { id, people, ...trip } of list.slice(i, i + 200)) {
          batch.set(ref('trips', id), trip);
          batch.set(ref('tripPeople', id), { names: people || '' });
        }
        await batch.commit();
      }
    },
    async deleteTrip(id) {
      const linked = await find('comments', ['tripId', id]);
      for (let i = 0; i < linked.length; i += 400) {
        const batch = fb.writeBatch(db);
        linked.slice(i, i + 400).forEach(c => batch.delete(ref('comments', c.id)));
        await batch.commit();
      }
      for (const p of await find('photos', ['tripId', id])) await this.deletePhoto(p.id);
      for (const p of await find('participations', ['tripId', id])) await this.deletePart(p.id);
      await fb.deleteDoc(ref('tripPeople', id));
      await fb.deleteDoc(ref('trips', id));
    },
  };
}
