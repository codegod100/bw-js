import { createDefine } from "fresh";

export interface State {
  sdk?: unknown;
}

export const define = createDefine<State>();