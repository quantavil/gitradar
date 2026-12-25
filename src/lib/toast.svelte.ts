export interface ToastAction {
  label: string
  run: () => void
}

class ToastStore {
  current = $state.raw<{ id: number; message: string; action?: ToastAction } | null>(null)
  #id = 0

  show(message: string, action?: ToastAction): void {
    this.current = { id: ++this.#id, message, action }
  }

  clear(): void {
    this.current = null
  }
}

export const toast = new ToastStore()
