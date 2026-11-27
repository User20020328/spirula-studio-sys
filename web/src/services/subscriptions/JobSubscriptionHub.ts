type Listener<T> = (payload: T) => void

interface RunningTimer {
  key: string
  timer: ReturnType<typeof setInterval>
}

const timers = new Map<string, RunningTimer>()

export class JobSubscriptionHub {
  private listeners = new Map<string, Set<Listener<unknown>>>()

  subscribe<T>(channel: string, listener: Listener<T>): () => void {
    if (!this.listeners.has(channel)) this.listeners.set(channel, new Set())
    this.listeners.get(channel)!.add(listener as Listener<unknown>)
    return () => {
      this.listeners.get(channel)?.delete(listener as Listener<unknown>)
    }
  }

  emit<T>(channel: string, payload: T) {
    this.listeners.get(channel)?.forEach((fn) => fn(payload))
  }

  startInterval(key: string, fn: () => void, ms: number) {
    this.stopInterval(key)
    const timer = setInterval(fn, ms)
    timers.set(key, { key, timer })
  }

  stopInterval(key: string) {
    const row = timers.get(key)
    if (row) {
      clearInterval(row.timer)
      timers.delete(key)
    }
  }
}

export const jobHub = new JobSubscriptionHub()

export const channels = {
  datasetJob: (id: string) => `dataset-job:${id}`,
  trainingTask: (id: string) => `training-task:${id}`,
  reportJob: (id: string) => `report-job:${id}`,
}