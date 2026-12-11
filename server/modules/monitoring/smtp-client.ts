import { connect as netConnect, type Socket } from 'node:net';
import { connect as tlsConnect, type TLSSocket } from 'node:tls';

import type { SmtpChannelConfig } from '@server/common/config/env';

/** 单次 SMTP 会话的空闲超时 */
const SMTP_TIMEOUT_MS = 10_000;

interface SmtpReply {
  code: number;
  text: string;
}

type SmtpSocket = Socket | TLSSocket;

interface LineWaiter {
  resolve: (line: string) => void;
  reject: (error: Error) => void;
}

/** 极简 SMTP 行协议读取器：只够发一封纯文本告警邮件，不引第三方库 */
class SmtpChannel {
  private socket: SmtpSocket;
  private buffer = '';
  private readonly waiters: LineWaiter[] = [];
  private failure: Error | null = null;

  constructor(socket: SmtpSocket) {
    this.socket = socket;
    this.attach(socket);
  }

  /** STARTTLS 后换到加密套接字，重新挂监听 */
  reattach(socket: SmtpSocket): void {
    this.socket.removeAllListeners();
    this.buffer = '';
    this.socket = socket;
    this.attach(socket);
  }

  writeLine(line: string): void {
    this.socket.write(`${line}\r\n`);
  }

  writeRaw(text: string): void {
    this.socket.write(text);
  }

  close(): void {
    this.socket.removeAllListeners();
    this.socket.destroy();
  }

  readLine(): Promise<string> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }
    const lineEnd = this.buffer.indexOf('\r\n');
    if (lineEnd >= 0) {
      const line = this.buffer.slice(0, lineEnd);
      this.buffer = this.buffer.slice(lineEnd + 2);
      return Promise.resolve(line);
    }
    return new Promise<string>((resolve, reject) => {
      this.waiters.push({ resolve, reject });
    });
  }

  async readReply(): Promise<SmtpReply> {
    const first = await this.readLine();
    const code = Number.parseInt(first.slice(0, 3), 10);
    const lines = [first];
    // 多行响应：第 4 位是 '-' 表示后面还有
    if (first.charAt(3) === '-') {
      for (;;) {
        const next = await this.readLine();
        lines.push(next);
        if (next.startsWith(`${code} `)) {
          break;
        }
      }
    }
    return { code, text: lines.join('\n') };
  }

  private attach(socket: SmtpSocket): void {
    socket.on('data', (chunk: Buffer) => {
      this.buffer += chunk.toString('utf8');
      this.flush();
    });
    socket.on('error', (error: Error) => this.fail(error));
    socket.on('close', () => this.fail(new Error('SMTP 连接已关闭')));
    socket.setTimeout(SMTP_TIMEOUT_MS, () => this.fail(new Error('SMTP 响应超时')));
  }

  private flush(): void {
    for (;;) {
      // 没有等待者时不能从缓冲里消费，否则这行会丢失
      if (this.waiters.length === 0) {
        return;
      }
      const lineEnd = this.buffer.indexOf('\r\n');
      if (lineEnd < 0) {
        return;
      }
      const waiter = this.waiters.shift();
      const line = this.buffer.slice(0, lineEnd);
      this.buffer = this.buffer.slice(lineEnd + 2);
      waiter?.resolve(line);
    }
  }

  private fail(error: Error): void {
    if (!this.failure) {
      this.failure = error;
    }
    while (this.waiters.length > 0) {
      const waiter = this.waiters.shift();
      waiter?.reject(this.failure);
    }
  }
}

const expectReply = (reply: SmtpReply, codes: number[], step: string): void => {
  if (!codes.includes(reply.code)) {
    throw new Error(`SMTP ${step} 失败：${reply.code} ${reply.text}`);
  }
};

const command = async (
  channel: SmtpChannel,
  line: string,
  codes: number[],
  step: string,
): Promise<SmtpReply> => {
  channel.writeLine(line);
  const reply = await channel.readReply();
  expectReply(reply, codes, step);
  return reply;
};

const ehloName = (from: string): string => {
  const at = from.lastIndexOf('@');
  return at >= 0 ? from.slice(at + 1) : 'localhost';
};

const authenticate = async (
  channel: SmtpChannel,
  config: SmtpChannelConfig,
): Promise<void> => {
  const plain = Buffer.from(
    `\u0000${config.user}\u0000${config.password}`,
    'utf8',
  ).toString('base64');
  channel.writeLine(`AUTH PLAIN ${plain}`);
  const reply = await channel.readReply();
  if (reply.code === 235) {
    return;
  }
  if (reply.code === 334) {
    channel.writeLine(Buffer.from(config.user, 'utf8').toString('base64'));
    expectReply(await channel.readReply(), [334], 'AUTH 用户名');
    channel.writeLine(Buffer.from(config.password, 'utf8').toString('base64'));
    expectReply(await channel.readReply(), [235], 'AUTH 口令');
    return;
  }
  expectReply(reply, [235], 'AUTH');
};

const encodeSubject = (subject: string): string =>
  `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;

const wrapBase64 = (text: string): string =>
  Buffer.from(text, 'utf8')
    .toString('base64')
    .replace(/(.{76})/gu, '$1\r\n');

const buildMessage = (
  config: SmtpChannelConfig,
  to: string[],
  subject: string,
  text: string,
): string => {
  const headers = [
    `From: ${config.from}`,
    `To: ${to.join(', ')}`,
    `Subject: ${encodeSubject(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${wrapBase64(text)}`;
};

const openSocket = (config: SmtpChannelConfig): SmtpSocket => {
  if (config.tls === 'implicit') {
    const socket = tlsConnect({
      host: config.host,
      port: config.port,
      servername: config.host,
    });
    socket.setTimeout(SMTP_TIMEOUT_MS);
    return socket;
  }
  const socket = netConnect({ host: config.host, port: config.port });
  socket.setTimeout(SMTP_TIMEOUT_MS);
  return socket;
};

/** 发一封纯文本邮件；失败直接抛错，由调用方决定降级 */
export const sendSmtpMail = async (
  config: SmtpChannelConfig,
  subject: string,
  text: string,
): Promise<void> => {
  const to = config.to;
  let socket = openSocket(config);
  const channel = new SmtpChannel(socket);
  try {
    expectReply(await channel.readReply(), [220], '握手');
    const helo = `EHLO ${ehloName(config.from)}`;
    await command(channel, helo, [250], 'EHLO');

    if (config.tls === 'starttls') {
      await command(channel, 'STARTTLS', [220], 'STARTTLS');
      const upgraded = tlsConnect({
        socket: socket as Socket,
        servername: config.host,
      });
      upgraded.setTimeout(SMTP_TIMEOUT_MS);
      socket = upgraded;
      channel.reattach(upgraded);
      await command(channel, helo, [250], 'EHLO（加密后）');
    }

    if (config.user) {
      await authenticate(channel, config);
    }

    await command(channel, `MAIL FROM:<${config.from}>`, [250], 'MAIL FROM');
    for (const recipient of to) {
      await command(channel, `RCPT TO:<${recipient}>`, [250, 251], 'RCPT TO');
    }
    await command(channel, 'DATA', [354], 'DATA');
    channel.writeRaw(`${buildMessage(config, to, subject, text)}\r\n.\r\n`);
    expectReply(await channel.readReply(), [250], '投递正文');
    channel.writeLine('QUIT');
    await channel.readReply().catch(() => undefined);
  } finally {
    channel.close();
  }
};
