import { initDatabase } from './init';

initDatabase()
  .then((result) => {
    const summary = result.seededAdmin
      ? `表结构就绪（${result.createdTables} 条 DDL），已写入初始账号 ${result.seededAdmin}`
      : `表结构就绪（${result.createdTables} 条 DDL），未设置 ADMIN_INITIAL_PASSWORD，跳过初始账号`;
    process.stdout.write(`${summary}\n`);
  })
  .catch((error: unknown) => {
    process.stderr.write(
      `初始化失败：${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
