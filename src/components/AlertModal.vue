<template>
    <div class="modal-backdrop" v-if="alertStore.isVisible" @click.self="alertStore.hideAlert">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title">ℹ️ {{ alertStore.title }}</h2>
            </div>

            <div class="modal-body">
                <p class="alert-msg">
                    {{ alertStore.message }}
                </p>
            </div>

            <div class="modal-footer">
                <button class="btn btn-primary" @click="alertStore.hideAlert">확인</button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { useAlertStore } from '../stores/alertStore'

const alertStore = useAlertStore()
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
    width: 320px;
    display: flex;
    flex-direction: column;
    box-shadow: var(--shadow);
    border: 1px solid var(--border);
    overflow: hidden;
    animation: slideUp 0.2s ease;
}

.modal-header {
    padding: 16px 20px;
    border-bottom: 1px solid var(--border-soft);
}

.modal-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    gap: 8px;
}

.modal-body {
    padding: 24px 20px;
}

.alert-msg {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-secondary);
    text-align: center;
    word-break: keep-all;
}

.modal-footer {
    padding: 12px 20px;
    display: flex;
    justify-content: center;
    border-top: 1px solid var(--border-soft);
    background: var(--bg-base);
}

.btn {
    padding: 8px 32px;
    font-size: 14px;
    border-radius: 20px;
    border: none;
    cursor: pointer;
    font-weight: 500;
}

.btn-primary {
    background: var(--accent);
    color: white;
}

.btn-primary:hover {
    filter: brightness(0.9);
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
</style>
