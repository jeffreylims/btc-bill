const BASE58_ALPHABET =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

const BASE58_INDEX = new Map<string, number>(
  Array.from(BASE58_ALPHABET).map((char: string, index: number) => [
    char,
    index,
  ]),
);

export function decodeBase58(value: string): Uint8Array | null {
  if (!value) {
    return null;
  }
  let numeric = 0n;
  for (const char of value) {
    const index = BASE58_INDEX.get(char);
    if (index === undefined) {
      return null;
    }
    numeric = numeric * 58n + BigInt(index);
  }

  const bytes: number[] = [];
  while (numeric > 0n) {
    bytes.push(Number(numeric & 0xffn));
    numeric >>= 8n;
  }
  bytes.reverse();

  let leadingZeros = 0;
  for (const char of value) {
    if (char !== '1') {
      break;
    }
    leadingZeros += 1;
  }

  return Uint8Array.from([
    ...Array.from({ length: leadingZeros }, () => 0),
    ...bytes,
  ]);
}

export function encodeBase58(bytes: Uint8Array): string {
  let leadingZeros = 0;
  while (leadingZeros < bytes.length && bytes[leadingZeros] === 0) {
    leadingZeros += 1;
  }

  let numeric = 0n;
  for (const byte of bytes) {
    numeric = numeric * 256n + BigInt(byte);
  }

  let encoded = '';
  while (numeric > 0n) {
    encoded =
      BASE58_ALPHABET[Number(numeric % 58n)] + encoded;
    numeric /= 58n;
  }

  return '1'.repeat(leadingZeros) + encoded;
}

export function isBase58(value: string): boolean {
  return decodeBase58(value) !== null;
}
