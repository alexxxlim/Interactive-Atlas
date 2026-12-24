import { useEffect, useState } from 'react'
import { loadAtlasFiles } from './atlasFiles'

export type AtlasStatus = 'loading' | 'waiting' | 'loaded' | 'error'

export const statusLabels: Record<AtlasStatus, string> = {
  loading: 'Загрузка данных…',
  waiting: 'Данные готовятся',
  loaded: 'Файлы загружены',
  error: 'Данные не загрузились',
}

export function useAtlasStatus() {
  const [status, setStatus] = useState<AtlasStatus>('loading')

  useEffect(() => {
    const controller = new AbortController()
    void loadAtlasFiles(controller.signal).then(({ regions, indicators, observations, ageSex }) => {
      if (controller.signal.aborted) return
      const hasData = [regions.features, indicators, observations, ageSex].some((rows) => rows.length > 0)
      setStatus(hasData ? 'loaded' : 'waiting')
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('error')
    })

    return () => controller.abort()
  }, [])

  return status
}
