import { describe, expect, it, vi } from 'vitest';
import { TransactionProofContract } from './transaction-proof.contract';

function context() {
  const state = new Map<string, Buffer>();
  return {
    state,
    ctx: {
      stub: {
        getState: vi.fn(async (key: string) => state.get(key) ?? Buffer.alloc(0)),
        putState: vi.fn(async (key: string, value: Buffer) => { state.set(key, value); }),
        getTxID: vi.fn(() => 'fabric-tx-1'),
        getTxTimestamp: vi.fn(() => ({ seconds: { toString: () => '1784376000' }, nanos: 0 })),
        setEvent: vi.fn()
      },
      clientIdentity: { getMSPID: vi.fn(() => 'RegulatorMSP') }
    } as any
  };
}

describe('TransactionProofContract', () => {
  it('crée et vérifie une preuve idempotente', async () => {
    const { ctx } = context();
    const contract = new TransactionProofContract();
    const payload = JSON.stringify({ tradeId: 'trade-1', quantity: 100 });
    await expect(contract.CreateTradeProof(ctx, 'trade-1', payload, 'hash-1')).resolves.toBe('fabric-tx-1');
    await expect(contract.CreateTradeProof(ctx, 'trade-1', payload, 'hash-1')).resolves.toBe('fabric-tx-1');
    await expect(contract.VerifyTradeProof(ctx, 'trade-1', 'hash-1')).resolves.toBe(true);
    await expect(contract.CreateTradeProof(ctx, 'trade-1', payload, 'altered')).rejects.toThrow('preuve différente');
  });

  it('refuse les champs privés', async () => {
    const { ctx } = context();
    const contract = new TransactionProofContract();
    await expect(contract.CreateTradeProof(ctx, 'trade-2', JSON.stringify({ tradeId: 'trade-2', email: 'prive@exemple.tn' }), 'hash')).rejects.toThrow('interdites');
  });
});
