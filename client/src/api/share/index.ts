import { http } from '@client/src/utils/http';
import { logger } from '@client/src/utils/logger';

import type {
  BillShareView,
  CreateBillShareRequest,
  CreateBillShareResult,
} from '@shared/api.interface';

export async function createBillShare(
  payload: CreateBillShareRequest,
): Promise<CreateBillShareResult> {
  try {
    const response = await http.post<CreateBillShareResult>(
      '/api/v1/shares',
      payload,
    );
    return response.data;
  } catch (error: unknown) {
    logger.error('生成账单分享链接失败', error);
    throw error;
  }
}

export async function fetchSharedBill(token: string): Promise<BillShareView> {
  try {
    const response = await http.get<BillShareView>(
      `/api/v1/shares/${encodeURIComponent(token)}`,
    );
    return response.data;
  } catch (error: unknown) {
    logger.error('打开账单分享链接失败', error);
    throw error;
  }
}
