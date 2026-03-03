<template>
    <div class="modal-backdrop" v-if="ui.isVisible" @click.self="handleBackdropClick">
        <!-- Alert & Confirm Modal content -->
        <div class="modal-content" v-if="ui.dialogType === 'alert' || ui.dialogType === 'confirm'">
            <div class="modal-header">
                <h2 class="modal-title">{{ ui.title || (ui.dialogType === 'alert' ? 'ℹ️ 알림' : '') }}</h2>
                <button v-if="ui.dialogType === 'confirm'" class="btn-icon-close" @click="ui.resolveConfirm(false)"
                    :disabled="ui.isConfirmLoading">✕</button>
            </div>

            <div class="modal-body">
                <p class="modal-msg" v-html="ui.message"></p>
            </div>

            <div class="modal-footer" :class="{ 'center-footer': ui.dialogType === 'alert' }">
                <template v-if="ui.dialogType === 'alert'">
                    <button class="btn btn-primary" @click="ui.hideDialog">확인</button>
                </template>
                <template v-else-if="ui.dialogType === 'confirm'">
                    <button class="btn btn-ghost" @click="ui.resolveConfirm(false)"
                        :disabled="ui.isConfirmLoading">취소</button>
                    <button class="btn" :class="ui.danger ? 'btn-danger' : 'btn-primary'"
                        @click="ui.resolveConfirm(true)" :disabled="ui.isConfirmLoading">
                        <span v-if="ui.isConfirmLoading" class="spin">⟳</span>
                        <span v-else>{{ ui.confirmLabel }}</span>
                    </button>
                </template>
            </div>
        </div>

        <!-- Global Loading Overlay -->
        <div class="loading-content" v-else-if="ui.dialogType === 'loading'">
            <div class="loader-spinner"></div>
            <p class="loader-msg">{{ ui.message }}</p>
        </div>
    </div>
</template>

<script setup>
import { useUiStore } from '../stores/uiStore'

const ui = useUiStore()

function handleBackdropClick() {
    if (ui.dialogType === 'alert') {
        ui.hideDialog()
    } else if (ui.dialogType === 'confirm') {
        ui.resolveConfirm(false)
    }
    // Do nothing for 'loading'
}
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
    animation: fadeIn 0.2s ease;
}

.modal-content {
    background: var(--bg-surface);
    border-radius: var(--radius);
    width: 320px;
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
    font-size: 16px;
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
    padding: 24px 20px 20px;
}

.modal-msg {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
    color: var(--text-secondary);
    text-align: center;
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

.center-footer {
    justify-content: center;
}

.btn {
    padding: 8px 32px;
    font-size: 14px;
    border-radius: 20px;
    border: none;
    cursor: pointer;
    font-weight: 500;
}

.btn:has(.spin) {
    min-width: 80px;
}

.btn-primary {
    background: var(--accent);
    color: white;
}

.btn-primary:hover:not(:disabled) {
    filter: brightness(0.9);
}

.btn-danger {
    background: #e74c3c;
    color: white;
}

.btn-danger:hover:not(:disabled) {
    filter: brightness(0.9);
}

.btn-ghost {
    background: transparent;
    color: var(--text-secondary);
}

.btn-ghost:hover:not(:disabled) {
    background: var(--bg-modifier-hover);
}

.btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

.spin {
    display: inline-block;
    animation: spin 0.8s linear infinite;
}

/* Loading Overlay Styles */
.loading-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    animation: scaleIn 0.2s ease;
}

.loader-spinner {
    width: 48px;
    height: 48px;
    border: 4px solid rgba(255, 255, 255, 0.2);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 1s infinite linear;
}

.loader-msg {
    color: white;
    font-weight: 500;
    font-size: 15px;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    margin: 0;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}

@keyframes slideUp {
    from {
        transform: translateY(15px);
        opacity: 0;
    }

    to {
        transform: translateY(0);
        opacity: 1;
    }
}

@keyframes fadeIn {
    from {
        opacity: 0;
    }

    to {
        opacity: 1;
    }
}

@keyframes scaleIn {
    from {
        transform: scale(0.9);
        opacity: 0;
    }

    to {
        transform: scale(1);
        opacity: 1;
    }
}
</style>
