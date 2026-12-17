"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface ColdBoxTurboexpanderRowItem {
  readonly nodeKey: string;
  readonly moduleName: string;
  readonly capturedMs: number;
  readonly overhead_ethylene_loss_ppm: number;
