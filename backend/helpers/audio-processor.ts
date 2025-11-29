/**
 * Audio processing utilities for handling TTS/STT audio streams
 */

export interface AudioChunk {
  data: Buffer;
  sampleRate: number;
  channels: number;
}

export class AudioProcessor {
  /**
   * Convert raw PCM audio to WAV format
   */
  static pcmToWav(
    pcmBuffer: Buffer,
    sampleRate: number = 16000,
    channels: number = 1,
    bitDepth: number = 16
  ): Buffer {
    const blockAlign = (channels * bitDepth) / 8;
    const byteRate = sampleRate * blockAlign;
    const dataSize = pcmBuffer.length;
    const wavHeaderSize = 44;

    const wavBuffer = Buffer.alloc(wavHeaderSize + dataSize);

    // RIFF header
    wavBuffer.write('RIFF', 0);
    wavBuffer.writeUInt32LE(36 + dataSize, 4);
    wavBuffer.write('WAVE', 8);

    // fmt chunk
    wavBuffer.write('fmt ', 12);
    wavBuffer.writeUInt32LE(16, 16); // fmt chunk size
    wavBuffer.writeUInt16LE(1, 20); // audio format (1 = PCM)
    wavBuffer.writeUInt16LE(channels, 22);
    wavBuffer.writeUInt32LE(sampleRate, 24);
    wavBuffer.writeUInt32LE(byteRate, 28);
    wavBuffer.writeUInt16LE(blockAlign, 32);
    wavBuffer.writeUInt16LE(bitDepth, 34);

    // data chunk
    wavBuffer.write('data', 36);
    wavBuffer.writeUInt32LE(dataSize, 40);

    // Write PCM data
    pcmBuffer.copy(wavBuffer, wavHeaderSize);

    return wavBuffer;
  }

  /**
   * Extract PCM data from WAV file
   */
  static wavToPcm(wavBuffer: Buffer): Buffer {
    // Skip WAV header (44 bytes)
    return wavBuffer.slice(44);
  }

  /**
   * Combine multiple audio buffers
   */
  static combineAudioBuffers(buffers: Buffer[]): Buffer {
    return Buffer.concat(buffers);
  }

  /**
   * Resample audio (simple implementation)
   * For production, use a proper resampling library
   */
  static resample(
    buffer: Buffer,
    fromRate: number,
    toRate: number
  ): Buffer {
    if (fromRate === toRate) {
      return buffer;
    }

    // Simple linear interpolation
    const ratio = toRate / fromRate;
    const newLength = Math.floor(buffer.length * ratio);
    const resampled = Buffer.alloc(newLength);

    for (let i = 0; i < newLength; i += 2) {
      const sourceIndex = Math.floor((i / 2) / ratio) * 2;
      if (sourceIndex + 1 < buffer.length) {
        resampled[i] = buffer[sourceIndex];
        resampled[i + 1] = buffer[sourceIndex + 1];
      }
    }

    return resampled;
  }

  /**
   * Detect silence in audio buffer
   */
  static detectSilence(
    buffer: Buffer,
    threshold: number = 500
  ): boolean {
    let sum = 0;
    for (let i = 0; i < buffer.length; i += 2) {
      const sample = buffer.readInt16LE(i);
      sum += Math.abs(sample);
    }

    const average = sum / (buffer.length / 2);
    return average < threshold;
  }

  /**
   * Normalize audio volume
   */
  static normalizeVolume(buffer: Buffer, targetLevel: number = 0.8): Buffer {
    // Find max amplitude
    let maxAmplitude = 0;
    for (let i = 0; i < buffer.length; i += 2) {
      const sample = Math.abs(buffer.readInt16LE(i));
      if (sample > maxAmplitude) {
        maxAmplitude = sample;
      }
    }

    if (maxAmplitude === 0) {
      return buffer;
    }

    // Calculate scaling factor
    const maxValue = 32767; // Max value for 16-bit audio
    const scaleFactor = (maxValue * targetLevel) / maxAmplitude;

    // Apply scaling
    const normalized = Buffer.alloc(buffer.length);
    for (let i = 0; i < buffer.length; i += 2) {
      const sample = buffer.readInt16LE(i);
      const scaled = Math.round(sample * scaleFactor);
      const clamped = Math.max(-32768, Math.min(32767, scaled));
      normalized.writeInt16LE(clamped, i);
    }

    return normalized;
  }
}
