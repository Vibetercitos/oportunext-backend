/**
 * Runs work atomically: repositories used inside `run` share one database
 * transaction, which rolls back if the work throws.
 */
export abstract class TransactionManager {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
