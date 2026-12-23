"use client";

import { createContext } from "react";
import type { ModelRegistry } from "./glb-loader";

/** The registry useCarLoader fills; provided by LobbyCanvas. */
export const RegistryContext = createContext<ModelRegistry | null>(null);
