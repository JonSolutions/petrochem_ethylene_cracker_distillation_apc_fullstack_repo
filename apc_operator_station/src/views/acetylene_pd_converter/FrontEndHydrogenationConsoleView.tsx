"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface FrontEndHydrogenationRowItem {
  readonly nodeKey: string;
  readonly moduleName: string;
  readonly capturedMs: number;
  readonly green_oil_selectivity_pct: number;
  readonly co_poison_guard_ppm: number;
  readonly percent_jet_flood: number;
  readonly shc_mass_ratio_kg_kg: number;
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

const NOMINAL_REF: number = 1.200000;
const NOMINAL_BAND: number = 0.020000;
const COUPLED_REF: number = 78.500000;
const FORMULA_SCALE: number = 1.42000000e+03;

function createSeededRows(refVal: number): FrontEndHydrogenationRowItem[] {
  const list: FrontEndHydrogenationRowItem[] = [];
  const names = [
    "FrontEndHydrogenation-N01",
    "FrontEndHydrogenation-N02",
    "FrontEndHydrogenation-N03",
    "FairJetFloodingMonitor-N04",
    "FairJetFloodingMonitor-N05",
    "FairJetFloodingMonitor-N06",
    "DilutionSteamRatioLoop-N07",
    "DilutionSteamRatioLoop-N08",
    "DilutionSteamRatioLoop-N09",
    "FrontEndHydrogenation-AUX10",
    "FairJetFloodingMonitor-AUX11",
    "DilutionSteamRatioLoop-AUX12",
  ];
  const t0 = 1763620000000;
