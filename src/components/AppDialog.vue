<script setup lang="ts">
import { ref, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = defineProps<{ open: boolean; title: string; headingId: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
watch([() => props.open, dialog], ([open, element]) => {
  if (open && element && !element.open) element.showModal()
  if (!open && element?.open) element.close()
}, { flush: 'post' })
</script>

<template>
  <dialog ref="dialog" class="dialog" :aria-labelledby="headingId" @cancel.prevent="emit('close')"
    @click.self="emit('close')">
    <div class="dialog-surface">
      <header class="dialog-heading">
        <h2 :id="headingId">{{ title }}</h2>
        <button type="button" class="icon-button" aria-label="关闭弹窗" autofocus @click="emit('close')"><X :size="20" /></button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
