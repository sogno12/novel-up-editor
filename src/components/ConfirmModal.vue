<template>
    <div class="modal-backdrop" v-if="confirm.isVisible" @click.self="confirm.cancel">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title">{{ confirm.title }}</h2>
                <button class="btn-icon-close" @click="confirm.cancel" :disabled="confirm.isLoading">✕</button>
            </div>

            <div class="modal-body">
                <p class="confirm-msg" v-html="confirm.message"></p>
            </div>

            <div class="modal-footer">
                <button class="btn btn-ghost" @click="confirm.cancel" :disabled="confirm.isLoading">취소</button>
                <button class="btn" :class="confirm.danger ? 'btn-danger' : 'btn-primary'" @click="confirm.confirm"
                    :disabled="confirm.isLoading">
                    <span v-if="confirm.isLoading" class="spin">⟳</span>
                    <span v-else>{{ confirm.confirmLabel }}</span>
                </button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { useConfirmStore } from '../stores/confirmStore'
const confirm = useConfirmStore()
</script>

<style scoped>
.modal-backdrop {
    position: fixed;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(2px);
    z-index: 9999;
}

.modal-content {
    background: var(--bg-surface);
    border-radius: var(--radius);
    width: 340px;
    display: flex;
    flex-direction: column;
    box-shadow: var(--shadow);
    border: 1px solid var(--border);
    overflow: hidden;
    animation: slideUp 0.2s ease;
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border-soft);
}

.modal-title {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
}

.btn-icon-close {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-muted);
    font-size: 14px;
    padding: 4px;
    border-radius: 4px;
    transition: color 0.15s;
}

.btn-icon-close:hover:not(:disabled) {
    color: var(--text-primary);
}

.btn-icon-close:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.modal-body {
    padding: 20px 20px 16px;
}

.confirm-msg {
    margin: 0;
    font-size: 14px;
    line-height: 1.7;
    color: var(--text-secondary);
    word-break: keep-all;
}

.modal-footer {
    padding: 12px 20px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    border-top: 1px solid var(--border-soft);
    background: var(--bg-base);
}

.spin {
    display: inline-block;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}

@keyframes slideUp {
    from {
        transform: translateY(12px);
        opacity: 0;
    }

    to {
        transform: translateY(0);
        opacity: 1;
    }
}
</style>
