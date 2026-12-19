import { lazy } from 'react'

let module: ReturnType<typeof load> | undefined

function load() {
  return import('./Minigame')
}

export function preloadMinigames() {
  module ??= load().catch(error => {
    module = undefined
    throw error
  })
  return module
}

export const Minigame = lazy(preloadMinigames)
