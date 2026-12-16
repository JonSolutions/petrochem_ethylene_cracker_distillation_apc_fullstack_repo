/**
 * Domain: Steam Cracker Pyrolysis Furnace Coil Severity, Cryogenic Demethanizer Pi
 * Module: frontend/radiant_pyrolysis_coil_telemetry_payload_contracts_11
 * Standard: ISA-88-ISA-95-API-RP554-APC-2026
 * Governing Law: FenskeMinimumEquilibriumStages (coeff=8.4000e+01)
 */

export type MillisecCrackingTubeOperationalRegime =
  | "COLD_STANDBY"
  | "PRE_START_CHECK"
  | "CLOSED_LOOP_NOMINAL"
  | "HIGH_GRADIENT_DAMPING"
  | "DEGRADED_FALLBACK"
  | "INTERLOCK_SCRAM_LATCHED";

export interface MillisecCrackingTubePacket {
  readonly packetId: string;
  readonly facilityNodeId: string;
  readonly epochMs: number;
  readonly coil_outlet_cot_celsius: number;
  readonly propylene_ethylene_ratio: number;
  readonly overhead_ethylene_loss_ppm: number;
  readonly steady_state_lp_shadow_usd: number;
  readonly harmonicDistortion: number;
  readonly ambientStressFactor: number;
  readonly redundantChannelHealthy: boolean;
}

export interface MillisecCrackingTubeEval {
  readonly nodeId: string;
  readonly epochMs: number;
  readonly posteriorEstimate: number;
  readonly posteriorVelocity: number;
  readonly innovationResidual: number;
  readonly kalmanGain: number;
  readonly mahalanobisDistance: number;
  readonly helmholtzEnergy: number;
  readonly controlActuationEffort: number;
  readonly allanVariance: number;
  readonly activeRegime: MillisecCrackingTubeOperationalRegime;
  readonly interlockTripped: boolean;
}

export const NOMINAL_SETPOINT_A_11: number = 848.000000;
export const NOMINAL_TOLERANCE_A_11: number = 1.500000;
export const NOMINAL_SETPOINT_B_11: number = -102.500000;
export const PRIMARY_LAW_COEFF_11: number = 8.40000000e+01;
export const SECONDARY_LAW_COEFF_11: number = 7.85000000e+01;

export class MillisecCrackingTubeDeterministicSimulatorM11S1 {
  private readonly nodeId: string;
  private readonly dtSec: number;
  private readonly setpoint: number;
  private readonly tolerance: number;
  private stateX: [number, number, number, number];
  private covDiag: [number, number, number, number];
  private readonly windowHistory: number[] = [];
  private readonly innovationHistory: number[] = [];
  private consecutiveFaults: number = 0;
  private processedFrames: number = 0;
  private activeRegime: MillisecCrackingTubeOperationalRegime = "COLD_STANDBY";

  constructor(nodeId: string, dtSec: number = 0.005) {
    this.nodeId = nodeId;
    this.dtSec = Math.max(dtSec, 1e-5);
    this.setpoint = 848.000000;
    this.tolerance = 1.500000;
    this.stateX = [848.000000, 0.0, 127.200000, 1.0];
    this.covDiag = [1.500000, 0.750000, 1.200000, 0.01];
  }

  public validatePacket(pkt: MillisecCrackingTubePacket): boolean {
    if (pkt.epochMs <= 0) return false;
    if (!Number.isFinite(pkt.coil_outlet_cot_celsius)) return false;
    if (!Number.isFinite(pkt.propylene_ethylene_ratio)) return false;
    if (!Number.isFinite(pkt.overhead_ethylene_loss_ppm)) return false;
    if (!Number.isFinite(pkt.steady_state_lp_shadow_usd)) return false;
    if (pkt.harmonicDistortion < 0 || pkt.harmonicDistortion > 1) return false;
    return pkt.ambientStressFactor > 0;
  }

  public stepFilter(pkt: MillisecCrackingTubePacket): MillisecCrackingTubeEval {
    this.processedFrames += 1;
    if (!this.validatePacket(pkt)) {
      this.consecutiveFaults += 1;
      this.activeRegime = "DEGRADED_FALLBACK";
      return {
        nodeId: this.nodeId,
        epochMs: pkt.epochMs,
        posteriorEstimate: this.stateX[0],
        posteriorVelocity: this.stateX[1],
        innovationResidual: 0,
        kalmanGain: 0,
        mahalanobisDistance: 99.9,
        helmholtzEnergy: 0,
        controlActuationEffort: 0,
        allanVariance: this.computeAllanVariance(),
        activeRegime: this.activeRegime,
        interlockTripped: true,
      };
    }
    const predX0 = this.stateX[0] + this.dtSec * this.stateX[1];
    const predX1 = 0.95 * this.stateX[1] - 0.14 * (this.stateX[0] - this.setpoint);
    const predX2 = 0.88 * this.stateX[2] + 0.12 * pkt.overhead_ethylene_loss_ppm;
    const dampX3 = this.stateX[3] * (1 - 0.01 * pkt.harmonicDistortion);
    const predX3 = Math.max(0.05, Math.min(2.5, dampX3));
    const qNoise = Math.max(this.tolerance * 0.04, 1e-8);
    const predP0 = this.covDiag[0] + this.dtSec * this.covDiag[1] + qNoise;
    const predP1 = this.covDiag[1] * 0.94 + qNoise;
    const predP2 = this.covDiag[2] * 0.95 + qNoise;
    const predP3 = this.covDiag[3] * 0.98 + qNoise * 0.1;
    const measZ = pkt.coil_outlet_cot_celsius;
    const rNoise = Math.max(this.tolerance * (1 + pkt.harmonicDistortion), 1e-7);
    const innov = measZ - predX0;
    const sCov = predP0 + rNoise;
    const k0 = predP0 / sCov;
    const k1 = (0.25 * predP1) / sCov;
    this.stateX = [predX0 + k0 * innov, predX1 + k1 * innov, predX2, predX3];
    this.covDiag = [
      Math.max((1 - k0) * predP0, 1e-12),
      Math.max((1 - 0.25 * k1) * predP1, 1e-12),
      predP2,
      predP3,
    ];
    this.windowHistory.push(measZ);
    if (this.windowHistory.length > 128) this.windowHistory.shift();
    this.innovationHistory.push(innov);
    if (this.innovationHistory.length > 128) this.innovationHistory.shift();
    const mDist = Math.sqrt((innov * innov) / Math.max(sCov, 1e-12));
    this.updateRegime(mDist, pkt.redundantChannelHealthy);
    const energy = this.computeHelmholtzEnergy(pkt);
    const effort = this.computeControlActuation();
    return {
      nodeId: this.nodeId,
      epochMs: pkt.epochMs,
      posteriorEstimate: Number(this.stateX[0].toFixed(7)),
      posteriorVelocity: Number(this.stateX[1].toFixed(7)),
      innovationResidual: Number(innov.toFixed(7)),
      kalmanGain: Number(k0.toFixed(7)),
      mahalanobisDistance: Number(mDist.toFixed(7)),
      helmholtzEnergy: Number(energy.toFixed(7)),
      controlActuationEffort: Number(effort.toFixed(7)),
      allanVariance: Number(this.computeAllanVariance().toFixed(8)),
      activeRegime: this.activeRegime,
      interlockTripped: this.activeRegime === "INTERLOCK_SCRAM_LATCHED",
    };
  }

  private updateRegime(mDist: number, healthy: boolean): void {
    if (!healthy || mDist > 6.0) {
      this.consecutiveFaults += 1;
      this.activeRegime =
        this.consecutiveFaults >= 3 ? "INTERLOCK_SCRAM_LATCHED" : "HIGH_GRADIENT_DAMPING";
    } else if (mDist > 3.0) {
      this.consecutiveFaults = Math.max(0, this.consecutiveFaults - 1);
      this.activeRegime = "HIGH_GRADIENT_DAMPING";
    } else {
      this.consecutiveFaults = 0;
      this.activeRegime = "CLOSED_LOOP_NOMINAL";
    }
  }

  public computeHelmholtzEnergy(pkt: MillisecCrackingTubePacket): number {
    const p = pkt.coil_outlet_cot_celsius;
    const s = pkt.propylene_ethylene_ratio;
    const c = pkt.overhead_ethylene_loss_ppm;
    const normP = p / Math.max(Math.abs(this.setpoint), 1e-9);
    const nl = Math.tanh(normP - 1.0);
    const diff = p - this.setpoint;
    return 0.5 * diff * diff + 0.18 * c * nl + PRIMARY_LAW_COEFF_11 * s * s;
  }

  public computeControlActuation(): number {
    const err = this.setpoint - this.stateX[0];
    const vel = this.stateX[1];
    const tail = this.innovationHistory.slice(-16);
    const intSum = tail.reduce((acc, v) => acc + v, 0);
    const raw = 0.58 * err - 0.14 * vel + 0.03 * intSum;
    const limit = Math.abs(this.setpoint) * 0.45 + 5.0;
    return Math.max(-limit, Math.min(limit, raw));
  }

  public computeAllanVariance(): number {
    if (this.windowHistory.length < 3) return 0;
    let acc = 0;
    for (let i = 1; i < this.windowHistory.length; i += 1) {
      const d = this.windowHistory[i] - this.windowHistory[i - 1];
      acc += d * d;
    }
    return acc / (2 * (this.windowHistory.length - 1));
  }

  public generateSyntheticStream(steps: number = 24): MillisecCrackingTubeEval[] {
    const results: MillisecCrackingTubeEval[] = [];
    const baseEpoch = 1763510000000;
    for (let k = 0; k < steps; k += 1) {
      const phase = k * 0.39;
      const pkt: MillisecCrackingTubePacket = {
        packetId: `PETROCHE-${k + 1}`,
        facilityNodeId: this.nodeId,
        epochMs: baseEpoch + k * 25,
        coil_outlet_cot_celsius: this.setpoint + Math.sin(phase) * this.tolerance * 0.8,
        propylene_ethylene_ratio: this.setpoint * 0.22 + 1.0 + 0.04 * Math.cos(phase),
        overhead_ethylene_loss_ppm: NOMINAL_SETPOINT_B_11 + Math.cos(phase) * 0.450000,
        steady_state_lp_shadow_usd: 1420.000000 * (1 + 0.002 * Math.sin(phase)),
        harmonicDistortion: 0.02 + 0.008 * Math.abs(Math.sin(phase)),
        ambientStressFactor: 1.0 + 0.03 * Math.abs(Math.cos(phase)),
        redundantChannelHealthy: true,
      };
      results.push(this.stepFilter(pkt));
    }
    return results;
  }
}

export class ColdBoxTurboexpanderDeterministicSimulatorM11S2 {
  private readonly nodeId: string;
  private readonly dtSec: number;
  private readonly setpoint: number;
  private readonly tolerance: number;
  private stateX: [number, number, number, number];
  private covDiag: [number, number, number, number];
  private readonly windowHistory: number[] = [];
  private readonly innovationHistory: number[] = [];
  private consecutiveFaults: number = 0;
  private processedFrames: number = 0;
  private activeRegime: MillisecCrackingTubeOperationalRegime = "COLD_STANDBY";

  constructor(nodeId: string, dtSec: number = 0.005) {
    this.nodeId = nodeId;
    this.dtSec = Math.max(dtSec, 1e-5);
    this.setpoint = -102.500000;
    this.tolerance = 0.450000;
    this.stateX = [-102.500000, 0.0, -15.375000, 1.0];
    this.covDiag = [0.450000, 0.225000, 0.360000, 0.01];
  }

  public validatePacket(pkt: MillisecCrackingTubePacket): boolean {
    if (pkt.epochMs <= 0) return false;
    if (!Number.isFinite(pkt.coil_outlet_cot_celsius)) return false;
    if (!Number.isFinite(pkt.propylene_ethylene_ratio)) return false;
    if (!Number.isFinite(pkt.overhead_ethylene_loss_ppm)) return false;
    if (!Number.isFinite(pkt.steady_state_lp_shadow_usd)) return false;
    if (pkt.harmonicDistortion < 0 || pkt.harmonicDistortion > 1) return false;
    return pkt.ambientStressFactor > 0;
  }

  public stepFilter(pkt: MillisecCrackingTubePacket): MillisecCrackingTubeEval {
    this.processedFrames += 1;
    if (!this.validatePacket(pkt)) {
      this.consecutiveFaults += 1;
      this.activeRegime = "DEGRADED_FALLBACK";
      return {
        nodeId: this.nodeId,
        epochMs: pkt.epochMs,
        posteriorEstimate: this.stateX[0],
        posteriorVelocity: this.stateX[1],
        innovationResidual: 0,
        kalmanGain: 0,
        mahalanobisDistance: 99.9,
        helmholtzEnergy: 0,
        controlActuationEffort: 0,
        allanVariance: this.computeAllanVariance(),
        activeRegime: this.activeRegime,
        interlockTripped: true,
      };
    }
    const predX0 = this.stateX[0] + this.dtSec * this.stateX[1];
    const predX1 = 0.95 * this.stateX[1] - 0.14 * (this.stateX[0] - this.setpoint);
    const predX2 = 0.88 * this.stateX[2] + 0.12 * pkt.overhead_ethylene_loss_ppm;
    const dampX3 = this.stateX[3] * (1 - 0.01 * pkt.harmonicDistortion);
    const predX3 = Math.max(0.05, Math.min(2.5, dampX3));
    const qNoise = Math.max(this.tolerance * 0.04, 1e-8);
    const predP0 = this.covDiag[0] + this.dtSec * this.covDiag[1] + qNoise;
    const predP1 = this.covDiag[1] * 0.94 + qNoise;
    const predP2 = this.covDiag[2] * 0.95 + qNoise;
    const predP3 = this.covDiag[3] * 0.98 + qNoise * 0.1;
    const measZ = pkt.coil_outlet_cot_celsius;
    const rNoise = Math.max(this.tolerance * (1 + pkt.harmonicDistortion), 1e-7);
    const innov = measZ - predX0;
    const sCov = predP0 + rNoise;
    const k0 = predP0 / sCov;
    const k1 = (0.25 * predP1) / sCov;
    this.stateX = [predX0 + k0 * innov, predX1 + k1 * innov, predX2, predX3];
    this.covDiag = [
      Math.max((1 - k0) * predP0, 1e-12),
      Math.max((1 - 0.25 * k1) * predP1, 1e-12),
      predP2,
      predP3,
    ];
    this.windowHistory.push(measZ);
    if (this.windowHistory.length > 128) this.windowHistory.shift();
    this.innovationHistory.push(innov);
    if (this.innovationHistory.length > 128) this.innovationHistory.shift();
    const mDist = Math.sqrt((innov * innov) / Math.max(sCov, 1e-12));
    this.updateRegime(mDist, pkt.redundantChannelHealthy);
    const energy = this.computeHelmholtzEnergy(pkt);
    const effort = this.computeControlActuation();
    return {
      nodeId: this.nodeId,
      epochMs: pkt.epochMs,
      posteriorEstimate: Number(this.stateX[0].toFixed(7)),
      posteriorVelocity: Number(this.stateX[1].toFixed(7)),
      innovationResidual: Number(innov.toFixed(7)),
      kalmanGain: Number(k0.toFixed(7)),
      mahalanobisDistance: Number(mDist.toFixed(7)),
      helmholtzEnergy: Number(energy.toFixed(7)),
      controlActuationEffort: Number(effort.toFixed(7)),
      allanVariance: Number(this.computeAllanVariance().toFixed(8)),
      activeRegime: this.activeRegime,
      interlockTripped: this.activeRegime === "INTERLOCK_SCRAM_LATCHED",
    };
  }

  private updateRegime(mDist: number, healthy: boolean): void {
    if (!healthy || mDist > 6.0) {
      this.consecutiveFaults += 1;
      this.activeRegime =
        this.consecutiveFaults >= 3 ? "INTERLOCK_SCRAM_LATCHED" : "HIGH_GRADIENT_DAMPING";
    } else if (mDist > 3.0) {
      this.consecutiveFaults = Math.max(0, this.consecutiveFaults - 1);
      this.activeRegime = "HIGH_GRADIENT_DAMPING";
    } else {
      this.consecutiveFaults = 0;
      this.activeRegime = "CLOSED_LOOP_NOMINAL";
    }
  }

  public computeHelmholtzEnergy(pkt: MillisecCrackingTubePacket): number {
    const p = pkt.coil_outlet_cot_celsius;
    const s = pkt.propylene_ethylene_ratio;
    const c = pkt.overhead_ethylene_loss_ppm;
    const normP = p / Math.max(Math.abs(this.setpoint), 1e-9);
    const nl = Math.tanh(normP - 1.0);
    const diff = p - this.setpoint;
    return 0.5 * diff * diff + 0.18 * c * nl + PRIMARY_LAW_COEFF_11 * s * s;
  }

  public computeControlActuation(): number {
    const err = this.setpoint - this.stateX[0];
    const vel = this.stateX[1];
    const tail = this.innovationHistory.slice(-16);
    const intSum = tail.reduce((acc, v) => acc + v, 0);
    const raw = 0.58 * err - 0.14 * vel + 0.03 * intSum;
    const limit = Math.abs(this.setpoint) * 0.45 + 5.0;
    return Math.max(-limit, Math.min(limit, raw));
  }

  public computeAllanVariance(): number {
    if (this.windowHistory.length < 3) return 0;
    let acc = 0;
    for (let i = 1; i < this.windowHistory.length; i += 1) {
      const d = this.windowHistory[i] - this.windowHistory[i - 1];
      acc += d * d;
    }
    return acc / (2 * (this.windowHistory.length - 1));
  }

  public generateSyntheticStream(steps: number = 24): MillisecCrackingTubeEval[] {
    const results: MillisecCrackingTubeEval[] = [];
    const baseEpoch = 1763510000000;
    for (let k = 0; k < steps; k += 1) {
      const phase = k * 0.39;
      const pkt: MillisecCrackingTubePacket = {
        packetId: `PETROCHE-${k + 1}`,
        facilityNodeId: this.nodeId,
        epochMs: baseEpoch + k * 25,
        coil_outlet_cot_celsius: this.setpoint + Math.sin(phase) * this.tolerance * 0.8,
        propylene_ethylene_ratio: this.setpoint * 0.22 + 1.0 + 0.04 * Math.cos(phase),
        overhead_ethylene_loss_ppm: NOMINAL_SETPOINT_B_11 + Math.cos(phase) * 0.450000,
        steady_state_lp_shadow_usd: 1420.000000 * (1 + 0.002 * Math.sin(phase)),
        harmonicDistortion: 0.02 + 0.008 * Math.abs(Math.sin(phase)),
        ambientStressFactor: 1.0 + 0.03 * Math.abs(Math.cos(phase)),
        redundantChannelHealthy: true,
      };
      results.push(this.stepFilter(pkt));
    }
    return results;
  }
}

export class QuadraticDmcSolverDeterministicSimulatorM11S3 {
  private readonly nodeId: string;
  private readonly dtSec: number;
  private readonly setpoint: number;
  private readonly tolerance: number;
  private stateX: [number, number, number, number];
  private covDiag: [number, number, number, number];
  private readonly windowHistory: number[] = [];
  private readonly innovationHistory: number[] = [];
  private consecutiveFaults: number = 0;
  private processedFrames: number = 0;
  private activeRegime: MillisecCrackingTubeOperationalRegime = "COLD_STANDBY";

  constructor(nodeId: string, dtSec: number = 0.005) {
    this.nodeId = nodeId;
    this.dtSec = Math.max(dtSec, 1e-5);
    this.setpoint = 1420.000000;
    this.tolerance = 18.000000;
    this.stateX = [1420.000000, 0.0, 213.000000, 1.0];
    this.covDiag = [18.000000, 9.000000, 14.400000, 0.01];
  }

  public validatePacket(pkt: MillisecCrackingTubePacket): boolean {
    if (pkt.epochMs <= 0) return false;
    if (!Number.isFinite(pkt.coil_outlet_cot_celsius)) return false;
    if (!Number.isFinite(pkt.propylene_ethylene_ratio)) return false;
    if (!Number.isFinite(pkt.overhead_ethylene_loss_ppm)) return false;
    if (!Number.isFinite(pkt.steady_state_lp_shadow_usd)) return false;
    if (pkt.harmonicDistortion < 0 || pkt.harmonicDistortion > 1) return false;
    return pkt.ambientStressFactor > 0;
  }

  public stepFilter(pkt: MillisecCrackingTubePacket): MillisecCrackingTubeEval {
    this.processedFrames += 1;
    if (!this.validatePacket(pkt)) {
      this.consecutiveFaults += 1;
      this.activeRegime = "DEGRADED_FALLBACK";
      return {
        nodeId: this.nodeId,
        epochMs: pkt.epochMs,
        posteriorEstimate: this.stateX[0],
        posteriorVelocity: this.stateX[1],
        innovationResidual: 0,
        kalmanGain: 0,
        mahalanobisDistance: 99.9,
        helmholtzEnergy: 0,
        controlActuationEffort: 0,
        allanVariance: this.computeAllanVariance(),
        activeRegime: this.activeRegime,
        interlockTripped: true,
      };
    }
    const predX0 = this.stateX[0] + this.dtSec * this.stateX[1];
    const predX1 = 0.95 * this.stateX[1] - 0.14 * (this.stateX[0] - this.setpoint);
    const predX2 = 0.88 * this.stateX[2] + 0.12 * pkt.overhead_ethylene_loss_ppm;
    const dampX3 = this.stateX[3] * (1 - 0.01 * pkt.harmonicDistortion);
    const predX3 = Math.max(0.05, Math.min(2.5, dampX3));
    const qNoise = Math.max(this.tolerance * 0.04, 1e-8);
    const predP0 = this.covDiag[0] + this.dtSec * this.covDiag[1] + qNoise;
    const predP1 = this.covDiag[1] * 0.94 + qNoise;
    const predP2 = this.covDiag[2] * 0.95 + qNoise;
    const predP3 = this.covDiag[3] * 0.98 + qNoise * 0.1;
    const measZ = pkt.coil_outlet_cot_celsius;
    const rNoise = Math.max(this.tolerance * (1 + pkt.harmonicDistortion), 1e-7);
    const innov = measZ - predX0;
    const sCov = predP0 + rNoise;
    const k0 = predP0 / sCov;
    const k1 = (0.25 * predP1) / sCov;
    this.stateX = [predX0 + k0 * innov, predX1 + k1 * innov, predX2, predX3];
    this.covDiag = [
      Math.max((1 - k0) * predP0, 1e-12),
      Math.max((1 - 0.25 * k1) * predP1, 1e-12),
      predP2,
      predP3,
    ];
    this.windowHistory.push(measZ);
    if (this.windowHistory.length > 128) this.windowHistory.shift();
    this.innovationHistory.push(innov);
    if (this.innovationHistory.length > 128) this.innovationHistory.shift();
    const mDist = Math.sqrt((innov * innov) / Math.max(sCov, 1e-12));
    this.updateRegime(mDist, pkt.redundantChannelHealthy);
    const energy = this.computeHelmholtzEnergy(pkt);
    const effort = this.computeControlActuation();
    return {
      nodeId: this.nodeId,
      epochMs: pkt.epochMs,
      posteriorEstimate: Number(this.stateX[0].toFixed(7)),
      posteriorVelocity: Number(this.stateX[1].toFixed(7)),
      innovationResidual: Number(innov.toFixed(7)),
      kalmanGain: Number(k0.toFixed(7)),
      mahalanobisDistance: Number(mDist.toFixed(7)),
      helmholtzEnergy: Number(energy.toFixed(7)),
      controlActuationEffort: Number(effort.toFixed(7)),
      allanVariance: Number(this.computeAllanVariance().toFixed(8)),
      activeRegime: this.activeRegime,
      interlockTripped: this.activeRegime === "INTERLOCK_SCRAM_LATCHED",
    };
  }

  private updateRegime(mDist: number, healthy: boolean): void {
    if (!healthy || mDist > 6.0) {
      this.consecutiveFaults += 1;
      this.activeRegime =
        this.consecutiveFaults >= 3 ? "INTERLOCK_SCRAM_LATCHED" : "HIGH_GRADIENT_DAMPING";
    } else if (mDist > 3.0) {
      this.consecutiveFaults = Math.max(0, this.consecutiveFaults - 1);
      this.activeRegime = "HIGH_GRADIENT_DAMPING";
    } else {
      this.consecutiveFaults = 0;
      this.activeRegime = "CLOSED_LOOP_NOMINAL";
    }
  }

  public computeHelmholtzEnergy(pkt: MillisecCrackingTubePacket): number {
    const p = pkt.coil_outlet_cot_celsius;
    const s = pkt.propylene_ethylene_ratio;
    const c = pkt.overhead_ethylene_loss_ppm;
    const normP = p / Math.max(Math.abs(this.setpoint), 1e-9);
    const nl = Math.tanh(normP - 1.0);
    const diff = p - this.setpoint;
    return 0.5 * diff * diff + 0.18 * c * nl + PRIMARY_LAW_COEFF_11 * s * s;
  }

  public computeControlActuation(): number {
    const err = this.setpoint - this.stateX[0];
    const vel = this.stateX[1];
    const tail = this.innovationHistory.slice(-16);
    const intSum = tail.reduce((acc, v) => acc + v, 0);
    const raw = 0.58 * err - 0.14 * vel + 0.03 * intSum;
    const limit = Math.abs(this.setpoint) * 0.45 + 5.0;
    return Math.max(-limit, Math.min(limit, raw));
  }

  public computeAllanVariance(): number {
    if (this.windowHistory.length < 3) return 0;
    let acc = 0;
    for (let i = 1; i < this.windowHistory.length; i += 1) {
      const d = this.windowHistory[i] - this.windowHistory[i - 1];
      acc += d * d;
    }
    return acc / (2 * (this.windowHistory.length - 1));
  }

  public generateSyntheticStream(steps: number = 24): MillisecCrackingTubeEval[] {
    const results: MillisecCrackingTubeEval[] = [];
    const baseEpoch = 1763510000000;
    for (let k = 0; k < steps; k += 1) {
      const phase = k * 0.39;
      const pkt: MillisecCrackingTubePacket = {
        packetId: `PETROCHE-${k + 1}`,
        facilityNodeId: this.nodeId,
        epochMs: baseEpoch + k * 25,
        coil_outlet_cot_celsius: this.setpoint + Math.sin(phase) * this.tolerance * 0.8,
        propylene_ethylene_ratio: this.setpoint * 0.22 + 1.0 + 0.04 * Math.cos(phase),
        overhead_ethylene_loss_ppm: NOMINAL_SETPOINT_B_11 + Math.cos(phase) * 0.450000,
        steady_state_lp_shadow_usd: 1420.000000 * (1 + 0.002 * Math.sin(phase)),
        harmonicDistortion: 0.02 + 0.008 * Math.abs(Math.sin(phase)),
        ambientStressFactor: 1.0 + 0.03 * Math.abs(Math.cos(phase)),
        redundantChannelHealthy: true,
      };
      results.push(this.stepFilter(pkt));
    }
    return results;
  }
}


export function evaluateSteamQuenchCoolerSensitivityProfileP1(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateCentrifugalChargeCompSensitivityProfileP2(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateColdBoxTurboexpanderSensitivityProfileP3(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluatePolymerGradeRectifierSensitivityProfileP4(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateFrontEndHydrogenationSensitivityProfileP5(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateQuadraticDmcSolverSensitivityProfileP6(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateFairJetFloodingMonitorSensitivityProfileP7(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateThreeStageAcidGasTowerSensitivityProfileP8(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateZeolite3ADehydratorSensitivityProfileP9(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateDilutionSteamRatioLoopSensitivityProfileP10(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateSteamAssistedFlareTipSensitivityProfileP11(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateMillisecCrackingTubeSensitivityProfileP12(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateSteamQuenchCoolerSensitivityProfileP13(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateCentrifugalChargeCompSensitivityProfileP14(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateColdBoxTurboexpanderSensitivityProfileP15(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluatePolymerGradeRectifierSensitivityProfileP16(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateFrontEndHydrogenationSensitivityProfileP17(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateQuadraticDmcSolverSensitivityProfileP18(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateFairJetFloodingMonitorSensitivityProfileP19(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}

export function evaluateThreeStageAcidGasTowerSensitivityProfileP20(
  stateVal: number,
  refVal: number,
  stressFactor: number
): { normResidual: number; jacobianTrace: number; stabilityMargin: number } {
  const denom = Math.max(Math.abs(refVal), 1e-9);
  const norm = (stateVal - refVal) / denom;
  const sech2 = 1 - Math.tanh(norm) ** 2;
  const jacobianTrace = 1 + (0.42 * sech2) / Math.max(stressFactor, 1e-6);
  const stabilityMargin = jacobianTrace - 0.85 * Math.abs(norm);
  return {
    normResidual: Number(norm.toFixed(7)),
    jacobianTrace: Number(jacobianTrace.toFixed(7)),
    stabilityMargin: Number(stabilityMargin.toFixed(7)),
  };
}
