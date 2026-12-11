import { initDatabase } from './init';
import type { AdminSeedStatus } from './init';

const describeAdminSeed = (status: AdminSeedStatus, username: string): string => {
  switch (status) {
    case 'created':
      return `已写入初始账号 ${username}`;
    case 'exists':
      return `初始账号 ${username} 已存在，保留原口令未改动`;
    case 'password_missing':
      return `还没有初始账号 ${username}，但未设置 ADMIN_INITIAL_PASSWORD，或口令强度不足（需 8 位以上、字母加数字、非常见弱口令），设置达标口令后重跑即可创建`;
    default:
      return `初始账号 ${username} 状态未知`;
  }
};

initDatabase()
  .then((result) => {
    const summary = `表结构就绪（${result.createdTables} 条 DDL），${describeAdminSeed(
      result.adminStatus,
      result.username,
    )}`;
    process.stdout.write(`${summary}\n`);
  })
  .catch((error: unknown) => {
    process.stderr.write(
      `初始化失败：${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
