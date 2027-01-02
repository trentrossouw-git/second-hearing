import { describe, expect, expectTypeOf, it } from 'vitest';
import * as api from '../src/types';
import * as web from '../../web/src/lib/types';

/**
 * web/src/lib/types.ts is written out by hand, so the two halves stay
 * independent. These lines fail `npm run typecheck` if they drift apart.
 */
describe('what the API returns is what the web app expects', () => {
  it('has the same shapes', () => {
    expectTypeOf<web.SharedPiece>().toEqualTypeOf<api.SharedPiece>();
    expectTypeOf<web.SharedNote>().toEqualTypeOf<api.SharedNote>();
    expectTypeOf<web.Library>().toEqualTypeOf<api.Library>();
    expectTypeOf<web.AddResult>().toEqualTypeOf<api.AddResult>();
    expectTypeOf<web.Lookup>().toEqualTypeOf<api.Lookup>();
  });

  it('offers the same choices', () => {
    expect(web.ERAS).toEqual(api.ERAS);
  });
});
