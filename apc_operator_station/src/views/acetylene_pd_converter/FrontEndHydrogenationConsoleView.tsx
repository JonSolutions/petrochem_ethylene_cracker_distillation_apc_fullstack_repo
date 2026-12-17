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
