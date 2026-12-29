/** Works the sounds out beside the page, so the loader never waits for them. */
import { works } from './synth'

for (const [name, data] of works()) (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ name, data }, [data.buffer])
