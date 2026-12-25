export class Fault extends Error {
  status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}
