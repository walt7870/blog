<script setup>
import { ref } from 'vue'
import './lab.css'
const props = defineProps({ questions: { type: Array, required: true } })
const picked = ref(props.questions.map(() => null))
</script>

<template>
  <div class="lab quiz">
    <fieldset v-for="(q, i) in questions" :key="q.ask">
      <legend>{{ i + 1 }}. {{ q.ask }}</legend>
      <div class="lab-bar">
        <button v-for="(o, j) in q.options" :key="o" type="button" :aria-pressed="picked[i] === j" @click="picked[i] = j">{{ o }}</button>
      </div>
      <p v-if="picked[i] !== null" role="status"><b>{{ picked[i] === q.answer ? '✓ 对了。' : '✗ 再想想。' }}</b>{{ picked[i] === q.answer ? q.why : q.hint }}</p>
    </fieldset>
  </div>
</template>

<style scoped>
fieldset { margin: 0; padding: 8px 0; border: 0; }
legend { padding: 0; margin-bottom: 8px; font-weight: 700; font-size: 15px; }
</style>
