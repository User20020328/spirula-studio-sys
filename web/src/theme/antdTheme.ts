import { theme, type ThemeConfig } from 'antd'

export const antdTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#3185FF',
    colorInfo: '#36D6E7',
    colorSuccess: '#35C98D',
    colorWarning: '#F2B84B',
    colorError: '#F56C78',
    colorBgBase: '#050B18',
    colorBgContainer: '#0E1A30',
    colorBgElevated: '#15263F',
    colorBorder: 'rgba(140, 170, 220, 0.16)',
    colorText: '#EDF3FF',
    colorTextSecondary: '#9AABC5',
    borderRadius: 8,
    motionDurationMid: '0.18s',
  },
  components: {
    Layout: {
      siderBg: '#070F1F',
      headerBg: '#070F1F',
      bodyBg: '#050B18',
    },
    Menu: {
      darkItemBg: '#070F1F',
      darkSubMenuItemBg: '#070F1F',
      darkItemSelectedBg: 'rgba(49, 133, 255, 0.18)',
      darkItemHoverBg: 'rgba(49, 133, 255, 0.1)',
      itemBorderRadius: 8,
      itemMarginInline: 8,
      itemHeight: 42,
    },
    Table: {
      headerBg: '#0E1A30',
      rowHoverBg: 'rgba(49, 133, 255, 0.1)',
    },
    Card: {
      colorBgContainer: 'rgba(14, 26, 48, 0.92)',
    },
    Modal: {
      contentBg: '#0E1A30',
      headerBg: '#0E1A30',
    },
    Drawer: {
      colorBgElevated: '#0E1A30',
    },
    Input: {
      colorBgContainer: '#0A1426',
    },
    Select: {
      colorBgContainer: '#0A1426',
    },
  },
}
