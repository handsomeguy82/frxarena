import type { FighterEntity } from '../fighterModel';
import type { NetcodeStats, RemoteInputFlags } from '../types';

export interface PredictedInputEntry {
  seq: number;
  at: number;
  dt: number;
  flags: RemoteInputFlags;
  facing: 1 | -1;
}

export interface VisualCorrectionOffset {
  dx: number;
  dy: number;
}

/**
 * Lightweight client-side Rollback & Reconciliation controller.
 * Keeps a ring buffer of unacknowledged local inputs so that whenever an
 * authoritative snapshot arrives, we rewind to the confirmed state, replay
 * unacknowledged local movement/jump/dash inputs deterministically, and
 * smoothly decay any visual mismatch offset over subsequent frames.
 */
export class RollbackNetcode {
  private pendingInputs: PredictedInputEntry[] = [];
  private visualOffsets = new Map<number, VisualCorrectionOffset>();
  private lastConfirmedSeq = -1;
  private rollbacksCount = 0;
  private maxRollbackFrames = 0;
  private lastCorrectionPx = 0;
  private readonly maxPending = 45; // ~0.75s at 60Hz

  public reset(): void {
    this.pendingInputs.length = 0;
    this.visualOffsets.clear();
    this.lastConfirmedSeq = -1;
    this.rollbacksCount = 0;
    this.maxRollbackFrames = 0;
    this.lastCorrectionPx = 0;
  }

  public recordLocalInput(seq: number, dt: number, flags: RemoteInputFlags, facing: 1 | -1): void {
    if (this.pendingInputs.length >= this.maxPending) {
      this.pendingInputs.shift();
    }
    this.pendingInputs.push({
      seq,
      at: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      dt: Math.min(0.05, Math.max(0.008, dt)),
      flags: { ...flags },
      facing,
    });
  }

  /**
   * Predicts local player kinematics immediately for crisp zero-latency feel.
   */
  public predictLocalFighter(
    f: FighterEntity,
    flags: RemoteInputFlags,
    dt: number,
    groundY: number,
    worldWidth: number,
    gravityScale: number
  ): void {
    if (f.hp <= 0 || f.stunTimer > 0 || f.freezeTimer > 0 || f.timeStopTimer > 0 || f.rootTimer > 0) {
      return;
    }

    const moveSpeed = Math.max(220, f.baseSpeed || 310);
    let moveDir = 0;
    if (flags.left && !flags.right) moveDir = -1;
    else if (flags.right && !flags.left) moveDir = 1;

    if (moveDir !== 0) {
      f.facing = moveDir as 1 | -1;
      const targetVx = moveDir * moveSpeed * (f.isBlocking ? 0.45 : 1);
      f.vx += (targetVx - f.vx) * Math.min(1, dt * 18);
    } else if (f.grounded) {
      f.vx *= Math.pow(0.001, dt);
    }

    if (flags.up && f.grounded && !f.isBlocking) {
      f.vy = -(f.jumpForce || 640);
      f.grounded = false;
    }

    if (!f.grounded) {
      f.vy += 1550 * gravityScale * dt;
    }

    f.x = Math.max(28, Math.min(worldWidth - 28, f.x + f.vx * dt));
    f.y += f.vy * dt;
    if (f.y >= groundY) {
      f.y = groundY;
      f.vy = 0;
      f.grounded = true;
    }
  }

  /**
   * Reconciles local predicted position against the server's authoritative state.
   * Drops confirmed inputs, replays any unacknowledged inputs, and stores a
   * smooth visual error offset if misprediction exceeds threshold.
   */
  public reconcileLocalFighter(
    fighterIndex: number,
    currentPredictedX: number,
    currentPredictedY: number,
    authX: number,
    authY: number,
    authVx: number,
    authVy: number,
    authGrounded: boolean,
    authAckSeq: number | undefined,
    localFighter: FighterEntity,
    groundY: number,
    worldWidth: number,
    gravityScale: number,
    rttMs?: number | null
  ): { x: number; y: number } {
    if (typeof authAckSeq === 'number' && authAckSeq >= 0) {
      this.lastConfirmedSeq = Math.max(this.lastConfirmedSeq, authAckSeq);
      // Frames keep the same seq while a key is held, so `seq > ack` would wipe frames the
      // server has NOT simulated yet. Entries with seq < ack are certainly confirmed; for the
      // rest, the snapshot only reflects inputs sent up to ~RTT ago, so keep newer frames.
      const nowT = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const hasRtt = typeof rttMs === 'number' && Number.isFinite(rttMs) && rttMs > 0;
      const cutoff = nowT - (hasRtt ? Math.min(400, rttMs as number) : 0);
      this.pendingInputs = this.pendingInputs.filter((p) => {
        if (p.seq < this.lastConfirmedSeq) return false;
        return hasRtt ? p.at > cutoff : p.seq > this.lastConfirmedSeq;
      });
    } else if (this.pendingInputs.length > 6) {
      // Without explicit ack sequence, keep only the newest ~2-3 frames for conservative rollback
      this.pendingInputs.splice(0, this.pendingInputs.length - 3);
    }

    // Rewind to authoritative server state
    const sim: FighterEntity = {
      ...localFighter,
      x: authX,
      y: authY,
      vx: authVx,
      vy: authVy,
      grounded: authGrounded,
    };

    const replayCount = this.pendingInputs.length;
    for (let i = 0; i < replayCount; i++) {
      const inp = this.pendingInputs[i];
      this.predictLocalFighter(sim, inp.flags, inp.dt, groundY, worldWidth, gravityScale);
    }

    const errX = sim.x - currentPredictedX;
    const errY = sim.y - currentPredictedY;
    const errDist = Math.hypot(errX, errY);

    if (errDist > 2.5 && errDist < 190) {
      this.rollbacksCount += 1;
      if (replayCount > this.maxRollbackFrames) {
        this.maxRollbackFrames = replayCount;
      }
      this.lastCorrectionPx = Math.round(errDist);
      const prev = this.visualOffsets.get(fighterIndex) || { dx: 0, dy: 0 };
      this.visualOffsets.set(fighterIndex, {
        dx: prev.dx - errX,
        dy: prev.dy - errY,
      });
    } else if (errDist >= 190) {
      // Hard snap (teleport/round reset)
      this.visualOffsets.set(fighterIndex, { dx: 0, dy: 0 });
      this.pendingInputs.length = 0;
    }

    return { x: sim.x, y: sim.y };
  }

  public decayVisualOffsets(dt: number): void {
    const k = Math.exp(-22 * dt);
    for (const [idx, off] of this.visualOffsets.entries()) {
      off.dx *= k;
      off.dy *= k;
      if (Math.abs(off.dx) < 0.25 && Math.abs(off.dy) < 0.25) {
        off.dx = 0;
        off.dy = 0;
      }
      this.visualOffsets.set(idx, off);
    }
  }

  public getOffset(fighterIndex: number): VisualCorrectionOffset {
    return this.visualOffsets.get(fighterIndex) || { dx: 0, dy: 0 };
  }

  public getStats(rttMs: number | null): NetcodeStats {
    return {
      rttMs: rttMs ?? 0,
      rollbacks: this.rollbacksCount,
      maxRollbackFrames: this.maxRollbackFrames,
      predictedFrames: this.pendingInputs.length,
      pendingInputs: this.pendingInputs.length,
      correctionPx: this.lastCorrectionPx,
    };
  }
}
