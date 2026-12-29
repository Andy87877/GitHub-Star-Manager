/**
 * StorageService (SRP, DIP, LSP)
 * Encapsulates browser persistence with an in-memory read-through cache
 * so hot paths never stall on repeated synchronous localStorage reads.
 */

export class IStorageService {
  getItem(_key) {
    throw new Error('IStorageService.getItem() must be implemented.');
  }

  setItem(_key, _value) {
    throw new Error('IStorageService.setItem() must be implemented.');
  }

  removeItem(_key) {
    throw new Error('IStorageService.removeItem() must be implemented.');
  }

  readJson(key, fallback) {
    const raw = this.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  writeJson(key, value) {
    try {
      this.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
}

export class LocalStorageService extends IStorageService {
  constructor(storage = window.localStorage) {
    super();
    this.storage = storage;
    this.cache = new Map();
  }

  getItem(key) {
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    try {
      const value = this.storage.getItem(key);
      this.cache.set(key, value);
      return value;
    } catch {
      return null;
    }
  }

  setItem(key, value) {
    const serialized = String(value);
    this.cache.set(key, serialized);
    try {
      this.storage.setItem(key, serialized);
    } catch (error) {
      console.warn('瀏覽器儲存空間不可用。', error);
    }
  }

  removeItem(key) {
    this.cache.delete(key);
    try {
      this.storage.removeItem(key);
    } catch {
      // Ignore storage access restriction errors.
    }
  }
}

export class MemoryStorageService extends IStorageService {
  constructor(initialEntries = {}) {
    super();
    this.store = new Map(Object.entries(initialEntries));
  }

  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  }

  setItem(key, value) {
    this.store.set(key, String(value));
  }

  removeItem(key) {
    this.store.delete(key);
  }
}
