"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface ThreeStageAcidGasTowerRowItem {
  readonly nodeKey: string;
  readonly moduleName: string;
  readonly capturedMs: number;
  readonly co2_h2s_slip_ppm: number;
  readonly naoh_strength_wt_pct: number;
  readonly shc_mass_ratio_kg_kg: number;
  readonly tle_fouling_dp_bar: number;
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
