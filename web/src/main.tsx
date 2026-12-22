import React from 'react'
import ReactDOM from 'react-dom/client'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
// 仅引入 latin 子集：中文由随应用打包的 Noto Sans SC 变量字体渲染，跨机器观感一致
import '@fontsource/geist/latin-400.css'
import '@fontsource/geist/latin-500.css'
import '@fontsource/geist/latin-600.css'
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/geist-mono/latin-500.css'
import '@fontsource-variable/noto-sans-sc'
import { AppearanceProvider } from './store/appearance'
import './global.css'
import { AppRoot } from './App'
import { ConfigStoreProvider } from './store/config'
import { installClientDiagnostics } from './api'

dayjs.locale('zh-cn')
installClientDiagnostics()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppearanceProvider>
        <ConfigStoreProvider>
          <AppRoot />
        </ConfigStoreProvider>
    </AppearanceProvider>
  </React.StrictMode>,
)
