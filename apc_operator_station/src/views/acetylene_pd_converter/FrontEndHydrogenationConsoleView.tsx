"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

export interface FrontEndHydrogenationRowItem {
  readonly nodeKey: string;
