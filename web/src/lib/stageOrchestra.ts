import { orchestra, type Orchestra } from './orchestra';

let made: Orchestra | null = null;

/** The Timeline's orchestra, if it's been needed yet. */
export const currentOrchestra = (): Orchestra | null => made;

/** There's one, drawn into the stage the first time Timeline starts. */
export const getOrchestra = (): Orchestra => (made ??= orchestra(document.querySelector('#orch')!));
