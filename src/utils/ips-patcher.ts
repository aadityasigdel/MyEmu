/**
 * IPS Patcher - Applies IPS patches to ROM buffers
 *
 * IPS Format:
 *   Header: "PATCH" (5 bytes)
 *   Records: [offset(3 bytes) | size(2 bytes) | data(size bytes)]
 *   RLE Record: [offset(3 bytes) | 0x0000(2 bytes) | rleSize(2 bytes) | rleByte(1 byte)]
 *   Footer: "EOF" (3 bytes)
 */

export interface PatchResult {
  success: boolean;
  message: string;
  patchedBuffer?: ArrayBuffer;
  recordCount?: number;
}

/** Apply an IPS patch to a ROM buffer */
export function applyIpsPatch(romBuffer: ArrayBuffer, patchBuffer: ArrayBuffer): PatchResult {
  const patch = new DataView(patchBuffer);
  const patchBytes = new Uint8Array(patchBuffer);

  // Verify PATCH header
  const header = String.fromCharCode(patchBytes[0], patchBytes[1], patchBytes[2], patchBytes[3], patchBytes[4]);
  if (header !== 'PATCH') {
    return { success: false, message: 'Invalid IPS file: missing PATCH header.' };
  }

  // Create a mutable copy of the ROM
  let output = new Uint8Array(romBuffer.byteLength);
  output.set(new Uint8Array(romBuffer));

  let offset = 5; // Skip "PATCH"
  let recordCount = 0;

  while (offset + 3 <= patchBuffer.byteLength) {
    // Check for EOF
    if (patchBytes[offset] === 0x45 && patchBytes[offset + 1] === 0x4F && patchBytes[offset + 2] === 0x46) {
      break; // "EOF"
    }

    // Read 3-byte offset
    const recordOffset = (patchBytes[offset] << 16) | (patchBytes[offset + 1] << 8) | patchBytes[offset + 2];
    offset += 3;

    if (offset + 2 > patchBuffer.byteLength) {
      return { success: false, message: `Unexpected end of patch at record ${recordCount + 1}.` };
    }

    // Read 2-byte size
    const size = (patchBytes[offset] << 8) | patchBytes[offset + 1];
    offset += 2;

    if (size === 0) {
      // RLE record
      if (offset + 3 > patchBuffer.byteLength) {
        return { success: false, message: `Unexpected end of RLE record at record ${recordCount + 1}.` };
      }
      const rleSize = (patchBytes[offset] << 8) | patchBytes[offset + 1];
      offset += 2;
      const rleByte = patchBytes[offset];
      offset += 1;

      // Expand output if needed
      if (recordOffset + rleSize > output.length) {
        const newOutput = new Uint8Array(recordOffset + rleSize);
        newOutput.set(output);
        output = newOutput;
      }

      output.fill(rleByte, recordOffset, recordOffset + rleSize);
    } else {
      // Normal record
      if (offset + size > patchBuffer.byteLength) {
        return { success: false, message: `Unexpected end of data at record ${recordCount + 1}.` };
      }

      // Expand output if needed
      if (recordOffset + size > output.length) {
        const newOutput = new Uint8Array(recordOffset + size);
        newOutput.set(output);
        output = newOutput;
      }

      output.set(patchBytes.slice(offset, offset + size), recordOffset);
      offset += size;
    }

    recordCount++;
  }

  return {
    success: true,
    message: `Successfully applied ${recordCount} patch record(s).`,
    patchedBuffer: output.buffer,
    recordCount,
  };
}

/** Patch format info for the UI */
export const PATCH_FORMAT_INFO = {
  ips: {
    name: 'IPS (International Patching System)',
    description: 'The original ROM patching format. Simple offset-based binary patches with optional RLE compression.',
    supported: true,
    maxSize: '16 MB (24-bit offset limit)',
    features: ['Simple offset + data records', 'RLE compression for repeated bytes', 'No checksum verification'],
  },
  bps: {
    name: 'BPS (Beat Patching System)',
    description: 'Modern patch format with CRC32 checksums for source, target, and patch integrity.',
    supported: false,
    maxSize: 'Variable-length encoding (unlimited)',
    features: ['CRC32 source/target verification', 'Variable-length encoding', 'Copy/insert operations'],
  },
  ups: {
    name: 'UPS (Universal Patching System)',
    description: 'XOR-based patching with CRC32 validation. Can patch and unpatch bidirectionally.',
    supported: false,
    maxSize: 'Variable-length encoding (unlimited)',
    features: ['XOR-based (bidirectional)', 'CRC32 validation', 'Variable-length encoding'],
  },
  xdelta: {
    name: 'xdelta (VCDIFF)',
    description: 'Binary delta format using VCDIFF encoding. Efficient for large ROM patches (3DS, NDS).',
    supported: false,
    maxSize: 'Unlimited',
    features: ['VCDIFF encoding', 'Very efficient deltas', 'Used for large ROMs'],
  },
};

/** Trigger a file download from an ArrayBuffer */
export function downloadBuffer(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
