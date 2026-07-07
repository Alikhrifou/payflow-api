/**
 * TransactionToCsvTransform — Transform Stream
 *
 * ═══════════════════════════════════════════════════════════════
 *  STREAMS
 * ═══════════════════════════════════════════════════════════════
 *
 * Streams process data in CHUNKS — ideal for large datasets.
 *
 * WITHOUT streams (bad for 1M transactions):
 *   DB → load all 1M rows → 500MB RAM → serialize → send HTTP response
 *   First byte delivered: several seconds
 *
 * WITH streams (good):
 *   DB → [Readable: chunk of 1000] → [Transform: to CSV] → [HTTP Response]
 *   Memory used: ~5MB (just the current chunk)
 *   First byte delivered: milliseconds
 *
 * Stream types:
 *   Readable  — data source  (file, DB cursor, API)
 *   Writable  — data sink    (file, HTTP response, socket)
 *   Transform — reads input, transforms, pushes output  ← THIS
 *   Duplex    — both read and write (TCP socket)
 *
 * objectMode: true allows passing JS objects instead of raw Buffers.
 * Our input is Transaction[] — an array of objects.
 * Our output is raw CSV bytes (Buffer).
 * ═══════════════════════════════════════════════════════════════
 */

import { Transform, TransformCallback } from 'stream';
import { Transaction } from '../../domain/entities/Transaction';

export class TransactionToCsvTransform extends Transform {
  private headerWritten = false;

  constructor() {
    super({
      writableObjectMode: true,  // Input: Transaction[] (objects)
      readableObjectMode: false, // Output: Buffer (bytes)
    });
  }

  // Called for each chunk pushed into the stream
  _transform(
    transactions: Transaction[],
    _encoding: BufferEncoding,
    callback: TransformCallback,
  ): void {
    try {
      let csv = '';

      if (!this.headerWritten) {
        csv += 'id,paymentId,type,amount,currency,createdAt\n';
        this.headerWritten = true;
      }

      for (const tx of transactions) {
        // Escape double-quotes in values (CSV spec)
        const row = [
          tx.id,
          tx.paymentId,
          tx.type,
          tx.amount.toDecimal().toFixed(tx.amount.currency.decimals),
          tx.amount.currency.code,
          tx.createdAt.toISOString(),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',');

        csv += row + '\n';
      }

      // Buffer.from converts string → bytes — the format streams send downstream
      callback(null, Buffer.from(csv, 'utf8'));
    } catch (err) {
      callback(err as Error);
    }
  }

  _flush(callback: TransformCallback): void {
    // Called after all data has been written — nothing to flush
    callback();
  }
}
