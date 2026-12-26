import { SarvamAIError, SarvamAITimeoutError, type SarvamAIClient, type SarvamAI } from 'sarvamai'
import { Sarvam } from '../server/sarvam.ts'
import { Fault } from '../server/fault.ts'

// Share the classroom's prompts and validation. CLI measurements send one request per arm.
export class SdkTutor extends Sarvam {
  private client: SarvamAIClient
  constructor(client: SarvamAIClient) {
    super('')
    this.client = client
  }
  protected override async complete(body: SarvamAI.CreateChatCompletionV2Request, signal: AbortSignal) {
    try {
      return await this.client.chat.completionsV2(
        { ...body, stream: false },
        { abortSignal: signal, timeoutInSeconds: 35, maxRetries: 0 },
      )
    } catch (error) {
      if (signal.aborted || error instanceof SarvamAITimeoutError) throw new Fault(504, 'timeout')
      const status = error instanceof SarvamAIError ? error.statusCode : undefined
      if (status === 401 || status === 403) throw new Fault(503, 'credentials')
      if (status === 402) throw new Fault(503, 'credits')
      if (status === 429) throw new Fault(429, 'rate')
      throw new Fault(502, 'provider')
    }
  }
}
