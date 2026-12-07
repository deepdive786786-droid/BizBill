import { openDB } from 'idb';
const database = openDB('bizbill-local', 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('sales')) db.createObjectStore('sales', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
  }
});
export async function all(store) { return (await database).getAll(store); }
export async function put(store, value) { return (await database).put(store, value); }
export async function remove(store, id) { return (await database).delete(store, id); }
export async function getSetting(key) { return (await database).get('settings', key); }
export async function setSetting(key, value) { return (await database).put('settings', { key, value }); }