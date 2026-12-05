import type { FlatPacketEntry } from '../hooks/useSimulation';

export interface NodeLookupEntry {
  label: string;
  ip: string;
}

export interface PacketFilterResult {
  valid: boolean;
  error?: string;
  matches: (
    entry: FlatPacketEntry,
    nodeMap?: Map<string, NodeLookupEntry>
  ) => boolean;
}

type PacketMatcher = (
  entry: FlatPacketEntry,
  nodeMap?: Map<string, NodeLookupEntry>
) => boolean;

type Token =
  | { type: 'LPAREN' }
  | { type: 'RPAREN' }
  | { type: 'AND' }
  | { type: 'OR' }
  | { type: 'NOT' }
  | { type: 'ATOM'; value: string };

function tokenize(input: string): { tokens: Token[]; error?: string } {
  const tokens: Token[] = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    const ch = input[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }

    if (ch === '&' && input[i + 1] === '&') {
      tokens.push({ type: 'AND' });
      i += 2;
      continue;
    }

    if (ch === '|' && input[i + 1] === '|') {
      tokens.push({ type: 'OR' });
      i += 2;
      continue;
    }

    if (ch === '&' || ch === '|') {
      return {
        tokens: [],
        error: `Use '${ch}${ch}' for logical ${ch === '&' ? 'AND' : 'OR'}`,
      };
    }

    if (ch === '!' && input[i + 1] !== '=') {
      tokens.push({ type: 'NOT' });
      i++;
      continue;
    }

    // Read an atom, supporting optional quoted strings inside field values (e.g. info:"Client Hello")
    let raw = '';
    while (i < n) {
      const c = input[i];
      if (/\s/.test(c) || c === '(' || c === ')') break;
      if (
        (c === '&' && input[i + 1] === '&') ||
        (c === '|' && input[i + 1] === '|')
      ) {
        break;
      }
      if (c === '"' || c === "'") {
        const quote = c;
        i++;
        let closed = false;
        while (i < n) {
          if (input[i] === quote) {
            i++;
            closed = true;
            break;
          }
          raw += input[i];
          i++;
        }
        if (!closed) {
          return { tokens: [], error: 'Unterminated quoted string' };
        }
        continue;
      }
      raw += c;
      i++;
    }

    const lower = raw.toLowerCase();
    if (lower === 'and') {
      tokens.push({ type: 'AND' });
    } else if (lower === 'or') {
      tokens.push({ type: 'OR' });
    } else if (lower === 'not') {
      tokens.push({ type: 'NOT' });
    } else if (raw.length > 0) {
      tokens.push({ type: 'ATOM', value: raw });
    }
  }

  return { tokens };
}

function buildAtomMatcher(
  rawAtom: string
): { matcher?: PacketMatcher; error?: string } {
  const atom = rawAtom.trim();
  const lower = atom.toLowerCase();

  // 1. Size comparison: size>N, size>=N, size<N, size<=N, size==N, size!=N
  if (/^size(?:>=|<=|==|!=|>|<|:)/i.test(atom)) {
    const match = atom.match(/^size(>=|<=|==|!=|>|<|:)(\d+)$/i);
    if (!match) {
      return { error: 'Invalid size filter (e.g. size>100, size<=64)' };
    }
    const op = match[1];
    const target = Number(match[2]);
    return {
      matcher: (entry) => {
        const sz = entry.packet.sizeBytes;
        switch (op) {
          case '>':
            return sz > target;
          case '>=':
            return sz >= target;
          case '<':
            return sz < target;
          case '<=':
            return sz <= target;
          case '==':
          case ':':
            return sz === target;
          case '!=':
            return sz !== target;
          default:
            return false;
        }
      },
    };
  }

  // 2. Source filter: src:<value> or src==<value> or ip.src==<value>
  if (/^(?:src|ip\.src)(?::|==)/i.test(atom)) {
    const match = atom.match(/^(?:src|ip\.src)(?::|==)(.+)$/i);
    if (!match || !match[1].trim()) {
      return { error: 'Missing source value (e.g. src:192.168.1.42)' };
    }
    const needle = match[1].trim().toLowerCase();
    return {
      matcher: (entry, nodeMap) => {
        const p = entry.packet;
        const srcNode = nodeMap?.get(p.from);
        return (
          p.from.toLowerCase().includes(needle) ||
          (srcNode?.label.toLowerCase().includes(needle) ?? false) ||
          (srcNode?.ip.toLowerCase().includes(needle) ?? false) ||
          p.headers.l3.srcIp.toLowerCase().includes(needle)
        );
      },
    };
  }

  // 3. Destination filter: dst:<value> or dst==<value> or ip.dst==<value>
  if (/^(?:dst|ip\.dst)(?::|==)/i.test(atom)) {
    const match = atom.match(/^(?:dst|ip\.dst)(?::|==)(.+)$/i);
    if (!match || !match[1].trim()) {
      return { error: 'Missing destination value (e.g. dst:10.0.0.1)' };
    }
    const needle = match[1].trim().toLowerCase();
    return {
      matcher: (entry, nodeMap) => {
        const p = entry.packet;
        const dstNode = nodeMap?.get(p.to);
        return (
          p.to.toLowerCase().includes(needle) ||
          (dstNode?.label.toLowerCase().includes(needle) ?? false) ||
          (dstNode?.ip.toLowerCase().includes(needle) ?? false) ||
          p.headers.l3.dstIp.toLowerCase().includes(needle)
        );
      },
    };
  }

  // 4. Port filter: port:<num> or port==<num>
  if (/^(?:port|tcp\.port|udp\.port)(?::|==)/i.test(atom)) {
    const match = atom.match(/^(?:port|tcp\.port|udp\.port)(?::|==)(\d+)$/i);
    if (!match) {
      return { error: 'Invalid port filter (e.g. port:443)' };
    }
    const portNum = Number(match[1]);
    return {
      matcher: (entry) => {
        const l4 = entry.packet.headers.l4;
        return l4.srcPort === portNum || l4.dstPort === portNum;
      },
    };
  }

  // 5. Info filter: info:<text> or info==<text>
  if (/^info(?::|==)/i.test(atom)) {
    const match = atom.match(/^info(?::|==)(.+)$/i);
    if (!match || !match[1].trim()) {
      return { error: 'Missing info query (e.g. info:SYN)' };
    }
    const needle = match[1].trim().toLowerCase();
    return {
      matcher: (entry) => {
        const p = entry.packet;
        return (
          p.info.toLowerCase().includes(needle) ||
          p.label.toLowerCase().includes(needle) ||
          p.headers.l7.summary.toLowerCase().includes(needle)
        );
      },
    };
  }

  // Reject dangling malformed operators like `foo==` or `==bar`
  if (/^(?:==|!=|>=|<=|>|<|:)/.test(atom) || /(?:==|!=|>=|<=|>|<|:)$/.test(atom)) {
    return { error: `Incomplete filter expression: "${atom}"` };
  }

  // 6. Special error / fault keyword
  if (lower === 'error' || lower === 'fault') {
    return {
      matcher: (entry) => {
        const p = entry.packet;
        if (entry.isDropEvent || p.protocol === 'ERROR') return true;
        const combined = `${p.label} ${p.info} ${p.headers.l4.flags ?? ''} ${p.headers.l7.summary}`;
        return /\b(rst|reset|alert|error|expired|nxdomain|drop|dropped|denied|fail|failed|timeout|404|500|502|503)\b/i.test(
          combined
        );
      },
    };
  }

  // 7. Bare protocol keywords
  const PROTOCOL_KEYWORDS = new Set([
    'tcp',
    'udp',
    'dns',
    'tls',
    'http',
    'https',
    'quic',
    'ws',
    'icmp',
    'bgp',
    'arp',
    'ssh',
    'webrtc',
  ]);

  if (PROTOCOL_KEYWORDS.has(lower)) {
    return {
      matcher: (entry) => {
        const p = entry.packet;
        const pProto = p.protocol.toLowerCase();
        const l3Proto = p.headers.l3.protocol.toLowerCase();
        const l4Proto = p.headers.l4.protocol.toLowerCase();
        const l7Proto = p.headers.l7.protocol.toLowerCase();

        if (lower === 'https') {
          return (
            pProto === 'tls' ||
            l7Proto.includes('https') ||
            l7Proto.includes('tls') ||
            ((pProto === 'http' || pProto === 'response') &&
              (p.headers.l4.dstPort === 443 || p.headers.l4.srcPort === 443))
          );
        }
        if (lower === 'ws') {
          return (
            pProto === 'ws' ||
            l7Proto.includes('websocket') ||
            l7Proto === 'ws'
          );
        }
        return (
          pProto === lower ||
          l4Proto === lower ||
          l3Proto.includes(lower) ||
          l7Proto.includes(lower) ||
          p.label.toLowerCase().includes(lower)
        );
      },
    };
  }

  // 8. Plain-text fallback matching label, info, protocol, from, to, and node labels/IPs
  return {
    matcher: (entry, nodeMap) => {
      const p = entry.packet;
      const srcNode = nodeMap?.get(p.from);
      const dstNode = nodeMap?.get(p.to);
      return (
        p.label.toLowerCase().includes(lower) ||
        p.info.toLowerCase().includes(lower) ||
        p.protocol.toLowerCase().includes(lower) ||
        p.from.toLowerCase().includes(lower) ||
        p.to.toLowerCase().includes(lower) ||
        (srcNode?.label.toLowerCase().includes(lower) ?? false) ||
        (dstNode?.label.toLowerCase().includes(lower) ?? false) ||
        p.headers.l3.srcIp.toLowerCase().includes(lower) ||
        p.headers.l3.dstIp.toLowerCase().includes(lower) ||
        p.headers.l4.protocol.toLowerCase().includes(lower) ||
        p.headers.l7.protocol.toLowerCase().includes(lower)
      );
    },
  };
}

/**
 * Compiles a Wireshark-style display filter expression into a safe predicate.
 * Never throws; returns `{ valid: false, error, matches }` on syntax errors.
 */
export function compilePacketFilter(expression: string): PacketFilterResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return {
      valid: true,
      matches: () => true,
    };
  }

  const { tokens, error: lexError } = tokenize(trimmed);
  if (lexError) {
    return {
      valid: false,
      error: lexError,
      matches: () => true,
    };
  }

  if (tokens.length === 0) {
    return { valid: true, matches: () => true };
  }

  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  function parseOr(): { fn?: PacketMatcher; error?: string } {
    const left = parseAnd();
    if (left.error || !left.fn) return left;
    let fn = left.fn;

    while (peek()?.type === 'OR') {
      consume();
      const right = parseAnd();
      if (right.error || !right.fn) {
        return { error: right.error ?? 'Expected expression after ||' };
      }
      const prev = fn;
      const next = right.fn;
      fn = (entry, nodeMap) => prev(entry, nodeMap) || next(entry, nodeMap);
    }

    return { fn };
  }

  function parseAnd(): { fn?: PacketMatcher; error?: string } {
    const left = parseNot();
    if (left.error || !left.fn) return left;
    let fn = left.fn;

    while (peek()?.type === 'AND') {
      consume();
      const right = parseNot();
      if (right.error || !right.fn) {
        return { error: right.error ?? 'Expected expression after &&' };
      }
      const prev = fn;
      const next = right.fn;
      fn = (entry, nodeMap) => prev(entry, nodeMap) && next(entry, nodeMap);
    }

    return { fn };
  }

  function parseNot(): { fn?: PacketMatcher; error?: string } {
    if (peek()?.type === 'NOT') {
      consume();
      const inner = parseNot();
      if (inner.error || !inner.fn) {
        return { error: inner.error ?? 'Expected expression after !' };
      }
      const target = inner.fn;
      return { fn: (entry, nodeMap) => !target(entry, nodeMap) };
    }
    return parsePrimary();
  }

  function parsePrimary(): { fn?: PacketMatcher; error?: string } {
    const tok = peek();
    if (!tok) {
      return { error: 'Unexpected end of filter expression' };
    }

    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseOr();
      if (inner.error || !inner.fn) return inner;
      if (peek()?.type !== 'RPAREN') {
        return { error: 'Missing closing parenthesis ")"' };
      }
      consume();
      return inner;
    }

    if (tok.type === 'ATOM') {
      consume();
      const { matcher, error } = buildAtomMatcher(tok.value);
      if (error || !matcher) {
        return { error: error ?? 'Invalid filter token' };
      }
      return { fn: matcher };
    }

    return { error: 'Unexpected operator in filter expression' };
  }

  const parsed = parseOr();
  if (parsed.error || !parsed.fn) {
    return {
      valid: false,
      error: parsed.error ?? 'Invalid display filter syntax',
      matches: () => true,
    };
  }

  if (pos < tokens.length) {
    return {
      valid: false,
      error: 'Expected && or || between filter terms',
      matches: () => true,
    };
  }

  return {
    valid: true,
    matches: parsed.fn,
  };
}
