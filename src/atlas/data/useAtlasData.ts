import { useEffect, useState } from 'react'
import { loadAtlasFiles, type AtlasData } from './atlasFiles'

export const statusLabels = {
  loading: 'Загрузка данных…',
  waiting: 'Данные готовятся',
  error: 'Данные не загрузились',
}

type AtlasState = { status: keyof typeof statusLabels } | { status: 'loaded'; data: AtlasData }

export function useAtlasData() {
  const [state, setState] = useState<AtlasState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    void loadAtlasFiles(controller.signal).then(data => {
      if (controller.signal.aborted) return
      setState(data ? { status: 'loaded', data } : { status: 'waiting' })
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'error' })
    })

    return () => controller.abort()
  }, [])

  return state
}
