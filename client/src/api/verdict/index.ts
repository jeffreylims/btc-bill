import type { AddressVerdict } from '@shared/api.interface';
import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import { logger } from '@lark-apaas/client-toolkit/logger';

export type VerdictChain = 'btc' | 'eth' | 'tron' | 'sol';

export async function fetchVerdict(
  chain: VerdictChain,
  address: string,
): Promise<AddressVerdict> {
  try {
    const response = await axiosForBackend.get<AddressVerdict>(
      '/api/verdict',
      { params: { chain, address } },
    );
    return response.data;
  } catch (error: unknown) {
    logger.error(`获取 ${chain} 地址结论失败`, error);
    throw error;
  }
}
