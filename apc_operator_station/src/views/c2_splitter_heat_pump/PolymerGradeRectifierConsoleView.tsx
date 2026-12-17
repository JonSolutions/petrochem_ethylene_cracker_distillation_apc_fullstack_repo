"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface PolymerGradeRectifierRowItem {
  readonly nodeKey: string;
  readonly moduleName: string;
  readonly capturedMs: number;
  readonly reflux_to_feed_ratio: number;
  readonly murphree_tray_eff_pct: number;
  readonly steady_state_lp_shadow_usd: number;
  readonly moisture_breakthrough_ppm: number;
  readonly stateEstimate: number;
  readonly residualError: number;
  readonly anomalyZScore: number;
  readonly potentialEnergy: number;
  readonly controlOutput: number;
  readonly mode: "TRACKING" | "SUPPRESSION" | "DEGRADED" | "TRIP_LATCHED";
  readonly breakerTripped: boolean;
}

export interface ConsoleViewProps {
  readonly headerTitle?: string;
  readonly defaultSetpoint?: number;
  readonly tickMs?: number;
}

const NOMINAL_REF: number = 3.850000;
const NOMINAL_BAND: number = 0.050000;
const COUPLED_REF: number = 1420.000000;
const FORMULA_SCALE: number = 8.40000000e+01;

function createSeededRows(refVal: number): PolymerGradeRectifierRowItem[] {
  const list: PolymerGradeRectifierRowItem[] = [];
  const names = [
    "PolymerGradeRectifier-N01",
    "PolymerGradeRectifier-N02",
    "PolymerGradeRectifier-N03",
    "QuadraticDmcSolver-N04",
    "QuadraticDmcSolver-N05",
    "QuadraticDmcSolver-N06",
    "Zeolite3ADehydrator-N07",
    "Zeolite3ADehydrator-N08",
    "Zeolite3ADehydrator-N09",
    "PolymerGradeRectifier-AUX10",
    "QuadraticDmcSolver-AUX11",
    "Zeolite3ADehydrator-AUX12",
  ];
  const t0 = 1763620000000;
  for (let i = 0; i < names.length; i += 1) {
    const ang = i * 0.54;
    const v1 = refVal + Math.sin(ang) * NOMINAL_BAND * 0.82;
    const v2 = Math.abs(refVal) * 0.18 + 1.0 + 0.04 * Math.cos(ang);
