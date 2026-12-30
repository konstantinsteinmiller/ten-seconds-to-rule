/** Works the sounds out beside the page, so the loader never waits for them. Asked for by name; answers with an empty name when done. */
import { works } from './synth'

const tell = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent<string[]>) => void) | null }
tell.onmessage = e => { for (const [name, data] of works(e.data)) tell.postMessage({ name, data }, [data.buffer]); tell.postMessage({ name: '' }) }
