import { Context, Contract, Info, Returns, Transaction } from 'fabric-contract-api';

export interface TradeProof {
  tradeId: string;
  payload: string;
  payloadHash: string;
  fabricTransactionId: string;
  anchoredAt: string;
  submittingMsp: string;
}

@Info({ title: 'TransactionProofContract', description: 'Preuves infalsifiables des transactions StockChain' })
export class TransactionProofContract extends Contract {
  @Transaction()
  @Returns('string')
  async CreateTradeProof(ctx: Context, tradeId: string, payload: string, payloadHash: string): Promise<string> {
    this.requireValue(tradeId, 'tradeId');
    this.requireValue(payloadHash, 'payloadHash');
    const key = this.key(tradeId);
    const existing = await ctx.stub.getState(key);
    if (existing.length > 0) {
      const proof = JSON.parse(Buffer.from(existing).toString('utf8')) as TradeProof;
      if (proof.payloadHash !== payloadHash) throw new Error(`Une preuve différente existe déjà pour la transaction ${tradeId}`);
      return proof.fabricTransactionId;
    }

    const canonical = JSON.parse(payload) as Record<string, unknown>;
    const forbidden = ['email', 'password', 'balance', 'displayName', 'name'];
    if (forbidden.some(field => Object.prototype.hasOwnProperty.call(canonical, field))) {
      throw new Error('Les données personnelles ou opérationnelles sont interdites sur la blockchain');
    }
    if (canonical.tradeId !== tradeId) throw new Error("L’identifiant de la charge ne correspond pas à la clé du registre");

    const transactionId = ctx.stub.getTxID();
    const timestamp = ctx.stub.getTxTimestamp();
    const seconds = Number(timestamp.seconds.toString());
    const proof: TradeProof = {
      tradeId,
      payload,
      payloadHash,
      fabricTransactionId: transactionId,
      anchoredAt: new Date(seconds * 1000 + Math.floor(timestamp.nanos / 1_000_000)).toISOString(),
      submittingMsp: ctx.clientIdentity.getMSPID()
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(proof)));
    ctx.stub.setEvent('TradeProofCreated', Buffer.from(JSON.stringify({ tradeId, payloadHash, transactionId })));
    return transactionId;
  }

  @Transaction(false)
  @Returns('string')
  async ReadTradeProof(ctx: Context, tradeId: string): Promise<string> {
    const data = await ctx.stub.getState(this.key(tradeId));
    if (data.length === 0) throw new Error(`La preuve ${tradeId} n’existe pas`);
    return Buffer.from(data).toString('utf8');
  }

  @Transaction(false)
  @Returns('boolean')
  async VerifyTradeProof(ctx: Context, tradeId: string, payloadHash: string): Promise<boolean> {
    const data = await ctx.stub.getState(this.key(tradeId));
    if (data.length === 0) return false;
    return (JSON.parse(Buffer.from(data).toString('utf8')) as TradeProof).payloadHash === payloadHash;
  }

  @Transaction(false)
  @Returns('boolean')
  async ProofExists(ctx: Context, tradeId: string): Promise<boolean> {
    return (await ctx.stub.getState(this.key(tradeId))).length > 0;
  }

  private key(tradeId: string): string { return `TRADE_${tradeId}`; }
  private requireValue(value: string, field: string): void { if (!value?.trim()) throw new Error(`${field} est obligatoire`); }
}
