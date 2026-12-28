import { cell } from './env';
/** The part of the first page you are looking at. */
export const stopCell = cell('start');
/** Nobody has done anything for a while. Then what moves only for its looks stands still, and the computer can rest. */
export const restCell = cell(false);
/** How long that is, in milliseconds. The lights wait as long. */
export const REST = 45_000;
