"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface ColdBoxTurboexpanderRowItem {
  readonly nodeKey: string;
  readonly moduleName: string;
  readonly capturedMs: number;
  readonly overhead_ethylene_loss_ppm: number;
  readonly joule_thomson_reflux_c: number;
  readonly green_oil_selectivity_pct: number;
  readonly co2_h2s_slip_ppm: number;
  readonly stateEstimate: number;
  readonly residualError: number;
  readonly anomalyZScore: number;
  readonly potentialEnergy: number;
  readonly controlOutput: number;
  readonly mode: "TRACKING" | "SUPPRESSION" | "DEGRADED" | "TRIP_LATCHED";
  readonly breakerTripped: boolean;
}

