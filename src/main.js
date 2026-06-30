import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'

// Vuetify
import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { aliases, mdi } from 'vuetify/iconsets/mdi'

// MDI CSS
import '@mdi/font/css/materialdesignicons.css'

// 🎨 Custom Global CSS Architecture
import './styles/common.css'
import './styles/sidebar.css'
import './styles/content.css'

const customDarkTheme = {
  dark: true,
  colors: {
    background: '#121212',
    surface: '#1E1E1E',
    primary: '#9c27b0',
    secondary: '#03dac6',
    error: '#cf6679',
    info: '#2196f3',
    success: '#4caf50',
    warning: '#fb8c00',
  },
}

const customLightTheme = {
  dark: false,
  colors: {
    background: '#FAFAFA',
    surface: '#FFFFFF',
    primary: '#1A237E',
    secondary: '#03dac6',
  }
}

const customSepiaTheme = {
  dark: false,
  colors: {
    background: '#F4ECD8',
    surface: '#EADFCA',
    primary: '#705D49',
    secondary: '#433422',
  }
}

const vuetify = createVuetify({
  components,
  directives,
  theme: {
    defaultTheme: 'dark',
    themes: {
      dark: customDarkTheme,
      light: customLightTheme,
      sepia: customSepiaTheme
    },
  },
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: {
      mdi,
    },
  },
})

const app = createApp(App)
app.use(createPinia())
app.use(vuetify)
app.mount('#app')
