/* Stand in for the Claude runtime (window.claude) so the prototype runs on its own.
   Data lives in this browser's localStorage; uploaded photos live in the browser cache. */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
(() => {
  const params = new URLSearchParams(location.search);
  const uid = params.get('u') === 'm' ? 'u_member' : params.get('u') === 'n' ? 'u_new' : 'u_owner';
  const owner = uid === 'u_owner';
  const KEY = 'mockdb';
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  const save = () => localStorage.setItem(KEY, JSON.stringify(store));
  const listeners = new Map();
  const parent = p => p.split('/').slice(0, -1).join('/');
  const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
  const freeze = o => { if (o && typeof o === 'object') { Object.freeze(o); for (const k in o) freeze(o[k]); } return o; };
  const snapDoc = path => { const d = store[path]; return {id: path.split('/').pop(), exists: !!d, data: () => d ? freeze(clone(d)) : undefined, metadata: {fromCache: false, hasPendingWrites: false}}; };
  const colSnap = col => { const docs = Object.keys(store).filter(p => parent(p) === col).sort().map(snapDoc); return {docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {fromCache: false, hasPendingWrites: false}}; };
  const notify = col => { const s = listeners.get(col); if (s) for (const fn of s) setTimeout(() => fn(colSnap(col)), 0); };
  const merge = (a, b) => { for (const k of Object.keys(b)) { const v = b[k]; if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], v); else a[k] = clone(v); } return a; };
  const canWrite = path => { if (owner) return true; const [col, id] = path.split('/'); if (col === 'desk') return false; return id === uid; };
  window.__writes = [];
  const docRef = path => ({
    id: path.split('/').pop(), path,
    get: async () => snapDoc(path),
    set: async data => { window.__writes.push(['set', path]); if (!canWrite(path)) throw {code: 'invalid_argument', message: 'denied'}; store[path] = clone(data); save(); notify(parent(path)); },
    update: async data => { window.__writes.push(['update', path]); if (!canWrite(path)) throw {code: 'invalid_argument', message: 'denied'}; if (!store[path]) throw {code: 'invalid_argument', message: 'missing'}; merge(store[path], data); save(); notify(parent(path)); },
    delete: async () => { delete store[path]; save(); notify(parent(path)); }
  });
  const colRef = col => ({path: col, doc: id => docRef(col + '/' + id), onSnapshot: next => { let s = listeners.get(col); if (!s) listeners.set(col, s = new Set()); s.add(next); setTimeout(() => next(colSnap(col)), 60); return () => s.delete(next); }});
  const db = {doc: docRef, collection: colRef};
  let n = 0;
  const assets = {upload: async blob => { const id = 'a' + Date.now().toString(36) + (n++) + 'qqqqqqqqqqqq'; try { const c = await caches.open('lightstack-blobs'); await c.put(new URL('_blob/' + id, location.href).href, new Response(blob, {headers: {'Content-Type': 'image/jpeg'}})); } catch (e) {} return {id, url: '/_blob/' + id, sizeBytes: blob.size, contentType: 'image/jpeg'}; }, delete: async () => ({deleted: true}), list: async () => ({assets: [], usage: {}})};
  const user = {me: async () => ({id: uid, name: owner ? 'Chris Christie' : uid === 'u_new' ? 'Alex Kim' : 'Sam Lee', avatarUrl: '', color: '#555', email: null, isOwner: owner, canEdit: owner}), can: async () => true, isOwner: async () => owner, id: async () => uid};
  const ui = {share: async ({change}) => { setTimeout(() => change({open: false}), 30); return {set: s => { window.__shareOpen = s.open; }}; }};
  window.claude = {use: async name => ({db, assets, user, ui})[name] || null};
})();
