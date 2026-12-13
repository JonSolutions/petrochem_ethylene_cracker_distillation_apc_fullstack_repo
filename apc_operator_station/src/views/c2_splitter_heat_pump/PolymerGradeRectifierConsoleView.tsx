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

