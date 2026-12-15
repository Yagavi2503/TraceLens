'use strict';

// One explicit baseline per browser origin. No source log is stored.
async function baselineStore(operation, value) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('tracelens-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('reports');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('reports', operation === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('reports');
      const request = operation === 'put' ? store.put(value, 'baseline') :
        operation === 'delete' ? store.delete('baseline') : store.get('baseline');
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
