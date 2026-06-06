import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { hardhatLocal, opnChain } from "./chains";

export const wagmiConfig = createConfig({
  chains: [hardhatLocal, opnChain],
  connectors: [injected()],
  transports: {
    [hardhatLocal.id]: http(),
    [opnChain.id]: http(),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
