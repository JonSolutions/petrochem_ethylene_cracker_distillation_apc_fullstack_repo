"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface ThreeStageAcidGasTowerRowItem {
  readonly nodeKey: string;
  readonly moduleName: string;
  readonly capturedMs: number;
  readonly co2_h2s_slip_ppm: number;
  readonly naoh_strength_wt_pct: number;
