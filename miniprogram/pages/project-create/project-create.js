const api = require('../../utils/api')

Page({
  data: {
    name: '',
    description: '',
    scene: '',
    preferenceRatio: 0.5,
    sceneOptions: ['消费决策', '市场调研', '课程评价', '竞品分析', '其他']
  },

  onNameInput(e) { this.setData({ name: e.detail.value }) },
  onDescInput(e) { this.setData({ description: e.detail.value }) },

  onSceneChange(e) {
    this.setData({ scene: this.data.sceneOptions[e.detail.value] })
  },

  onRatioChange(e) {
    this.setData({ preferenceRatio: e.detail.value / 100 })
  },

  async onSubmit() {
    const { name, description, scene, preferenceRatio } = this.data
    if (!name.trim()) {
      wx.showToast({ title: '请输入项目名称', icon: 'none' })
      return
    }

    wx.showLoading({ title: '创建中...' })
    try {
      const res = await api.request({
        url: '/projects',
        method: 'POST',
        data: {
          name: name.trim(),
          description: description.trim(),
          scene,
          preference_ratio: preferenceRatio
        }
      })
      wx.hideLoading()
      if (res.success) {
        wx.navigateTo({ url: `/pages/alternatives/alternatives?projectId=${res.data.id}&projectName=${encodeURIComponent(name.trim())}` })
      }
    } catch (e) {
      wx.hideLoading()
    }
  }
})
