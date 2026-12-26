// Sample data held in memory, with the same functions as store-firebase.js.
import source from './demo-trips.js';

const trips = structuredClone(source);
for (const t of trips) delete t.people;

const day = 864e5, now = Date.now();
let comments = [
  { id: 'c1', tripId: '2023-bodensee', group: 'bike', uid: 'other', name: 'Sample member', status: 'pending', createdAt: now - day,
    text: 'This is a sample comment, so you can try approving or declining one.' },
];
const m = (uid, group, name, status, experience, message, tripId, ago, reply = '') =>
  ({ id: `${uid}_${group}`, uid, group, name, email: `${uid}@example.com`, emailVerified: uid !== 'paul', status, experience, message, tripId, reply, requestedAt: now - ago * day });
let photos = [], parts = [];
let admins = [{ id: 'admin', name: 'Sample admin', email: 'admin@example.com' }];
let memberships = [
  m('member', 'hike', 'Sample member', 'approved', 'Regular', '', '', 400),
  m('member', 'bike', 'Sample member', 'approved', 'Regular', '', '', 400),
  m('other', 'hike', 'Sample hiker', 'pending', 'Regular', 'This is a sample request. Is there still a place on the Mont Blanc trip?', '2027-mont-blanc', 2),
  m('paul', 'bike', 'Sample cyclist', 'pending', 'Beginner', 'This is a sample request. Which ride would suit a beginner?', '', 1),
];
const personas = {
  visitor: null,
  newcomer: { uid: 'newcomer', name: 'Sample newcomer', email: 'newcomer@example.com', admin: false },
  member: { uid: 'member', name: 'Sample member', email: 'member@example.com', admin: false },
  admin: { uid: 'admin', name: 'Sample admin', email: 'admin@example.com', admin: true },
};

export function createStore() {
  let cb = () => {}, who = 'visitor', n = 0;
  const copy = async list => structuredClone(list);
  const become = async p => { who = p; await cb(current()); };
  const current = () => personas[who] && { ...personas[who], admin: admins.some(a => a.id === who) };
  return {
    demo: true,
    get persona() { return who; },
    become,
    watchUser(f) { cb = f; f(current()); },
    signInGoogle: () => become('newcomer'),
    signIn: () => become('newcomer'), signUp: () => become('newcomer'), resetPassword: async () => {},
    signOut: () => become('visitor'),
    trips: () => copy(trips),
    comments: (id, uid) => copy(comments.filter(x => x.tripId === id && (x.status === 'approved' || x.uid === uid)).map(({ name, ...c }) => c)),
    async addComment(x) { comments.push({ ...x, id: `n${++n}`, status: 'pending', createdAt: Date.now() }); },
    async deleteComment(id) { comments = comments.filter(x => x.id !== id); },
    myMemberships: uid => copy(memberships.filter(x => x.uid === uid)),
    async requestMembership(groups, d) {
      const u = personas[who];
      for (const group of groups) memberships.push({ ...d, group, id: `${u.uid}_${group}`, uid: u.uid, email: u.email, emailVerified: true, status: 'pending', reply: '', requestedAt: Date.now() });
    },
    async deleteMembership(id) { memberships = memberships.filter(x => x.id !== id); },
    allMemberships: () => copy(memberships),
    pendingComments: () => copy(comments.filter(x => x.status === 'pending')),
    async setMembership(id, status, reply) { Object.assign(memberships.find(x => x.id === id), { status, reply }); },
    async setComment(id, status) { comments.find(x => x.id === id).status = status; },
    commentNames: async () => Object.fromEntries(comments.map(c => [c.id, c.name])),
    pendingParts: () => copy(parts.filter(p => p.status === 'pending')),
    parts: (id, uid) => copy({ going: parts.filter(p => p.tripId === id && p.status === 'approved'), own: parts.find(p => p.tripId === id && p.uid === uid) }),
    async askTrip(p) { parts.push({ ...p, id: `${p.tripId}_${p.uid}`, status: 'pending', requestedAt: Date.now() }); },
    async setPart(id, status) { parts.find(p => p.id === id).status = status; },
    async deletePart(id) { parts = parts.filter(p => p.id !== id); },
    admins: () => copy(admins),
    async addAdmin(uid, d) { admins.push({ ...d, id: uid }); },
    async removeAdmin(uid) { admins = admins.filter(a => a.id !== uid); },
    photos: async (id, inside) => copy(photos.filter(p => p.tripId === id && (inside || p.public))),
    photoFile: async id => photos.find(p => p.id === id)?.data || '',
    async addPhoto(p) { photos.push({ ...p, id: `n${++n}`, createdAt: Date.now() + n }); },
    async addVideo(p, f) { f?.(1); await this.addPhoto(p); },
    videoFile: async id => new Blob([photos.find(p => p.id === id).data], { type: 'video/mp4' }),
    async setPhotoPublic(id, on) { photos.find(p => p.id === id).public = on; },
    async deletePhoto(id) { photos = photos.filter(p => p.id !== id); },
    async saveTrip(id, trip) {
      const key = id || `t${++n}`;
      const old = trips.find(x => x.id === key);
      old ? Object.assign(old, trip) : trips.push({ ...trip, id: key });
    },
    async importTrips(list) { for (const { people, ...t } of list) trips.push(t); },
    async deleteTrip(id) { trips.splice(trips.findIndex(x => x.id === id), 1); comments = comments.filter(x => x.tripId !== id); photos = photos.filter(p => p.tripId !== id); parts = parts.filter(p => p.tripId !== id); },
  };
}
