import { theme, type ThemeConfig } from 'antd'

export const antdTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#3185FF',
    colorInfo: '#36D6E7',
    colorSuccess: '#35C98D',
    colorWarning: '#F2B84B',
    colorError: '#F56C78',
    colorBgBase: '#080F1F',
    colorBgContainer: '#111E35',
    colorBgElevated: '#172740',
    colorBorder: 'rgba(140, 170, 220, 0.16)',
    colorText: '#EDF3FF',
    colorTextSecondary: '#9AABC5',
    borderRadius: 8,
    motionDurationMid: '0.18s',
  },
  components: {
    Layout: {
      siderBg: '#0B1426',
      headerBg: '#0B1426',
      bodyBg: '#080F1F',
    },
    Menu: {
      darkItemBg: '#0B1426',
      darkSubMenuItemBg: '#0B1426',
    },
    Table: {
      headerBg: '#111E35',
      rowHoverBg: 'rgba(49, 133, 255, 0.08)',
    },
  },
}