/** Infrastructure boundary. Future domain repositories depend on this port, never on React. */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  update?<T>(key: string, change: (previous: T | undefined) => T): Promise<T>;
  /** Atomic compare-and-delete; stale views cannot delete a newer value. */
  compareAndRemove?<T>(key: string, expected: T): Promise<void>;
  remove(key: string): Promise<void>;
  /**
   * Atomic multi-key replace: inside one transaction, `change` receives the current values of `keys`
   * and returns the values to write (undefined deletes). Either everything is written or nothing.
   */
  replaceMany?(keys: string[], change: (previous: Record<string, unknown>) => Record<string, unknown>): Promise<void>;
  /** Optional read-only snapshot, including legacy keys unknown to the current UI. */
  entries?(): Promise<Record<string, unknown>>;
}
