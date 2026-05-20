const api = require('../../utils/api')

Page({
  data: {
    projects: [],
    loading: true
  },

  onShow() {
    this.loadProjects()
  },

  async loadProjects() {
    this.setData({ loading: true })
    try {
      const res = await api.request({ url: '/projects' })
      if (res.success && res.data) {
        this.setData({ projects: res.data })
      }
    } catch (e) {}
    this.setData({ loading: false })
  },

  onProjectTap(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/project-detail/project-detail?id=${id}` })
  },

  async onDelete(e) {
    const { id, name } = e.currentTarget.dataset
    wx.showModal({
      title: '确认删除',
      content: `确定删除项目「${name}」吗？所有相关数据将被清除。`,
      confirmColor: '#d93025',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.request({ url: `/projects/${id}`, method: 'DELETE' })
            this.loadProjects()
            wx.showToast({ title: '已删除', icon: 'success' })
          } catch (e) {}
        }
      }
    })
  }
})
