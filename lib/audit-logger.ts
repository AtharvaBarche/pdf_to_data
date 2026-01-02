export interface AuditLog {
  timestamp: Date
  action: string
  details: Record<string, unknown>
  sessionId: string
  status: "success" | "error"
}

class AuditLogger {
  private logs: AuditLog[] = []
  private sessionId: string

  constructor() {
    this.sessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  log(action: string, details: Record<string, unknown>, status: "success" | "error" = "success"): void {
    this.logs.push({
      timestamp: new Date(),
      action,
      details,
      sessionId: this.sessionId,
      status,
    })
  }

  getLogs(): AuditLog[] {
    return [...this.logs]
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2)
  }

  clear(): void {
    this.logs = []
  }

  getSessionId(): string {
    return this.sessionId
  }
}

export const auditLogger = new AuditLogger()
