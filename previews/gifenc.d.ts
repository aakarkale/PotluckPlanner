declare module 'gifenc' {
  interface FrameOptions {
    palette?: [number, number, number][]
    /** Milliseconds. */
    delay?: number
    /** 0 loops forever. */
    repeat?: number
  }
  export function GIFEncoder(): {
    writeFrame(pixels: Uint8Array, width: number, height: number, options?: FrameOptions): void
    finish(): void
    bytes(): Uint8Array
  }
}
