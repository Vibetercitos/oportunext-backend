/** Current time, injectable so use cases can be tested at fixed instants. */
export abstract class Clock {
  abstract now(): Date;
}
