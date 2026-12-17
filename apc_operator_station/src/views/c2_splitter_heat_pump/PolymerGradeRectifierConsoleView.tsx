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
