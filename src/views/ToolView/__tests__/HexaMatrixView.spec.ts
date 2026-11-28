import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import HexaMatrixView from '../HexaMatrixView.vue'

describe('HexaMatrixView level panel', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    wrapper = mount(HexaMatrixView, { attachTo: document.body })
  })

  afterEach(() => {
    wrapper.unmount()
    vi.useRealTimers()
  })

  const panel = () => wrapper.find('.core-level-panel')
  const hover = (sel: string) => wrapper.find(sel).trigger('mouseover')

  it('opens when hovering an unlocked core', async () => {
    await hover('.skill-0')
    expect(panel().exists()).toBe(true)
  })

  it('closes after the mouse leaves the core onto the board', async () => {
    await hover('.skill-0')
    await hover('.matrix-bg')
    await vi.advanceTimersByTimeAsync(300)
    expect(panel().exists()).toBe(false)
  })

  it('closes after the mouse leaves the board entirely', async () => {
    await hover('.skill-0')
    await wrapper.find('.matrix-canvas').trigger('mouseleave')
    await vi.advanceTimersByTimeAsync(300)
    expect(panel().exists()).toBe(false)
  })

  it('stays open when the mouse moves from the core into the panel', async () => {
    await hover('.skill-0')
    await hover('.matrix-bg')
    await panel().trigger('mouseenter')
    await vi.advanceTimersByTimeAsync(300)
    expect(panel().exists()).toBe(true)
  })

  it('blurring while the mouse rests on another core opens that core', async () => {
    localStorage.setItem('hexa-schema', '2')
    localStorage.setItem('skill-1', '7')
    wrapper.unmount()
    wrapper = mount(HexaMatrixView, { attachTo: document.body })
    await hover('.skill-0')
    await panel().trigger('mouseenter')
    await wrapper.find('.level-input').trigger('focus')
    await panel().trigger('mouseleave')
    await hover('.skill-1')
    expect((wrapper.find('.level-input').element as HTMLInputElement).value).toBe('0')
    await wrapper.find('.level-input').trigger('blur')
    expect(panel().exists()).toBe(true)
    expect((wrapper.find('.level-input').element as HTMLInputElement).value).toBe('7')
  })

  it('blurring after the mouse left the board just closes the panel', async () => {
    await hover('.skill-0')
    await panel().trigger('mouseenter')
    await wrapper.find('.level-input').trigger('focus')
    await panel().trigger('mouseleave')
    await hover('.skill-1')
    await wrapper.find('.matrix-canvas').trigger('mouseleave')
    await wrapper.find('.level-input').trigger('blur')
    expect(panel().exists()).toBe(false)
  })

  it('selects the whole value on focus so typing replaces it', async () => {
    await hover('.skill-0')
    const input = wrapper.find('.level-input').element as HTMLInputElement
    input.value = '5'
    await wrapper.find('.level-input').trigger('focus')
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 1])
  })

  it('stays open while typing even if the mouse leaves', async () => {
    await hover('.skill-0')
    await panel().trigger('mouseenter')
    await wrapper.find('.level-input').trigger('focus')
    await panel().trigger('mouseleave')
    await hover('.matrix-bg')
    await vi.advanceTimersByTimeAsync(300)
    expect(panel().exists()).toBe(true)
  })
})
