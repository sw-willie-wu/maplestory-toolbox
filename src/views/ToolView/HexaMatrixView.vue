<script setup lang="ts">
import { reactive, computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { clampLevel, parseLevelInput } from '@/utils/mst/hexa_core'
import {
  CORE_TYPES,
  SLOT_COUNT,
  isUnlocked,
  summarizeFragments,
  migrateStorage,
  loadLevel,
  type CoreType
} from '@/utils/mst/hexa_matrix'
import imgHexaBg from '@/assets/img/hexa/bg.png'
import imgHexaLayer from '@/assets/img/hexa/layer.png'
import imgHexaBgSprite from '@/assets/img/hexa/sprite.png'
import imgCoreSkill from '@/assets/img/hexa/skill.png'
import imgCoreSkillLock from '@/assets/img/hexa/skill-lock.png'
import imgCoreMastery from '@/assets/img/hexa/mastery.png'
import imgCoreEnforce from '@/assets/img/hexa/enforce.png'
import imgCoreCommon from '@/assets/img/hexa/common.png'
import imgCoreCommonLock from '@/assets/img/hexa/common-lock.png'
import imgCoreSelect from '@/assets/img/hexa/core-select.png'

type CoreSlot = { lv: number; img: string; locked: boolean }

const UNLOCKED_IMG: Record<CoreType, string> = {
  skill: imgCoreSkill,
  mastery: imgCoreMastery,
  enforce: imgCoreEnforce,
  common: imgCoreCommon
}
const LOCKED_IMG: Partial<Record<CoreType, string>> = { skill: imgCoreSkillLock, common: imgCoreCommonLock }

const buildCorePower = (): Record<CoreType, Record<string, CoreSlot>> => {
  const power = {} as Record<CoreType, Record<string, CoreSlot>>
  CORE_TYPES.forEach((type) => {
    power[type] = {}
    for (let id = 0; id < SLOT_COUNT[type]; id++) {
      const locked = !isUnlocked(`${type}-${id}`)
      power[type][String(id)] = {
        lv: 0,
        img: locked ? (LOCKED_IMG[type] ?? UNLOCKED_IMG[type]) : UNLOCKED_IMG[type],
        locked
      }
    }
  })
  return power
}

const corePower = reactive(buildCorePower())

const coreHoverStatus = reactive({
  top: 15,
  left: 15,
  border: false,
  panel: false,
  name: '',
  current: reactive<CoreSlot>({ lv: 0, img: '', locked: true })
})

// Manual level input: the box edits a draft string so re-renders never overwrite
// what the user is typing; the draft snaps back to the real level on blur / Enter.
const draft = ref('')
const editing = ref(false)
const panelHovered = ref(false)

watch(
  () => [coreHoverStatus.name, coreHoverStatus.current.lv],
  () => {
    if (!editing.value) draft.value = String(coreHoverStatus.current.lv)
  },
  { immediate: true }
)

const forEachSlot = (fn: (key: string, slot: CoreSlot) => void) =>
  CORE_TYPES.forEach((type) => Object.entries(corePower[type]).forEach(([id, slot]) => fn(`${type}-${id}`, slot)))

// Clamps, writes the slot (same proxy as coreHoverStatus.current) and persists it.
const saveLevel = (key: string, lv: number) => {
  const [type, id] = key.split('-')
  const v = clampLevel(lv)
  corePower[type as CoreType][id].lv = v
  localStorage.setItem(key, String(v))
}

onMounted(() => {
  migrateStorage(localStorage)
  forEachSlot((key, slot) => {
    slot.lv = loadLevel(localStorage, key)
  })
})

const changeCoreValue = (coreName: string, diff: number) => {
  saveLevel(coreName, coreHoverStatus.current.lv + diff)
  draft.value = String(coreHoverStatus.current.lv)
}

const onLevelInput = (event: Event) => {
  draft.value = (event.target as HTMLInputElement).value
  const lv = parseLevelInput(draft.value)
  if (lv !== null) saveLevel(coreHoverStatus.name, lv)
}

const onLevelFocus = (event: FocusEvent) => {
  editing.value = true
  hoveredWhileEditing = null
  // Select all so typing replaces the level instead of appending to it.
  ;(event.target as HTMLInputElement).select()
}

const onLevelBlur = () => {
  editing.value = false
  draft.value = String(coreHoverStatus.current.lv)
  if (panelHovered.value) return
  // The mouse may already rest on another core (its mouseover was ignored while
  // editing and will not fire again), so open that core instead of just closing.
  const target = hoveredWhileEditing
  hoveredWhileEditing = null
  if (target) openCore(target)
  else coreHoverStatus.panel = false
}

// Leaving a core closes its panel after a short grace period, so the pointer can
// cross the gap from the core into the panel (entering the panel cancels it).
const PANEL_CLOSE_DELAY = 150
let panelCloseTimer: ReturnType<typeof setTimeout> | undefined

const cancelPanelClose = () => {
  clearTimeout(panelCloseTimer)
  panelCloseTimer = undefined
}

const schedulePanelClose = () => {
  if (editing.value || !coreHoverStatus.panel) return
  cancelPanelClose()
  panelCloseTimer = setTimeout(() => {
    if (!panelHovered.value && !editing.value) coreHoverStatus.panel = false
  }, PANEL_CLOSE_DELAY)
}

onBeforeUnmount(cancelPanelClose)

const onPanelEnter = () => {
  panelHovered.value = true
  cancelPanelClose()
}

const onBoardLeave = () => {
  hoveredWhileEditing = null
  if (editing.value) return
  coreHoverStatus.border = false
  schedulePanelClose()
}

const onPanelLeave = () => {
  panelHovered.value = false
  if (!editing.value) coreHoverStatus.panel = false
}

const resetAll = () => forEachSlot((key) => saveLevel(key, 0))

const finishAll = () =>
  forEachSlot((key, slot) => {
    if (!slot.locked) saveLevel(key, 30)
  })

// Core element (the .core-level child resolves to its parent) last hovered while editing.
let hoveredWhileEditing: HTMLElement | null = null

const openCore = (el: HTMLElement) => {
  const coreEl = el.classList.contains('core-level') ? (el.parentElement as HTMLElement) : el
  const rect = coreEl.getBoundingClientRect()
  coreHoverStatus.top = rect.top
  coreHoverStatus.left = rect.left
  coreHoverStatus.border = true
  cancelPanelClose()
  const name = coreEl.classList[1]
  const [type, id] = name.split('-')
  coreHoverStatus.name = name
  coreHoverStatus.current = corePower[type as CoreType][id]
  coreHoverStatus.panel = !coreHoverStatus.current.locked
  if (coreHoverStatus.panel) panelHovered.value = false
}

const hoverCore = (event: any) => {
  if (editing.value) {
    coreHoverStatus.border = event.target.classList.contains('core')
    hoveredWhileEditing = event.target.classList.contains('core') ? event.target : null
    return
  }
  if (event.target.classList.contains('core')) {
    openCore(event.target)
  } else {
    coreHoverStatus.border = false
    schedulePanelClose()
  }
}

const summary = computed(() =>
  summarizeFragments(
    Object.fromEntries(
      CORE_TYPES.flatMap((t) => Object.entries(corePower[t]).map(([id, c]) => [`${t}-${id}`, c.lv]))
    )
  )
)
const percent = (current: number, total: number) => ((current / total) * 100).toFixed(2)
</script>

<template>
  <div>
    <div class="row g-2 align-items-center justify-content-center custom-container">
      <div class="col-12 col-xl-6">
        <div class="matrix-canvas" @mouseover="hoverCore" @mouseleave="onBoardLeave">
          <img :src="imgHexaBg" class="matrix-bg" />
          <img :src="imgHexaLayer" class="matrix-lyr" />
          <div class="matrix-bg-sprite" :style="{ backgroundImage: `url(${imgHexaBgSprite})` }"></div>
          <div v-for="(coreData, coreType) in corePower" :key="coreType">
            <div v-for="(coreInfo, coreID) in coreData" :key="`${coreType}-${coreID}`">
              <div class="core" :class="`${coreType}-${coreID}`" :style="{ backgroundImage: `url(${coreInfo.img})` }">
                <div v-if="coreInfo.locked === false" class="core core-level">{{ coreInfo.lv }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-12 col-xl-4">
        <div class="row gx-0 gy-4">
          <div class="card">
            <div class="card-content">
              <b>核心完成進度 (依碎片需求量計算)</b>
              <hr>
              <div class="card-content">
                起源核心：{{ percent(summary.byType.skill.current, summary.byType.skill.total) }} %&nbsp;&nbsp;&nbsp;( {{
                  summary.byType.skill.current }} / {{ summary.byType.skill.total }} )<br><br>
                精通核心：{{ percent(summary.byType.mastery.current, summary.byType.mastery.total) }} %&nbsp;&nbsp;&nbsp;( {{
                  summary.byType.mastery.current }} / {{ summary.byType.mastery.total }} )<br><br>
                強化核心：{{ percent(summary.byType.enforce.current, summary.byType.enforce.total) }} %&nbsp;&nbsp;&nbsp;( {{
                  summary.byType.enforce.current }} / {{ summary.byType.enforce.total }} )<br><br>
                共用核心：{{ percent(summary.byType.common.current, summary.byType.common.total) }} %&nbsp;&nbsp;&nbsp;( {{
                  summary.byType.common.current }} / {{ summary.byType.common.total }} )<br>
              </div>
              <hr>
              <b>總計：{{ percent(summary.current, summary.total) }} %&nbsp;&nbsp;&nbsp;( {{
                  summary.current }} / {{ summary.total }} )</b>
            </div>
          </div>
        </div>
        <br><br>
        <div class="row gx-3">
          <div class="col-1"></div>
          <button class="btn btn-secondary col-5 me-1" @click="resetAll">全部重置</button>
          <button class="btn btn-secondary col-5" @click="finishAll">全部完成</button>
        </div>
      </div>
    </div>
    <img v-if="coreHoverStatus.border" class="core core-select" :src="imgCoreSelect"
      :style="{ top: `${coreHoverStatus.top}px`, left: `${coreHoverStatus.left}px` }" />
    <div v-if="coreHoverStatus.panel" class="core-level-panel"
      :style="{ top: `${coreHoverStatus.top}px`, left: `${coreHoverStatus.left}px` }"
      @mouseenter="onPanelEnter" @mouseleave="onPanelLeave">
      <button :disabled="coreHoverStatus.current.lv <= 0" @click="changeCoreValue(coreHoverStatus.name, -1)">−</button>
      <input class="level-input" type="text" inputmode="numeric" aria-label="核心等級" :value="draft"
        @input="onLevelInput" @focus="onLevelFocus" @blur="onLevelBlur"
        @keydown.enter="($event.target as HTMLInputElement).blur()" />
      <button :disabled="coreHoverStatus.current.lv >= 30" @click="changeCoreValue(coreHoverStatus.name, 1)">+</button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.custom-container {
  min-height: 80vh;
}

.matrix-canvas {
  width: 506px;
  height: 507px;
  position: relative;
  margin: auto;
  z-index: 0;
  background-color: rgba(0, 0, 0, 0.85);
  border-radius: 5%;
}

.matrix-bg {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  border-radius: 5%;
}

.matrix-lyr {
  position: absolute;
  top: 22px;
  left: 30px;
  z-index: 3;
}

@keyframes sprite {
  to {
    background-position: -6800px;
  }
}

.matrix-bg-sprite {
  position: absolute;
  top: 0px;
  left: 0px;
  z-index: 2;
  height: 456px;
  width: 425px;
  animation: sprite 1.6s steps(16) infinite;
}

.core-level {
  font-size: 2rem;
  color: rgb(235, 235, 235);
  padding-top: 20px;
  text-align: center;
}

.core-level-panel {
  position: absolute;
  background-color: var(--color-card);
  width: 9rem;
  height: 3rem;
  border-radius: 6px;
  z-index: 10;
  text-align: center;
  font-size: 2rem;
  line-height: 1.5rem;
  box-shadow: 0 1px 4px 0 var(--color-shadow);
  margin-top: 15px;
  margin-left: 70px;

  button {
    margin-top: .5rem;
    padding-bottom: .5rem;
    border: 0;
    background-color: var(--color-card);

    &:hover {
      box-shadow: 0 1px 4px 0 var(--color-shadow);
    }

    &:active {
      box-shadow: 0 0 4px 0 var(--color-shadow);
      transform: translateY(1px);
    }
  }

  .level-input {
    width: 3rem;
    margin: .5rem .25rem 0;
    padding: 0;
    border: 0;
    border-radius: 4px;
    box-shadow: inset 0 0 3px 0 var(--color-shadow);
    background-color: var(--color-card);
    color: inherit;
    font-size: 1.25rem;
    line-height: 2rem;
    text-align: center;
    vertical-align: top;
  }
}

// The selection frame sits on top of the hovered core; let the pointer reach the core
// underneath, otherwise re-entering the same core never fires mouseover.
.core-select {
  pointer-events: none;
}

.core {
  position: absolute;
  z-index: 4;
  width: 68px;
  height: 78px;

  &.skill-0 {
    top: 142px;
    left: 170px;
  }

  &.skill-1 {
    top: 142px;
    left: 100px;
  }

  &.skill-2 {
    top: 82px;
    left: 135px;
  }

  &.skill-3 {
    top: 82px;
    left: 65px;
  }

  &.skill-4 {
    top: 22px;
    left: 100px;
  }

  &.skill-5 {
    top: 22px;
    left: 30px;
  }

  &.mastery-0 {
    top: 142px;
    left: 268px;
  }

  &.mastery-1 {
    top: 82px;
    left: 303px;
  }

  &.mastery-2 {
    top: 82px;
    left: 373px;
  }

  &.mastery-3 {
    top: 22px;
    left: 408px;
  }

  &.enforce-0 {
    top: 286px;
    left: 170px;
  }

  &.enforce-1 {
    top: 346px;
    left: 135px;
  }

  &.enforce-2 {
    top: 346px;
    left: 65px;
  }

  &.enforce-3 {
    top: 406px;
    left: 30px;
  }

  &.common-0 {
    top: 286px;
    left: 268px;
  }

  &.common-1 {
    top: 346px;
    left: 303px;
  }

  &.common-2 {
    top: 346px;
    left: 373px;
  }

  &.common-3 {
    top: 406px;
    left: 408px;
  }
}
</style>