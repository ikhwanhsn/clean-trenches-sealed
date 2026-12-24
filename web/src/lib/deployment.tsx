import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Address } from 'viem';
import { MODE, TESTNET_FAIRLAUNCH } from './config';

export interface Deployment {
  chainId: number;
  network: string;
  fairLaunch: Address | null;
  portal?: Address;
  treasury?: Address;
  deployBlock?: number;
}

interface DeploymentState {
  deployment: Deployment | null;
  loading: boolean;
  error: string | null;
}

const Ctx = createContext<DeploymentState>({ deployment: null, loading: true, error: null });

async function loadDeployment(): Promise<Deployment> {
  if (MODE === 'mainnet') return { chainId: 56, network: 'bsc', fairLaunch: null };
  if (MODE === 'testnet') {
    return { chainId: 97, network: 'bsc-testnet', fairLaunch: (TESTNET_FAIRLAUNCH || null) as Address | null };
  }
  const res = await fetch('/deployment.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`GET /deployment.json -> ${res.status}`);
  const json = (await res.json()) as Deployment;
  if (!json.fairLaunch) throw new Error('deployment.json has no fairLaunch address');
  return json;
}

export function DeploymentProvider({ children }: { children: ReactNode }) {
  const q = useQuery({ queryKey: ['deployment', MODE], queryFn: loadDeployment, staleTime: 15_000, refetchInterval: 30_000 });
  return (
    <Ctx.Provider value={{ deployment: q.data ?? null, loading: q.isLoading, error: q.error ? String(q.error.message) : null }}>
      {children}
    </Ctx.Provider>
  );
}

export const useDeployment = () => useContext(Ctx);

/** FairLaunch address or undefined while loading / not deployed. */
export function useFairLaunchAddress(): Address | undefined {
  return useContext(Ctx).deployment?.fairLaunch ?? undefined;
}
