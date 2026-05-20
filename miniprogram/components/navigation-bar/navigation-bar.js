Component({
  options: {
    multipleSlots: true
  },
  properties: {
    extClass: { type: String, value: '' },
    title: { type: String, value: '' },
    background: { type: String, value: '' },
    color: { type: String, value: '' },
    back: { type: Boolean, value: true },
    loading: { type: Boolean, value: false },
    homeButton: { type: Boolean, value: false },
    animated: { type: Boolean, value: true },
    show: {
      type: Boolean,
      value: true,
      observer: '_showChange'
    },
    delta: { type: Number, value: 1 }
  },

  data: {
    displayStyle: '',
    navHeight: 0,
    statusBarHeight: 0,
    sideWidth: ''
  },

  lifetimes: {
    attached() {
      const systemInfo = wx.getSystemInfoSync()
      const menuButton = wx.getMenuButtonBoundingClientRect()
      const statusBarHeight = systemInfo.statusBarHeight || 20
      const { windowWidth } = systemInfo

      // Calculate nav bar height
      const navContentHeight = menuButton.height + (menuButton.top - statusBarHeight) * 2
      const navHeight = statusBarHeight + navContentHeight

      // Both sides get the same width so the title is truly centered
      const sideWidth = `width: ${windowWidth - menuButton.left}px`

      this.setData({
        statusBarHeight,
        navHeight,
        navContentHeight,
        sideWidth
      })
    }
  },

  methods: {
    _showChange(show) {
      const animated = this.data.animated
      let displayStyle = ''
      if (animated) {
        displayStyle = `opacity: ${show ? '1' : '0'}; transition: opacity 0.5s;`
      } else {
        displayStyle = `display: ${show ? '' : 'none'}`
      }
      this.setData({ displayStyle })
    },

    back() {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        wx.navigateBack({ delta: this.data.delta })
      } else {
        wx.redirectTo({ url: '/pages/index/index' })
      }
      this.triggerEvent('back', { delta: this.data.delta }, {})
    }
  }
})
