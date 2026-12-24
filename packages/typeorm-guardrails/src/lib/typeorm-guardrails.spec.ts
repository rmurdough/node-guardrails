import { typeormGuardrails } from './typeorm-guardrails.js';

describe('typeormGuardrails', () => {
  it('should work', () => {
    expect(typeormGuardrails()).toEqual('typeorm-guardrails');
  });
});
